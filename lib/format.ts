// Small Excel number-format renderer for answers (decimals, thousands, %, currency, common dates).
import type { CellValue } from '@/lib/engine/types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function serialToDate(n: number): Date {
  return new Date(Date.UTC(1899, 11, 30) + Math.round(n * 86400000));
}
export function dateToSerial(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000 + 25569;
}
export function serialToIso(n: number): string {
  return serialToDate(n).toISOString().slice(0, 10);
}

function groupThousands(s: string): string {
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatDate(n: number, fmt: string): string {
  const d = serialToDate(n);
  const p2 = (x: number) => String(x).padStart(2, '0');
  return fmt
    .replace(/"[^"]*"/g, (m) => m.slice(1, -1))
    .replace(/yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d/gi, (t) => {
      switch (t.toLowerCase()) {
        case 'yyyy': return String(d.getUTCFullYear());
        case 'yy': return String(d.getUTCFullYear()).slice(-2);
        case 'mmmm': return MONTHS[d.getUTCMonth()];
        case 'mmm': return MONTHS[d.getUTCMonth()].slice(0, 3);
        case 'mm': return p2(d.getUTCMonth() + 1);
        case 'm': return String(d.getUTCMonth() + 1);
        case 'dddd': return DAYS[d.getUTCDay()];
        case 'ddd': return DAYS[d.getUTCDay()].slice(0, 3);
        case 'dd': return p2(d.getUTCDate());
        default: return String(d.getUTCDate());
      }
    });
}

export function formatValue(v: CellValue, numFmt?: string): string {
  if (v === null) return '';
  if (typeof v === 'object') return 'Not available';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'string') return v;
  if (!Number.isFinite(v)) return 'Not available';
  const fmt = (numFmt ?? 'General').split(';')[0];
  const bare = fmt.replace(/"[^"]*"|\[[^\]]*\]/g, '');
  if (/[dy]/i.test(bare) && !/[0#]/.test(bare)) return formatDate(v, fmt);
  const percent = bare.includes('%');
  const dec = /\.([0#]+)/.exec(bare)?.[1].length ?? (fmt === 'General' ? undefined : 0);
  const num = percent ? v * 100 : v;
  let body: string;
  if (dec === undefined) body = String(Number(num.toPrecision(12)));
  else {
    const fixed = Math.abs(num).toFixed(dec);
    const [i, f] = fixed.split('.');
    body = (bare.includes(',') ? groupThousands(i) : i) + (f ? `.${f}` : '');
    if (num < 0 && Number(fixed) !== 0) body = `-${body}`;
  }
  const lit = [...fmt.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
  const sym = /\[\$([^\]-]*)/.exec(fmt)?.[1] ?? (/[$€£¥]/.exec(bare)?.[0] ?? '');
  let out = body;
  if (sym) out = body.startsWith('-') ? `-${sym}${body.slice(1)}` : sym + body;
  if (percent) out += '%';
  // literal text after the number placeholder, e.g. 0.00"x"
  const after = /["]([^"]*)["]\s*$/.exec(fmt);
  if (after && lit.length) out += after[1];
  return out;
}
