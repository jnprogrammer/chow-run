import Link from "next/link";
import { redirect } from "next/navigation";
import { listPreferences, listUsuals, PREFERENCE_KINDS, PREFERENCE_LABELS, PREFERENCE_MAX, RESTAURANT_NAME_MAX } from "@/modules/profile";
import { safeNextPath } from "@/modules/auth";
import { NAME_MAX } from "@/modules/crew";
import { ITEM_MAX, NOTES_MAX, QTY_MAX } from "@/modules/orders";
import { currentUser } from "../_lib/session.ts";
import { ProfileForm, UsualsSection, PreferencesSection, AccountActions } from "./AccountForms.tsx";

export const metadata = { title: "Your account · Chow Run" };
export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ welcome?: string; next?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/signin?next=/account");
  const { welcome, next } = await searchParams;
  const after = safeNextPath(next);
  const [usuals, preferences] = await Promise.all([listUsuals(user.id), listPreferences(user.id)]);

  return (
    <main>
      <p>
        <Link href="/">← Home</Link>
      </p>
      <h1>{welcome ? "Welcome to Chow Run" : "Your account"}</h1>
      <p className="muted">Signed in as {user.email}</p>

      <ProfileForm
        displayName={user.displayName}
        avatarSeed={user.avatarSeed}
        nameMax={NAME_MAX}
        welcome={Boolean(welcome)}
        after={after}
      />

      <UsualsSection
        usuals={usuals.map((u) => ({ id: u.id, restaurantName: u.restaurantName, items: u.items }))}
        limits={{ restaurant: RESTAURANT_NAME_MAX, item: ITEM_MAX, notes: NOTES_MAX, qty: QTY_MAX }}
      />

      <PreferencesSection
        preferences={preferences}
        kinds={PREFERENCE_KINDS.map((k) => ({ kind: k, label: PREFERENCE_LABELS[k] }))}
        valueMax={PREFERENCE_MAX}
      />

      <AccountActions />
    </main>
  );
}
