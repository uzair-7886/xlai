// The xlai logo. One source of truth: the mark is a tiny spreadsheet that reads
// left to right as  labels | boxes to fill in | the answer  (green, ticked = "matches Excel").
// The same drawing is used by the favicon (app/icon.svg) and the share image (app/opengraph-image.tsx).

export const BRAND = { main: '#0f7a4a', green: '#1f9d55', ink: '#16181d' } as const;

/** Geometry shared with app/icon.svg and the share image. 64x64 viewBox. */
const CELL = 12;
const GAP = 4;
const OFFSET = 10;

export function LogoMark({ size = 36, title }: { size?: number; title?: string }) {
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const x = OFFSET + c * (CELL + GAP);
      const y = OFFSET + r * (CELL + GAP);
      const answer = r === 2 && c === 2;
      cells.push(
        <rect
          key={`${r}${c}`}
          x={x}
          y={y}
          width={CELL}
          height={CELL}
          rx={3}
          fill={answer ? '#c9f2db' : '#fff'}
          fillOpacity={answer ? 1 : c === 0 ? 0.5 : 1}
        />,
      );
    }
  }
  const tx = OFFSET + 2 * (CELL + GAP);
  const ty = OFFSET + 2 * (CELL + GAP);
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      <rect width="64" height="64" rx="16" fill={BRAND.main} />
      {cells}
      <path d={`M${tx + 2.6} ${ty + 6.4} l2.8 2.9 l4.6 -5.6`} fill="none" stroke={BRAND.main} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark({ size = 24 }: { size?: number }) {
  return (
    <span style={{ fontSize: size, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1, color: BRAND.ink }}>
      xl<span style={{ color: BRAND.main }}>ai</span>
    </span>
  );
}

/** Mark + wordmark. `size` is the mark height in px. */
export default function Logo({ size = 36, label = true }: { size?: number; label?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.3 }}>
      <LogoMark size={size} />
      {label && <Wordmark size={size * 0.72} />}
    </span>
  );
}
