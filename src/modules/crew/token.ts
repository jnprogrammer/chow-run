import { createHash, randomBytes } from "node:crypto";

/**
 * Guest tokens let someone come back to a run and edit their order without an account.
 * The token lives only in that person's cookie; the database keeps its SHA-256 hash.
 */

/** 256 random bits, URL-safe. */
export function newGuestToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashGuestToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Quick shape check, so junk cookies never reach the database. */
export function isWellFormedToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

/** One cookie per run, named after its join code: "cr_K7QF3M". */
const COOKIE_PREFIX = "cr_";

export function runCookieName(code: string): string {
  return `${COOKIE_PREFIX}${code}`;
}

/** The join code from a cookie name, or null if the cookie isn't one of ours. */
export function codeFromCookieName(name: string): string | null {
  if (!name.startsWith(COOKIE_PREFIX)) return null;
  const code = name.slice(COOKIE_PREFIX.length);
  return /^[A-Z0-9]{4,12}$/.test(code) ? code : null;
}
