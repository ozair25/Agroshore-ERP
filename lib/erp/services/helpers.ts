import type { AuditLog, ERPState, ERPUser, UserRole } from '../types';

export type ToastType = 'success' | 'error' | 'info';

export interface ServiceResult<T = void> {
  ok: boolean;
  error?: string;
  notice?: string;
  noticeType?: ToastType;
  nextState?: ERPState;
  data?: T;
}

export function fail<T = void>(error: string): ServiceResult<T> {
  return { ok: false, error };
}

export function succeed<T = void>(
  nextState: ERPState,
  notice?: string,
  noticeType: ToastType = 'success',
  data?: T
): ServiceResult<T> {
  return { ok: true, nextState, notice, noticeType, data };
}

/** Round Metric Tons to 3 decimals (1 KG precision) to prevent float drift. */
export function roundMT(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 1000) / 1000;
}

export function nextSeq(prefix: string, count: number): string {
  return `${prefix}-${String(count + 1).padStart(4, '0')}`;
}

/**
 * Generates a collision-free monotonic reference number based on the highest
 * existing numeric suffix matching `${prefix}-NNNN`.
 */
export function nextRefSeq(prefix: string, existingRefs: string[]): string {
  let maxNum = 0;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escaped}-(\\d+)$`);
  for (const ref of existingRefs) {
    const match = pattern.exec(ref);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(4, '0')}`;
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function makeAudit(
  user: ERPUser | null,
  module: string,
  action: string,
  recordAffected: string,
  reference: string,
  details: string
): AuditLog {
  return {
    id: makeId('aud'),
    timestamp: new Date().toISOString(),
    userId: user?.id || 'system',
    userName: user?.name || 'System',
    userRole: user?.role || ('ADMIN' as UserRole),
    module,
    action,
    recordAffected,
    reference,
    details,
  };
}

export function appendAudit(state: ERPState, entry: AuditLog): AuditLog[] {
  return [entry, ...state.auditLogs];
}
