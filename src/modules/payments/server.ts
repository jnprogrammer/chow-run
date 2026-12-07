// Database access for the payments block. SERVER ONLY: never import this from client components.
// Pure money logic lives in ./index.ts.
import { and, eq, isNull } from "drizzle-orm";
import type { Queryable } from "../../db/client.ts";
import { paymentHandles, payments } from "./schema.ts";
import type { PaymentMethod } from "./links.ts";
import { getDb } from "../../db/client.ts";
import { cleanPayHandle } from "./handles.ts";

export type PaymentRow = typeof payments.$inferSelect;
export type HandleRow = typeof paymentHandles.$inferSelect;
type PaymentPatch = Partial<Omit<typeof payments.$inferInsert, "id" | "runId" | "crewMemberId">>;

export async function listPayments(db: Queryable, runId: string): Promise<PaymentRow[]> {
  return db.select().from(payments).where(eq(payments.runId, runId));
}

/** Create the person's payment row if needed, then apply the patch. */
export async function upsertPayment(db: Queryable, runId: string, crewMemberId: string, patch: PaymentPatch): Promise<PaymentRow> {
  const [row] = await db
    .insert(payments)
    .values({ runId, crewMemberId, ...patch })
    .onConflictDoUpdate({ target: payments.crewMemberId, set: patch })
    .returning();
  return row!;
}

export async function listHandles(db: Queryable, runId: string): Promise<HandleRow[]> {
  return db.select().from(paymentHandles).where(eq(paymentHandles.runId, runId));
}

/** Set (or clear, with null) one person's handle for one method on a run. */
export async function setHandle(
  db: Queryable,
  runId: string,
  crewMemberId: string,
  method: PaymentMethod,
  handle: string | null,
): Promise<void> {
  await db
    .delete(paymentHandles)
    .where(and(eq(paymentHandles.runId, runId), eq(paymentHandles.crewMemberId, crewMemberId), eq(paymentHandles.method, method)));
  if (handle) await db.insert(paymentHandles).values({ runId, crewMemberId, method, handle });
}

/** Handles saved on an account, copied onto each run that person starts. */
export async function listUserHandles(db: Queryable, userId: string): Promise<HandleRow[]> {
  return db.select().from(paymentHandles).where(and(eq(paymentHandles.userId, userId), isNull(paymentHandles.runId)));
}

export async function setUserHandle(db: Queryable, userId: string, method: PaymentMethod, handle: string | null): Promise<void> {
  await db
    .delete(paymentHandles)
    .where(and(eq(paymentHandles.userId, userId), isNull(paymentHandles.runId), eq(paymentHandles.method, method)));
  if (handle) await db.insert(paymentHandles).values({ userId, method, handle });
}

/** Save a handle on your account (validated). Empty clears it. Throws RangeError on a bad handle. */
export async function saveUserHandle(userId: string, method: string, raw: unknown): Promise<void> {
  const handle = cleanPayHandle(method, raw);
  await setUserHandle(getDb(), userId, method as PaymentMethod, handle);
}

/** Your account's saved handles. */
export async function listMyHandles(userId: string): Promise<HandleRow[]> {
  return listUserHandles(getDb(), userId);
}
