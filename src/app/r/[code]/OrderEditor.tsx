"use client";

import { useRef, useState } from "react";
import type { ViewItem } from "@/modules/runs";
import { formatUsd } from "@/modules/payments";
import { removeItemAction, saveItemAction } from "@/app/actions.ts";
import type { Limits } from "./RunScreen.tsx";

interface Props {
  code: string;
  items: ViewItem[];
  editable: boolean;
  limits: Limits;
  onChange: () => Promise<void>;
  /** The squad's usual picks here (squad runs): tap to fill in the form. */
  menu?: MenuPick[];
}

type MenuPick = { itemName: string; options: string; priceCents: number | null };

function menuLabel(m: MenuPick): string {
  return `${m.itemName}${m.options ? ` (${m.options})` : ""}${m.priceCents === null ? "" : ` · $${(m.priceCents / 100).toFixed(2)}`}`;
}

/** Your own items on a run: add, edit and remove until the run locks. */
export function OrderEditor({ code, items, editable, limits, onChange, menu = [] }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // With items already in, the add form folds away so the rest of the page stays close.
  const [adding, setAdding] = useState(false);

  async function remove(id: string) {
    setError(null);
    const result = await removeItemAction(code, id);
    if (!result.ok) setError(result.error);
    await onChange();
  }

  return (
    <div>
      {items.length === 0 ? (
        <p className="muted">{editable ? "Nothing yet." : "No items on this order."}</p>
      ) : (
        <ul className="list" data-testid="my-items">
          {items.map((item) =>
            editing === item.id && editable ? (
              <li key={item.id}>
                <ItemForm
                  code={code}
                  item={item}
                  limits={limits}
                  onDone={async () => {
                    setEditing(null);
                    await onChange();
                  }}
                  onCancel={() => setEditing(null)}
                />
              </li>
            ) : (
              <li key={item.id} className="spread" data-testid="my-item">
                <ItemSummary item={item} />
                {editable ? (
                  <span className="row" style={{ gap: 0, flexWrap: "nowrap" }}>
                    <button type="button" className="link" onClick={() => setEditing(item.id)} aria-label={`Edit ${item.itemName}`}>
                      Edit
                    </button>
                    <button type="button" className="link" onClick={() => remove(item.id)} aria-label={`Remove ${item.itemName}`}>
                      Remove
                    </button>
                  </span>
                ) : null}
              </li>
            ),
          )}
        </ul>
      )}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {editable && editing === null ? (
        items.length > 0 && !adding ? (
          <button type="button" style={{ marginTop: 12 }} onClick={() => setAdding(true)}>
            + Add another item
          </button>
        ) : (
          <div style={{ marginTop: 16 }}>
            <h3 style={{ fontSize: "1rem", margin: "0 0 10px" }}>{items.length === 0 ? "Add your first item" : "Add another item"}</h3>
            <ItemForm
              code={code}
              limits={limits}
              menu={menu}
              onDone={async () => {
                setAdding(false);
                await onChange();
              }}
            />
            {items.length > 0 ? (
              <button type="button" className="link small" onClick={() => setAdding(false)}>
                Cancel
              </button>
            ) : null}
          </div>
        )
      ) : null}
      {!editable ? <p className="muted small">The run is locked, so orders can&apos;t change now.</p> : null}
    </div>
  );
}

export function ItemSummary({ item }: { item: ViewItem }) {
  return (
    <span>
      <strong>
        {item.qty}× {item.itemName}
      </strong>
      {item.options ? ` (${item.options})` : ""}
      {item.priceCents !== null ? <span className="muted"> · {formatUsd(item.priceCents * item.qty)}</span> : null}
      {item.notes ? (
        <>
          <br />
          <span className="small">{item.notes}</span>
        </>
      ) : null}
      {item.backupChoice ? (
        <>
          <br />
          <span className="muted small">If none: {item.backupChoice}</span>
        </>
      ) : null}
      {item.pickupStatus && item.pickupStatus !== "pending" ? (
        <>
          <br />
          <span className={item.pickupStatus === "got" ? "tag ok" : "tag warn"} data-testid="pickup-status">
            {item.pickupStatus === "got"
              ? "Got it"
              : item.pickupStatus === "unavailable"
                ? "They were out"
                : `Swapped: ${item.substituteNote ?? "something else"}`}
          </span>
        </>
      ) : null}
    </span>
  );
}

