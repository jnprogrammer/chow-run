"use server";

import { redirect } from "next/navigation";
import { InputError } from "@/lib/input.ts";
import {
  acceptAppeal,
  acknowledgeWarning,
  closeRun,
  confirmPrepay,
  declineMember,
  nudge,
  sendAppeal,
  setGuestsPayFirst,
  setMemberPayFirst,
  createRun,
  dropUnpaidOrders,
  enterReceipt,
  extendCutoff,
  joinRun,
  lockRun,
  markPickup,
  markPrepaySent,
  removeOrderItem,
  RunError,
  saveOrderItem,
  savePayHandle,
  setRunnerTip,
  settleMove,
} from "@/modules/runs";
import { currentUser, runToken, setRunToken } from "./_lib/session.ts";

/**
 * Server Actions. Thin: read the form and the run cookie, call the runs block,
 * and turn a known problem into a message the person can act on.
 */

export type ActionResult = { ok: true } | { ok: false; error: string; field?: string };

async function attempt(fn: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await fn();
    return { ok: true };
  } catch (e) {
    if (e instanceof InputError) return { ok: false, error: e.message, field: e.field };
    if (e instanceof RunError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Something went wrong. Try again." };
  }
}

const field = (form: FormData, name: string) => form.get(name) ?? undefined;

export async function createRunAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  let code = "";
  const user = await currentUser();
  const result = await attempt(async () => {
    const { run, token } = await createRun({
      restaurantName: field(form, "restaurantName"),
      nickname: field(form, "nickname"),
      runnerName: field(form, "runnerName"),
      avatarSeed: field(form, "avatarSeed"),
      cutoffMinutes: field(form, "cutoffMinutes"),
      timeZone: field(form, "timeZone"),
      payMode: field(form, "payMode"),
      estTaxPercent: field(form, "estTaxPercent"),
      squadId: field(form, "squadId"),
      payFirstGuests: field(form, "payFirstGuests"),
    }, new Date(), user ? { userId: user.id } : null);
    await setRunToken(run.shortCode, token, run.expiresAt);
    code = run.shortCode;
  });
  if (!result.ok) return result;
  redirect(`/r/${code}?started=1`);
}

export async function joinRunAction(code: string, input: { displayName: string; avatarSeed: string }): Promise<ActionResult> {
  return attempt(async () => {
    const user = await currentUser();
    const { run, token } = await joinRun(code, await runToken(code), input, new Date(), user ? { userId: user.id } : null);
    await setRunToken(run.shortCode, token, run.expiresAt);
  });
}

export async function saveItemAction(code: string, item: Record<string, string>, itemId?: string): Promise<ActionResult> {
  return attempt(async () => saveOrderItem(code, await runToken(code), item, itemId));
}

export async function removeItemAction(code: string, itemId: string): Promise<ActionResult> {
  return attempt(async () => removeOrderItem(code, await runToken(code), itemId));
}

export async function lockRunAction(code: string): Promise<ActionResult> {
  return attempt(async () => lockRun(code, await runToken(code)));
}

export async function extendCutoffAction(code: string): Promise<ActionResult> {
  return attempt(async () => extendCutoff(code, await runToken(code)));
}

// ---------- money and pickup (M2) ----------

export async function saveHandleAction(code: string, method: string, handle: string): Promise<ActionResult> {
  return attempt(async () => savePayHandle(code, await runToken(code), method, handle));
}

export async function setTipAction(code: string, tip: string): Promise<ActionResult> {
  return attempt(async () => setRunnerTip(code, await runToken(code), tip));
}

export async function prepaySentAction(code: string, method: string): Promise<ActionResult> {
  return attempt(async () => markPrepaySent(code, await runToken(code), method));
}

export async function confirmPrepayAction(code: string, memberId: string, cash: boolean): Promise<ActionResult> {
  return attempt(async () => confirmPrepay(code, await runToken(code), memberId, cash));
}

export async function dropUnpaidAction(code: string): Promise<ActionResult> {
  return attempt(async () => dropUnpaidOrders(code, await runToken(code)));
}

export async function markPickupAction(
  code: string,
  itemId: string,
  input: { status: string; note?: string; price?: string },
): Promise<ActionResult> {
  return attempt(async () => markPickup(code, await runToken(code), itemId, input));
}

export async function receiptAction(code: string, receipt: { subtotal: string; tax: string; tip: string }): Promise<ActionResult> {
  return attempt(async () => enterReceipt(code, await runToken(code), receipt));
}

export async function settleAction(code: string, move: string, opts: { memberId?: string; method?: string } = {}): Promise<ActionResult> {
  return attempt(async () => settleMove(code, await runToken(code), move, opts));
}

export async function closeRunAction(code: string): Promise<ActionResult> {
  return attempt(async () => closeRun(code, await runToken(code)));
}

// ---------- when things go wrong ----------

export async function nudgeAction(code: string, memberId: string): Promise<ActionResult> {
  return attempt(async () => nudge(code, await runToken(code), memberId));
}

export async function declineAction(code: string, memberId: string): Promise<ActionResult> {
  return attempt(async () => declineMember(code, await runToken(code), memberId));
}

export async function memberPayFirstAction(code: string, memberId: string, on: boolean): Promise<ActionResult> {
  return attempt(async () => setMemberPayFirst(code, await runToken(code), memberId, on));
}

export async function guestsPayFirstAction(code: string, on: boolean): Promise<ActionResult> {
  return attempt(async () => setGuestsPayFirst(code, await runToken(code), on));
}

export async function letInAction(code: string, memberId: string): Promise<ActionResult> {
  return attempt(async () => acknowledgeWarning(code, await runToken(code), memberId));
}

export async function appealAction(code: string, appeal: { note: string; tip: string }): Promise<ActionResult> {
  return attempt(async () => sendAppeal(code, await runToken(code), appeal));
}

export async function acceptAppealAction(code: string, memberId: string): Promise<ActionResult> {
  return attempt(async () => acceptAppeal(code, await runToken(code), memberId));
}
