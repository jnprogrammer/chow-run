"use client";

import { useState } from "react";
import type { RunView } from "@/modules/runs";
import { Avatar } from "@/modules/avatars";
import { extendCutoffAction, lockRunAction, markPickupAction } from "@/app/actions.ts";
import type { ViewItem } from "@/modules/runs";
import { RunnerMoney } from "./money/RunnerMoney.tsx";
import { UsualControls, type RunAccount } from "./UsualControls.tsx";
import { Appeals, MemberControls } from "./ConflictControls.tsx";
import { OrderEditor, ItemSummary } from "./OrderEditor.tsx";
import { ShareCard } from "./ShareCard.tsx";
import { CashierMode } from "./CashierMode.tsx";
import type { Limits } from "./RunScreen.tsx";

interface Props {
  view: RunView;
  started: boolean;
  extendByMin: number;
  limits: Limits;
  refresh: () => Promise<void>;
  account?: RunAccount | null;
}

/** The runner's live board (open) and counter checklist (locked). */
export function RunnerBoard({ view, started, extendByMin, limits, refresh, account = null }: Props) {
  const [confirmLock, setConfirmLock] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cashier, setCashier] = useState(false);
  const board = view.board!;
  const open = view.status === "open";
  const locked = view.status === "locked";
  const done = view.status === "picked_up" || view.status === "closed";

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

      {open ? <Appeals code={view.code} appeals={board.appeals} run={run} /> : null}

      {locked ? (
        <RunnerMoney view={view} refresh={refresh} part="cutoff" />
      ) : (
        <RunnerMoney view={view} refresh={refresh} />
      )}

      <section className="card" data-testid="consolidated">
        <div className="spread">
          <h2>{open ? "The order so far" : locked ? "At the counter" : "What you picked up"}</h2>
          {locked && board.groups.length > 0 ? (
            <button type="button" className="primary" onClick={() => setCashier(true)}>
              Read it to the cashier
            </button>
          ) : null}
        </div>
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
                      {!locked ? (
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
              {m.role === "crew" && (open || locked) ? (
                <MemberControls code={view.code} member={m} payAfterRun={view.money.payMode === "pay_after"} run={run} />
              ) : null}
              {m.preferences.length > 0 ? (
                <p className="small" style={{ margin: "4px 0 0 40px" }} data-testid="member-preferences">
                  {m.preferences.map((p, i) => (
                    <span key={i} className={p.kind === "allergy" ? "tag warn" : "tag"} style={{ marginRight: 4 }}>
                      {p.kind === "allergy" ? "Allergy" : p.kind === "avoid" ? "Avoid" : "Swap"}: {p.value}
                    </span>
                  ))}
                </p>
              ) : null}
              {m.items.length === 0 ? (
                <p className="muted small" style={{ margin: "4px 0 0 40px" }}>
                  No order yet
                </p>
              ) : (
                <ul className="variants" style={{ marginLeft: 40 }}>
                  {m.items.map((it) => (
                    <li key={it.id} data-testid="board-item">
                      <ItemSummary item={it} />
                      {locked ? (
                        <PickupControls item={it} onMark={(input) => run(() => markPickupAction(view.code, it.id, input))} />
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>

      {locked ? <RunnerMoney view={view} refresh={refresh} part="rest" /> : null}

      {done ? null : (
      <section className="card">
        <h2>Your order</h2>
        <OrderEditor code={view.code} items={view.myItems} editable={open} limits={limits} onChange={refresh} menu={view.menu} />
        <UsualControls view={view} account={account} refresh={refresh} />
      </section>
      )}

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

type PickupMark = { status: string; note?: string; price?: string };

/** At the counter: got it, swapped it, or they were out. The crew member sees the change before paying. */
function PickupControls({ item, onMark }: { item: ViewItem; onMark: (input: PickupMark) => Promise<void> }) {
  const [swapping, setSwapping] = useState(false);
  const status = item.pickupStatus ?? "pending";
  if (swapping) {
    return (
      <form
        className="stack"
        style={{ marginTop: 8 }}
        aria-label={`Swap ${item.itemName}`}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          await onMark({ status: "substituted", note: String(f.get("note") ?? ""), price: String(f.get("price") ?? "") });
          setSwapping(false);
        }}
      >
        <div className="fields-2">
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor={`note-${item.id}`}>Got instead</label>
            <input id={`note-${item.id}`} name="note" defaultValue={item.backupChoice ?? ""} maxLength={80} required />
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor={`subprice-${item.id}`}>
              Price each <span className="muted">(if different)</span>
            </label>
            <input id={`subprice-${item.id}`} name="price" inputMode="decimal" placeholder="4.29" />
          </div>
        </div>
        <div className="row">
          <button type="submit" className="primary">
            Save swap
          </button>
          <button type="button" className="link" onClick={() => setSwapping(false)}>
            Cancel
          </button>
        </div>
      </form>
    );
  }
  const choice = (value: string, label: string) => (
    <button
      type="button"
      className={status === value ? "chip on" : "chip"}
      aria-pressed={status === value}
      aria-label={`${label}: ${item.itemName}`}
      onClick={() => (value === "substituted" ? setSwapping(true) : onMark({ status: status === value ? "pending" : value }))}
    >
      {label}
    </button>
  );
  return (
    <div className="row" style={{ gap: 6, marginTop: 6 }}>
      {choice("got", "Got it")}
      {choice("substituted", "Swapped")}
      {choice("unavailable", "Out")}
    </div>
  );
}