function ItemForm({
  code,
  item,
  limits,
  onDone,
  onCancel,
  menu = [],
}: {
  code: string;
  item?: ViewItem;
  limits: Limits;
  onDone: () => Promise<void>;
  onCancel?: () => void;
  menu?: MenuPick[];
}) {
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function pick(m: MenuPick) {
    const f = formRef.current;
    if (!f) return;
    const set = (name: string, value: string) => {
      const el = f.elements.namedItem(name);
      if (el instanceof HTMLInputElement) el.value = value;
    };
    set("itemName", m.itemName);
    set("options", m.options);
    set("price", m.priceCents === null ? "" : (m.priceCents / 100).toFixed(2));
    (f.elements.namedItem("notes") as HTMLInputElement | null)?.focus();
  }
  const [pending, setPending] = useState(false);
  const id = item?.id ?? "new";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries([...new FormData(form).entries()].map(([k, v]) => [k, String(v)]));
    setPending(true);
    setError(null);
    const result = await saveItemAction(code, data, item?.id);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (!item) form.reset();
    await onDone();
  }

  const price = item?.priceCents != null ? (item.priceCents / 100).toFixed(2) : "";
  return (
    <form ref={formRef} onSubmit={submit} aria-label={item ? `Edit ${item.itemName}` : "Add an item"}>
      {!item && menu.length > 0 ? (
        <div className="field" data-testid="squad-menu">
          <span className="small" style={{ fontWeight: 600 }}>
            Your squad usually gets
          </span>
          <div className="picks" style={{ marginTop: 6 }}>
            {menu.map((m) => (
              <button key={menuLabel(m)} type="button" className="chip" onClick={() => pick(m)} aria-label={`Quick pick: ${menuLabel(m)}`}>
                {menuLabel(m)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor={`itemName-${id}`}>Item</label>
        <input
          id={`itemName-${id}`}
          name="itemName"
          defaultValue={item?.itemName}
          maxLength={limits.item}
          placeholder="#2 combo"
          required
          list={!item && menu.length > 0 ? `menu-${id}` : undefined}
        />
        {!item && menu.length > 0 ? (
          <datalist id={`menu-${id}`}>
            {[...new Set(menu.map((m) => m.itemName))].map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        ) : null}
      </div>
      <div className="field">
        <label htmlFor={`options-${id}`}>
          Size and options <span className="muted">(optional)</span>
        </label>
        <input id={`options-${id}`} name="options" defaultValue={item?.options ?? ""} maxLength={limits.item} placeholder="Large, Dr Pepper" />
      </div>
      <div className="field">
        <label htmlFor={`notes-${id}`}>
          Notes <span className="muted">(optional)</span>
        </label>
        <input id={`notes-${id}`} name="notes" defaultValue={item?.notes ?? ""} maxLength={limits.notes} placeholder="No pickles" />
      </div>
      <div className="field">
        <label htmlFor={`backupChoice-${id}`}>
          Backup choice <span className="muted">(if they&apos;re out)</span>
        </label>
        <input id={`backupChoice-${id}`} name="backupChoice" defaultValue={item?.backupChoice ?? ""} maxLength={limits.item} placeholder="A sundae" />
      </div>
      <div className="fields-2">
        <div className="field">
          <label htmlFor={`qty-${id}`}>Qty</label>
          <input id={`qty-${id}`} name="qty" type="number" inputMode="numeric" min={1} max={limits.qty} defaultValue={item?.qty ?? 1} />
        </div>
        <div className="field">
          <label htmlFor={`price-${id}`}>
            Price <span className="muted">(each, from the menu board)</span>
          </label>
          <input id={`price-${id}`} name="price" inputMode="decimal" defaultValue={price} placeholder="5.69" pattern="\$?\d{1,4}(\.\d{1,2})?" />
        </div>
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="row">
        <button type="submit" className="primary" disabled={pending}>
          {item ? "Save" : "Add to my order"}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
