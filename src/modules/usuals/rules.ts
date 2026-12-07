/** Rules for "My usual" and preferences. Pure: no database. */
import { cleanText, InputError } from "../../lib/input.ts";

export const USUAL_ITEMS_MAX = 25;
export const PREFERENCES_MAX = 20;
export const PREFERENCE_MAX = 60;
export type PreferenceKind = "allergy" | "avoid" | "substitute";

export const PREFERENCE_LABELS: Record<PreferenceKind, string> = {
  allergy: "Allergy",
  avoid: "Avoid",
  substitute: "Swap",
};

/**
 * Restaurants are typed freely, so "McDonald's", "mcdonalds" and "McDonalds " should
 * all find the same usual. Free text only: never looked up against a places database.
 */
export function restaurantKey(name: string | null | undefined): string | null {
  if (!name) return null;
  const key = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return key || null;
}

export function cleanPreference(kind: unknown, value: unknown): { kind: PreferenceKind; value: string } {
  if (kind !== "allergy" && kind !== "avoid" && kind !== "substitute") throw new InputError("kind", "Pick allergy, avoid or swap.");
  const text = cleanText("value", value, { label: "Preference", max: PREFERENCE_MAX });
  if (!text) throw new InputError("value", "Type what to note.");
  return { kind, value: text };
}
