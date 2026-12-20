import type { CalcConfig, Detection, MatchReport, PlanId } from '@/lib/types';
import type { Preflight } from '@/lib/workbook/preflight';

export type Profile = { id: string; email: string; fullName?: string; phone?: string; country?: string; timezone: string; isAdmin: boolean; createdAt: string };

export type Subscription = {
  userId: string;
  provider: 'paddle' | 'dev';
  plan: PlanId;
  interval: 'month' | 'year';
  status: 'active' | 'past_due' | 'canceled' | 'expired';
  providerCustomerId?: string;
  providerSubscriptionId?: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd: boolean;
  updatedAt: string;
};

export type CalcStatus = 'draft' | 'preview' | 'published' | 'unpublished';
export type Calculator = {
  id: string;
  ownerId: string;
  slug: string;
  title: string;
  description: string;
  status: CalcStatus;
  liveVersionId?: string;
  trialRunsUsed: number;
  saveMode: 'off' | 'optional' | 'required';
  branding: { color?: string; hideBadge?: boolean; contactEmail?: string };
  runSeq: number;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  previewExpiresAt?: string;
};

export type Version = {
  id: string;
  calculatorId: string;
  versionNo: number;
  sourceFilename: string;
  sourceSha256: string;
  engine: string;
  engineVersion: string;
  preflight?: Preflight;
  detection?: Detection;
  config?: CalcConfig;
  matchReport?: MatchReport;
  status: 'processing' | 'ready' | 'failed';
  error?: string;
  createdAt: string;
};

export type Run = {
  id: number;
  calculatorId: string;
  versionId: string;
  source: 'trial' | 'owner' | 'public';
  referenceNo: number;
  inputs: Record<string, unknown>;
  outputs: Record<string, unknown>;
  saved: boolean;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  note?: string;
  createdAt: string;
};

export type SupportRequest = {
  id: string;
  userId?: string;
  email?: string;
  versionId?: string;
  kind: 'help' | 'done_for_you';
  message?: string;
  fileKey?: string;
  status: 'open' | 'in_progress' | 'done';
  createdAt: string;
};

export type RunQuery = { q?: string; from?: string; to?: string; savedOnly?: boolean; offset?: number; limit?: number };

export interface Store {
  getProfile(id: string): Promise<Profile | null>;
  getProfileByEmail(email: string): Promise<Profile | null>;
  upsertProfile(email: string, patch?: Partial<Profile>): Promise<Profile>;
  listProfiles(): Promise<Profile[]>;
  saveCode(email: string, codeHash: string, expiresAt: number): Promise<void>;
  consumeCode(email: string, codeHash: string): Promise<boolean>;
  getSubscription(userId: string): Promise<Subscription | null>;
  getSubscriptionByProviderId(id: string): Promise<Subscription | null>;
  putSubscription(s: Subscription): Promise<void>;
  createCalculator(c: Omit<Calculator, 'id' | 'createdAt' | 'updatedAt' | 'runSeq' | 'trialRunsUsed'>): Promise<Calculator>;
  getCalculator(id: string): Promise<Calculator | null>;
  getCalculatorBySlug(slug: string): Promise<Calculator | null>;
  listCalculators(ownerId?: string): Promise<Calculator[]>;
  updateCalculator(id: string, patch: Partial<Calculator>): Promise<Calculator>;
  deleteCalculator(id: string): Promise<void>;
  createVersion(v: Omit<Version, 'id' | 'createdAt' | 'versionNo'>): Promise<Version>;
  getVersion(id: string): Promise<Version | null>;
  listVersions(calculatorId: string): Promise<Version[]>;
  updateVersion(id: string, patch: Partial<Version>): Promise<Version>;
  addRun(r: Omit<Run, 'id' | 'referenceNo' | 'createdAt'>): Promise<Run>;
  getRun(calculatorId: string, referenceNo: number): Promise<Run | null>;
  updateRun(id: number, patch: Partial<Run>): Promise<Run>;
  listRuns(calculatorId: string, opts: RunQuery): Promise<{ rows: Run[]; total: number }>;
  /** Atomically count a run against the owner's monthly quota; ok=false when already at the limit. */
  takeQuota(ownerId: string, limit: number): Promise<{ ok: boolean; used: number }>;
  getUsage(ownerId: string): Promise<number>;
  addSupport(r: Omit<SupportRequest, 'id' | 'createdAt' | 'status'>): Promise<SupportRequest>;
  listSupport(): Promise<SupportRequest[]>;
  updateSupport(id: string, patch: Partial<SupportRequest>): Promise<void>;
}

/** Private file storage for workbooks and serialized engine models. */
export interface Files {
  put(key: string, bytes: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<void>;
}
