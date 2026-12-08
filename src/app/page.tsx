import Link from "next/link";
import { listMyRuns } from "@/modules/runs";
import { allRunTokens, currentUser } from "./_lib/session.ts";
import { TopBar } from "./_lib/TopBar.tsx";

// Home: start or join a run, then your active runs. Roles belong to runs, not people:
// you can be running one run and on the crew of another.
export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ join?: string; deleted?: string }> }) {
  const { join, deleted } = await searchParams;
  const user = await currentUser();
  const myRuns = await listMyRuns(await allRunTokens(), user);

  return (
    <main>
      <TopBar user={user} next="/" />
      <h1>Chow Run</h1>
      <p className="muted">Get the crew&apos;s order right.</p>
      {deleted ? <p className="card" role="status">Your account has been deleted.</p> : null}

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
                    <span className="muted small">{run.status === "open" ? "Taking orders" : "Locked"}</span>
                  </span>
                  <span className={run.role === "runner" ? "tag solid" : "tag"}>{run.role === "runner" ? "Running" : "Crew"}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
