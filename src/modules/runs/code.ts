/**
 * Short join codes to drop in the group chat, e.g. "K7QF3M".
 * Leaves out look-alike characters (0/O, 1/I/L) so codes are easy to read aloud.
 */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

export function newShortCode(length = CODE_LENGTH): string {
  let code = "";
  const limit = 256 - (256 % CODE_ALPHABET.length); // rejection sampling avoids bias
  while (code.length < length) {
    const bytes = new Uint8Array(length * 2);
    crypto.getRandomValues(bytes);
    for (const b of bytes) {
      if (b < limit && code.length < length) code += CODE_ALPHABET[b % CODE_ALPHABET.length];
    }
  }
  return code;
}

/** Normalise what someone typed: case-insensitive, ignores spaces and dashes. */
export function normaliseCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, "");
}
