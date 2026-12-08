"use client";

import { useActionState, useEffect, useState } from "react";
import { initials, newAvatarSeed } from "@/modules/avatars";
import { createRunAction } from "../actions.ts";
import { AvatarPicker } from "../_lib/AvatarPicker.tsx";

interface Props {
  quickPicks: number[];
  maxCutoffMin: number;
  limits: { restaurant: number; nickname: number; name: number };
  /** Signed in: your name and avatar are filled in. */
  account?: { displayName: string; avatarSeed: string } | null;
  squads?: { id: string; name: string }[];
  squadId?: string;
  /** Filled in from a regular-run alert. */
  restaurantName?: string;
}

/** Minutes from now until a "HH:MM" time today (or tomorrow, if it's already passed). */
function minutesUntil(time: string, now = new Date()): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(time);
  if (!m) return null;
  const at = new Date(now);
  at.setHours(Number(m[1]), Number(m[2]), 0, 0);
  if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 1);
  return Math.ceil((at.getTime() - now.getTime()) / 60_000);
}

export function NewRunForm({ quickPicks, maxCutoffMin, limits, account = null, squads = [], squadId = "", restaurantName = "" }: Props) {
  const [state, formAction, pending] = useActionState(createRunAction, null);
  const [pick, setPick] = useState<string>(String(quickPicks[1] ?? 30));
  const [customTime, setCustomTime] = useState("");
  const [name, setName] = useState(account?.displayName ?? "");
  const [seed, setSeed] = useState("");
  const [timeZone, setTimeZone] = useState("UTC");
  const [payMode, setPayMode] = useState<"pay_first" | "pay_after">("pay_first");

  // Generated in the browser after load, so server and client render the same HTML.
  useEffect(() => {
    setSeed(account?.avatarSeed ?? newAvatarSeed());
    setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  }, []);

  const customMinutes = pick === "custom" ? minutesUntil(customTime) : null;
  const cutoffMinutes = pick === "custom" ? (customMinutes ?? "") : pick;
  const customTooFar = customMinutes !== null && customMinutes > maxCutoffMin;
  const error = state && !state.ok ? state : null;

  return (
    <form action={formAction} className="card">
      <div className="field">
        <label htmlFor="restaurantName">Restaurant</label>
        <input id="restaurantName" name="restaurantName" maxLength={limits.restaurant} defaultValue={restaurantName} placeholder="McDonald's" autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="nickname">
          Or a nickname <span className="muted">(for a one-of-a-kind local place)</span>
        </label>
        <input id="nickname" name="nickname" maxLength={limits.nickname} placeholder="Taco spot" autoComplete="off" />
        <p className="muted small" style={{ marginTop: 4 }}>
          The run is named after this and today&apos;s date. Never add an address or unit.
        </p>
      </div>

      <fieldset className="field" style={{ border: 0, padding: 0, margin: "0 0 14px" }}>
        <legend style={{ fontWeight: 600, marginBottom: 6 }}>Cutoff</legend>
        <div className="picks">
          {quickPicks.map((m) => (
            <label key={m}>
              <input type="radio" name="pick" value={String(m)} checked={pick === String(m)} onChange={() => setPick(String(m))} />
              {m} min
            </label>
          ))}
          <label>
            <input type="radio" name="pick" value="custom" checked={pick === "custom"} onChange={() => setPick("custom")} />
            Custom
          </label>
        </div>
        {pick === "custom" ? (
          <div style={{ marginTop: 10 }}>
            <label htmlFor="customTime">Cutoff time</label>
            <input id="customTime" type="time" value={customTime} onChange={(e) => setCustomTime(e.target.value)} required />
            {customTooFar ? <p className="error small">Pick a time within {maxCutoffMin / 60} hours.</p> : null}
          </div>
        ) : null}
        <input type="hidden" name="cutoffMinutes" value={cutoffMinutes} />
      </fieldset>

      {squads.length > 0 ? (
        <div className="field">
          <label htmlFor="squadId">
            Squad <span className="muted">(they&apos;ll see it on their home screen)</span>
          </label>
          <select id="squadId" name="squadId" defaultValue={squadId}>
            <option value="">No squad, just share the code</option>
            {squads.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <fieldset className="field" style={{ border: 0, padding: 0, margin: "0 0 14px" }}>
        <legend style={{ fontWeight: 600, marginBottom: 6 }}>Payment</legend>
        <div className="picks">
          <label>
            <input type="radio" name="payMode" value="pay_first" checked={payMode === "pay_first"} onChange={() => setPayMode("pay_first")} />
            Pay first
          </label>
          <label>
            <input type="radio" name="payMode" value="pay_after" checked={payMode === "pay_after"} onChange={() => setPayMode("pay_after")} />
            Pay after
          </label>
        </div>
        <p className="muted small" style={{ marginTop: 6 }}>
          {payMode === "pay_first"
            ? "The crew pays an estimate before you head out, so you're never out of pocket. Anything off is evened out after pickup."
            : "For a crew you trust: everyone pays their share after you enter the receipt."}
        </p>
        {payMode === "pay_after" ? (
          <label className="check" style={{ marginTop: 8 }}>
            <input type="checkbox" name="payFirstGuests" defaultChecked />
            <span>Guests without an account still pay first</span>
          </label>
        ) : null}
        {payMode === "pay_first" ? (
          <div style={{ marginTop: 10, maxWidth: 220 }}>
            <label htmlFor="estTaxPercent">
              Estimated tax <span className="muted">(%)</span>
            </label>
            <input id="estTaxPercent" name="estTaxPercent" inputMode="decimal" defaultValue="8" pattern="\d{1,2}(\.\d{1,2})?" />
          </div>
        ) : null}
      </fieldset>

      <div className="field">
        <label htmlFor="runnerName">Your name</label>
        <input
          id="runnerName"
          name="runnerName"
          maxLength={limits.name}
          placeholder="A nickname is fine"
          autoComplete="nickname"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>
      <div className="field">
        <AvatarPicker seed={seed} onChange={setSeed} initials={initials(name)} />
      </div>
      <input type="hidden" name="avatarSeed" value={seed} />
      <input type="hidden" name="timeZone" value={timeZone} />

      {error ? (
        <p className="error" role="alert">
          {error.error}
        </p>
      ) : null}
      <button type="submit" className="primary big" disabled={pending || customTooFar}>
        {pending ? "Starting…" : "Start the run"}
      </button>
    </form>
  );
}
