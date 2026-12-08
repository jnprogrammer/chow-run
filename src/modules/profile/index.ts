// Public entry point for the profile block: what a signed-in person saves
// ("My usual" per restaurant, and allergy/avoid/substitute preferences).
// Client components may import TYPES from here only: it uses the database.
export { restaurantKey, parseUsualItems, MAX_USUAL_ITEMS, RESTAURANT_NAME_MAX, type UsualItem } from "./usual.ts";
export {
  parsePreference,
  PREFERENCE_KINDS,
  PREFERENCE_LABELS,
  PREFERENCE_MAX,
  MAX_PREFERENCES,
  type PreferenceKind,
} from "./preferences.ts";
export {
  listUsuals,
  findUsual,
  saveUsual,
  deleteUsual,
  listPreferences,
  listPreferencesFor,
  addPreference,
  removePreference,
  type Usual,
  type Preference,
} from "./db.ts";
