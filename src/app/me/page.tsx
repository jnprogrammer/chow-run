import Link from "next/link";
import { NEW_MEMBER_NAME, safeNextPath } from "@/modules/auth";
import { listMyHandles } from "@/modules/payments/server.ts";
import { listPreferences, listUsuals, PREFERENCE_LABELS } from "@/modules/usuals";
import { signOutAction } from "@/app/account-actions.ts";
import { requireUser } from "@/app/_lib/session.ts";
import { pushPublicKey } from "@/modules/notify";
import { AlertsButton } from "@/app/_lib/AlertsButton.tsx";
import { DeleteAccount, ProfileForm, MyHandles, Preferences, UsualsList } from "./MeForms.tsx";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your profile · Chow Run" };

export default async function MePage({ searchParams }: { searchParams: Promise<{ welcome?: string; next?: string }> }) {
  const { welcome, next } = await searchParams;
  const user = await requireUser("/me");
  const [handles, prefs, usuals] = await Promise.all([listMyHandles(user.id), listPreferences(user.id), listUsuals(user.id)]);
  const isNew = user.displayName === NEW_MEMBER_NAME;
  void welcome;

  return (
    <main>
      <p>
        <Link href="/">← Home</Link>
      </p>
      <h1>{isNew ? "Welcome to Chow Run" : "Your profile"}</h1>
      {isNew ? <p className="muted">What should the crew call you? A nickname is fine.</p> : null}

      <ProfileForm
        displayName={user.displayName === NEW_MEMBER_NAME ? "" : user.displayName}
        avatarSeed={user.avatarSeed}
        next={isNew && next ? safeNextPath(next) : ""}
      />

      {isNew ? null : (
        <>
          <p className="row">
            <Link href="/squads" className="button">
              Your squads
            </Link>
            <Link href="/me/history" className="button">
              Order history
            </Link>
          </p>

          {pushPublicKey() ? (
            <section className="card">
              <h2>Alerts</h2>
              <p className="muted small">Get a ping when someone in your squad starts a run, at the cutoff, and when food&apos;s here.</p>
              <AlertsButton publicKey={pushPublicKey()!} label="Turn on alerts on this device" />
            </section>
          ) : null}

          <MyHandles handles={handles.map((h) => ({ method: h.method, handle: h.handle }))} />

          <Preferences
            items={prefs.map((p) => ({ id: p.id, kind: p.kind, value: p.value, label: PREFERENCE_LABELS[p.kind] }))}
          />

          <UsualsList usuals={usuals.map((u) => ({ id: u.id, restaurantName: u.restaurantName, itemCount: u.items.length }))} />

          <form action={signOutAction}>
            <button type="submit">Sign out on this device</button>
          </form>

          <DeleteAccount />
        </>
      )}
    </main>
  );
}
