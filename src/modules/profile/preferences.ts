import { InputError, requireText } from "../../lib/input.ts";

export type PreferenceKind = "allergy" | "avoid" | "substitute";
export const PREFERENCE_KINDS: readonly PreferenceKind[] = ["allergy", "avoid", "substitute"];
export const PREFERENCE_MAX = 80;
export const MAX_PREFERENCES = 20;

/** How each kind reads to the runner: "Allergy: peanuts". */
export const PREFERENCE_LABELS: Record<PreferenceKind, string> = {
  allergy: "Allergy",
  avoid: "Avoid",
  substitute: "If they're out",
};

export function parsePreference(kind: unknown, value: unknown): { kind: PreferenceKind; value: string } {
  if (typeof kind !== "string" || !(PREFERENCE_KINDS as readonly string[]).includes(kind)) {
    throw new InputError("kind", "Pick allergy, avoid or substitute.");
  }
  return { kind: kind as PreferenceKind, value: requireText("value", value, { label: "Preference", max: PREFERENCE_MAX }) };
}
