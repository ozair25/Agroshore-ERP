import { APP_MODE, type AppMode } from '../config';

/**
 * Isolated Demo Mode credential registry.
 *
 * Keeps demo login passwords completely separate from `ERPUser` business profile records
 * and from Production Mode authentication (future Supabase Auth).
 *
 * NEVER used or seeded when `mode === 'production'`.
 */
const DEMO_CREDS_STORAGE_KEY = 'agroshore_erp_demo_creds_v1';

const INITIAL_DEMO_CREDENTIALS: Record<string, string> = {
  'admin@agroshore.in': 'demo',
  'depot1@agroshore.in': 'demo',
  'depot2@agroshore.in': 'demo',
  'depot3@agroshore.in': 'demo',
  'depot4@agroshore.in': 'demo',
  'depot5@agroshore.in': 'demo',
  'sales@agroshore.in': 'demo',
};

function readDemoCredentials(mode: AppMode): Record<string, string> {
  if (mode !== 'demo') return {};
  if (typeof window === 'undefined') return { ...INITIAL_DEMO_CREDENTIALS };
  try {
    const raw = window.localStorage.getItem(DEMO_CREDS_STORAGE_KEY);
    if (!raw) return { ...INITIAL_DEMO_CREDENTIALS };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...INITIAL_DEMO_CREDENTIALS };
    }
    return { ...INITIAL_DEMO_CREDENTIALS, ...(parsed as Record<string, string>) };
  } catch {
    return { ...INITIAL_DEMO_CREDENTIALS };
  }
}

function writeDemoCredentials(mode: AppMode, creds: Record<string, string>): void {
  if (mode !== 'demo' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_CREDS_STORAGE_KEY, JSON.stringify(creds));
  } catch {
    // Ignore storage write errors in restricted contexts
  }
}

export function verifyDemoCredential(
  email: string,
  password: string,
  mode: AppMode = APP_MODE
): boolean {
  if (mode !== 'demo') return false;
  const creds = readDemoCredentials(mode);
  const expected = creds[email.trim().toLowerCase()];
  return typeof expected === 'string' && expected === password;
}

export function registerDemoCredential(
  email: string,
  password: string,
  mode: AppMode = APP_MODE
): void {
  if (mode !== 'demo') return;
  const normalized = email.trim().toLowerCase();
  const creds = readDemoCredentials(mode);
  creds[normalized] = password || 'demo';
  writeDemoCredentials(mode, creds);
}

export function resetDemoCredentials(mode: AppMode = APP_MODE): void {
  if (mode !== 'demo' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      DEMO_CREDS_STORAGE_KEY,
      JSON.stringify(INITIAL_DEMO_CREDENTIALS)
    );
  } catch {
    // Ignore storage write errors
  }
}
