"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { initials } from "@/modules/avatars";
import { formatUsd } from "@/modules/payments";
import type { UsualItem, Preference, PreferenceKind } from "@/modules/profile";
import { AvatarPicker } from "../_lib/AvatarPicker.tsx";
import {
  addPreferenceAction,
  deleteAccountAction,
  deleteUsualAction,
  removePreferenceAction,
  saveUsualAction,
  signOutAction,
  updateProfileAction,
} from "./actions.ts";

function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p className="error" role="alert">
      {error}
    </p>
  ) : null;
}

// ---------- name and avatar ----------

export function ProfileForm(props: { displayName: string; avatarSeed: string; nameMax: number; welcome: boolean; after: string }) {
  const router = useRouter();
  const [name, setName] = useState(props.displayName);
  const [seed, setSeed] = useState(props.avatarSeed);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const result = await updateProfileAction({ displayName: name, avatarSeed: seed });
    if (!result.ok) return setError(result.error);
    if (props.welcome) return router.push(props.after);
    setSaved(true);
    router.refresh();
  }

  return (
    <form onSubmit={save} className="card" aria-label="Profile">
      <h2>{props.welcome ? "What should the crew call you?" : "Name and avatar"}</h2>
      <div className="field">
        <label htmlFor="displayName">Your name</label>
        <input
          id="displayName"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
          }}
          maxLength={props.nameMax}
          placeholder="A nickname is fine"
          required
        />
      </div>
      <div className="field">
        <AvatarPicker seed={seed} onChange={(s) => (setSeed(s), setSaved(false))} initials={initials(name)} />
      </div>
      <ErrorLine error={error} />
      <button type="submit" className="primary">
        {props.welcome ? "Continue" : saved ? "Saved" : "Save"}
      </button>
    </form>
  );
}

// ---------- my usuals ----------

interface UsualView {
  id: string;
  restaurantName: string;
  items: UsualItem[];
}
type Limits = { restaurant: number; item: number; notes: number; qty: number };

export function itemLine(item: Pick<UsualItem, "qty" | "itemName" | "options" | "notes" | "priceCents">): string {
  return (
    `${item.qty}× ${item.itemName}` +
    (item.options ? ` (${item.options})` : "") +
    (item.notes ? `, ${item.notes}` : "") +
    (item.priceCents !== null ? ` · ${formatUsd(item.priceCents * item.qty)}` : "")
  );
}

export function UsualsSection({ usuals, limits }: { usuals: UsualView[]; limits: Limits }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(id: string) {
    const result = await deleteUsualAction(id);
    if (!result.ok) setError(result.error);
    router.refresh();
  }

  return (
    <section className="card" aria-label="My usuals">
      <h2>My usuals</h2>
      <p className="muted small">
        Your go-to order at each place. When you join a run there, it&apos;s one tap to add. You can also save your order from any run.
      </p>
      {usuals.length === 0 && editing !== "new" ? <p className="muted">No usuals yet.</p> : null}
      <ul className="list" data-testid="usuals">
        {usuals.map((u) =>
          editing === u.id ? (
            <li key={u.id}>
              <UsualEditor usual={u} limits={limits} onDone={() => (setEditing(null), router.refresh())} onCancel={() => setEditing(null)} />
            </li>
          ) : (
            <li key={u.id} data-testid="usual">
              <div className="spread">
                <strong>{u.restaurantName}</strong>
                <span className="row" style={{ gap: 0 }}>
                  <button type="button" className="link" onClick={() => setEditing(u.id)} aria-label={`Edit ${u.restaurantName} usual`}>
                    Edit
                  </button>
                  <button type="button" className="link" onClick={() => remove(u.id)} aria-label={`Remove ${u.restaurantName} usual`}>
                    Remove
                  </button>
                </span>
              </div>
              <ul className="variants">
                {u.items.map((it, i) => (
                  <li key={i}>{itemLine(it)}</li>
                ))}
              </ul>
            </li>
          ),
        )}
      </ul>
      <ErrorLine error={error} />
      {editing === "new" ? (
        <UsualEditor limits={limits} onDone={() => (setEditing(null), router.refresh())} onCancel={() => setEditing(null)} />
      ) : editing === null ? (
        <button type="button" onClick={() => setEditing("new")}>
          Add a usual
        </button>
      ) : null}
    </section>
  );
}

