import { verifyDemoCredential } from '../auth/demoAuth';
import type { AppMode } from '../config';
import type { ERPState, ERPUser, UserRole } from '../types';
import { fail, type ServiceResult } from './helpers';

/**
 * Isolated demonstration authentication & session resolution service.
 *
 * - Credentials are NEVER read from `ERPUser` business records.
 * - Demo Mode checks the isolated credential store in `lib/erp/auth/demoAuth.ts`.
 * - Production Mode rejects demo login until Supabase Auth (`signInWithPassword`) is connected.
 */
export function authenticateWithCredentials(
  state: ERPState,
  email: string,
  password: string,
  mode: AppMode = 'demo'
): ServiceResult<ERPUser> {
  if (mode !== 'demo') {
    return fail(
      'Production authentication is not connected yet. Configure Supabase Auth before signing in.'
    );
  }
  const normalized = email.trim().toLowerCase();
  const user = state.users.find((u) => u.email.toLowerCase() === normalized);
  if (!user || !verifyDemoCredential(normalized, password, mode)) {
    return fail('Invalid email or password.');
  }
  if (!user.active) return fail('This account has been deactivated by Admin.');
  return {
    ok: true,
    data: user,
    notice: `Signed in as ${user.name}`,
    noticeType: 'success',
  };
}

export function resolveUserById(
  state: ERPState,
  userId: string
): ServiceResult<ERPUser> {
  const user = state.users.find((u) => u.id === userId);
  if (!user) return fail('User not found.');
  if (!user.active) return fail('This account is inactive.');
  return {
    ok: true,
    data: user,
    notice: `Signed in as ${user.name}`,
    noticeType: 'success',
  };
}

export function resolveActiveUserByRole(
  state: ERPState,
  role: UserRole,
  depotId?: string
): ServiceResult<ERPUser> {
  const user = state.users.find(
    (u) =>
      u.role === role &&
      u.active &&
      (role !== 'DEPOT' || !depotId || u.assignedDepotId === depotId)
  );
  if (!user) return fail('No active account found for this role.');
  return {
    ok: true,
    data: user,
    notice: `Switched to ${user.name} (${role})`,
    noticeType: 'success',
  };
}
