/**
 * When things go wrong: nudges, payment-history warnings, who pays first, appeals.
 * Pure: no database. See the plan's "When things go wrong" section.
 */
import { cleanText } from "../../lib/input.ts";
import { parseTip, type Cents } from "../payments/index.ts";

/** Unpaid runs older than this count toward a warning. */
export const OVERDUE_AFTER_DAYS = 7;
/** ...and anything older than this drops off. */
export const WARNING_WINDOW_DAYS = 60;
export const NUDGE_EVERY_HOURS = 24;
export const APPEAL_NOTE_MAX = 140;

const DAY = 24 * 60 * 60_000;

/** The window of picked-up times that can count toward a warning right now. */
export function warningWindow(now: Date): { from: Date; to: Date } {
  return { from: new Date(now.getTime() - WARNING_WINDOW_DAYS * DAY), to: new Date(now.getTime() - OVERDUE_AFTER_DAYS * DAY) };
}

/** Facts, not labels: "2 unpaid runs in the last 60 days". Null when there's nothing to say. */
export function warningLabel(unpaidRuns: number): string | null {
  if (unpaidRuns <= 0) return null;
  return `${unpaidRuns} unpaid ${unpaidRuns === 1 ? "run" : "runs"} in the last ${WARNING_WINDOW_DAYS} days`;
}

/** One friendly, private reminder a day at most. */
export function canNudge(lastNudgedAt: Date | null, now: Date): boolean {
  return !lastNudgedAt || now.getTime() - lastNudgedAt.getTime() >= NUDGE_EVERY_HOURS * 60 * 60_000;
}

/** Does this person pay up front on this run? */
export function paysFirst(input: { payMode: "pay_first" | "pay_after"; payFirstGuests: boolean; memberPayFirst: boolean; isGuest: boolean }): boolean {
  return input.payMode === "pay_first" || input.memberPayFirst || (input.payFirstGuests && input.isGuest);
}

/** Check an appeal: optional pre-tip and a short note. Throws InputError / RangeError with a friendly message. */
export function cleanAppeal(note: unknown, tip: unknown): { note: string | null; tipCents: Cents } {
  return {
    note: cleanText("note", note, { label: "Note", max: APPEAL_NOTE_MAX }),
    tipCents: parseTip(tip),
  };
}
