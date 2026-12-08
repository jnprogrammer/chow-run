"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { RunView } from "@/modules/runs";
import { initials, newAvatarSeed } from "@/modules/avatars";
import { joinRunAction } from "@/app/actions.ts";
import { AvatarPicker } from "@/app/_lib/AvatarPicker.tsx";
import { useHydrated } from "@/app/_lib/useHydrated.ts";
import { cutoffText, useNow, useRunView } from "./useRunView.ts";
import { MyOrder, UsualLines } from "./MyOrder.tsx";
import { RunnerBoard } from "./RunnerBoard.tsx";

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
}

export function RunScreen({ initialView, started, extendByMin, limits }: Props) {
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
            {view.title}
          </h1>
          {view.viewer ? <span className={view.viewer.role === "runner" ? "tag solid" : "tag"}>{view.viewer.role === "runner" ? "Running" : "Crew"}</span> : null}
        </div>
        <p className="muted" data-testid="run-status">
          {view.orderCountLabel} · {open ? cutoffText(view.cutoffAt, now) : "locked"}
          {view.findItUrl ? (
            <>
              {" · "}
              <a href={view.findItUrl} rel="noreferrer">
                Find it
              </a>
            </>
          ) : null}
        </p>
      </header>

      {!view.viewer ? (
        open ? (
          <JoinForm view={view} nameMax={limits.name} onJoined={refresh} />
        ) : (
          <p className="card">This run is locked, so it isn&apos;t taking new orders. Catch the next one.</p>
        )
      ) : view.viewer.role === "runner" ? (
        <RunnerBoard view={view} started={started} extendByMin={extendByMin} limits={limits} refresh={refresh} />
      ) : (
        <MyOrder view={view} limits={limits} refresh={refresh} />
      )}
    </>
  );
}

function JoinForm({ view, nameMax, onJoined }: { view: RunView; nameMax: number; onJoined: () => Promise<void> }) {
  const account = view.account?.displayName ? view.account : null;
  const [name, setName] = useState(account?.displayName ?? "");
  const [seed, setSeed] = useState(account?.avatarSeed ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const ready = useHydrated();
  useEffect(() => setSeed((s) => s || newAvatarSeed()), []);

  async function join(withUsual: boolean) {
    setPending(true);
    setError(null);
    const result = await joinRunAction(view.code, { displayName: name, avatarSeed: seed, withUsual });
    if (result.ok) await onJoined();
    else setError(result.error);
    setPending(false);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void join(false);
      }}
      className="card"
    >
      <h2>Join the crew</h2>
      {view.usual ? (
        <div className="card" style={{ margin: "0 0 16px", borderColor: "var(--accent)" }} data-testid="usual-card">
          <strong>Your usual at {view.usual.restaurantName}</strong>
          <UsualLines usual={view.usual} />
          <button type="button" className="primary big" disabled={pending || !ready} onClick={() => join(true)} style={{ marginTop: 8 }}>
            Join with my usual
          </button>
        </div>
      ) : null}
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
      <button type="submit" className={view.usual ? "big" : "primary big"} disabled={pending || !ready}>
        {pending ? "Joining…" : view.usual ? "Join without it" : "Join"}
      </button>
      {!view.account ? (
        <p className="muted small" style={{ marginTop: 12, marginBottom: 0 }}>
          Ordering here often? <Link href={`/signin?next=${encodeURIComponent(`/r/${view.code}`)}`}>Sign in</Link> to save your usual.
        </p>
      ) : null}
    </form>
  );
}
