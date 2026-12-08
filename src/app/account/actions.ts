"use server";

import { redirect } from "next/navigation";
import { claimGuestPlaces, cleanDisplayName, isValidAvatarSeed } from "@/modules/crew";
import { consumeMagicLink, deleteUser, endSession, safeNextPath, sendSignInLink, updateUser } from "@/modules/auth";
import { addPreference, deleteUsual, removePreference, saveUsual } from "@/modules/profile";
import { getDb } from "@/db/client.ts";
import { env } from "@/config/env.ts";
import { attempt, type ActionResult } from "../_lib/attempt.ts";
import { allRunTokens, clearSessionToken, currentUser, sessionToken, setSessionToken } from "../_lib/session.ts";

/** Server Actions for signing in and for what's saved in an account. Each one checks the caller. */

async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/signin");
  return user;
}

export async function requestSignInAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return attempt(() => sendSignInLink(form.get("email"), env.APP_URL, form.get("next")));
}

/** Used from the page the email link opens, with a button, so link-scanning email apps can't use it up. */
export async function verifySignInAction(token: string, next: string): Promise<ActionResult> {
  const result = await consumeMagicLink(token);
  if (!result) return { ok: false, error: "That sign-in link has expired or was already used. Ask for a new one." };
  await setSessionToken(result.sessionToken, result.sessionExpires);
  // Runs this device joined as a guest now belong to the account too.
  await claimGuestPlaces(getDb(), (await allRunTokens()).map((t) => t.token), result.user.id);
  const to = safeNextPath(next);
  redirect(result.isNew || !result.user.displayName ? `/account?welcome=1&next=${encodeURIComponent(to)}` : to);
}

export async function signOutAction(): Promise<void> {
  await endSession(await sessionToken());
  await clearSessionToken();
  redirect("/");
}

export async function updateProfileAction(input: { displayName: string; avatarSeed: string }): Promise<ActionResult> {
  const user = await requireUser();
  return attempt(async () => {
    const displayName = cleanDisplayName(input.displayName);
    const avatarSeed = isValidAvatarSeed(input.avatarSeed) ? input.avatarSeed : user.avatarSeed;
    await updateUser(user.id, { displayName, avatarSeed });
  });
}

export async function saveUsualAction(restaurantName: string, items: unknown[]): Promise<ActionResult> {
  const user = await requireUser();
  return attempt(() => saveUsual(user.id, restaurantName, items));
}

export async function deleteUsualAction(usualId: string): Promise<ActionResult> {
  const user = await requireUser();
  return attempt(() => deleteUsual(user.id, usualId));
}

export async function addPreferenceAction(kind: string, value: string): Promise<ActionResult> {
  const user = await requireUser();
  return attempt(() => addPreference(user.id, kind, value));
}

export async function removePreferenceAction(preferenceId: string): Promise<ActionResult> {
  const user = await requireUser();
  return attempt(() => removePreference(user.id, preferenceId));
}

/** Deletes the account, its usuals, preferences and sessions. This device's run cookies stay. */
export async function deleteAccountAction(): Promise<void> {
  const user = await requireUser();
  await deleteUser(user.id);
  await clearSessionToken();
  redirect("/?deleted=1");
}
