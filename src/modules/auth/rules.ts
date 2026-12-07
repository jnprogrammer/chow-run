/**
 * Sign-in rules: tokens, email checks, timings and the email text. Pure: no database.
 */
import { createHash, randomBytes } from "node:crypto";

export const LINK_TTL_MIN = 15;
export const SESSION_DAYS = 90;
export const LINKS_PER_HOUR = 5;
/** Across everyone: stops the sign-in form being used to send lots of email. */
export const LINKS_PER_MINUTE_ALL = 30;
export const SESSION_COOKIE = "chowrun_session";

/** 256 random bits, URL-safe. Used for sign-in links and session cookies. */
export function newSecret(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSecret(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function isWellFormedSecret(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

/** Lowercased and trimmed, or null if it isn't an email address. */
export function normaliseEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

export function linkExpiry(now: Date): Date {
  return new Date(now.getTime() + LINK_TTL_MIN * 60_000);
}

export function sessionExpiry(now: Date): Date {
  return new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60_000);
}

/** Only same-site paths are allowed as a place to go after signing in. */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  return /^\/(?![/\\])[A-Za-z0-9/_\-?=&%.]*$/.test(value) ? value : "/";
}

/** The sign-in email. Plain text, no tracking, nothing about units or locations. */
export function signInEmail(url: string): { subject: string; text: string } {
  return {
    subject: "Your Chow Run sign-in link",
    text: [
      "Tap this link to sign in to Chow Run:",
      "",
      url,
      "",
      `It works once and expires in ${LINK_TTL_MIN} minutes.`,
      "If you didn't ask for it, you can ignore this email.",
    ].join("\n"),
  };
}