function UsualEditor({ usual, limits, onDone, onCancel }: { usual?: UsualView; limits: Limits; onDone: () => void; onCancel: () => void }) {
  const [restaurant, setRestaurant] = useState(usual?.restaurantName ?? "");
  const [items, setItems] = useState<UsualItem[]>(usual?.items ?? []);
  const [error, setError] = useState<string | null>(null);

  function addItem(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "").trim() || null;
    const price = text("price");
    const priceCents = price && /^\$?\d{1,4}(\.\d{1,2})?$/.test(price) ? Math.round(Number(price.replace("$", "")) * 100) : null;
    setItems([
      ...items,
      { itemName: text("itemName") ?? "", options: text("options"), notes: text("notes"), backupChoice: text("backupChoice"), qty: Number(f.get("qty") || 1), priceCents },
    ]);
    e.currentTarget.reset();
  }

  async function save() {
    setError(null);
    const result = await saveUsualAction(restaurant, items);
    if (!result.ok) return setError(result.error);
    onDone();
  }

  return (
    <div className="stack" style={{ marginTop: 12 }} data-testid="usual-editor">
      <div>
        <label htmlFor="usual-restaurant">Restaurant</label>
        <input id="usual-restaurant" value={restaurant} onChange={(e) => setRestaurant(e.target.value)} maxLength={limits.restaurant} placeholder="Chick-fil-A" />
      </div>
      {items.length > 0 ? (
        <ul className="list">
          {items.map((it, i) => (
            <li key={i} className="spread">
              <span>{itemLine(it)}</span>
              <button type="button" className="link" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label={`Remove ${it.itemName}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <form onSubmit={addItem} aria-label="Add an item to this usual" className="card" style={{ margin: 0 }}>
        <div className="field">
          <label htmlFor="u-itemName">Item</label>
          <input id="u-itemName" name="itemName" maxLength={limits.item} placeholder="Spicy deluxe meal" required />
        </div>
        <div className="field">
          <label htmlFor="u-options">
            Size and options <span className="muted">(optional)</span>
          </label>
          <input id="u-options" name="options" maxLength={limits.item} placeholder="Large, lemonade" />
        </div>
        <div className="field">
          <label htmlFor="u-notes">
            Notes <span className="muted">(optional)</span>
          </label>
          <input id="u-notes" name="notes" maxLength={limits.notes} placeholder="No pickles" />
        </div>
        <div className="field">
          <label htmlFor="u-backup">
            Backup choice <span className="muted">(optional)</span>
          </label>
          <input id="u-backup" name="backupChoice" maxLength={limits.item} />
        </div>
        <div className="fields-2">
          <div className="field">
            <label htmlFor="u-qty">Qty</label>
            <input id="u-qty" name="qty" type="number" min={1} max={limits.qty} defaultValue={1} />
          </div>
          <div className="field">
            <label htmlFor="u-price">
              Price <span className="muted">(optional)</span>
            </label>
            <input id="u-price" name="price" inputMode="decimal" pattern="\$?\d{1,4}(\.\d{1,2})?" />
          </div>
        </div>
        <button type="submit">Add item</button>
      </form>
      <ErrorLine error={error} />
      <div className="row">
        <button type="button" className="primary" onClick={save} disabled={items.length === 0}>
          Save usual
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

// ---------- preferences ----------

export function PreferencesSection({
  preferences,
  kinds,
  valueMax,
}: {
  preferences: Preference[];
  kinds: { kind: PreferenceKind; label: string }[];
  valueMax: number;
}) {
  const router = useRouter();
  const [kind, setKind] = useState<PreferenceKind>("allergy");
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const labelOf = (k: PreferenceKind) => kinds.find((x) => x.kind === k)?.label ?? k;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const result = await addPreferenceAction(kind, value);
    if (!result.ok) return setError(result.error);
    setValue("");
    router.refresh();
  }

  async function remove(id: string) {
    await removePreferenceAction(id);
    router.refresh();
  }

  return (
    <section className="card" aria-label="Preferences">
      <h2>Allergies and preferences</h2>
      <p className="muted small">Shown to the runner of any run you join, and to no one else.</p>
      {preferences.length > 0 ? (
        <ul className="list" data-testid="preferences">
          {preferences.map((p) => (
            <li key={p.id} className="spread">
              <span>
                <strong>{labelOf(p.kind)}:</strong> {p.value}
              </span>
              <button type="button" className="link" onClick={() => remove(p.id)} aria-label={`Remove ${p.value}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <form onSubmit={add} aria-label="Add a preference" style={{ marginTop: 12 }}>
        <div className="picks field" role="radiogroup" aria-label="Kind">
          {kinds.map((k) => (
            <label key={k.kind}>
              <input type="radio" name="kind" value={k.kind} checked={kind === k.kind} onChange={() => setKind(k.kind)} />
              {k.label}
            </label>
          ))}
        </div>
        <div className="row" style={{ flexWrap: "nowrap" }}>
          <input
            aria-label="Preference"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            maxLength={valueMax}
            placeholder={kind === "allergy" ? "Peanuts" : kind === "avoid" ? "Onions" : "Coke → Dr Pepper"}
            required
          />
          <button type="submit">Add</button>
        </div>
        <ErrorLine error={error} />
      </form>
    </section>
  );
}

// ---------- sign out / delete ----------

export function AccountActions() {
  const [confirm, setConfirm] = useState(false);
  return (
    <section className="card">
      <form action={signOutAction}>
        <button type="submit">Sign out</button>
      </form>
      <div style={{ marginTop: 16 }}>
        {confirm ? (
          <form action={deleteAccountAction} className="stack">
            <p style={{ margin: 0 }}>This deletes your account, usuals and preferences. Orders already on runs stay with those runs.</p>
            <div className="row">
              <button type="submit" className="primary">
                Yes, delete my account
              </button>
              <button type="button" className="link" onClick={() => setConfirm(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="link" style={{ padding: 0 }} onClick={() => setConfirm(true)}>
            Delete my account
          </button>
        )}
      </div>
    </section>
  );
}
