import type { AppMode } from '../config';
import type { ERPState } from '../types';

/**
 * Storage repository contract for Agroshore ERP.
 *
 * Phase 1 (current): implemented by `localStorageRepository` with isolated keys per `AppMode`.
 * Phase 2 (future):  implement with Supabase PostgreSQL queries and Supabase Auth
 *                    (e.g. `supabaseRepository.ts`) without changing UI or domain services.
 */
export interface IERPRepository {
  readonly mode: 'local-storage' | 'supabase';
  readonly appMode: AppMode;
  loadState(): Promise<ERPState>;
  saveState(state: ERPState): Promise<void>;
  resetDemoState(): Promise<ERPState>;
  loadCurrentUserId(): Promise<string | null>;
  saveCurrentUserId(userId: string | null): Promise<void>;
}

/**
 * Synchronous snapshot adapter used strictly by the browser localStorage repository
 * to support instant optimistic UI transitions while remaining replaceable by async RPCs.
 */
export interface ISyncERPRepository extends IERPRepository {
  loadStateSync(): ERPState;
  saveStateSync(state: ERPState): void;
  resetDemoStateSync(): ERPState;
  loadCurrentUserIdSync(): string | null;
  saveCurrentUserIdSync(userId: string | null): void;
}
