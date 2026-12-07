/** "My usual" and preferences, for people with an account. */
import { and, asc, count, eq, inArray } from "drizzle-orm";
import { getDb, type Queryable } from "../../db/client.ts";
import { InputError } from "../../lib/input.ts";
import { preferences, usuals, type UsualItem } from "./schema.ts";
import { cleanPreference, PREFERENCES_MAX, restaurantKey, USUAL_ITEMS_MAX, type PreferenceKind } from "./rules.ts";

export type Usual = typeof usuals.$inferSelect;
export type Preference = typeof preferences.$inferSelect;

export async function getUsual(userId: string, restaurantName: string | null, db: Queryable = getDb()): Promise<Usual | null> {
  const key = restaurantKey(restaurantName);
  if (!key) return null;
  const [row] = await db
    .select()
    .from(usuals)
    .where(and(eq(usuals.userId, userId), eq(usuals.restaurantKey, key)))
    .limit(1);
  return row ?? null;
}

/** Save (or replace) your usual for a restaurant. */
export async function saveUsual(userId: string, restaurantName: string | null, items: UsualItem[], now = new Date()): Promise<void> {
  const key = restaurantKey(restaurantName);
  if (!key || !restaurantName) throw new InputError("restaurant", "This run has no restaurant name, so there's nothing to save a usual for.");
  if (items.length === 0) throw new InputError("items", "Add your order first.");
  const clean = items.slice(0, USUAL_ITEMS_MAX).map(({ itemName, options, notes, backupChoice, qty, priceCents }) => ({
    itemName,
    options,
    notes,
    backupChoice,
    qty,
    priceCents,
  }));
  await getDb()
    .insert(usuals)
    .values({ userId, restaurantKey: key, restaurantName, items: clean, updatedAt: now })
    .onConflictDoUpdate({ target: [usuals.userId, usuals.restaurantKey], set: { restaurantName, items: clean, updatedAt: now } });
}

export async function listUsuals(userId: string): Promise<Usual[]> {
  return getDb().select().from(usuals).where(eq(usuals.userId, userId)).orderBy(asc(usuals.restaurantName));
}

export async function deleteUsual(userId: string, usualId: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(usualId)) return;
  await getDb().delete(usuals).where(and(eq(usuals.id, usualId), eq(usuals.userId, userId)));
}

export async function listPreferences(userId: string): Promise<Preference[]> {
  return getDb().select().from(preferences).where(eq(preferences.userId, userId)).orderBy(asc(preferences.createdAt));
}

export async function addPreference(userId: string, kind: unknown, value: unknown): Promise<void> {
  const pref = cleanPreference(kind, value);
  const db = getDb();
  const [n] = await db.select({ n: count() }).from(preferences).where(eq(preferences.userId, userId));
  if ((n?.n ?? 0) >= PREFERENCES_MAX) throw new InputError("value", `That's the limit of ${PREFERENCES_MAX}.`);
  await db.insert(preferences).values({ userId, ...pref });
}

export async function removePreference(userId: string, id: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  await getDb().delete(preferences).where(and(eq(preferences.id, id), eq(preferences.userId, userId)));
}

/** Preferences for several people at once (the runner's board). */
export async function preferencesFor(db: Queryable, userIds: string[]): Promise<Map<string, { kind: PreferenceKind; value: string }[]>> {
  const out = new Map<string, { kind: PreferenceKind; value: string }[]>();
  if (userIds.length === 0) return out;
  const rows = await db.select().from(preferences).where(inArray(preferences.userId, userIds)).orderBy(asc(preferences.createdAt));
  for (const r of rows) {
    const list = out.get(r.userId) ?? [];
    list.push({ kind: r.kind, value: r.value });
    out.set(r.userId, list);
  }
  return out;
}
