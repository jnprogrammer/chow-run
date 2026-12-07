/**
 * Reading a run: everything a viewer may see, assembled from every block.
 * Kept apart from service.ts so the write paths don't import each other in a circle.
 */
import { getDb } from "../../db/client.ts";
import { findCrewMemberByToken, listCrewMembers } from "../crew/index.ts";
import { listItemsForMembers } from "../orders/index.ts";
import { listHandles, listPayments } from "../payments/server.ts";
import { preferencesFor } from "../usuals/index.ts";
import type { Platform } from "./find-it.ts";
import { buildRunView, type RunView } from "./view.ts";
import { findRun, syncAutoLock } from "./service.ts";
import { unpaidRunCounts } from "./conflict-service.ts";
import { squadMenu } from "../menus/index.ts";

/** The run as this viewer may see it, or null if there's no such run. */
export async function getRunView(code: string, token: unknown, platform: Platform, now = new Date()): Promise<RunView | null> {
  const db = getDb();
  const found = await findRun(db, code, now);
  if (!found) return null;
  const run = await syncAutoLock(db, found, now);
  const me = await findCrewMemberByToken(db, run.id, token);
  const members = await listCrewMembers(db, run.id);
  const items = await listItemsForMembers(db, members.map((m) => m.id));
  const [paymentRows, handleRows] = await Promise.all([listPayments(db, run.id), listHandles(db, run.id)]);
  const isRunner = me?.role === "runner";
  // Payment-history warnings: runner only, squad runs only, for people who haven't been let in yet.
  const unpaid = isRunner
    ? await unpaidRunCounts(
        db,
        run,
        members.filter((m) => m.role === "crew" && m.status === "joined" && m.userId && !m.warningAck).map((m) => m.userId!),
        now,
      )
    : new Map<string, number>();
  // Allergies and things to avoid: only loaded for (and shown to) the runner.
  const prefs =
    me?.role === "runner" ? await preferencesFor(db, members.flatMap((m) => (m.userId ? [m.userId] : []))) : new Map<string, { kind: "allergy" | "avoid" | "substitute"; value: string }[]>();
  return buildRunView(
    {
      run: {
        ...run,
        receipt:
          run.receiptSubtotalCents === null
            ? null
            : { subtotalCents: run.receiptSubtotalCents, taxCents: run.taxCents, restaurantTipCents: run.restaurantTipCents },
      },
      payments: paymentRows,
      menu:
        me && run.squadId && (run.status === "open" || run.status === "locked")
          ? (await squadMenu(db, run.squadId, run.restaurantName)).map(({ itemName, options, priceCents }) => ({ itemName, options, priceCents }))
          : [],
      handles: handleRows.filter((h) => h.crewMemberId !== null),
      members: members.map((m) => ({
        id: m.id,
        role: m.role,
        displayName: m.displayName,
        avatarSeed: m.avatarSeed,
        status: m.status,
        preferences: m.userId ? (prefs.get(m.userId) ?? []) : [],
        payFirst: m.payFirst,
        isGuest: !m.userId,
        warningAck: m.warningAck,
        unpaidRuns: m.userId ? (unpaid.get(m.userId) ?? 0) : 0,
        appeal: m.appealStatus ? { status: m.appealStatus, note: m.appealNote, tipCents: m.appealTipCents ?? 0 } : null,
      })),
      items: items.map((i) => ({
        id: i.id,
        crewMemberId: i.crewMemberId,
        itemName: i.itemName,
        options: i.options,
        notes: i.notes,
        backupChoice: i.backupChoice,
        qty: i.qty,
        priceCents: i.priceCents,
        pickupStatus: i.pickupStatus,
        substituteNote: i.substituteNote,
        substitutePriceCents: i.substitutePriceCents,
      })),
    },
    me?.id ?? null,
    now,
    platform,
  );
}

