import { requireText } from "../../lib/input.ts";

export const NAME_MAX = 40;

/** A display name: a nickname is fine. Never a rank or unit (we don't ask). */
export function cleanDisplayName(value: unknown, field = "displayName"): string {
  return requireText(field, value, { label: "Name", max: NAME_MAX });
}

/** Avatar seeds come from newAvatarSeed() in the browser: 18 hex characters. */
export function isValidAvatarSeed(seed: unknown): seed is string {
  return typeof seed === "string" && /^[0-9a-f]{18}$/.test(seed);
}
