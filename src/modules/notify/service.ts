/**
 * Notifications: store the message, then wake the person's browsers with an empty push.
 * The service worker fetches the message from /api/notifications. Without push set up
 * (no VAPID keys), messages still wait in the inbox for the next visit.
 */
import { and, desc, eq, inArray, isNull, lt, or } from "drizzle-orm";
import { getDb, type Queryable } from "../../db/client.ts";
import { getPushSender, isAcceptableEndpoint, vapidConfig } from "../../adapters/push/index.ts";
import { notifications, pushSubscriptions } from "./schema.ts";
import { isSafeUrl, type Message } from "./messages.ts";

/** Who to tell: a spot on a run, and/or an account. */
export interface Recipient {
  crewMemberId?: string | null;
  userId?: string | null;
}

/** Store and wake. Never throws: an alert failing must not break the action that caused it. */
export async function notify(recipients: Recipient[], message: Message, db: Queryable = getDb()): Promise<void> {
  try {
    if (!isSafeUrl(message.url)) return;
    const unique = recipients.filter(
      (r, i) => (r.crewMemberId || r.userId) && recipients.findIndex((x) => x.crewMemberId === r.crewMemberId && x.userId === r.userId) === i,
    );
    if (unique.length === 0) return;
    await db.insert(notifications).values(
      unique.map((r) => ({ crewMemberId: r.crewMemberId ?? null, userId: r.crewMemberId ? null : (r.userId ?? null), ...message })),
    );
    const memberIds = unique.flatMap((r) => (r.crewMemberId ? [r.crewMemberId] : []));
    const userIds = unique.flatMap((r) => (r.userId ? [r.userId] : []));
    const conditions = [
      ...(memberIds.length ? [inArray(pushSubscriptions.crewMemberId, memberIds)] : []),
      ...(userIds.length ? [inArray(pushSubscriptions.userId, userIds)] : []),
    ];
    if (conditions.length === 0) return;
    const subs = await db.select().from(pushSubscriptions).where(or(...conditions));
    const sender = getPushSender();
    await Promise.all(
      subs.map(async (s) => {
        if ((await sender.tickle(s.endpoint)) === "gone") await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id));
      }),
    );
  } catch (e) {
    console.error("notify failed", e);
  }
}

/** Save a browser's push subscription (from PushSubscription.toJSON()). */
export async function saveSubscription(
  raw: unknown,
  owner: { userId?: string | null; crewMemberId?: string | null },
): Promise<void> {
  const sub = raw as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  if (!sub || !isAcceptableEndpoint(sub.endpoint)) throw new RangeError("That browser can't receive alerts.");
  if (!owner.userId && !owner.crewMemberId) throw new RangeError("Join the run or sign in first.");
  const p256dh = typeof sub.keys?.p256dh === "string" ? sub.keys.p256dh.slice(0, 200) : null;
  const auth = typeof sub.keys?.auth === "string" ? sub.keys.auth.slice(0, 100) : null;
  const values = { endpoint: sub.endpoint, p256dh, auth, userId: owner.userId ?? null, crewMemberId: owner.crewMemberId ?? null };
  await getDb()
    .insert(pushSubscriptions)
    .values(values)
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      // Keep whichever owner we already had, and add the new one.
      set: {
        p256dh,
        auth,
        ...(owner.userId ? { userId: owner.userId } : {}),
        ...(owner.crewMemberId ? { crewMemberId: owner.crewMemberId } : {}),
      },
    });
}

/** Undelivered messages for this browser's account and run spots; marks them delivered. */
export async function takeInbox(owner: { userId?: string | null; crewMemberIds: string[] }, now = new Date()) {
  const conditions = [
    ...(owner.userId ? [eq(notifications.userId, owner.userId)] : []),
    ...(owner.crewMemberIds.length ? [inArray(notifications.crewMemberId, owner.crewMemberIds)] : []),
  ];
  if (conditions.length === 0) return [];
  const db = getDb();
  const rows = await db
    .select()
    .from(notifications)
    .where(and(isNull(notifications.deliveredAt), or(...conditions)))
    .orderBy(desc(notifications.createdAt))
    .limit(10);
  if (rows.length) await db.update(notifications).set({ deliveredAt: now }).where(inArray(notifications.id, rows.map((r) => r.id)));
  return rows.map(({ id, title, body, url }) => ({ id, title, body, url }));
}

/** Delete old messages (worker cleanup). */
export async function purgeNotifications(before: Date, db: Queryable = getDb()): Promise<void> {
  await db.delete(notifications).where(lt(notifications.createdAt, before));
}

/** The public key the browser needs to subscribe, or null when push isn't set up. */
export function pushPublicKey(): string | null {
  return vapidConfig()?.publicKey ?? null;
}
