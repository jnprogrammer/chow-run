"use client";

import { useState } from "react";
import Link from "next/link";
import type { RunView, ViewUsual } from "@/modules/runs";
import { addMyUsualAction, saveMyUsualAction } from "@/app/actions.ts";
import { OrderEditor } from "./OrderEditor.tsx";
import type { Limits } from "./RunScreen.tsx";

/** "Your order" on a run, for crew and runner alike, with the usual shortcuts. */
export function MyOrder({ view, limits, refresh }: { view: RunView; limits: Limits; refresh: () => Promise<void> }) {
  const open = view.status === "open";
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function addUsual() {
    setError(null);
    const result = await addMyUsualAction(view.code);
    if (!result.ok) setError(result.error);
    await refresh();
  }

  async function saveUsual() {
    setError(null);
    const result = await saveMyUsualAction(view.code);
    if (result.ok) setMessage(view.usual ? "Your usual is updated." : "Saved as your usual.");
    else setError(result.error);
    await refresh();
  }

  return (
    <section className="card" aria-label="Your order">
      <h2>Your order</h2>
      {open && view.usual && view.myItems.length === 0 ? <UsualCard usual={view.usual} onAdd={addUsual} /> : null}
      <OrderEditor code={view.code} items={view.myItems} editable={open} limits={limits} onChange={refresh} />
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {view.canSaveUsual ? (
        <div className="row" style={{ marginTop: 12 }}>
          <button type="button" onClick={saveUsual}>
            {view.usual ? "Update my usual" : "Save as my usual"}
          </button>
          {message ? (
            <span className="muted small" role="status">
              {message}
            </span>
          ) : null}
        </div>
      ) : !view.account && view.myItems.length > 0 ? (
        <p className="muted small" style={{ marginTop: 12 }}>
          <Link href={`/signin?next=${encodeURIComponent(`/r/${view.code}`)}`}>Sign in</Link> to save this as your usual.
        </p>
      ) : null}
      {open ? <p className="muted small">You can change your order until the cutoff.</p> : null}
    </section>
  );
}

export function UsualLines({ usual }: { usual: ViewUsual }) {
  return (
    <ul className="variants" style={{ paddingLeft: 0 }}>
      {usual.items.map((it, i) => (
        <li key={i}>
          {it.qty}× {it.itemName}
          {it.options ? ` (${it.options})` : ""}
          {it.notes ? <span className="muted">, {it.notes}</span> : null}
        </li>
      ))}
    </ul>
  );
}

function UsualCard({ usual, onAdd }: { usual: ViewUsual; onAdd: () => Promise<void> }) {
  const [pending, setPending] = useState(false);
  return (
    <div className="card" style={{ margin: "0 0 12px", borderColor: "var(--accent)" }} data-testid="usual-card">
      <strong>Your usual at {usual.restaurantName}</strong>
      <UsualLines usual={usual} />
      <button
        type="button"
        className="primary"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          await onAdd();
          setPending(false);
        }}
        style={{ marginTop: 8 }}
      >
        Add my usual
      </button>
    </div>
  );
}
