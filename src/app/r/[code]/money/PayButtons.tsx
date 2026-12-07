"use client";

import { useState } from "react";
import { formatUsd, type PaymentMethod, type PayOption } from "@/modules/payments";

interface Props {
  amountCents: number;
  options: PayOption[];
  /** Called with the method the person says they used. */
  onSent: (method: PaymentMethod) => Promise<void>;
  sentLabel?: string;
}

/**
 * Hand-off buttons for paying someone. Chow Run never moves money: these open the payment
 * app with the amount filled in (or show what to copy for Zelle), then the person taps
 * "I sent it".
 */
export function PayButtons({ amountCents, options, onSent, sentLabel = "I sent it" }: Props) {
  const [method, setMethod] = useState<PaymentMethod>(options[0]?.method ?? "cash");
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="stack" data-testid="pay-buttons">
      <div className="pay-options">
        {options.map((o) =>
          o.action.kind === "open" ? (
            <a
              key={o.method}
              className="button"
              href={o.action.url}
              target="_blank"
              rel="noreferrer"
              onClick={() => setMethod(o.method)}
              data-testid={`pay-${o.method}`}
            >
              {o.label} · {formatUsd(amountCents)} ↗
            </a>
          ) : o.action.kind === "copy" ? (
            <div key={o.method} className="copy-box" data-testid={`pay-${o.method}`}>
              <strong>Zelle</strong> <span className="muted small">(send it from your bank&apos;s app)</span>
              <div className="row" style={{ marginTop: 6 }}>
                <code>{o.action.recipient}</code>
                <button type="button" className="link" onClick={() => copy(o.action.kind === "copy" ? o.action.recipient : "", "to")}>
                  {copied === "to" ? "Copied" : "Copy"}
                </button>
                <code>${o.action.amount}</code>
                <button type="button" className="link" onClick={() => copy(o.action.kind === "copy" ? o.action.amount : "", "amount")}>
                  {copied === "amount" ? "Copied" : "Copy amount"}
                </button>
              </div>
            </div>
          ) : null,
        )}
      </div>

      <div className="row">
        <label htmlFor="pay-method" className="small" style={{ margin: 0 }}>
          Paid with
        </label>
        <select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
          {options.map((o) => (
            <option key={o.method} value={o.method}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="primary"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            await onSent(method);
            setPending(false);
          }}
        >
          {sentLabel}
        </button>
      </div>
    </div>
  );
}
