import { createHash, randomBytes } from "node:crypto";

/**
 * Secret tokens for cookies and sign-in links. The raw token goes to the person;
 * the database keeps only its SHA-256 hash, so a leaked database can't be replayed.
 */

/** 256 random bits, URL-safe (43 characters). */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Quick shape check, so junk never reaches the database. */
export function isWellFormedToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}
