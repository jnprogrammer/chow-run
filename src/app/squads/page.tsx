import Link from "next/link";
import { listMySquads } from "@/modules/squads";
import { requireUser } from "@/app/_lib/session.ts";
import { CreateSquadForm } from "./SquadForms.tsx";

export const dynamic = "force-dynamic";
export const metadata = { title: "Squads · Chow Run" };

export default async function SquadsPage() {
  const user = await requireUser("/squads");
  const squads = await listMySquads(user.id);
  return (
    <main>
      <p>
        <Link href="/">← Home</Link>
      </p>
      <h1>Your squads</h1>
      <p className="muted">A squad is a standing group that does runs together. Anyone in it can start a run for it.</p>
      {squads.length === 0 ? null : (
        <ul className="list card" data-testid="squads">
          {squads.map((s) => (
            <li key={s.id}>
              <Link href={`/squads/${s.id}`} className="spread" style={{ textDecoration: "none", color: "inherit" }}>
                <strong>{s.name}</strong>
                <span className="muted small">
                  {s.memberCount} {s.memberCount === 1 ? "member" : "members"}
                  {s.role === "admin" ? " · admin" : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <CreateSquadForm />
    </main>
  );
}
