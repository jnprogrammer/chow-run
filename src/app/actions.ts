"use server";

import { redirect } from "next/navigation";
import { InputError } from "@/lib/input.ts";
import { createRun, extendCutoff, joinRun, lockRun, removeOrderItem, RunError, saveOrderItem } from "@/modules/runs";
import { runToken, setRunToken } from "./_lib/session.ts";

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
  const result = await attempt(async () => {
    const { run, token } = await createRun({
      restaurantName: field(form, "restaurantName"),
      nickname: field(form, "nickname"),
      runnerName: field(form, "runnerName"),
      avatarSeed: field(form, "avatarSeed"),
      cutoffMinutes: field(form, "cutoffMinutes"),
      timeZone: field(form, "timeZone"),
    });
    await setRunToken(run.shortCode, token, run.expiresAt);
    code = run.shortCode;
  });
  if (!result.ok) return result;
  redirect(`/r/${code}?started=1`);
}

export async function joinRunAction(code: string, input: { displayName: string; avatarSeed: string }): Promise<ActionResult> {
  return attempt(async () => {
    const { run, token } = await joinRun(code, await runToken(code), input);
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
