// Public entry point for the usuals block: "My usual" and preferences.
// Server code (database); client components may import types and the pure rules below.
export {
  restaurantKey,
  cleanPreference,
  PREFERENCE_LABELS,
  PREFERENCE_MAX,
  PREFERENCES_MAX,
  USUAL_ITEMS_MAX,
  type PreferenceKind,
} from "./rules.ts";
export {
  getUsual,
  saveUsual,
  listUsuals,
  deleteUsual,
  listPreferences,
  addPreference,
  removePreference,
  preferencesFor,
  type Usual,
  type Preference,
} from "./service.ts";
export type { UsualItem } from "./schema.ts";
