/**
 * What each alert says. Pure: no database. Short, plain, and only what the run title
 * already says: restaurant + date. Never a location, unit or anyone else's money.
 */
import { formatUsd } from "../payments/index.ts";

export interface Message {
  title: string;
  body: string;
  url: string;
}

const runUrl = (code: string) => `/r/${code}`;

export function runStarted(runner: string, title: string, code: string, cutoff: string | null): Message {
  return { title: `${runner} started a run`, body: `${title}${cutoff ? ` · ${cutoff}` : ""}. Tap to add your order.`, url: runUrl(code) };
}

export function cutoffSoon(title: string, code: string, minutes: number): Message {
  return { title: `Cutoff in ${minutes} min`, body: `${title}. Last chance to add or change your order.`, url: runUrl(code) };
}

export function foodsHere(title: string, code: string, owedCents: number | null): Message {
  return {
    title: "Food's here",
    body: owedCents && owedCents > 0 ? `${title}. You owe the runner ${formatUsd(owedCents)}.` : `${title}. Come grab it.`,
    url: runUrl(code),
  };
}

export function reminder(title: string, code: string, owedCents: number): Message {
  return { title: "Reminder from the runner", body: `Your share for ${title} is ${formatUsd(owedCents)}.`, url: runUrl(code) };
}

export function appealReceived(title: string, code: string): Message {
  return { title: "Someone appealed", body: `${title}. They're offering to pay up front.`, url: runUrl(code) };
}

/** A squad's regular run: ask whether anyone's running. Opens "Start a run" filled in. */
export function runTime(restaurant: string, squadName: string, squadId: string): Message {
  const q = new URLSearchParams({ squad: squadId, restaurant });
  return { title: `${restaurant} time?`, body: `${squadName} usually orders now. Anyone running? Tap to start the run.`, url: `/new?${q}` };
}

/** Only same-site paths go into an alert, so a tap can never open somewhere else. */
export function isSafeUrl(url: string): boolean {
  return /^\/(?![/\\])/.test(url);
}
