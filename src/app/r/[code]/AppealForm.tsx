"use client";

import { useState } from "react";
import type { RunView } from "@/modules/runs";
import { formatUsd, RUNNER_TIP_PRESETS_CENTS } from "@/modules/payments";
import { appealAction } from "@/app/actions.ts";
import { ItemSummary } from "./OrderEditor.tsx";

/**
 * Someone the runner declined gets one chance on this run: offer to pay up front, add an
 * optional pre-tip and a short note. Nothing is paid unless the runner accepts. Dignified:
 * no mention of payment history, and the crew isn't told.
 */
export function DeclinedView({ view, refresh }: { view: RunView; refresh: () => Promise<void> }) {
  const [tip, setTip] = useState(0);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const appeal = view.appeal;
  const open = view.status === "open";

  return (
    <section className="card" data-testid="viewer-notice">
      <p>The runner isn&apos;t taking your order on this run.</p>
      {appeal?.status === "pending" ? (
        <p className="muted" data-testid="appeal-status">
          Appeal sent. If the runner accepts, you&apos;ll pay up front before they head out.
        </p>
      ) : appeal?.status === "none" && open ? (
        <form
          aria-label="Appeal"
          onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            setError(null);
            const result = await appealAction(view.code, { note, tip: (tip / 100).toFixed(2) });
            setPending(false);
            if (!result.ok) setError(result.error);
            await refresh();
          }}
        >
          <h2>Make your case</h2>
          <p className="muted small">
            One chance on this run: offer to pay your whole order up front
            {appeal.estimateCents !== null ? ` (about ${formatUsd(appeal.estimateCents)})` : ""}, plus an optional tip for the runner&apos;s
            trouble.
          </p>
          {view.myItems.length > 0 ? (
            <ul className="variants" style={{ marginBottom: 12 }}>
              {view.myItems.map((it) => (
                <li key={it.id}>
                  <ItemSummary item={it} />
                </li>
              ))}
            </ul>
          ) : null}
          <fieldset className="field" style={{ border: 0, padding: 0 }}>
            <legend style={{ fontWeight: 600, marginBottom: 6 }}>Pre-tip</legend>
            <div className="picks">
              {[0, ...RUNNER_TIP_PRESETS_CENTS].map((c) => (
                <label key={c}>
                  <input type="radio" name="pretip" checked={tip === c} onChange={() => setTip(c)} />
                  {c === 0 ? "No tip" : formatUsd(c).replace(".00", "")}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor="appeal-note">
              Note <span className="muted">(optional)</span>
            </label>
            <input id="appeal-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={140} placeholder="Paying up front, promise" />
          </div>
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="primary" disabled={pending}>
            Send to the runner
          </button>
        </form>
      ) : (
        <p className="muted small">Catch the next run.</p>
      )}
    </section>
  );
}
