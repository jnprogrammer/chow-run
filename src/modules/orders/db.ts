import { and, asc, eq, inArray } from "drizzle-orm";
import type { Queryable } from "../../db/client.ts";
import { orderItems } from "./schema.ts";
import type { OrderItemInput } from "./validate.ts";

export type OrderItem = typeof orderItems.$inferSelect;

/** Most items one person can have on a run; stops runaway lists. */
export const MAX_ITEMS_PER_MEMBER = 25;

export async function listItemsForMembers(db: Queryable, crewMemberIds: string[]): Promise<OrderItem[]> {
  if (crewMemberIds.length === 0) return [];
  return db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.crewMemberId, crewMemberIds))
    .orderBy(asc(orderItems.createdAt), asc(orderItems.id));
}

export async function countItemsForMember(db: Queryable, crewMemberId: string): Promise<number> {
  const rows = await db.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.crewMemberId, crewMemberId));
  return rows.length;
}

export async function insertOrderItem(db: Queryable, crewMemberId: string, input: OrderItemInput): Promise<OrderItem> {
  const [row] = await db.insert(orderItems).values({ crewMemberId, ...input }).returning();
  return row!;
}

/** Updates only if the item belongs to this crew member. Returns null otherwise. */
export async function updateOrderItem(
  db: Queryable,
  crewMemberId: string,
  itemId: string,
  input: OrderItemInput,
): Promise<OrderItem | null> {
  const [row] = await db
    .update(orderItems)
    .set(input)
    .where(and(eq(orderItems.id, itemId), eq(orderItems.crewMemberId, crewMemberId)))
    .returning();
  return row ?? null;
}

/** Deletes only if the item belongs to this crew member. */
export async function deleteOrderItem(db: Queryable, crewMemberId: string, itemId: string): Promise<boolean> {
  const rows = await db
    .delete(orderItems)
    .where(and(eq(orderItems.id, itemId), eq(orderItems.crewMemberId, crewMemberId)))
    .returning({ id: orderItems.id });
  return rows.length > 0;
}

/** Runner at pickup: mark an item got / substituted / unavailable. Only items on this run's crew. */
export async function setPickupStatus(
  db: Queryable,
  itemId: string,
  runCrewMemberIds: string[],
  patch: { pickupStatus: "pending" | "got" | "substituted" | "unavailable"; substituteNote: string | null; substitutePriceCents: number | null },
): Promise<OrderItem | null> {
  if (runCrewMemberIds.length === 0) return null;
  const [row] = await db
    .update(orderItems)
    .set(patch)
    .where(and(eq(orderItems.id, itemId), inArray(orderItems.crewMemberId, runCrewMemberIds)))
    .returning();
  return row ?? null;
}
