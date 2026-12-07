"use client";

import { useState } from "react";
import type { RunStatus, RunView } from "@/modules/runs";
import { formatUsd, RUNNER_TIP_PRESETS_CENTS } from "@/modules/payments";
import { prepaySentAction, setTipAction, settleAction } from "@/app/actions.ts";
import { PayButtons } from "./PayButtons.tsx";
import { HandlesEditor } from "./HandlesEditor.tsx";

interface Props {
  view: RunView;
  refresh: () => Promise<void>;
}

/** The crew member's money: estimate, runner tip, paying up front, and settling up after pickup. */
export function CrewMoney({ view, refresh }: Props) {
  const money = view.money;
  const mine = money.mine;
  const [error, setError] = useState<string | null>(null);
  if (!mine) return null;
  const status: RunStatus = view.status;
  const beforeReceipt = mine.settlement === null;

  async function act(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    const result = await fn();
    if (!result.ok) setError(result.error ?? "Something went wrong.");
    await refresh();
  }

  const nudged = mine.nudgedAt !== null && (mine.payNowCents ?? 0) > 0;
  const nudgeBanner = nudged ? (
    <p className="notice" data-testid="nudge">
      <strong>Reminder from the runner:</strong> {mine.payNowReason === "top_up" ? "your top-up" : "your order"} for {view.title} is{" "}
      {formatUsd(mine.payNowCents ?? 0)}.
    </p>
  ) : null;

  const errorLine = error ? (
    <p className="error" role="alert">
      {error}
    </p>
  ) : null;

  if (beforeReceipt) {
    const canTip = status === "open" || status === "locked";
    return (
      <section className="card" data-testid="crew-money">
        <h2>Pay the runner</h2>
        {nudgeBanner}
        {view.myItems.length === 0 ? (
          <p className="muted">Add your order first.</p>
        ) : (
          <>
            <dl className="totals">
              <dt>Your items</dt>
              <dd>{mine.missingPrices ? "add prices" : formatUsd(mine.itemsCents)}</dd>
              {mine.payFirst ? (
                <>
                  <dt>Estimated tax ({money.estTaxPercent}%)</dt>
                  <dd>{mine.estimateCents === null ? "–" : formatUsd(mine.estimateCents - mine.itemsCents - mine.tipCents)}</dd>
                </>
              ) : null}
              <dt>Runner tip</dt>
              <dd>{formatUsd(mine.tipCents)}</dd>
              {mine.payFirst ? (
                <>
                  <dt>
                    <strong>Estimated total</strong>
                  </dt>
                  <dd data-testid="estimate">
                    <strong>{mine.estimateCents === null ? "–" : formatUsd(mine.estimateCents)}</strong>
                  </dd>
                </>
              ) : null}
            </dl>
            {mine.missingPrices ? (
              <p className="muted small">Add a price to each item (from the menu board) to see your total.</p>
            ) : null}
          </>
        )}

        {canTip && view.myItems.length > 0 ? <TipPicker tipCents={mine.tipCents} onPick={(tip) => act(() => setTipAction(view.code, tip))} /> : null}

        {!mine.payFirst ? (
          <p className="muted small">On this run, you pay after pickup, once the runner enters the receipt.</p>
        ) : mine.prepayStatus === "confirmed" ? (
          <p className="ok" data-testid="prepay-status">
            Paid {formatUsd(mine.paidCents)} ✓ The runner got it.
          </p>
        ) : mine.prepayStatus === "sent" ? (
          <p data-testid="prepay-status">
            Sent {formatUsd(mine.paidCents)} · waiting for the runner to confirm.
            {mine.estimateCents !== null && mine.estimateCents !== mine.paidCents ? (
              <span className="muted small"> Your order changed since; the difference is settled after pickup.</span>
            ) : null}
          </p>
        ) : mine.payNowCents ? (
          <>
            {money.runnerHandles.length === 0 ? (
              <p className="muted small">The runner hasn&apos;t added Venmo, Cash App, PayPal or Zelle yet. Cash works.</p>
            ) : null}
            <PayButtons amountCents={mine.payNowCents} options={mine.payOptions} onSent={(method) => act(() => prepaySentAction(view.code, method))} />
            <p className="muted small">Pay before the cutoff so the runner knows your order is covered. Anything off gets evened out after pickup.</p>
          </>
        ) : null}
        {errorLine}
      </section>
    );
  }

  // After the receipt.
  const s = mine.settlement!;
  const changed = view.myItems.filter((i) => i.pickupStatus === "substituted" || i.pickupStatus === "unavailable");
  return (
    <section className="card" data-testid="crew-money">
      <h2>Settle up</h2>
      {nudgeBanner}
      {changed.length > 0 ? (
        <div className="notice" data-testid="pickup-changes">
          <strong>Heads-up from the counter:</strong>
          <ul>
            {changed.map((i) => (
              <li key={i.id}>
                {i.itemName}: {i.pickupStatus === "unavailable" ? "they were out, so it's off your bill" : `swapped for ${i.substituteNote ?? "something else"}`}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <dl className="totals">
        <dt>Your share of the receipt</dt>
        <dd>{formatUsd(mine.shareCents ?? 0)}</dd>
        <dt>Runner tip</dt>
        <dd>{formatUsd(mine.tipCents)}</dd>
        <dt>Already sent</dt>
        <dd>{formatUsd(mine.paidCents)}</dd>
      </dl>

      {s.kind === "even" ? (
        <p className="ok" data-testid="settle-status">
          All square ✓
        </p>
      ) : s.kind === "top_up" ? (
        mine.settlementStatus === "open" && mine.payNowCents ? (
          <>
            <p data-testid="settle-status">
              You owe the runner <strong>{formatUsd(s.cents)}</strong>.
            </p>
            <PayButtons amountCents={s.cents} options={mine.payOptions} onSent={(method) => act(() => settleAction(view.code, "topup_sent", { method }))} />
          </>
        ) : (
          <p className={mine.settlementStatus === "sent" ? "" : "ok"} data-testid="settle-status">
            {mine.settlementStatus === "sent"
              ? `Sent ${formatUsd(s.cents)} · waiting for the runner to confirm.`
              : mine.settlementStatus === "waived"
                ? "The runner said not to worry about it ✓"
                : "All square ✓"}
          </p>
        )
      ) : (
        <>
          <p data-testid="settle-status">
            The runner owes you <strong>{formatUsd(s.cents)}</strong>
            {mine.settlementStatus === "sent" ? " and says it's sent." : mine.settlementStatus === "waived" ? ". You told them to keep it ✓" : mine.settlementStatus === "settled" ? ". Received ✓" : "."}
          </p>
          {mine.settlementStatus === "open" || mine.settlementStatus === "sent" ? (
            <div className="row">
              <button type="button" className="primary" onClick={() => act(() => settleAction(view.code, "refund_received"))}>
                Got it
              </button>
              <button type="button" onClick={() => act(() => settleAction(view.code, "refund_kept"))}>
                Keep it
              </button>
            </div>
          ) : null}
        </>
      )}
      {errorLine}
      {s.kind === "refund" && mine.settlementStatus === "open" ? (
        <HandlesEditor
          code={view.code}
          handles={mine.myHandles}
          title="Where should your refund go?"
          hint="Add a handle so the runner can send it, or they'll hand it back in cash."
          onChange={refresh}
        />
      ) : null}
    </section>
  );
}

function TipPicker({ tipCents, onPick }: { tipCents: number; onPick: (tip: string) => Promise<void> }) {
  const [custom, setCustom] = useState("");
  const presets = [0, ...RUNNER_TIP_PRESETS_CENTS];
  const isPreset = presets.includes(tipCents);
  return (
    <fieldset className="field" style={{ border: 0, padding: 0, margin: "8px 0 14px" }}>
      <legend style={{ fontWeight: 600, marginBottom: 6 }}>
        Thanks for running <span className="muted">(optional, only the runner sees it)</span>
      </legend>
      <div className="picks">
        {presets.map((c) => (
          <label key={c}>
            <input type="radio" name="tip" checked={tipCents === c} onChange={() => onPick((c / 100).toFixed(2))} />
            {c === 0 ? "No tip" : formatUsd(c).replace(".00", "")}
          </label>
        ))}
      </div>
      <form
        className="row"
        style={{ marginTop: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          void onPick(custom);
        }}
      >
        <input
          aria-label="Custom tip"
          inputMode="decimal"
          placeholder={!isPreset ? formatUsd(tipCents) : "Other amount"}
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          style={{ maxWidth: 140 }}
        />
        <button type="submit">Set tip</button>
      </form>
    </fieldset>
  );
}
