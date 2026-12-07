"use client";

import { useState } from "react";
import type { BoardAppeal, ViewMember } from "@/modules/runs";
import { Avatar } from "@/modules/avatars";
import { formatUsd } from "@/modules/payments";
import { acceptAppealAction, declineAction, letInAction, memberPayFirstAction } from "@/app/actions.ts";
import { ItemSummary } from "./OrderEditor.tsx";

type Run = (fn: () => Promise<{ ok: boolean; error?: string }>) => Promise<void>;

/**
 * Runner-only controls for one crew member: the payment-history warning (facts, not labels),
 * asking them to pay first, or declining them on this run. Never shown to the crew.
 */
export function MemberControls({ code, member, payAfterRun, run }: { code: string; member: ViewMember; payAfterRun: boolean; run: Run }) {
  const [confirmDecline, setConfirmDecline] = useState(false);
  const name = member.displayName;

  const decline = confirmDecline ? (
    <span className="row" style={{ gap: 4 }}>
      <button type="button" className="link" onClick={() => run(() => declineAction(code, member.id))}>
        Yes, decline on this run
      </button>
      <button type="button" className="link" onClick={() => setConfirmDecline(false)}>
        Cancel
      </button>
    </span>
  ) : (
    <button type="button" className="link small muted" onClick={() => setConfirmDecline(true)} aria-label={`Decline: ${name}`}>
      Decline
    </button>
  );

  if (member.warning) {
    return (
      <div className="notice" style={{ margin: "8px 0 0 40px" }} data-testid="payment-warning">
        <p style={{ margin: "0 0 8px" }}>
          <strong>Heads-up:</strong> {member.warning}. Only you can see this.
        </p>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" onClick={() => run(() => letInAction(code, member.id))} aria-label={`Let in: ${name}`}>
            Let them in
          </button>
          <button type="button" className="primary" onClick={() => run(() => memberPayFirstAction(code, member.id, true))} aria-label={`Pay first: ${name}`}>
            Pay first
          </button>
          {decline}
        </div>
      </div>
    );
  }

  return (
    <div className="row" style={{ gap: 6, margin: "4px 0 0 40px" }}>
      {payAfterRun ? (
        member.payFirst ? (
          <>
            <span className="tag">Pays first</span>
            {!member.isGuest ? (
              <button type="button" className="link small" onClick={() => run(() => memberPayFirstAction(code, member.id, false))}>
                Let them pay after
              </button>
            ) : null}
          </>
        ) : (
          <button type="button" className="link small" onClick={() => run(() => memberPayFirstAction(code, member.id, true))} aria-label={`Ask to pay first: ${name}`}>
            Ask to pay first
          </button>
        )
      ) : null}
      {decline}
    </div>
  );
}

/** Appeals from people the runner declined. Ignored appeals simply expire when the run locks. */
export function Appeals({ code, appeals, run }: { code: string; appeals: BoardAppeal[]; run: Run }) {
  if (appeals.length === 0) return null;
  return (
    <section className="card" data-testid="appeals">
      <h2>Appeals</h2>
      <p className="muted small">Someone you declined is offering to pay up front. Accept, or just ignore it: it expires when the run locks.</p>
      <ul className="list">
        {appeals.map((a) => (
          <li key={a.id} data-testid="appeal">
            <div className="row">
              <Avatar seed={a.avatarSeed} initials={a.initials} size={28} />
              <strong>{a.displayName}</strong>
            </div>
            <p className="small" style={{ margin: "6px 0" }}>
              Pays up front: {a.estimateCents === null ? "their order (once prices are in)" : formatUsd(a.estimateCents)}
              {a.tipCents ? ` + ${formatUsd(a.tipCents)} for your trouble` : ""}
            </p>
            {a.note ? <p className="small" style={{ margin: "0 0 6px" }}>&ldquo;{a.note}&rdquo;</p> : null}
            <ul className="variants">
              {a.items.map((it) => (
                <li key={it.id}>
                  <ItemSummary item={it} />
                </li>
              ))}
            </ul>
            <button type="button" className="primary" style={{ marginTop: 8 }} onClick={() => run(() => acceptAppealAction(code, a.id))} aria-label={`Accept appeal from ${a.displayName}`}>
              Accept
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
