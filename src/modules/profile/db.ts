import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "../../db/client.ts";
import { InputError } from "../../lib/input.ts";
import { preferences, usuals } from "./schema.ts";
import { cleanRestaurantName, parseUsualItems, restaurantKey } from "./usual.ts";
import { MAX_PREFERENCES, parsePreference, type PreferenceKind } from "./preferences.ts";

export type Usual = typeof usuals.$inferSelect;
export type Preference = { id: string; kind: PreferenceKind; value: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listUsuals(userId: string): Promise<Usual[]> {
  return getDb().select().from(usuals).where(eq(usuals.userId, userId)).orderBy(asc(usuals.restaurantName));
}

/** This person's usual for a restaurant, matched loosely by name. */
export async function findUsual(userId: string, restaurantName: string | null | undefined): Promise<Usual | null> {
  const key = restaurantKey(restaurantName);
  if (!key) return null;
  const [row] = await getDb()
    .select()
    .from(usuals)
    .where(and(eq(usuals.userId, userId), eq(usuals.restaurantKey, key)))
    .limit(1);
  return row ?? null;
}

/** Save (or replace) the usual for a restaurant. */
export async function saveUsual(userId: string, restaurantNameInput: unknown, itemsInput: unknown): Promise<Usual> {
  const restaurantName = cleanRestaurantName(restaurantNameInput);
  const items = parseUsualItems(itemsInput);
  const key = restaurantKey(restaurantName)!;
  const [row] = await getDb()
    .insert(usuals)
    .values({ userId, restaurantKey: key, restaurantName, items })
    .onConflictDoUpdate({
      target: [usuals.userId, usuals.restaurantKey],
      set: { restaurantName, items, updatedAt: new Date() },
    })
    .returning();
  return row!;
}

export async function deleteUsual(userId: string, usualId: unknown): Promise<void> {
  if (typeof usualId !== "string" || !UUID.test(usualId)) return;
  await getDb().delete(usuals).where(and(eq(usuals.id, usualId), eq(usuals.userId, userId)));
}

export async function listPreferences(userId: string): Promise<Preference[]> {
  return getDb()
    .select({ id: preferences.id, kind: preferences.kind, value: preferences.value })
    .from(preferences)
    .where(eq(preferences.userId, userId))
    .orderBy(asc(preferences.createdAt));
}

/** Preferences for several people at once (the runner's board). */
export async function listPreferencesFor(userIds: string[]): Promise<Map<string, Preference[]>> {
  const out = new Map<string, Preference[]>();
  if (userIds.length === 0) return out;
  const rows = await getDb()
    .select({ id: preferences.id, userId: preferences.userId, kind: preferences.kind, value: preferences.value })
    .from(preferences)
    .where(inArray(preferences.userId, userIds))
    .orderBy(asc(preferences.createdAt));
  for (const { userId, ...p } of rows) out.set(userId, [...(out.get(userId) ?? []), p]);
  return out;
}

export async function addPreference(userId: string, kind: unknown, value: unknown): Promise<void> {
  const pref = parsePreference(kind, value);
  const existing = await listPreferences(userId);
  if (existing.length >= MAX_PREFERENCES) throw new InputError("value", `That's the limit of ${MAX_PREFERENCES} preferences.`);
  if (existing.some((p) => p.kind === pref.kind && p.value.toLowerCase() === pref.value.toLowerCase())) return;
  await getDb().insert(preferences).values({ userId, ...pref });
}

export async function removePreference(userId: string, preferenceId: unknown): Promise<void> {
  if (typeof preferenceId !== "string" || !UUID.test(preferenceId)) return;
  await getDb().delete(preferences).where(and(eq(preferences.id, preferenceId), eq(preferences.userId, userId)));
}
