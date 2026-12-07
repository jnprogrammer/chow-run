"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RunView } from "@/modules/runs";

export const POLL_MS = 4000;

/**
 * The one place the browser fetches a run. Polling now; swap the body for
 * Server-Sent Events later without touching the screens.
 */
export async function fetchRunView(code: string): Promise<RunView | null> {
  const res = await fetch(`/api/runs/${encodeURIComponent(code)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Run fetch failed: ${res.status}`);
  return (await res.json()) as RunView;
}

export function useRunView(initial: RunView) {
  const [view, setView] = useState(initial);
  const [gone, setGone] = useState(false);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const next = await fetchRunView(initial.code);
      if (next) setView(next);
      else setGone(true);
    } catch {
      // Offline or a blip: keep showing the last good view and try again next tick.
    } finally {
      busy.current = false;
    }
  }, [initial.code]);

  const closed = view.status === "closed";
  useEffect(() => {
    // A closed run doesn't change any more: stop asking.
    if (closed) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, closed]);

  return { view, refresh, gone };
}

/** The current time, ticking every `everyMs`, for countdowns. */
export function useNow(everyMs = 10_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

export function cutoffText(cutoffAt: string | null, now: Date): string {
  if (!cutoffAt) return "no cutoff";
  const mins = Math.ceil((new Date(cutoffAt).getTime() - now.getTime()) / 60_000);
  if (mins <= 0) return "cutoff now";
  if (mins < 60) return `cutoff in ${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `cutoff in ${h} h${m ? ` ${m} min` : ""}`;
}
