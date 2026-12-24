import type {
  Commodity,
  Customer,
  Depot,
  ERPState,
  ERPUser,
  Supplier,
  UserPermissions,
  UserRole,
} from '../types';
import {
  canManageCommodities,
  canManageCustomers,
  canManageDepots,
  canManageSuppliers,
  canManageUsers,
  permissionDenied,
} from '../permissions';
import { appendAudit, fail, makeAudit, succeed, type ServiceResult } from './helpers';

export interface AddUserInput {
  name: string;
  email: string;
  demoPassword?: string;
  role: UserRole;
  assignedDepotId?: string | null;
}

function defaultPermissionsForRole(role: UserRole): UserPermissions {
  if (role === 'ADMIN') {
    return {
      allowPurchaseEntry: true,
      allowDispatch: true,
      allowExpenseEntry: true,
      allowTransportationEntry: true,
      allowInterDepotTransfer: true,
      allowCreateSalesOrder: true,
      allowConfirmSalesOrder: true,
      allowGenerateInvoice: true,
      allowRecordPayment: true,
    };
  }
  if (role === 'DEPOT') {
    return {
      allowPurchaseEntry: true,
      allowDispatch: true,
      allowExpenseEntry: true,
      allowTransportationEntry: true,
      allowInterDepotTransfer: false,
    };
  }
  return {
    allowCreateSalesOrder: true,
    allowConfirmSalesOrder: true,
    allowGenerateInvoice: true,
    allowRecordPayment: true,
  };
}

// --- Depots ---
export function addDepotOp(
  state: ERPState,
  actor: ERPUser | null,
  input: Omit<Depot, 'id' | 'code' | 'createdAt'>
): ServiceResult {
  if (!canManageDepots(actor)) return permissionDenied('Only Admin can add depots.');
  if (!input.name.trim()) return fail('Depot name is required.');
  const code = `DEP-${String(state.depots.length + 1).padStart(2, '0')}`;
  const newDepot: Depot = {
    ...input,
    id: `dep-${Date.now()}`,
    code,
    createdAt: new Date().toISOString(),
  };
  return succeed(
    {
      ...state,
      depots: [...state.depots, newDepot],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Depots',
          'CREATED_DEPOT',
          newDepot.name,
          newDepot.code,
          `Added new depot in ${newDepot.city}, ${newDepot.state}`
        )
      ),
    },
    `Depot "${newDepot.name}" created.`
  );
}

export function updateDepotOp(
  state: ERPState,
  actor: ERPUser | null,
  id: string,
  input: Partial<Depot>
): ServiceResult {
  if (!canManageDepots(actor)) return permissionDenied('Only Admin can update depots.');
  return succeed(
    {
      ...state,
      depots: state.depots.map((d) => (d.id === id ? { ...d, ...input } : d)),
      auditLogs: appendAudit(
        state,
        makeAudit(actor, 'Depots', 'UPDATED_DEPOT', input.name || id, id, 'Updated depot details')
      ),
    },
    'Depot details updated.'
  );
}

export function toggleDepotActiveOp(
  state: ERPState,
  actor: ERPUser | null,
  id: string
): ServiceResult {
  if (!canManageDepots(actor)) return permissionDenied('Only Admin can change depot status.');
  const target = state.depots.find((d) => d.id === id);
  if (!target) return fail('Depot not found.');
  const nextActive = !target.active;
  return succeed(
    {
      ...state,
      depots: state.depots.map((d) => (d.id === id ? { ...d, active: nextActive } : d)),
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Depots',
          nextActive ? 'ACTIVATED_DEPOT' : 'DEACTIVATED_DEPOT',
          target.name,
          target.code,
          `Depot status set to ${nextActive ? 'ACTIVE' : 'INACTIVE'}`
        )
      ),
    },
    'Depot status updated.',
    'info'
  );
}

