/**
 * Identicons: symmetric patterns of coloured blocks, drawn in the browser.
 *
 * OPSEC: always generate from a RANDOM seed (newAvatarSeed), never from a
 * name or email, so an icon can't be traced back to a person. No photos, ever.
 */

const GRID = 5;
const HALF = Math.ceil(GRID / 2); // columns 0..2 are drawn, then mirrored

/** A short random seed. Store this; regenerate it for "Reroll". */
export function newAvatarSeed(): string {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** FNV-1a, run with a different salt per byte. Fast, tiny and deterministic. Not for security. */
function hashBytes(input: string, count: number): number[] {
  const out: number[] = [];
  for (let salt = 0; salt < count; salt++) {
    let h = 0x811c9dc5 ^ salt;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    out.push((h >>> 0) & 0xff);
  }
  return out;
}

export interface Identicon {
  /** grid[row][col] = true when the block is filled. Always left-right symmetric. */
  grid: boolean[][];
  hue: number;
  foreground: string;
  background: string;
}

export function identicon(seed: string): Identicon {
  const bytes = hashBytes(seed, 8);
  const hue = (((bytes[0] ?? 0) << 8) | (bytes[1] ?? 0)) % 360;

  const grid: boolean[][] = [];
  let filled = 0;
  for (let row = 0; row < GRID; row++) {
    const line: boolean[] = new Array(GRID).fill(false);
    for (let col = 0; col < HALF; col++) {
      const bit = row * HALF + col;
      const on = (((bytes[2 + (bit >> 3)] ?? 0) >> (bit & 7)) & 1) === 1;
      line[col] = on;
      line[GRID - 1 - col] = on;
      if (on) filled++;
    }
    grid.push(line);
  }
  if (filled === 0) grid[2]![2] = true; // never an empty square

  return {
    grid,
    hue,
    foreground: `hsl(${hue} 65% 45%)`,
    background: `hsl(${hue} 35% 93%)`,
  };
}

/** The icon as an SVG string, e.g. for a favicon-sized preview or server rendering. */
export function identiconSvg(seed: string, size = 64): string {
  const { grid, foreground, background } = identicon(seed);
  const cell = size / (GRID + 1);
  const pad = cell / 2;
  const rects: string[] = [];
  grid.forEach((line, row) =>
    line.forEach((on, col) => {
      if (on) rects.push(`<rect x="${pad + col * cell}" y="${pad + row * cell}" width="${cell}" height="${cell}"/>`);
    }),
  );
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">` +
    `<rect width="${size}" height="${size}" rx="${size * 0.18}" fill="${background}"/>` +
    `<g fill="${foreground}">${rects.join("")}</g></svg>`
  );
}
