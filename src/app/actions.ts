"use server";

import { redirect } from "next/navigation";
import { addMyUsual, createRun, extendCutoff, joinRun, lockRun, removeOrderItem, saveMyUsual, saveOrderItem } from "@/modules/runs";
import { attempt, type ActionResult } from "./_lib/attempt.ts";
import { callerFor, currentUser, setRunToken } from "./_lib/session.ts";

/**
 * Server Actions for runs. Thin: read the form and the caller's cookies, call the runs block.
 * Everything exported here can be called from the browser, so each one checks the caller.
 */

const field = (form: FormData, name: string) => form.get(name) ?? undefined;

export async function createRunAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  let code = "";
  const result = await attempt(async () => {
    const { run, token } = await createRun({
      restaurantName: field(form, "restaurantName"),
      nickname: field(form, "nickname"),
      runnerName: field(form, "runnerName"),
      avatarSeed: field(form, "avatarSeed"),
      cutoffMinutes: field(form, "cutoffMinutes"),
      timeZone: field(form, "timeZone"),
    }, { user: await currentUser() });
    await setRunToken(run.shortCode, token, run.expiresAt);
    code = run.shortCode;
  });
  if (!result.ok) return result;
  redirect(`/r/${code}?started=1`);
}

export async function joinRunAction(
  code: string,
  input: { displayName: string; avatarSeed: string; withUsual?: boolean },
): Promise<ActionResult> {
  return attempt(async () => {
    const { run, token } = await joinRun(code, await callerFor(code), input);
    await setRunToken(run.shortCode, token, run.expiresAt);
  });
}

export async function saveItemAction(code: string, item: Record<string, string>, itemId?: string): Promise<ActionResult> {
  return attempt(async () => saveOrderItem(code, await callerFor(code), item, itemId));
}

export async function removeItemAction(code: string, itemId: string): Promise<ActionResult> {
  return attempt(async () => removeOrderItem(code, await callerFor(code), itemId));
}

export async function addMyUsualAction(code: string): Promise<ActionResult> {
  return attempt(async () => addMyUsual(code, await callerFor(code)));
}

export async function saveMyUsualAction(code: string): Promise<ActionResult> {
  return attempt(async () => saveMyUsual(code, await callerFor(code)));
}

export async function lockRunAction(code: string): Promise<ActionResult> {
  return attempt(async () => lockRun(code, await callerFor(code)));
}

export async function extendCutoffAction(code: string): Promise<ActionResult> {
  return attempt(async () => extendCutoff(code, await callerFor(code)));
}