// --- Commodities ---
export function addCommodityOp(
  state: ERPState,
  actor: ERPUser | null,
  input: Omit<Commodity, 'id' | 'code'>
): ServiceResult {
  if (!canManageCommodities(actor)) return permissionDenied('Only Admin can add commodities.');
  if (!input.name.trim()) return fail('Commodity name is required.');
  const code = `COM-${input.name
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase()}-${state.commodities.length + 1}`;
  const newCom: Commodity = {
    ...input,
    id: `com-${Date.now()}`,
    code,
  };
  return succeed(
    {
      ...state,
      commodities: [...state.commodities, newCom],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Commodities',
          'CREATED_COMMODITY',
          newCom.name,
          newCom.code,
          `Added commodity in category ${newCom.category} (${newCom.defaultUnit})`
        )
      ),
    },
    `Commodity "${newCom.name}" added.`
  );
}

export function updateCommodityOp(
  state: ERPState,
  actor: ERPUser | null,
  id: string,
  input: Partial<Commodity>
): ServiceResult {
  if (!canManageCommodities(actor)) return permissionDenied('Only Admin can update commodities.');
  return succeed(
    {
      ...state,
      commodities: state.commodities.map((c) => (c.id === id ? { ...c, ...input } : c)),
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Commodities',
          'UPDATED_COMMODITY',
          input.name || id,
          id,
          'Updated commodity specification'
        )
      ),
    },
    'Commodity updated.'
  );
}

export function toggleCommodityActiveOp(
  state: ERPState,
  actor: ERPUser | null,
  id: string
): ServiceResult {
  if (!canManageCommodities(actor)) return permissionDenied('Only Admin can change commodity status.');
  const target = state.commodities.find((c) => c.id === id);
  if (!target) return fail('Commodity not found.');
  const nextActive = !target.active;
  return succeed(
    {
      ...state,
      commodities: state.commodities.map((c) =>
        c.id === id ? { ...c, active: nextActive } : c
      ),
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Commodities',
          nextActive ? 'ACTIVATED_COMMODITY' : 'DEACTIVATED_COMMODITY',
          target.name,
          target.code,
          `Commodity status set to ${nextActive ? 'ACTIVE' : 'INACTIVE'}`
        )
      ),
    },
    'Commodity status updated.',
    'info'
  );
}

// --- Suppliers ---
export function addSupplierOp(
  state: ERPState,
  actor: ERPUser | null,
  input: Omit<Supplier, 'id' | 'code'>
): ServiceResult {
  if (!canManageSuppliers(actor)) return permissionDenied('Only Admin can add suppliers.');
  if (!input.name.trim()) return fail('Supplier name is required.');
  const code = `SUP-${String(state.suppliers.length + 1).padStart(2, '0')}`;
  const newSup: Supplier = { ...input, id: `sup-${Date.now()}`, code };
  return succeed(
    {
      ...state,
      suppliers: [...state.suppliers, newSup],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Suppliers',
          'CREATED_SUPPLIER',
          newSup.name,
          newSup.code,
          `Added supplier contact ${newSup.contactPerson}`
        )
      ),
    },
    `Supplier "${newSup.name}" added.`
  );
}

export function updateSupplierOp(
  state: ERPState,
  actor: ERPUser | null,
  id: string,
  input: Partial<Supplier>
): ServiceResult {
  if (!canManageSuppliers(actor)) return permissionDenied('Only Admin can update suppliers.');
  return succeed(
    {
      ...state,
      suppliers: state.suppliers.map((s) => (s.id === id ? { ...s, ...input } : s)),
      auditLogs: appendAudit(
        state,
        makeAudit(actor, 'Suppliers', 'UPDATED_SUPPLIER', input.name || id, id, 'Updated supplier record')
      ),
    },
    'Supplier updated.'
  );
}

