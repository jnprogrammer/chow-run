import { identicon } from "./identicon.ts";

interface AvatarProps {
  seed: string;
  /** Shown next to the icon so the crew can tell who's who. */
  initials?: string;
  size?: number;
}

/** A crew member's generated avatar. No photos, ever (see docs/PROJECT_PLAN.md, OPSEC). */
export function Avatar({ seed, initials, size = 40 }: AvatarProps) {
  const { grid, foreground, background } = identicon(seed);
  const cells = grid.length + 1;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <svg viewBox={`0 0 ${cells * 2} ${cells * 2}`} width={size} height={size} aria-hidden="true">
        <rect width={cells * 2} height={cells * 2} rx={cells * 0.36} fill={background} />
        <g fill={foreground}>
          {grid.flatMap((line, row) =>
            line.map((on, col) =>
              on ? <rect key={`${row}-${col}`} x={1 + col * 2} y={1 + row * 2} width={2} height={2} /> : null,
            ),
          )}
        </g>
      </svg>
      {initials ? <span style={{ fontWeight: 600 }}>{initials}</span> : null}
    </span>
  );
}
