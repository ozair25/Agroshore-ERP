import type { ERPUser, ExpenseDepartment, UserPermissions } from './types';

/**
 * Centralized Role-Based Access Control (RBAC) & Depot Scoping module.
 *
 * All UI controls AND domain services must import checks from this file rather than
 * duplicating inline `role === 'ADMIN' || permissions.allowX` logic.
 *
 * Only the existing business permissions defined in `UserPermissions` are enforced here.
 * No extra unconfirmed permissions are invented.
 */

export function isActiveUser(user: ERPUser | null | undefined): user is ERPUser {
  return Boolean(user && user.active);
}

export function isAdmin(user: ERPUser | null | undefined): boolean {
  return isActiveUser(user) && user.role === 'ADMIN';
}

export function isDepotUser(user: ERPUser | null | undefined): boolean {
  return isActiveUser(user) && user.role === 'DEPOT';
}

export function isSalesUser(user: ERPUser | null | undefined): boolean {
  return isActiveUser(user) && user.role === 'SALES';
}

function hasPerm(
  user: ERPUser | null | undefined,
  key: keyof UserPermissions
): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  return Boolean(user.permissions?.[key]);
}

// --- Depot Scoping ---

export function canAccessAllDepots(user: ERPUser | null | undefined): boolean {
  return isAdmin(user);
}

/**
 * ADMIN: all depots.
 * DEPOT: strictly their assigned depot only.
 * SALES: authorised cross-depot read visibility (stock availability & order fulfillment).
 */
export function canAccessDepot(
  user: ERPUser | null | undefined,
  depotId: string | null | undefined
): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role === 'DEPOT') {
    return Boolean(depotId && user.assignedDepotId === depotId);
  }
  return true;
}

/**
 * Restricts write operations on depot-owned records strictly to ADMIN
 * or the DEPOT user assigned to that exact depot.
 */
export function canOperateDepot(
  user: ERPUser | null | undefined,
  depotId: string | null | undefined
): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role === 'DEPOT') {
    return Boolean(depotId && user.assignedDepotId === depotId);
  }
  return false;
}

// --- Administrative & Master Data ---

export function canManageDepots(user: ERPUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canManageCommodities(user: ERPUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canManageSuppliers(user: ERPUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canManageUsers(user: ERPUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canAllocateFunds(user: ERPUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canViewAuditLogs(user: ERPUser | null | undefined): boolean {
  return isAdmin(user);
}

// --- Depot Operations ---

export function canRecordPurchase(
  user: ERPUser | null | undefined,
  depotId?: string | null
): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'DEPOT') return false;
  if (!hasPerm(user, 'allowPurchaseEntry')) return false;
  return depotId ? user.assignedDepotId === depotId : Boolean(user.assignedDepotId);
}

export function canPaySupplier(
  user: ERPUser | null | undefined,
  depotId?: string | null
): boolean {
  return canRecordPurchase(user, depotId);
}

export function canDispatchOrder(
  user: ERPUser | null | undefined,
  depotId?: string | null
): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'DEPOT') return false;
  if (!hasPerm(user, 'allowDispatch')) return false;
  return depotId ? user.assignedDepotId === depotId : Boolean(user.assignedDepotId);
}

export function canTransferStock(
  user: ERPUser | null | undefined,
  fromDepotId?: string | null
): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'DEPOT') return false;
  if (!hasPerm(user, 'allowInterDepotTransfer')) return false;
  return fromDepotId
    ? user.assignedDepotId === fromDepotId
    : Boolean(user.assignedDepotId);
}

export function canManageTransportation(
  user: ERPUser | null | undefined,
  depotId?: string | null
): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'DEPOT') return false;
  if (!hasPerm(user, 'allowTransportationEntry')) return false;
  return depotId ? user.assignedDepotId === depotId : Boolean(user.assignedDepotId);
}

export function canRecordExpense(
  user: ERPUser | null | undefined,
  department?: ExpenseDepartment,
  depotId?: string | null
): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role === 'DEPOT') {
    if (!hasPerm(user, 'allowExpenseEntry')) return false;
    if (department && department !== 'DEPOT') return false;
    return depotId ? user.assignedDepotId === depotId : Boolean(user.assignedDepotId);
  }
  if (user.role === 'SALES') {
    // Sales users can only record SALES-department expenses when authorised
    return department === 'SALES' && hasPerm(user, 'allowExpenseEntry');
  }
  return false;
}

export function canPayExpense(
  user: ERPUser | null | undefined,
  department?: ExpenseDepartment,
  depotId?: string | null
): boolean {
  return canRecordExpense(user, department, depotId);
}

// --- Sales Operations ---

export function canManageCustomers(user: ERPUser | null | undefined): boolean {
  return isAdmin(user) || isSalesUser(user);
}

export function canViewStockAvailability(user: ERPUser | null | undefined): boolean {
  return isActiveUser(user);
}

export function canCreateSalesOrder(user: ERPUser | null | undefined): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'SALES') return false;
  return hasPerm(user, 'allowCreateSalesOrder');
}

export function canConfirmSalesOrder(user: ERPUser | null | undefined): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'SALES') return false;
  return hasPerm(user, 'allowConfirmSalesOrder');
}

export function canGenerateInvoice(user: ERPUser | null | undefined): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'SALES') return false;
  return hasPerm(user, 'allowGenerateInvoice');
}

export function canRecordPayment(user: ERPUser | null | undefined): boolean {
  if (!isActiveUser(user)) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'SALES') return false;
  return hasPerm(user, 'allowRecordPayment');
}

export function canViewProfitLoss(user: ERPUser | null | undefined): boolean {
  return isAdmin(user);
}

/**
 * Helper used by domain services so permission enforcement happens in business logic,
 * never solely by hiding UI buttons.
 */
export function permissionDenied(reason: string): { ok: false; error: string } {
  return { ok: false, error: `Permission denied: ${reason}` };
}
