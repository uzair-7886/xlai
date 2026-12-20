export type FieldType = 'number' | 'currency' | 'percent' | 'date' | 'choice' | 'yesno' | 'text';

export type InputField = {
  id: string;
  cell: string; // "Sheet!C5"
  label: string;
  unit?: string;
  type: FieldType;
  /** JS type of the cell's value in the file; used to coerce visitor input back. */
  valueType: 'number' | 'string' | 'boolean';
  min?: number;
  max?: number;
  step?: number;
  decimals?: number;
  default: number | string | boolean | null;
  required: boolean;
  section: string;
  help?: string;
  options?: string[];
  format?: string;
  enabled: boolean;
  needsReview?: boolean;
  score?: number;
};

export type OutputField = {
  id: string;
  cell: string;
  label: string;
  format?: string;
  main?: boolean;
  enabled: boolean;
  needsReview?: boolean;
  score?: number;
};

export type Section = { id: string; title: string; sheet: string };

export type CalcConfig = {
  title: string;
  description: string;
  sections: Section[];
  inputs: InputField[];
  outputs: OutputField[];
  /** Owner overrides of fixed (non-input) cells, "Sheet!B2" -> value. Applied on every run; the Excel file is never changed. */
  overrides?: Record<string, number | string | boolean>;
  overridesAt?: string;
};

export type Candidate = { cell: string; label: string; score: number; kind: 'input' | 'output' };

export type Detection = {
  config: CalcConfig;
  /** Lower-scoring "Maybe these too?" cells, unticked. */
  maybeInputs: InputField[];
  maybeOutputs: OutputField[];
  confidence: number;
  lowConfidence: boolean;
  lowConfidenceReasons: string[];
};

export type MatchReport = {
  total: number;
  matched: number;
  noCachedValue: number;
  mismatched: Array<{ cell: string; excel: string; ours: string }>;
  mismatchedTruncated: boolean;
  /** Only answer cells (set after detection). */
  answersTotal: number;
  answersMatched: number;
};

export type PlanId = 'starter' | 'pro' | 'business';
