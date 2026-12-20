// Inline SVG illustrations for the landing page. Decorative: hidden from screen readers.
const ink = '#16181d';
const brand = '#0f7a4a';
const green = '#0a6b3a';

export function ExcelToPhone() {
  return (
    <svg viewBox="0 0 600 320" role="img" aria-label="An Excel sheet becomes a calculator on a phone" style={{ width: '100%', height: 'auto' }}>
      {/* sheet (vertically centred on the phone: y=160) */}
      <g transform="translate(0 20)">
        <rect x="8" y="40" width="230" height="200" rx="12" fill="#fff" stroke="#bcd9c3" strokeWidth="3" />
        <rect x="8" y="40" width="230" height="34" rx="12" fill="#1d7a46" />
        <rect x="8" y="62" width="230" height="12" fill="#1d7a46" />
        <text x="24" y="63" fontSize="18" fontWeight="700" fill="#fff">Excel</text>
        {[0, 1, 2, 3, 4].map((r) => (
          <g key={r}>
            <rect x="20" y={88 + r * 30} width="70" height="20" rx="3" fill="#eef6f0" />
            <rect x="98" y={88 + r * 30} width="62" height="20" rx="3" fill={r === 4 ? '#ffe9a8' : '#fff'} stroke="#cfe3d5" />
            <rect x="168" y={88 + r * 30} width="58" height="20" rx="3" fill={r === 4 ? '#c9efd6' : '#fff'} stroke="#cfe3d5" />
          </g>
        ))}
        <text x="197" y="223" fontSize="13" fontWeight="700" fill={green} textAnchor="middle">fx</text>
      </g>

      {/* arrow */}
      <g>
        <path d="M276 160 H340" stroke={brand} strokeWidth="8" strokeLinecap="round" />
        <path d="M322 138 L346 160 L322 182" fill="none" stroke={brand} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* phone (shifted right to leave room for the arrow and badge) */}
      <g transform="translate(40 0)">
        <rect x="350" y="8" width="190" height="304" rx="28" fill={ink} />
        <rect x="360" y="22" width="170" height="276" rx="20" fill="#fff" />
        <rect x="440" y="12" width="30" height="5" rx="2.5" fill="#444" />
        <rect x="374" y="40" width="100" height="12" rx="6" fill="#d5d8de" />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x="374" y={66 + i * 38} width="142" height="28" rx="8" fill="#f4f6f9" stroke="#d5d8de" strokeWidth="2" />
            <rect x="384" y={76 + i * 38} width={50 + i * 14} height="8" rx="4" fill="#b8bfcc" />
          </g>
        ))}
        <rect x="374" y="184" width="142" height="34" rx="10" fill={brand} />
        <text x="445" y="207" fontSize="16" fontWeight="700" fill="#fff" textAnchor="middle">Calculate</text>
        <rect x="374" y="230" width="142" height="54" rx="10" fill="#e7f4ec" stroke="#a9d8bb" strokeWidth="2" />
        <text x="445" y="262" fontSize="26" fontWeight="800" fill={green} textAnchor="middle">$48.58</text>
      </g>

      {/* match badge */}
      <g transform="translate(260 200)">
        <rect width="108" height="36" rx="18" fill="#fff" stroke={green} strokeWidth="3" />
        <circle cx="20" cy="18" r="10" fill={green} />
        <path d="M15 18 l4 4 l7 -8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <text x="40" y="23.5" fontSize="14" fontWeight="700" fill={green}>Matches</text>
      </g>
    </svg>
  );
}

const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function IconUpload() {
  return (
    <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden>
      <rect x="14" y="8" width="36" height="48" rx="5" {...common} />
      <path d="M32 44 V24 M23 32 L32 23 L41 32" {...common} />
    </svg>
  );
}
export function IconCheck() {
  return (
    <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden>
      <path d="M32 6 L54 14 V32 C54 45 44 54 32 58 C20 54 10 45 10 32 V14 Z" {...common} />
      <path d="M22 33 l7 7 l14 -16" {...common} />
    </svg>
  );
}
export function IconShare() {
  return (
    <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden>
      <rect x="8" y="8" width="20" height="20" rx="3" {...common} />
      <rect x="36" y="8" width="20" height="20" rx="3" {...common} />
      <rect x="8" y="36" width="20" height="20" rx="3" {...common} />
      <path d="M38 38 h6 M50 38 h6 M38 46 h4 M48 44 v12 M38 56 h10" {...common} />
    </svg>
  );
}
export function IconPhone() {
  return (
    <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden>
      <rect x="18" y="6" width="28" height="52" rx="6" {...common} />
      <path d="M28 50 h8" {...common} />
    </svg>
  );
}
export function IconLock() {
  return (
    <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden>
      <rect x="14" y="28" width="36" height="28" rx="5" {...common} />
      <path d="M22 28 V20 a10 10 0 0 1 20 0 V28" {...common} />
      <circle cx="32" cy="42" r="3" fill="currentColor" />
    </svg>
  );
}
export function IconBook() {
  return (
    <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden>
      <path d="M10 12 h18 a4 4 0 0 1 4 4 v40 a4 4 0 0 0 -4 -4 H10 Z M54 12 H36 a4 4 0 0 0 -4 4 v40 a4 4 0 0 1 4 -4 h18 Z" {...common} />
    </svg>
  );
}
export function IconTick() {
  return (
    <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden>
      <circle cx="32" cy="32" r="24" {...common} />
      <path d="M21 33 l8 8 l15 -17" {...common} />
    </svg>
  );
}
