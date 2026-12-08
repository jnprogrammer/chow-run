import Link from "next/link";
import { listMyRuns, listSquadRuns } from "@/modules/runs";
import { NEW_MEMBER_NAME } from "@/modules/auth";
import { listMySquads } from "@/modules/squads";
import { allRunTokens, currentUser } from "./_lib/session.ts";

// Home: start or join a run, then your active runs. Roles belong to runs, not people:
// you can be running one run and on the crew of another.
export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ join?: string; deleted?: string }> }) {
  const { join, deleted } = await searchParams;
  const myRuns = await listMyRuns(await allRunTokens());
  const user = await currentUser();
  const squads = user ? await listMySquads(user.id) : [];
  const squadRuns = user ? await listSquadRuns(user.id) : [];
  // Squad runs this device isn't on yet.
  const newSquadRuns = squadRuns.filter((r) => !myRuns.some((m) => m.code === r.code));

  return (
    <main>
      <div className="spread">
        <h1>Chow Run</h1>
        {user ? (
          <Link href="/me" className="small" data-testid="account-link">
            {user.displayName === NEW_MEMBER_NAME ? "Profile" : user.displayName}
          </Link>
        ) : (
          <Link href="/signin" className="small">
            Sign in
          </Link>
        )}
      </div>
      <p className="muted">Get the crew&apos;s order right.</p>
      {deleted && !user ? (
        <p className="ok" role="status">
          Your account is deleted.
        </p>
      ) : null}

      <div className="stack">
        <Link href="/new" className="button primary big">
          Start a run
        </Link>

        <form action="/join" method="get" className="card">
          <label htmlFor="code">Join a run</label>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <input
              id="code"
              name="code"
              placeholder="Code, e.g. K7QF3M"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={20}
              required
            />
            <button type="submit">Join</button>
          </div>
          {join === "empty" ? <p className="error small" style={{ marginTop: 8 }}>Type the code from the group chat.</p> : null}
        </form>
      </div>

      {newSquadRuns.length > 0 ? (
        <section>
          <h2 style={{ marginTop: 24 }}>Squad runs taking orders</h2>
          <ul className="list card" data-testid="squad-run-list">
            {newSquadRuns.map((run) => (
              <li key={run.code}>
                <Link href={`/r/${run.code}`} className="spread" style={{ textDecoration: "none", color: "inherit" }}>
                  <span>
                    <strong>{run.title}</strong>
                    <br />
                    <span className="muted small">{squads.find((s) => s.id === run.squadId)?.name ?? "Your squad"}</span>
                  </span>
                  <span className="tag">{run.status === "open" ? "Join" : "Locked"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 style={{ marginTop: 24 }}>Your active runs</h2>
        {myRuns.length === 0 ? (
          <p className="muted">No runs on this device yet.</p>
        ) : (
          <ul className="list card">
            {myRuns.map((run) => (
              <li key={run.code}>
                <Link href={`/r/${run.code}`} className="spread" style={{ textDecoration: "none", color: "inherit" }}>
                  <span>
                    <strong>{run.title}</strong>
                    <br />
                    <span className="muted small">
                      {run.status === "open" ? "Taking orders" : run.status === "locked" ? "Locked" : "Picked up · settling up"}
                    </span>
                  </span>
                  <span className={run.role === "runner" ? "tag solid" : "tag"}>{run.role === "runner" ? "Running" : "Crew"}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      {user ? (
        <p style={{ marginTop: 24 }}>
          <Link href="/squads">{squads.length ? `Your squads (${squads.length})` : "Start or join a squad"}</Link>
        </p>
      ) : null}
    </main>
  );
}
