import { localFiles, localStore } from './local';
export type * from './types';

// Local mode (JSON file + ./data/files). The Supabase adapter plugs in here;
// its schema is supabase/migrations/0001_init.sql.
export const store = localStore;
export const files = localFiles;
export const storeMode = 'local' as const;
