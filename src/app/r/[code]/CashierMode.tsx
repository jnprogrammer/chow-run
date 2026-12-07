"use client";

import { useEffect, useState } from "react";
import type { BoardGroup } from "@/modules/runs";

/** Big text, one line at a time, screen kept awake: read it straight to the cashier. */
export function CashierMode({ groups, onClose }: { groups: BoardGroup[]; onClose: () => void }) {
  const lines = groups.flatMap((g) => g.variants.map((v) => ({ key: `${g.key}|${v.label}`, label: v.label, backup: v.backupChoice })));
  const [i, setI] = useState(0);

  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    navigator.wakeLock
      ?.request("screen")
      .then((l) => {
        if (cancelled) void l.release();
        else lock = l;
      })
      .catch(() => {
        // Not supported or refused: the mode still works, the screen may just dim.
      });
    return () => {
      cancelled = true;
      void lock?.release();
    };
  }, []);

  const line = lines[i];
  return (
    <div className="cashier" role="dialog" aria-modal="true" aria-label="Read it to the cashier">
      <div className="spread">
        <span className="muted">
          {lines.length ? `${i + 1} of ${lines.length}` : "Nothing to read"}
        </span>
        <button type="button" onClick={onClose}>
          Done
        </button>
      </div>
      <div className="now" aria-live="polite">
        {line ? (
          <>
            <div className="item" data-testid="cashier-line">
              {line.label}
            </div>
            {line.backup ? <div className="note muted">If none: {line.backup}</div> : null}
          </>
        ) : null}
      </div>
      <div className="nav">
        <button type="button" onClick={() => setI((n) => Math.max(0, n - 1))} disabled={i === 0}>
          Back
        </button>
        <button type="button" className="primary" onClick={() => setI((n) => Math.min(lines.length - 1, n + 1))} disabled={i >= lines.length - 1}>
          Next
        </button>
      </div>
    </div>
  );
}
