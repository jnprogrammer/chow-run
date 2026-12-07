import Link from "next/link";
import { listHistory, RUN_RETENTION_DAYS } from "@/modules/runs";
import { requireUser } from "@/app/_lib/session.ts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Order history · Chow Run" };

export default async function HistoryPage() {
  const user = await requireUser("/me/history");
  const history = await listHistory(user.id);
  return (
    <main>
      <p>
        <Link href="/me">← Profile</Link>
      </p>
      <h1>Order history</h1>
      <p className="muted small">Your runs from the last {RUN_RETENTION_DAYS} days. Older run details are deleted on purpose.</p>
      {history.length === 0 ? (
        <p className="muted">Nothing yet. Runs you join while signed in show up here.</p>
      ) : (
        <ul className="list card" data-testid="history">
          {history.map((h, i) => (
            <li key={`${h.title}-${i}`}>
              <div className="spread">
                <strong>{h.title}</strong>
                <span className={h.role === "runner" ? "tag solid" : "tag"}>{h.role === "runner" ? "Ran it" : "Crew"}</span>
              </div>
              {h.items.length === 0 ? (
                <p className="muted small" style={{ margin: 0 }}>
                  No items
                </p>
              ) : (
                <ul className="variants">
                  {h.items.map((it, j) => (
                    <li key={j} className="small">
                      {it.qty}× {it.itemName}
                      {it.options ? ` (${it.options})` : ""}
                      {it.pickupStatus === "unavailable" ? <span className="muted"> · they were out</span> : null}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
