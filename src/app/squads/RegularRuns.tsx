"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DAY_NAMES, describeSchedule, localToUtc, parseClock, utcToLocal } from "@/modules/schedules";
import { addScheduleAction, removeScheduleAction } from "@/app/account-actions.ts";

interface Item {
  id: string;
  restaurantName: string;
  days: number;
  minuteUtc: number;
}

/**
 * A squad's regular runs. Days and times are shown and entered in this phone's local
 * time and saved in UTC, so the server never learns a time zone (OPSEC).
 */
export function RegularRuns({ squadId, items, isAdmin, max }: { squadId: string; items: Item[]; isAdmin: boolean; max: number }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(addScheduleAction, null);
  const [offset, setOffset] = useState<number | null>(null);
  const [days, setDays] = useState<number[]>([]);
  const [time, setTime] = useState("11:30");

  // Read after load, so the server and browser render the same HTML.
  useEffect(() => setOffset(new Date().getTimezoneOffset()), []);
  useEffect(() => {
    if (state?.ok) {
      setDays([]);
      router.refresh();
    }
  }, [state, router]);

  const minute = parseClock(time);
  const utc = offset !== null && minute !== null && days.length > 0 ? localToUtc(days, minute, offset) : null;

  return (
    <section className="card" aria-label="Regular runs">
      <h2>Regular runs</h2>
      <p className="muted small">At these times, everyone in the squad gets asked if anyone&apos;s running. Nobody is signed up to run.</p>
      {items.length === 0 ? (
        <p className="muted small">None yet.</p>
      ) : (
        <ul className="list" data-testid="regular-runs">
          {items.map((s) => {
            const local = offset === null ? null : utcToLocal(s.days, s.minuteUtc, offset);
            return (
              <li key={s.id} className="spread">
                <span>
                  <strong>{s.restaurantName}</strong>{" "}
                  <span className="muted small">· {local ? describeSchedule(local.days, local.minute) : "…"}</span>
                </span>
                {isAdmin ? (
                  <button
                    type="button"
                    className="link"
                    onClick={async () => {
                      await removeScheduleAction(squadId, s.id);
                      router.refresh();
                    }}
                  >
                    Remove
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {isAdmin && items.length < max ? (
        <form action={action} aria-label="Add a regular run">
          <div className="field">
            <label htmlFor="schedule-restaurant">Restaurant</label>
            <input id="schedule-restaurant" name="restaurantName" maxLength={60} placeholder="Taco Bell" autoComplete="off" required />
          </div>
          <fieldset className="field">
            <legend>Days</legend>
            <div className="row">
              {DAY_NAMES.map((name, d) => (
                <label key={name} className="row" style={{ gap: 4 }}>
                  <input
                    type="checkbox"
                    checked={days.includes(d)}
                    onChange={(e) => setDays((cur) => (e.target.checked ? [...cur, d].sort() : cur.filter((x) => x !== d)))}
                  />
                  {name}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor="schedule-time">Time</label>
            <input id="schedule-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
            <p className="muted small" style={{ marginTop: 4 }}>
              Your phone&apos;s time. When the clocks change, the alert moves by an hour; edit it then.
            </p>
          </div>
          <input type="hidden" name="squadId" value={squadId} />
          <input type="hidden" name="days" value={utc?.days ?? ""} />
          <input type="hidden" name="minuteUtc" value={utc?.minuteUtc ?? ""} />
          {state && !state.ok ? (
            <p className="error" role="alert">
              {state.error}
            </p>
          ) : null}
          <button type="submit" disabled={pending || !utc}>
            Add regular run
          </button>
        </form>
      ) : null}
    </section>
  );
}
