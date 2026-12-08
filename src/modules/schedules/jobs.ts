/**
 * Worker job: when a squad's regular run comes round, ask the squad whether anyone's
 * running. Skipped if someone already started a squad run at that place. Plain Node:
 * no .tsx imports.
 */
import { and, eq, gt } from "drizzle-orm";
import type { Queryable } from "../../db/client.ts";
import { runs } from "../runs/schema.ts";
import { squads } from "../squads/schema.ts";
import { squadMemberUserIds } from "../squads/service.ts";
import { notify } from "../notify/service.ts";
import { runTime } from "../notify/messages.ts";
import { restaurantKey } from "../usuals/rules.ts";
import { squadSchedules } from "./schema.ts";
import { ALREADY_RUNNING_MIN, isDue } from "./rules.ts";

export async function promptRegularRuns(db: Queryable, now = new Date()): Promise<number> {
  const all = await db
    .select({ schedule: squadSchedules, squadName: squads.name })
    .from(squadSchedules)
    .innerJoin(squads, eq(squads.id, squadSchedules.squadId));
  let sent = 0;
  for (const { schedule: s, squadName } of all) {
    const slot = isDue(s, now);
    if (!slot) continue;
    await db.update(squadSchedules).set({ lastPromptedAt: now }).where(eq(squadSchedules.id, s.id));
    const since = new Date(slot.getTime() - ALREADY_RUNNING_MIN * 60_000);
    const recent = await db
      .select({ restaurantName: runs.restaurantName })
      .from(runs)
      .where(and(eq(runs.squadId, s.squadId), gt(runs.createdAt, since)));
    const key = restaurantKey(s.restaurantName);
    if (recent.some((r) => restaurantKey(r.restaurantName) === key)) continue;
    const members = await squadMemberUserIds(db, s.squadId);
    await notify(members.map((userId) => ({ userId })), runTime(s.restaurantName, squadName, s.squadId), db);
    sent++;
  }
  return sent;
}
