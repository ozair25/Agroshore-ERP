/**
 * Application runtime mode separating demonstration data from future real business records.
 *
 * - 'demo':       Enables sample dataset (lib/erp/seed.ts), quick demo logins, account switcher,
 *                 and Reset Demo control inside isolated demo storage keys.
 * - 'production': Starts with an empty dataset (lib/erp/emptyState.ts), disables demo logins
 *                 and sample seeding, and uses isolated production storage keys.
 *
 * Configure via NEXT_PUBLIC_APP_MODE in environment variables ("demo" | "production").
 * Defaults to 'demo' until the real Supabase backend and authentication are connected.
 */
export type AppMode = 'demo' | 'production';

function resolveAppMode(): AppMode {
  const raw = process.env.NEXT_PUBLIC_APP_MODE?.trim().toLowerCase();
  if (raw === 'production') return 'production';
  return 'demo';
}

export const APP_MODE: AppMode = resolveAppMode();
export const isDemoMode: boolean = APP_MODE === 'demo';
export const isProductionMode: boolean = APP_MODE === 'production';

export function getStorageKeys(mode: AppMode) {
  if (mode === 'production') {
    return {
      stateKey: 'agroshore_erp_prod_state_v1',
      userKey: 'agroshore_erp_prod_user_v1',
    };
  }
  return {
    stateKey: 'agroshore_erp_demo_state_v1',
    userKey: 'agroshore_erp_demo_user_v1',
  };
}

/**
 * Legacy pre-namespaced keys read strictly as a one-time fallback in Demo Mode only.
 * Never accessed in Production Mode to prevent sample records leaking into real data.
 */
export const LEGACY_DEMO_STATE_KEY = 'agroshore_erp_state_v1';
export const LEGACY_DEMO_USER_KEY = 'agroshore_erp_current_user_v1';
