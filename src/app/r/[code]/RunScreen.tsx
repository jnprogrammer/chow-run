"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { RunView } from "@/modules/runs";
import { initials, newAvatarSeed } from "@/modules/avatars";
import { joinRunAction } from "@/app/actions.ts";
import { AvatarPicker } from "@/app/_lib/AvatarPicker.tsx";
import { cutoffText, useNow, useRunView } from "./useRunView.ts";
import { OrderEditor } from "./OrderEditor.tsx";
import { RunnerBoard } from "./RunnerBoard.tsx";
import { CrewMoney } from "./money/CrewMoney.tsx";
import { DeclinedView } from "./AppealForm.tsx";
import { AlertsButton } from "@/app/_lib/AlertsButton.tsx";
import { UsualControls, type RunAccount } from "./UsualControls.tsx";

export interface Limits {
  name: number;
  item: number;
  notes: number;
  qty: number;
}

interface Props {
  initialView: RunView;
  started: boolean;
  extendByMin: number;
  limits: Limits;
  account?: RunAccount | null;
  /** VAPID public key when push is set up; null hides the alerts button. */
  pushKey?: string | null;
}

const STATUS_TEXT: Record<RunView["status"], string> = {
  open: "open",
  locked: "locked",
  picked_up: "picked up",
  closed: "closed",
};

export function RunScreen({ initialView, started, extendByMin, limits, account = null, pushKey = null }: Props) {
  const { view, refresh, gone } = useRunView(initialView);
  const now = useNow();

  // When the countdown reaches zero, fetch at once so the lock shows straight away.
  const passed = view.status === "open" && view.cutoffAt !== null && new Date(view.cutoffAt).getTime() <= now.getTime();
  useEffect(() => {
    if (passed) void refresh();
  }, [passed, refresh]);

  if (gone) {
    return (
      <>
        <h1>This run has ended</h1>
        <Link href="/" className="button">
          Home
        </Link>
      </>
    );
  }

  const open = view.status === "open";
  return (
    <>
      <header style={{ marginBottom: 8 }}>
        <div className="spread">
          <h1 style={{ fontSize: "1.6rem" }} data-testid="run-title">
            {view.title.replace(/ (\d{1,2})$/, "\u00a0$1") /* keep "Dec 7" together */}
          </h1>
          {view.viewer ? <span className={view.viewer.role === "runner" ? "tag solid" : "tag"}>{view.viewer.role === "runner" ? "Running" : "Crew"}</span> : null}
        </div>
        <p className="muted" data-testid="run-status">
          {view.orderCountLabel} · {open ? cutoffText(view.cutoffAt, now) : STATUS_TEXT[view.status]}
          {view.findItUrl ? (
            <>
              {" · "}
              <a href={view.findItUrl} rel="noreferrer">
                Find it
              </a>
            </>
          ) : null}
        </p>
        {view.viewer && pushKey && (view.status === "open" || view.status === "locked" || view.status === "picked_up") ? (
          <AlertsButton publicKey={pushKey} code={view.code} label="Get alerts for this run" />
        ) : null}
      </header>

      {!view.viewer && view.viewerNotice === "declined" ? (
        <DeclinedView view={view} refresh={refresh} />
      ) : !view.viewer && view.viewerNotice ? (
        <p className="card" data-testid="viewer-notice">
          Your order was dropped because it wasn&apos;t paid before the cutoff. Nothing is owed. Catch the next run.
        </p>
      ) : !view.viewer ? (
        open ? (
          <JoinForm code={view.code} nameMax={limits.name} onJoined={refresh} account={account} />
        ) : (
          <p className="card">This run is locked, so it isn&apos;t taking new orders. Catch the next one.</p>
        )
      ) : view.viewer.role === "runner" ? (
        <RunnerBoard view={view} started={started} extendByMin={extendByMin} limits={limits} refresh={refresh} account={account} />
      ) : (
        <>
          <section className="card">
            <h2>Your order</h2>
            <OrderEditor code={view.code} items={view.myItems} editable={open} limits={limits} onChange={refresh} menu={view.menu} />
            {open ? <p className="muted small">You can change your order until the cutoff.</p> : null}
            <UsualControls view={view} account={account} refresh={refresh} />
          </section>
          <CrewMoney view={view} refresh={refresh} />
        </>
      )}
    </>
  );
}

function JoinForm({
  code,
  nameMax,
  onJoined,
  account,
}: {
  code: string;
  nameMax: number;
  onJoined: () => Promise<void>;
  account: RunAccount | null;
}) {
  const [name, setName] = useState(account?.displayName ?? "");
  const [seed, setSeed] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  useEffect(() => setSeed(account?.avatarSeed ?? newAvatarSeed()), [account?.avatarSeed]);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const result = await joinRunAction(code, { displayName: name, avatarSeed: seed });
    if (result.ok) await onJoined();
    else setError(result.error);
    setPending(false);
  }

  return (
    <form onSubmit={join} className="card">
      <h2>Join the crew</h2>
      <div className="field">
        <label htmlFor="displayName">Your name</label>
        <input
          id="displayName"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={nameMax}
          placeholder="A nickname is fine"
          autoComplete="nickname"
          required
        />
      </div>
      <div className="field">
        <AvatarPicker seed={seed} onChange={setSeed} initials={initials(name)} />
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="primary big" disabled={pending}>
        {pending ? "Joining…" : "Join"}
      </button>
    </form>
  );
}
