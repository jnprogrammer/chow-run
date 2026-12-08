"use client";

import { useState } from "react";
import type { RunView } from "@/modules/runs";
import { Avatar } from "@/modules/avatars";
import { extendCutoffAction, lockRunAction } from "@/app/actions.ts";
import { ItemSummary } from "./OrderEditor.tsx";
import { MyOrder } from "./MyOrder.tsx";
import { ShareCard } from "./ShareCard.tsx";
import { CashierMode } from "./CashierMode.tsx";
import type { Limits } from "./RunScreen.tsx";

interface Props {
  view: RunView;
  started: boolean;
  extendByMin: number;
  limits: Limits;
  refresh: () => Promise<void>;
}

/** The runner's live board (open) and counter checklist (locked). */
export function RunnerBoard({ view, started, extendByMin, limits, refresh }: Props) {
  const [confirmLock, setConfirmLock] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cashier, setCashier] = useState(false);
  const board = view.board!;
  const open = view.status === "open";
  // Allergies go at the top of the counter list, where they can't be missed.
  const allergies = board.members.flatMap((m) =>
    m.preferences.filter((p) => p.startsWith("Allergy:")).map((p) => `${m.displayName}: ${p.slice("Allergy:".length).trim()}`),
  );

  async function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    const result = await action();
    if (!result.ok) setError(result.error ?? "Something went wrong.");
    await refresh();
  }

  return (
    <>
      {open ? <ShareCard code={view.code} title={view.title} startOpen={started} /> : null}

      {open ? (
        <div className="row" style={{ margin: "16px 0" }}>
          <button type="button" onClick={() => run(() => extendCutoffAction(view.code))}>
            +{extendByMin} min
          </button>
          {confirmLock ? (
            <>
              <button type="button" className="primary" onClick={() => run(() => lockRunAction(view.code))}>
                Yes, lock it
              </button>
              <button type="button" className="link" onClick={() => setConfirmLock(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="primary" onClick={() => setConfirmLock(true)}>
              Lock now
            </button>
          )}
        </div>
      ) : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      <section className="card" data-testid="consolidated">
        <div className="spread">
          <h2>{open ? "The order so far" : "At the counter"}</h2>
          {!open && board.groups.length > 0 ? (
            <button type="button" className="primary" onClick={() => setCashier(true)}>
              Read it to the cashier
            </button>
          ) : null}
        </div>
        {allergies.length > 0 ? (
          <p className="error" style={{ margin: "8px 0" }} data-testid="allergies">
            Allergies: {allergies.join(" · ")}
          </p>
        ) : null}
        {board.groups.length === 0 ? (
          <p className="muted">No orders yet. They&apos;ll appear here as the crew adds them.</p>
        ) : (
          <ul className="list">
            {board.groups.map((g) => (
              <li key={g.key} data-testid="group">
                <strong data-testid="group-label">{g.label}</strong>
                <ul className="variants">
                  {g.variants.map((v) => (
                    <li key={v.label + (v.backupChoice ?? "")}>
                      {open ? (
                        <VariantText qty={v.qty} notes={v.notes} backup={v.backupChoice} who={v.who} />
                      ) : (
                        <label className="check">
                          <input type="checkbox" />
                          <span className="what">
                            <VariantText qty={v.qty} notes={v.notes} backup={v.backupChoice} who={v.who} />
                          </span>
                        </label>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>By crew member</h2>
        <ul className="list" data-testid="breakdown">
          {board.members.map((m) => (
            <li key={m.id} data-testid="member">
              <div className="row">
                <Avatar seed={m.avatarSeed} initials={m.initials} size={32} />
                <strong>{m.displayName}</strong>
                {m.role === "runner" ? <span className="tag">Runner</span> : null}
              </div>
              {m.preferences.length > 0 ? (
                <p className="small" style={{ margin: "4px 0 0 40px", fontWeight: 600 }} data-testid="member-preferences">
                  {m.preferences.join(" · ")}
                </p>
              ) : null}
              {m.items.length === 0 ? (
                <p className="muted small" style={{ margin: "4px 0 0 40px" }}>
                  No order yet
                </p>
              ) : (
                <ul className="variants" style={{ marginLeft: 40 }}>
                  {m.items.map((it) => (
                    <li key={it.id}>
                      <ItemSummary item={it} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>

      <MyOrder view={view} limits={limits} refresh={refresh} />

      {cashier ? <CashierMode groups={board.groups} onClose={() => setCashier(false)} /> : null}
    </>
  );
}

function VariantText({ qty, notes, backup, who }: { qty: number; notes: string | null; backup: string | null; who: string[] }) {
  return (
    <span>
      {qty}× {notes ?? "as is"}
      {backup ? <span className="muted"> · if none: {backup}</span> : null}
      <span className="muted small"> · {who.join(", ")}</span>
    </span>
  );
}
