"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { initials } from "@/modules/avatars";
import type { PaymentMethod } from "@/modules/payments";
import {
  addPreferenceAction,
  deleteAccountAction,
  deleteUsualAction,
  removePreferenceAction,
  saveMyHandleAction,
  updateProfileAction,
} from "@/app/account-actions.ts";
import { AvatarPicker } from "@/app/_lib/AvatarPicker.tsx";

export function ProfileForm({ displayName, avatarSeed, next }: { displayName: string; avatarSeed: string; next: string }) {
  const [state, action, pending] = useActionState(updateProfileAction, null);
  const [name, setName] = useState(displayName);
  const [seed, setSeed] = useState(avatarSeed);
  return (
    <form action={action} className="card" aria-label="Your profile">
      <div className="field">
        <label htmlFor="displayName">Your name</label>
        <input
          id="displayName"
          name="displayName"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          placeholder="A nickname is fine"
          autoComplete="nickname"
          required
        />
        <p className="muted small" style={{ marginTop: 4 }}>
          Never your rank or unit.
        </p>
      </div>
      <div className="field">
        <AvatarPicker seed={seed} onChange={setSeed} initials={initials(name)} />
      </div>
      <input type="hidden" name="avatarSeed" value={seed} />
      <input type="hidden" name="next" value={next} />
      {state && !state.ok ? (
        <p className="error" role="alert">
          {state.error}
        </p>
      ) : state?.ok ? (
        <p className="ok">Saved ✓</p>
      ) : null}
      <button type="submit" className="primary" disabled={pending}>
        Save
      </button>
    </form>
  );
}

const HANDLE_FIELDS: { method: PaymentMethod; label: string; placeholder: string }[] = [
  { method: "venmo", label: "Venmo", placeholder: "@username" },
  { method: "cashapp", label: "Cash App", placeholder: "$cashtag" },
  { method: "paypal", label: "PayPal", placeholder: "paypal.me name" },
  { method: "zelle", label: "Zelle", placeholder: "Email or phone your bank uses" },
];

/** Saved handles, copied onto every run you start. */
export function MyHandles({ handles }: { handles: { method: PaymentMethod; handle: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    setSaved(false);
    for (const f of HANDLE_FIELDS) {
      const value = String(form.get(f.method) ?? "");
      if (value.trim() === (handles.find((h) => h.method === f.method)?.handle ?? "")) continue;
      const result = await saveMyHandleAction(f.method, value);
      if (!result.ok) {
        setError(result.error);
        return;
      }
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <form className="card" onSubmit={save} aria-label="How you get paid">
      <h2>How you get paid</h2>
      <p className="muted small">Filled in automatically on every run you start. Cash always works.</p>
      {HANDLE_FIELDS.map((f) => (
        <div className="field" key={f.method}>
          <label htmlFor={`my-${f.method}`}>{f.label}</label>
          <input
            id={`my-${f.method}`}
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
      ) : saved ? (
        <p className="ok">Saved ✓</p>
      ) : null}
      <button type="submit" className="primary">
        Save
      </button>
    </form>
  );
}

/** Allergies, things to avoid and default swaps. The runner of each run you join sees these. */
export function Preferences({ items }: { items: { id: string; kind: string; value: string; label: string }[] }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof addPreferenceAction>> | null, form: FormData) => {
    const result = await addPreferenceAction(prev, form);
    router.refresh();
    return result;
  }, null);

  return (
    <section className="card" data-testid="preferences">
      <h2>Allergies and things to avoid</h2>
      <p className="muted small">Only the runner of a run you join sees these, next to your order.</p>
      {items.length > 0 ? (
        <ul className="list">
          {items.map((p) => (
            <li key={p.id} className="spread">
              <span>
                <span className={p.kind === "allergy" ? "tag warn" : "tag"}>{p.label}</span> {p.value}
              </span>
              <button
                type="button"
                className="link"
                aria-label={`Remove ${p.value}`}
                onClick={async () => {
                  await removePreferenceAction(p.id);
                  router.refresh();
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <form action={action} className="row" style={{ marginTop: 12 }} aria-label="Add a preference">
        <select name="kind" aria-label="Kind" defaultValue="allergy">
          <option value="allergy">Allergy</option>
          <option value="avoid">Avoid</option>
          <option value="substitute">Swap</option>
        </select>
        <input name="value" aria-label="What" placeholder="Peanuts" maxLength={60} required style={{ flex: 1, minWidth: 140 }} />
        <button type="submit" disabled={pending}>
          Add
        </button>
      </form>
      {state && !state.ok ? (
        <p className="error" role="alert">
          {state.error}
        </p>
      ) : null}
    </section>
  );
}

export function UsualsList({ usuals }: { usuals: { id: string; restaurantName: string; itemCount: number }[] }) {
  const router = useRouter();
  return (
    <section className="card">
      <h2>Your usuals</h2>
      {usuals.length === 0 ? (
        <p className="muted small">On a run, tap &quot;Save as my usual&quot; to reorder it in one tap next time.</p>
      ) : (
        <ul className="list">
          {usuals.map((u) => (
            <li key={u.id} className="spread">
              <span>
                <strong>{u.restaurantName}</strong>{" "}
                <span className="muted small">
                  · {u.itemCount} {u.itemCount === 1 ? "item" : "items"}
                </span>
              </span>
              <button
                type="button"
                className="link"
                onClick={async () => {
                  await deleteUsualAction(u.id);
                  router.refresh();
                }}
              >
                Forget
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Two steps on purpose: open it, then type "delete". */
export function DeleteAccount() {
  const [state, action, pending] = useActionState(deleteAccountAction, null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  if (!open) {
    return (
      <p>
        <button type="button" className="link" onClick={() => setOpen(true)}>
          Delete my account
        </button>
      </p>
    );
  }
  return (
    <form action={action} className="card" aria-label="Delete your account">
      <h2>Delete your account</h2>
      <p className="small">
        This removes your email, name, saved pay handles, preferences, usuals, alerts and squad places, and signs you out
        everywhere. It can&apos;t be undone. Orders you already placed stay on those runs until the runs are deleted
        automatically.
      </p>
      <div className="field">
        <label htmlFor="confirm-delete">Type delete to confirm</label>
        <input
          id="confirm-delete"
          name="confirm"
          value={typed}
          onChange={(e) => setTyped(e.target.value.trim().toLowerCase())}
          autoComplete="off"
          autoCapitalize="none"
        />
      </div>
      {state && !state.ok ? (
        <p className="error" role="alert">
          {state.error}
        </p>
      ) : null}
      <div className="row">
        <button type="submit" className="danger" disabled={pending || typed !== "delete"}>
          Delete for good
        </button>
        <button type="button" onClick={() => setOpen(false)}>
          Keep my account
        </button>
      </div>
    </form>
  );
}
