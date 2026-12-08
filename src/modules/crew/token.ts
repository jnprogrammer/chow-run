import { hashToken, isWellFormedToken, newToken } from "../../lib/token.ts";

/**
 * Guest tokens let someone come back to a run and edit their order without an account.
 * The token lives only in that person's cookie; the database keeps its SHA-256 hash.
 */
export const newGuestToken = newToken;
export const hashGuestToken = hashToken;
export { isWellFormedToken };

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
