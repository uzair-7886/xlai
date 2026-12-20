import { serialToIso } from '@/lib/format';
import type { CalcConfig, FieldType } from '@/lib/types';

/** What a visitor's browser may see: labels and rules only. No cell addresses, no formulas. */
export type PublicField = {
  id: string;
  label: string;
  type: FieldType;
  unit?: string;
  help?: string;
  options?: string[];
  required: boolean;
  min?: number;
  max?: number;
  decimals?: number;
  /** Prefilled value as shown to the visitor (percent ×100, dates as YYYY-MM-DD). */
  initial: string;
  example?: string;
  section: string;
};

export type PublicConfig = { sections: Array<{ id: string; title: string }>; fields: PublicField[]; outputLabels: Record<string, string> };

const trimNum = (n: number) => String(Number(n.toPrecision(12)));

export function toPublicConfig(cfg: CalcConfig): PublicConfig {
  const fields: PublicField[] = cfg.inputs
    .filter((i) => i.enabled)
    .map((i) => {
      let initial = '';
      let example: string | undefined;
      const d = i.default;
      if (d !== null && d !== undefined && d !== '') {
        if (i.type === 'percent' && typeof d === 'number') initial = trimNum(d * 100);
        else if (i.type === 'date' && typeof d === 'number') initial = serialToIso(d);
        else if (i.type === 'yesno') initial = typeof d === 'boolean' ? (d ? 'Yes' : 'No') : String(d);
        else initial = String(d);
        if (i.type === 'number' || i.type === 'currency') example = typeof d === 'number' ? d.toLocaleString('en-US', { maximumFractionDigits: 6 }) : undefined;
      }
      return {
        id: i.id,
        label: i.label,
        type: i.type,
        unit: i.unit,
        help: i.help,
        options: i.type === 'yesno' ? ['Yes', 'No'] : i.options,
        required: i.required,
        min: i.min === undefined ? undefined : i.type === 'percent' ? i.min * 100 : i.min,
        max: i.max === undefined ? undefined : i.type === 'percent' ? i.max * 100 : i.max,
        decimals: i.decimals,
        initial,
        example,
        section: i.section,
      };
    });
  const used = new Set(fields.map((f) => f.section));
  return {
    sections: cfg.sections.filter((s) => used.has(s.id)).map((s) => ({ id: s.id, title: s.title })),
    fields,
    outputLabels: Object.fromEntries(cfg.outputs.filter((o) => o.enabled).map((o) => [o.id, o.label])),
  };
}
