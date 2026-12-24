import type { AppMode } from './config';
import { INITIAL_ERP_STATE } from './seed';
import type { ERPState } from './types';

/**
 * Clean empty-state configuration for a future Production environment.
 * Contains zero fictional depots, commodities, suppliers, customers, users, or transactions.
 */
export const EMPTY_ERP_STATE: ERPState = {
  depots: [],
  commodities: [],
  suppliers: [],
  users: [],
  customers: [],
  fundAllocations: [],
  purchases: [],
  stockMovements: [],
  salesOrders: [],
  dispatches: [],
  invoices: [],
  payments: [],
  expenses: [],
  transportations: [],
  auditLogs: [],
};

/**
 * Returns the initial dataset strictly matching the active mode.
 * Production Mode NEVER falls back to fictional demo records.
 */
export function getInitialStateForMode(mode: AppMode): ERPState {
  return mode === 'demo' ? INITIAL_ERP_STATE : EMPTY_ERP_STATE;
}
