import Link from "next/link";
import { notFound } from "next/navigation";
import { env } from "@/config/env.ts";
import { Avatar, initials } from "@/modules/avatars";
import { listSquadRuns } from "@/modules/runs";
import { getSquad } from "@/modules/squads";
import { requireUser } from "@/app/_lib/session.ts";
import { InviteCard, LeaveSquadButton, RemoveMemberButton } from "../SquadForms.tsx";

export const dynamic = "force-dynamic";
export const metadata = { title: "Squad · Chow Run", robots: { index: false } };

export default async function SquadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/squads/${id}`);
  const detail = await getSquad(id, user.id);
  if (!detail) notFound();
  const { squad, myRole, members } = detail;
  const runs = (await listSquadRuns(user.id)).filter((r) => r.squadId === squad.id);
  const inviteUrl = new URL(`/s/${squad.inviteCode}`, env.APP_URL).toString();

  return (
    <main>
      <p>
        <Link href="/squads">← Squads</Link>
      </p>
      <h1 data-testid="squad-name">{squad.name}</h1>

      <Link href={`/new?squad=${squad.id}`} className="button primary big">
        Start a run for {squad.name}
      </Link>

      <section className="card" data-testid="squad-runs">
        <h2>Runs taking orders</h2>
        {runs.length === 0 ? (
          <p className="muted small">None right now.</p>
        ) : (
          <ul className="list">
            {runs.map((r) => (
              <li key={r.code}>
                <Link href={`/r/${r.code}`}>{r.title}</Link>{" "}
                <span className="muted small">· {r.status === "open" ? "taking orders" : "locked"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <InviteCard url={inviteUrl} isAdmin={myRole === "admin"} squadId={squad.id} />

      <section className="card">
        <h2>Members</h2>
        <ul className="list" data-testid="squad-members">
          {members.map((m) => (
            <li key={m.userId} className="spread">
              <span className="row">
                <Avatar seed={m.avatarSeed} initials={initials(m.displayName)} size={28} />
                <strong>{m.displayName}</strong>
                {m.role === "admin" ? <span className="tag">Admin</span> : null}
              </span>
              {myRole === "admin" && m.userId !== user.id ? (
                <RemoveMemberButton squadId={squad.id} userId={m.userId} name={m.displayName} />
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <LeaveSquadButton squadId={squad.id} />
    </main>
  );
}
