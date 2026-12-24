import { APP_MODE, type AppMode } from '../config';
import { LocalStorageERPRepository } from './localStorageRepository';
import type { IERPRepository, ISyncERPRepository } from './types';

export type { IERPRepository, ISyncERPRepository };
export { LocalStorageERPRepository } from './localStorageRepository';

/**
 * Active repository factory scoped strictly to `mode`.
 * To migrate to Supabase in Phase 2, return a `SupabaseERPRepository`
 * implementing `IERPRepository` when `mode === 'production'`.
 */
export function createERPRepository(mode: AppMode = APP_MODE): ISyncERPRepository {
  return new LocalStorageERPRepository(mode);
}

export const erpRepository: ISyncERPRepository = createERPRepository(APP_MODE);
