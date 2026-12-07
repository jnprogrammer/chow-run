"use client";

import { useState } from "react";
import type { PaymentMethod } from "@/modules/payments";
import { saveHandleAction } from "@/app/actions.ts";

const FIELDS: { method: PaymentMethod; label: string; placeholder: string }[] = [
  { method: "venmo", label: "Venmo", placeholder: "@username" },
  { method: "cashapp", label: "Cash App", placeholder: "$cashtag" },
  { method: "paypal", label: "PayPal", placeholder: "paypal.me name" },
  { method: "zelle", label: "Zelle", placeholder: "Email or phone your bank uses" },
];

interface Props {
  code: string;
  handles: { method: PaymentMethod; handle: string }[];
  title: string;
  hint: string;
  onChange: () => Promise<void>;
  startOpen?: boolean;
}

/** Where someone accepts money on this run. Cash always works, so every field is optional. */
export function HandlesEditor({ code, handles, title, hint, onChange, startOpen = false }: Props) {
  const [open, setOpen] = useState(startOpen);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const saved = handles.map((h) => FIELDS.find((f) => f.method === h.method)?.label).filter(Boolean);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setSaving(true);
    setError(null);
    let failed = false;
    for (const f of FIELDS) {
      const value = String(form.get(f.method) ?? "");
      const before = handles.find((h) => h.method === f.method)?.handle ?? "";
      if (value.trim() === before) continue;
      const result = await saveHandleAction(code, f.method, value);
      if (!result.ok) {
        setError(result.error);
        failed = true;
        break;
      }
    }
    setSaving(false);
    await onChange();
    if (!failed) setOpen(false);
  }

  return (
    <section className="card" data-testid="handles">
      <div className="spread">
        <h2 style={{ margin: 0 }}>{title}</h2>
        <button type="button" className="link" onClick={() => setOpen(!open)}>
          {open ? "Close" : saved.length ? "Edit" : "Add"}
        </button>
      </div>
      {!open ? (
        <p className="muted small" style={{ margin: "6px 0 0" }}>
          {saved.length ? `${saved.join(", ")} and cash.` : hint}
        </p>
      ) : (
        <form onSubmit={save} aria-label={title} style={{ marginTop: 12 }}>
          {FIELDS.map((f) => (
            <div className="field" key={f.method}>
              <label htmlFor={`handle-${f.method}`}>{f.label}</label>
              <input
                id={`handle-${f.method}`}
                name={f.method}
                defaultValue={handles.find((h) => h.method === f.method)?.handle ?? ""}
                placeholder={f.placeholder}
                autoComplete="off"
                maxLength={100}
              />
            </div>
          ))}
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="primary" disabled={saving}>
            Save
          </button>
        </form>
      )}
    </section>
  );
}
