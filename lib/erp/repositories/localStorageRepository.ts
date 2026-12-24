import {
  APP_MODE,
  getStorageKeys,
  LEGACY_DEMO_STATE_KEY,
  LEGACY_DEMO_USER_KEY,
  type AppMode,
} from '../config';
import { getInitialStateForMode } from '../emptyState';
import { INITIAL_ERP_STATE } from '../seed';
import type { ERPState } from '../types';
import type { ISyncERPRepository } from './types';

function sanitizeLoadedState(state: ERPState): ERPState {
  // Ensure legacy cached snapshots never keep a `password` property on ERPUser records.
  const users = state.users.map((u) => {
    const { password: _removed, ...profile } = u as unknown as Record<string, unknown>;
    void _removed;
    return profile as unknown as ERPState['users'][number];
  });
  return { ...state, users };
}

function isValidERPState(value: unknown): value is ERPState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<ERPState>;
  return (
    Array.isArray(candidate.depots) &&
    Array.isArray(candidate.commodities) &&
    Array.isArray(candidate.suppliers) &&
    Array.isArray(candidate.users) &&
    Array.isArray(candidate.customers) &&
    Array.isArray(candidate.fundAllocations) &&
    Array.isArray(candidate.purchases) &&
    Array.isArray(candidate.stockMovements) &&
    Array.isArray(candidate.salesOrders) &&
    Array.isArray(candidate.dispatches) &&
    Array.isArray(candidate.invoices) &&
    Array.isArray(candidate.payments) &&
    Array.isArray(candidate.expenses) &&
    Array.isArray(candidate.transportations) &&
    Array.isArray(candidate.auditLogs)
  );
}

/**
 * Browser localStorage implementation of `IERPRepository`.
 * This is the ONLY file in the project that directly accesses `window.localStorage`.
 *
 * Keys are strictly namespaced by `appMode` so Demo Mode records and future Production
 * records cannot mix or overwrite each other.
 */
export class LocalStorageERPRepository implements ISyncERPRepository {
  readonly mode = 'local-storage' as const;
  readonly appMode: AppMode;
  private readonly stateKey: string;
  private readonly userKey: string;

  constructor(appMode: AppMode = APP_MODE) {
    this.appMode = appMode;
    const keys = getStorageKeys(appMode);
    this.stateKey = keys.stateKey;
    this.userKey = keys.userKey;
  }

  private getDefaultState(): ERPState {
    return getInitialStateForMode(this.appMode);
  }

  loadStateSync(): ERPState {
    const fallback = this.getDefaultState();
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = window.localStorage.getItem(this.stateKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        return isValidERPState(parsed) ? sanitizeLoadedState(parsed) : fallback;
      }

      // One-time migration read from legacy key ONLY in Demo Mode.
      // Production Mode never reads legacy demo data.
      if (this.appMode === 'demo') {
        const legacyRaw = window.localStorage.getItem(LEGACY_DEMO_STATE_KEY);
        if (legacyRaw) {
          const parsedLegacy: unknown = JSON.parse(legacyRaw);
          if (isValidERPState(parsedLegacy)) {
            return sanitizeLoadedState(parsedLegacy);
          }
        }
      }

      return fallback;
    } catch {
      return fallback;
    }
  }

  saveStateSync(state: ERPState): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(this.stateKey, JSON.stringify(state));
    } catch {
      // Storage quota exceeded or unavailable in restricted browser context
    }
  }

  /**
   * Resets ONLY Demo Mode records back to the sample seed dataset.
   * Refuses to overwrite or seed Production Mode records.
   */
  resetDemoStateSync(): ERPState {
    if (this.appMode !== 'demo') {
      return this.loadStateSync();
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          this.stateKey,
          JSON.stringify(INITIAL_ERP_STATE)
        );
        window.localStorage.removeItem(LEGACY_DEMO_STATE_KEY);
      } catch {
        // Ignore storage write errors
      }
    }
    return INITIAL_ERP_STATE;
  }

  loadCurrentUserIdSync(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      const current = window.localStorage.getItem(this.userKey);
      if (current) return current;
      if (this.appMode === 'demo') {
        return window.localStorage.getItem(LEGACY_DEMO_USER_KEY);
      }
      return null;
    } catch {
      return null;
    }
  }

  saveCurrentUserIdSync(userId: string | null): void {
    if (typeof window === 'undefined') return;
    try {
      if (userId) {
        window.localStorage.setItem(this.userKey, userId);
      } else {
        window.localStorage.removeItem(this.userKey);
        if (this.appMode === 'demo') {
          window.localStorage.removeItem(LEGACY_DEMO_USER_KEY);
        }
      }
    } catch {
      // Ignore storage write errors
    }
  }

  async loadState(): Promise<ERPState> {
    return this.loadStateSync();
  }

  async saveState(state: ERPState): Promise<void> {
    this.saveStateSync(state);
  }

  async resetDemoState(): Promise<ERPState> {
    return this.resetDemoStateSync();
  }

  async loadCurrentUserId(): Promise<string | null> {
    return this.loadCurrentUserIdSync();
  }

  async saveCurrentUserId(userId: string | null): Promise<void> {
    this.saveCurrentUserIdSync(userId);
  }
}
