"use server";

import { redirect } from "next/navigation";
import { InputError } from "@/lib/input.ts";
import { AuthError, deleteAccount, requestMagicLink, safeNextPath, updateProfile, verifyMagicLink } from "@/modules/auth";
import { saveUserHandle } from "@/modules/payments/server.ts";
import { applyUsual, claimRuns, memberIdForRun, RunError, saveRunAsUsual } from "@/modules/runs";
import { saveSubscription } from "@/modules/notify";
import { createSquad, joinSquad, leaveAllSquads, leaveSquad, refreshInvite, removeSquadMember, SquadError } from "@/modules/squads";
import { addPreference, deleteUsual, removePreference } from "@/modules/usuals";
import { addSchedule, removeSchedule, ScheduleError } from "@/modules/schedules/server.ts";
import { allRunTokens, currentUser, runToken, setSessionCookie, signOutHere } from "./_lib/session.ts";
import type { ActionResult } from "./actions.ts";

/**
 * Server Actions for optional accounts: sign-in, profile, squads, usuals and preferences.
 * Thin, like ./actions.ts: check the session, call a block, turn known problems into messages.
 */

async function attempt(fn: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await fn();
    return { ok: true };
  } catch (e) {
    if (e instanceof InputError) return { ok: false, error: e.message, field: e.field };
    if (e instanceof AuthError || e instanceof RunError || e instanceof SquadError || e instanceof ScheduleError) return { ok: false, error: e.message };
    if (e instanceof RangeError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Something went wrong. Try again." };
  }
}

async function signedIn() {
  const user = await currentUser();
  if (!user) throw new AuthError("bad_link", "Sign in first.");
  return user;
}

// ---------- sign in / out ----------

export async function requestLinkAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return attempt(() => requestMagicLink(form.get("email"), form.get("next")));
}

/** The tap on the verify page. Using the link only on a tap stops email scanners from spending it. */
export async function finishSignInAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  let destination = "/";
  const result = await attempt(async () => {
    const { user, sessionToken, expires, isNew } = await verifyMagicLink(form.get("token"));
    await setSessionCookie(sessionToken, expires);
    await claimRuns(await allRunTokens(), user.id);
    const next = safeNextPath(form.get("next"));
    destination = isNew ? `/me?welcome=1${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}` : next;
  });
  if (!result.ok) return result;
  redirect(destination);
}

export async function signOutAction(): Promise<void> {
  await signOutHere();
  redirect("/");
}

/** Delete the signed-in account and everything saved to it, then sign out here. */
export async function deleteAccountAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const result = await attempt(async () => {
    if (form.get("confirm") !== "delete") throw new AuthError("bad_link", "Type delete to confirm.");
    const user = await signedIn();
    await leaveAllSquads(user.id);
    await deleteAccount(user.id);
    await signOutHere();
  });
  if (!result.ok) return result;
  redirect("/?deleted=1");
}

// ---------- profile ----------

export async function updateProfileAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const result = await attempt(async () => {
    const user = await signedIn();
    await updateProfile(user.id, { displayName: form.get("displayName"), avatarSeed: form.get("avatarSeed") });
  });
  if (!result.ok) return result;
  const next = form.get("next");
  redirect(typeof next === "string" && next ? safeNextPath(next) : "/me");
}

export async function saveMyHandleAction(method: string, handle: string): Promise<ActionResult> {
  return attempt(async () => saveUserHandle((await signedIn()).id, method, handle));
}

export async function addPreferenceAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return attempt(async () => addPreference((await signedIn()).id, form.get("kind"), form.get("value")));
}

export async function removePreferenceAction(id: string): Promise<ActionResult> {
  return attempt(async () => removePreference((await signedIn()).id, id));
}

export async function deleteUsualAction(id: string): Promise<ActionResult> {
  return attempt(async () => deleteUsual((await signedIn()).id, id));
}

// ---------- usuals on a run ----------

export async function applyUsualAction(code: string): Promise<ActionResult> {
  return attempt(async () => applyUsual(code, await runToken(code), (await signedIn()).id));
}

export async function saveUsualAction(code: string): Promise<ActionResult> {
  return attempt(async () => saveRunAsUsual(code, await runToken(code), (await signedIn()).id));
}

// ---------- squads ----------

export async function createSquadAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  let id = "";
  const result = await attempt(async () => {
    id = (await createSquad((await signedIn()).id, form.get("name"))).id;
  });
  if (!result.ok) return result;
  redirect(`/squads/${id}`);
}

export async function joinSquadAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  let id = "";
  const result = await attempt(async () => {
    id = (await joinSquad(form.get("code"), (await signedIn()).id)).id;
  });
  if (!result.ok) return result;
  redirect(`/squads/${id}`);
}

export async function leaveSquadAction(squadId: string): Promise<ActionResult> {
  const result = await attempt(async () => leaveSquad(squadId, (await signedIn()).id));
  if (!result.ok) return result;
  redirect("/squads");
}

export async function removeSquadMemberAction(squadId: string, memberUserId: string): Promise<ActionResult> {
  return attempt(async () => removeSquadMember(squadId, (await signedIn()).id, memberUserId));
}

export async function refreshInviteAction(squadId: string): Promise<ActionResult> {
  return attempt(async () => refreshInvite(squadId, (await signedIn()).id));
}

// ---------- regular runs ----------

/** The form sends days and time already converted to UTC by the browser. */
export async function addScheduleAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return attempt(async () =>
    addSchedule(String(form.get("squadId") ?? ""), (await signedIn()).id, {
      restaurantName: form.get("restaurantName"),
      days: form.get("days"),
      minuteUtc: form.get("minuteUtc"),
    }),
  );
}

export async function removeScheduleAction(squadId: string, scheduleId: string): Promise<ActionResult> {
  return attempt(async () => removeSchedule(squadId, (await signedIn()).id, scheduleId));
}

// ---------- alerts ----------

/** Save this browser's push subscription: for a run (guests) and/or the account (squad alerts). */
export async function subscribeAction(subscription: unknown, code?: string): Promise<ActionResult> {
  return attempt(async () => {
    const user = await currentUser();
    const crewMemberId = code ? await memberIdForRun(code, await runToken(code)) : null;
    await saveSubscription(subscription, { userId: user?.id ?? null, crewMemberId });
  });
}