// --- Customers ---
export function addCustomerOp(
  state: ERPState,
  actor: ERPUser | null,
  input: Omit<Customer, 'id' | 'code'>
): ServiceResult {
  if (!canManageCustomers(actor)) {
    return permissionDenied('Only Admin or Sales can add customers.');
  }
  if (!input.name.trim()) return fail('Customer name is required.');
  const code = `CUS-${String(state.customers.length + 1).padStart(2, '0')}`;
  const newCus: Customer = { ...input, id: `cus-${Date.now()}`, code };
  return succeed(
    {
      ...state,
      customers: [...state.customers, newCus],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Customers',
          'CREATED_CUSTOMER',
          newCus.name,
          newCus.code,
          `Credit limit ₹${newCus.creditLimit.toLocaleString('en-IN')}`
        )
      ),
    },
    `Customer "${newCus.name}" added.`
  );
}

export function updateCustomerOp(
  state: ERPState,
  actor: ERPUser | null,
  id: string,
  input: Partial<Customer>
): ServiceResult {
  if (!canManageCustomers(actor)) {
    return permissionDenied('Only Admin or Sales can update customers.');
  }
  return succeed(
    {
      ...state,
      customers: state.customers.map((c) => (c.id === id ? { ...c, ...input } : c)),
      auditLogs: appendAudit(
        state,
        makeAudit(actor, 'Customers', 'UPDATED_CUSTOMER', input.name || id, id, 'Updated customer record')
      ),
    },
    'Customer updated.'
  );
}

// --- Users & Permissions ---
export function addUserOp(
  state: ERPState,
  actor: ERPUser | null,
  input: AddUserInput
): ServiceResult {
  if (!canManageUsers(actor)) return permissionDenied('Only Admin can create users.');
  if (!input.name.trim() || !input.email.trim()) {
    return fail('Name and email are required.');
  }
  const normalizedEmail = input.email.trim().toLowerCase();
  if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return fail('An account with this email already exists.');
  }

  const newUser: ERPUser = {
    id: `usr-${Date.now()}`,
    authUserId: null,
    name: input.name.trim(),
    email: normalizedEmail,
    role: input.role,
    assignedDepotId: input.role === 'DEPOT' ? input.assignedDepotId || null : null,
    active: true,
    permissions: defaultPermissionsForRole(input.role),
    createdAt: new Date().toISOString(),
  };

  return succeed(
    {
      ...state,
      users: [...state.users, newUser],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'User Management',
          'CREATED_USER',
          newUser.name,
          newUser.email,
          `Role: ${newUser.role}`
        )
      ),
    },
    `User "${newUser.name}" created.`
  );
}

export function updateUserPermissionsOp(
  state: ERPState,
  actor: ERPUser | null,
  userId: string,
  permissions: UserPermissions
): ServiceResult {
  if (!canManageUsers(actor)) return permissionDenied('Only Admin can manage permissions.');
  const target = state.users.find((u) => u.id === userId);
  if (!target) return fail('User not found.');
  return succeed(
    {
      ...state,
      users: state.users.map((u) =>
        u.id === userId ? { ...u, permissions: { ...u.permissions, ...permissions } } : u
      ),
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'User Management',
          'UPDATED_PERMISSIONS',
          target.name,
          target.email,
          'Modified role module permissions'
        )
      ),
    },
    'User permissions saved.'
  );
}

export function toggleUserActiveOp(
  state: ERPState,
  actor: ERPUser | null,
  userId: string
): ServiceResult {
  if (!canManageUsers(actor)) return permissionDenied('Only Admin can activate or deactivate users.');
  const target = state.users.find((u) => u.id === userId);
  if (!target) return fail('User not found.');
  return succeed(
    {
      ...state,
      users: state.users.map((u) =>
        u.id === userId ? { ...u, active: !u.active } : u
      ),
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'User Management',
          target.active ? 'DEACTIVATED_USER' : 'ACTIVATED_USER',
          target.name,
          target.email,
          `Account marked ${target.active ? 'INACTIVE' : 'ACTIVE'}`
        )
      ),
    },
    'User account status updated.',
    'info'
  );
}
