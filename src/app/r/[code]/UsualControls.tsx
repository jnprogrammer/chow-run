"use client";

import Link from "next/link";
import { useState } from "react";
import type { RunView } from "@/modules/runs";
import { applyUsualAction, saveUsualAction } from "@/app/account-actions.ts";

export interface RunAccount {
  displayName: string;
  avatarSeed: string;
  hasUsual: boolean;
}

/** "Add my usual" and "Save as my usual" for people with an account. */
export function UsualControls({ view, account, refresh }: { view: RunView; account: RunAccount | null; refresh: () => Promise<void> }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [hasUsual, setHasUsual] = useState(account?.hasUsual ?? false);
  if (!view.viewer || !view.restaurantName) return null;
  const open = view.status === "open";

  if (!account) {
    return view.myItems.length > 0 ? (
      <p className="muted small" style={{ marginTop: 8 }}>
        <Link href={`/signin?next=${encodeURIComponent(`/r/${view.code}`)}`}>Sign in</Link> to save this as your usual for next time.
      </p>
    ) : null;
  }

  return (
    <div className="row" style={{ marginTop: 12 }} data-testid="usual-controls">
      {open && hasUsual ? (
        <button
          type="button"
          className="primary"
          onClick={async () => {
            const result = await applyUsualAction(view.code);
            setMessage(result.ok ? { ok: true, text: "Added your usual ✓" } : { ok: false, text: result.error });
            await refresh();
          }}
        >
          Add my usual
        </button>
      ) : null}
      {view.myItems.length > 0 ? (
        <button
          type="button"
          onClick={async () => {
            const result = await saveUsualAction(view.code);
            if (result.ok) setHasUsual(true);
            setMessage(result.ok ? { ok: true, text: `Saved as your usual for ${view.restaurantName} ✓` } : { ok: false, text: result.error });
          }}
        >
          Save as my usual
        </button>
      ) : null}
      {message ? (
        <span className={message.ok ? "ok small" : "error small"} role="status">
          {message.text}
        </span>
      ) : null}
    </div>
  );
}
