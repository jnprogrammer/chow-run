/** Squad rules: names and invite codes. Pure: no database. */
import { randomBytes } from "node:crypto";
import { cleanText, InputError } from "../../lib/input.ts";

export const SQUAD_NAME_MAX = 40;
export const SQUAD_MEMBER_MAX = 60;
export const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const INVITE_LENGTH = 8;

export function cleanSquadName(value: unknown): string {
  const name = cleanText("name", value, { label: "Squad name", max: SQUAD_NAME_MAX });
  if (!name) throw new InputError("name", "Give the squad a name.");
  return name;
}

/** An 8-character invite code (look-alike characters left out). Longer than run codes: it lasts. */
export function newInviteCode(): string {
  let code = "";
  const limit = 256 - (256 % INVITE_ALPHABET.length);
  while (code.length < INVITE_LENGTH) {
    for (const b of randomBytes(INVITE_LENGTH * 2)) {
      if (b < limit && code.length < INVITE_LENGTH) code += INVITE_ALPHABET[b % INVITE_ALPHABET.length];
    }
  }
  return code;
}

export function normaliseInviteCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.toUpperCase().replace(/[\s-]/g, "");
  return /^[A-Z0-9]{8}$/.test(code) ? code : null;
}
