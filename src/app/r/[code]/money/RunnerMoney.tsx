"use client";

import { useState } from "react";
import type { MoneyRow, RunView } from "@/modules/runs";
import { Avatar } from "@/modules/avatars";
import { formatUsd } from "@/modules/payments";
import {
  closeRunAction,
  confirmPrepayAction,
  dropUnpaidAction,
  guestsPayFirstAction,
  nudgeAction,
  receiptAction,
  settleAction,
} from "@/app/actions.ts";
import { HandlesEditor } from "./HandlesEditor.tsx";
import { PayButtons } from "./PayButtons.tsx";

interface Props {
  view: RunView;
  refresh: () => Promise<void>;
  /** "cutoff": only the unpaid-at-cutoff decision (shown at the top once locked); "rest": everything else. */
  part?: "all" | "cutoff" | "rest";
}

type Result = { ok: boolean; error?: string };

/** The runner's side of the money. Only the runner sees this: tips and payment status are private. */
export function RunnerMoney({ view, refresh, part = "all" }: Props) {
  const money = view.money;
  const board = money.board;
  const [error, setError] = useState<string | null>(null);
  const [confirmDrop, setConfirmDrop] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  if (!board) return null;
  const status = view.status;

  async function act(fn: () => Promise<Result>) {
    setError(null);
    const result = await fn();
    if (!result.ok) setError(result.error ?? "Something went wrong.");
    await refresh();
  }

  const rowsWithOrders = board.rows.filter((r) => r.hasItems);

  const cutoffBanner = (
    <>
          {status === "locked" && board.unpaidOrders > 0 ? (
            <div className="notice card" data-testid="unpaid-at-cutoff">
              <p style={{ margin: "0 0 8px" }}>
                <strong>
                  {board.unpaidOrders} {board.unpaidOrders === 1 ? "order wasn't" : "orders weren't"} paid before the cutoff.
                </strong>{" "}
                Drop {board.unpaidOrders === 1 ? "it" : "them"}, or go anyway and settle up after pickup.
              </p>
              {confirmDrop ? (
                <div className="row">
                  <button
                    type="button"
                    className="primary"
                    onClick={() => {
                      setConfirmDrop(false);
                      void act(() => dropUnpaidAction(view.code));
                    }}
                  >
                    Yes, drop unpaid orders
                  </button>
                  <button type="button" className="link" onClick={() => setConfirmDrop(false)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmDrop(true)}>
                  Drop unpaid orders
                </button>
              )}
            </div>
          ) : null}
    </>
  );
  if (part === "cutoff") return cutoffBanner;

  return (
    <>
      {status !== "closed" ? (
        <HandlesEditor
          code={view.code}
          handles={money.runnerHandles}
          title="How you get paid"
          hint="Add Venmo, Cash App, PayPal or Zelle so the crew can pay you in a tap. Cash always works."
          onChange={refresh}
          startOpen={money.runnerHandles.length === 0 && status === "open"}
        />
      ) : null}

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      {part === "all" ? cutoffBanner : null}

      {money.receipt === null ? (
        <section className="card" data-testid="runner-payments">
          <div className="spread">
            <h2 style={{ margin: 0 }}>Payments</h2>
            <span className="muted small">{money.payMode === "pay_first" ? "Pay first" : "Pay after pickup"}</span>
          </div>
          {money.payMode === "pay_after" && (status === "open" || status === "locked") ? (
            <label className="check small" style={{ marginTop: 8 }}>
              <input
                type="checkbox"
                checked={view.board?.payFirstGuests ?? false}
                onChange={(e) => act(() => guestsPayFirstAction(view.code, e.target.checked))}
              />
              <span>Guests without an account pay first</span>
            </label>
          ) : null}
          {money.payMode === "pay_first" || board.unpaidOrders > 0 || rowsWithOrders.some((r) => r.payFirst) ? (
            <p className="muted small" style={{ marginTop: 6 }} data-testid="unpaid-count">
              {board.unpaidOrders === 0
                ? rowsWithOrders.length > 0
                  ? "Every order is paid or on its way."
                  : "No orders yet."
                : `${board.unpaidOrders} ${board.unpaidOrders === 1 ? "order" : "orders"} not paid yet · ${formatUsd(board.collectedCents)} in so far`}
            </p>
          ) : (
            <p className="muted small" style={{ marginTop: 6 }}>
              The crew pays after you enter the receipt.
            </p>
          )}
          <ul className="list">
            {rowsWithOrders.map((r) => (
              <li key={r.id} data-testid="pay-row">
                <div className="row">
                  <Avatar seed={r.avatarSeed} initials={r.initials} size={28} />
                  <strong>{r.displayName}</strong>
                  <span className="muted small">
                    {r.estimateCents === null ? "needs prices" : `${formatUsd(r.estimateCents)} est.`}
                    {r.tipCents ? ` · incl. ${formatUsd(r.tipCents)} tip` : ""}
                  </span>
                </div>
                <span className="row" style={{ gap: 8, margin: "6px 0 0 40px" }}>
                  {r.payFirst ? <PrepayControls row={r} onConfirm={(cash) => act(() => confirmPrepayAction(view.code, r.id, cash))} /> : <span className="muted small">Pays after</span>}
                  {r.owesNow ? <NudgeButton row={r} onNudge={() => act(() => nudgeAction(view.code, r.id))} /> : null}
                </span>
              </li>
            ))}
          </ul>

        </section>
      ) : null}

      {status === "locked" || status === "picked_up" ? (
        <ReceiptForm
          code={view.code}
          receipt={money.receipt}
          onSaved={refresh}
          setError={setError}
        />
      ) : null}

      {money.receipt !== null ? (
        <section className="card" data-testid="settle-up">
          <h2>Settle up</h2>
          <p className="muted small">
            Receipt {formatUsd(money.receipt.totalCents)}, split by what each person got.
            {board.runnerShareCents !== null ? ` Your own share: ${formatUsd(board.runnerShareCents)}.` : ""}
          </p>
          <ul className="list">
            {rowsWithOrders.map((r) => (
              <li key={r.id} data-testid="settle-row">
                <div className="spread">
                  <span className="row">
                    <Avatar seed={r.avatarSeed} initials={r.initials} size={28} />
                    <strong>{r.displayName}</strong>
                  </span>
                  <span className="row" style={{ gap: 6 }}>
                    <SettleBadge row={r} />
                    {status === "picked_up" && r.owesNow ? <NudgeButton row={r} onNudge={() => act(() => nudgeAction(view.code, r.id))} /> : null}
                  </span>
                </div>
                <p className="muted small" style={{ margin: "4px 0 0 40px" }}>
                  Share {formatUsd(r.shareCents ?? 0)} + tip {formatUsd(r.tipCents)} · sent {formatUsd(r.paidCents)}
                </p>
                {status === "picked_up" ? (
                  <div style={{ margin: "8px 0 0 40px" }}>
                    <SettleControls row={r} code={view.code} act={act} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>

          {status === "picked_up" ? (
            board.allSettled ? (
              <button type="button" className="primary big" onClick={() => act(() => closeRunAction(view.code))}>
                Everyone&apos;s square · close the run
              </button>
            ) : confirmClose ? (
              <div className="row">
                <button type="button" className="primary" onClick={() => act(() => closeRunAction(view.code))}>
                  Close it anyway
                </button>
                <button type="button" className="link" onClick={() => setConfirmClose(false)}>
                  Cancel
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmClose(true)}>
                Close the run
              </button>
            )
          ) : (
            <p className="ok">This run is closed.</p>
          )}
        </section>
      ) : null}
    </>
  );
}

/** A friendly, private reminder. At most one a day; only the runner and that person ever see it. */
function NudgeButton({ row, onNudge }: { row: MoneyRow; onNudge: () => Promise<void> }) {
  const recent = row.nudgedAt !== null && Date.now() - new Date(row.nudgedAt).getTime() < 24 * 60 * 60_000;
  return recent ? (
    <span className="muted small">Reminded</span>
  ) : (
    <button type="button" className="link small" onClick={onNudge} aria-label={`Nudge ${row.displayName}`}>
      Nudge
    </button>
  );
}

function PrepayControls({ row, onConfirm }: { row: MoneyRow; onConfirm: (cash: boolean) => Promise<void> }) {
  if (row.prepayStatus === "confirmed") {
    return <span className="tag ok">Paid ✓</span>;
  }
  if (row.prepayStatus === "sent") {
    return (
      <span className="row" style={{ gap: 6 }}>
        <span className="tag">Sent {formatUsd(row.paidCents)}</span>
        <button type="button" className="primary" onClick={() => onConfirm(false)} aria-label={`Got it from ${row.displayName}`}>
          Got it
        </button>
      </span>
    );
  }
  return (
    <span className="row" style={{ gap: 6 }}>
      <span className="tag warn">Not paid</span>
      {row.estimateCents !== null ? (
        <button type="button" className="link" onClick={() => onConfirm(true)} aria-label={`Paid cash: ${row.displayName}`}>
          Paid cash
        </button>
      ) : null}
    </span>
  );
}

function SettleBadge({ row }: { row: MoneyRow }) {
  const s = row.settlement;
  if (!s || s.kind === "even") return <span className="tag ok">Square ✓</span>;
  if (row.settlementStatus === "settled") return <span className="tag ok">Square ✓</span>;
  if (row.settlementStatus === "waived") return <span className="tag ok">Waived</span>;
  if (s.kind === "top_up") return <span className="tag warn">Owes you {formatUsd(s.cents)}</span>;
  return <span className="tag warn">You owe {formatUsd(s.cents)}</span>;
}

function SettleControls({ row, code, act }: { row: MoneyRow; code: string; act: (fn: () => Promise<Result>) => Promise<void> }) {
  const s = row.settlement;
  if (!s || s.kind === "even" || row.settlementStatus === "settled" || row.settlementStatus === "waived") return null;
  if (s.kind === "top_up") {
    return (
      <div className="row">
        {row.settlementStatus === "sent" ? <span className="small">They say it&apos;s sent.</span> : null}
        <button type="button" className="primary" onClick={() => act(() => settleAction(code, "topup_received", { memberId: row.id }))}>
          Got it
        </button>
        <button type="button" className="link" onClick={() => act(() => settleAction(code, "topup_waived", { memberId: row.id }))}>
          Don&apos;t worry about it
        </button>
      </div>
    );
  }
  if (row.settlementStatus === "sent") return <span className="small muted">Refund sent · waiting for them to confirm.</span>;
  return (
    <PayButtons
      amountCents={s.cents}
      options={row.refundOptions}
      sentLabel="Refund sent"
      onSent={(method) => act(() => settleAction(code, "refund_sent", { memberId: row.id, method }))}
    />
  );
}

function ReceiptForm({
  code,
  receipt,
  onSaved,
  setError,
}: {
  code: string;
  receipt: RunView["money"]["receipt"];
  onSaved: () => Promise<void>;
  setError: (e: string | null) => void;
}) {
  const [editing, setEditing] = useState(receipt === null);
  const [pending, setPending] = useState(false);
  const dollars = (c: number | undefined) => (c ? (c / 100).toFixed(2) : "");

  if (!editing && receipt) {
    return (
      <section className="card" data-testid="receipt">
        <div className="spread">
          <h2 style={{ margin: 0 }}>Receipt</h2>
          <button type="button" className="link" onClick={() => setEditing(true)}>
            Fix it
          </button>
        </div>
        <p className="muted small" style={{ margin: "6px 0 0" }}>
          Subtotal {formatUsd(receipt.subtotalCents)} · tax {formatUsd(receipt.taxCents)}
          {receipt.restaurantTipCents ? ` · restaurant tip ${formatUsd(receipt.restaurantTipCents)}` : ""} · total{" "}
          {formatUsd(receipt.totalCents)}
        </p>
      </section>
    );
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    const result = await receiptAction(code, {
      subtotal: String(f.get("subtotal") ?? ""),
      tax: String(f.get("tax") ?? ""),
      tip: String(f.get("tip") ?? ""),
    });
    setPending(false);
    if (!result.ok) setError(result.error);
    else setEditing(false);
    await onSaved();
  }

  return (
    <form className="card" onSubmit={submit} aria-label="Enter the receipt">
      <h2>{receipt ? "Fix the receipt" : "Picked up? Enter the receipt"}</h2>
      <div className="fields-2">
        <div className="field">
          <label htmlFor="subtotal">Subtotal</label>
          <input id="subtotal" name="subtotal" inputMode="decimal" defaultValue={dollars(receipt?.subtotalCents)} placeholder="0.00" required />
        </div>
        <div className="field">
          <label htmlFor="tax">Tax</label>
          <input id="tax" name="tax" inputMode="decimal" defaultValue={dollars(receipt?.taxCents)} placeholder="0.00" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="tip">
          Restaurant tip <span className="muted">(delivery or sit-down; usually none)</span>
        </label>
        <input id="tip" name="tip" inputMode="decimal" defaultValue={dollars(receipt?.restaurantTipCents)} placeholder="0.00" />
      </div>
      <button type="submit" className="primary" disabled={pending}>
        {receipt ? "Save" : "Work out who owes what"}
      </button>
    </form>
  );
}
