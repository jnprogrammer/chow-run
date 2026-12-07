import Link from "next/link";
import { redirect } from "next/navigation";
import { getSquad, squadForInvite } from "@/modules/squads";
import { currentUser } from "@/app/_lib/session.ts";
import { JoinSquadForm } from "@/app/squads/SquadForms.tsx";

export const dynamic = "force-dynamic";
export const metadata = { title: "Squad invite · Chow Run", robots: { index: false } };

/** Squad invite links: /s/ABCD2345. Joining a squad needs an account; joining a run never does. */
export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const squad = await squadForInvite(code);
  if (!squad) {
    return (
      <main>
        <h1>That invite doesn&apos;t work</h1>
        <p className="muted">It may have been replaced with a new link. Ask the squad for the latest one.</p>
        <Link href="/" className="button">
          Home
        </Link>
      </main>
    );
  }
  const user = await currentUser();
  if (user && (await getSquad(squad.id, user.id))) redirect(`/squads/${squad.id}`);

  return (
    <main>
      <h1>Join {squad.name}</h1>
      {user ? (
        <JoinSquadForm code={code} name={squad.name} />
      ) : (
        <section className="card">
          <p>Sign in to join this squad. You&apos;ll come straight back here.</p>
          <Link href={`/signin?next=${encodeURIComponent(`/s/${code}`)}`} className="button primary big">
            Sign in to join
          </Link>
        </section>
      )}
    </main>
  );
}
