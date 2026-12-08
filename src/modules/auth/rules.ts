/** Sign-in rules. Pure: no database. */
import { InputError } from "../../lib/input.ts";

export const MAGIC_LINK_TTL_MIN = 15;
export const SESSION_DAYS = 90;
/** Sign-in emails per address per hour, so nobody can flood someone's inbox. */
export const MAX_LINKS_PER_HOUR = 5;
export const SESSION_COOKIE = "chow_session";

/** Trim and lower-case. Any personal email works; we never require a .mil address. */
export function normaliseEmail(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!email) throw new InputError("email", "Email is required.");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new InputError("email", "That email doesn't look right.");
  }
  return email;
}

export function signInEmail(link: string): { subject: string; text: string } {
  return {
    subject: "Your Chow Run sign-in link",
    text:
      `Tap to sign in to Chow Run:\n\n${link}\n\n` +
      `The link works once and expires in ${MAGIC_LINK_TTL_MIN} minutes.\n` +
      `If you didn't ask for it, you can ignore this email.`,
  };
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}
