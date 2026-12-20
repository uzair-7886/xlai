export type CellRef = { sheet: string; address: string };
export type CellValue = number | string | boolean | null | { error: string };

export interface EngineModel {
  evaluate(): void;
  getValue(sheet: string, address: string): CellValue;
  setValue(sheet: string, address: string, value: CellValue): void;
  serialize(): Uint8Array;
}

export interface LoadContext {
  /** "Sheet!A1" -> formula as stored in the file (used to repair known import bugs). */
  formulas: ReadonlyMap<string, string>;
  timezone?: string;
}

export interface CalcEngine {
  readonly name: string;
  readonly version: string;
  supportsFunction(name: string): boolean;
  load(xlsx: Uint8Array, ctx: LoadContext): Promise<EngineModel & { repaired?: string[] }>;
  deserialize(bytes: Uint8Array): EngineModel;
}
