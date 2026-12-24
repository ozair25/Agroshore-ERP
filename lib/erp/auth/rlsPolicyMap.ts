/**
 * Application Permission → Future Supabase PostgreSQL Row Level Security (RLS) Policy Map.
 *
 * Documentation/reference mapping only — NO SQL files are created and NO Supabase connection
 * is active yet. In Phase 2, each `user_profiles` row links to `auth.users(id)` via
 * `ERPUser.authUserId` and stores `role`, `assigned_depot_id`, `active`, and `permissions` (JSONB).
 */

export interface RLSPolicyMapping {
  table: string;
  appPermission: string;
  selectPolicy: string;
  writePolicy: string;
  notes?: string;
}

export const SUPABASE_RLS_POLICY_MAP: RLSPolicyMapping[] = [
  {
    table: 'user_profiles',
    appPermission: 'canManageUsers (ADMIN)',
    selectPolicy: 'ADMIN: all rows; DEPOT/SALES: own row (auth_user_id = auth.uid())',
    writePolicy: 'ADMIN only (INSERT/UPDATE active, role, assigned_depot_id, permissions)',
    notes: 'No passwords stored in user_profiles; credentials managed solely by Supabase Auth.',
  },
  {
    table: 'depots',
    appPermission: 'canManageDepots (ADMIN), canAccessDepot',
    selectPolicy: 'ADMIN/SALES: all depots; DEPOT: id = current_user.assigned_depot_id',
    writePolicy: 'ADMIN only',
  },
  {
    table: 'commodities',
    appPermission: 'canManageCommodities (ADMIN)',
    selectPolicy: 'All active authenticated users (ADMIN, DEPOT, SALES)',
    writePolicy: 'ADMIN only',
  },
  {
    table: 'suppliers',
    appPermission: 'canManageSuppliers (ADMIN)',
    selectPolicy: 'ADMIN: all rows; DEPOT: active suppliers for authorised purchase entry',
    writePolicy: 'ADMIN only',
  },
  {
    table: 'fund_allocations',
    appPermission: 'canAllocateFunds (ADMIN)',
    selectPolicy: 'ADMIN: all rows; DEPOT: depot_id = assigned_depot_id',
    writePolicy: 'ADMIN only (INSERT posted allocations; immutable audit)',
  },
  {
    table: 'purchases',
    appPermission: 'canRecordPurchase / canPaySupplier (allowPurchaseEntry)',
    selectPolicy: 'ADMIN: all rows; DEPOT: depot_id = assigned_depot_id',
    writePolicy: 'ADMIN, or DEPOT with assigned_depot_id = depot_id AND permissions.allowPurchaseEntry = true',
  },
  {
    table: 'stock_movements',
    appPermission: 'canTransferStock (allowInterDepotTransfer), canDispatchOrder, canRecordPurchase',
    selectPolicy: 'ADMIN/SALES: all depots (stock availability); DEPOT: depot_id = assigned_depot_id',
    writePolicy: 'Server-side RPC / transaction only (triggered by purchase, dispatch, or transfer checks)',
  },
  {
    table: 'customers',
    appPermission: 'canManageCustomers (ADMIN, SALES)',
    selectPolicy: 'ADMIN/SALES: all rows; DEPOT: none (or customer name via dispatch view only)',
    writePolicy: 'ADMIN or SALES',
  },
  {
    table: 'sales_orders',
    appPermission: 'canCreateSalesOrder, canConfirmSalesOrder, canDispatchOrder',
    selectPolicy: 'ADMIN/SALES: all rows; DEPOT: depot_id = assigned_depot_id AND status IN (CONFIRMED, DISPATCHED, COMPLETED)',
    writePolicy: 'Create/Confirm: ADMIN or SALES with flag; Dispatch status update: ADMIN or assigned DEPOT with allowDispatch',
  },
  {
    table: 'dispatches',
    appPermission: 'canDispatchOrder (allowDispatch)',
    selectPolicy: 'ADMIN/SALES: all rows; DEPOT: depot_id = assigned_depot_id',
    writePolicy: 'ADMIN or assigned DEPOT with permissions.allowDispatch = true (atomic stock deduction RPC)',
  },
  {
    table: 'invoices',
    appPermission: 'canGenerateInvoice (allowGenerateInvoice)',
    selectPolicy: 'ADMIN/SALES: all rows; DEPOT: denied',
    writePolicy: 'ADMIN or SALES with permissions.allowGenerateInvoice = true',
  },
  {
    table: 'customer_payments',
    appPermission: 'canRecordPayment (allowRecordPayment)',
    selectPolicy: 'ADMIN/SALES: all rows; DEPOT: denied',
    writePolicy: 'ADMIN or SALES with permissions.allowRecordPayment = true (atomic invoice balance update RPC)',
  },
  {
    table: 'expenses',
    appPermission: 'canRecordExpense / canPayExpense (allowExpenseEntry)',
    selectPolicy: 'ADMIN: all rows; DEPOT: department = DEPOT AND depot_id = assigned_depot_id; SALES: department = SALES',
    writePolicy: 'ADMIN: all; DEPOT: own depot + allowExpenseEntry; SALES: SALES dept only if enabled',
  },
  {
    table: 'transportation_trips',
    appPermission: 'canManageTransportation (allowTransportationEntry)',
    selectPolicy: 'ADMIN: all rows; DEPOT: source_depot_id = assigned_depot_id',
    writePolicy: 'ADMIN or assigned DEPOT with permissions.allowTransportationEntry = true',
  },
  {
    table: 'audit_logs',
    appPermission: 'canViewAuditLogs (ADMIN)',
    selectPolicy: 'ADMIN only',
    writePolicy: 'Append-only via server triggers / SECURITY DEFINER RPCs (no direct client DELETE/UPDATE)',
  },
];

/**
 * Permissions & access rules explicitly requiring client confirmation before Phase 2 RLS lock-in
 * (aligned with Agroshore ERP Requirements Brief Section 17).
 */
export const PERMISSIONS_NEEDING_CLIENT_CONFIRMATION: string[] = [
  'Whether Depot managers should create purchases directly or only Admin creates purchases.',
  'Whether Sales orders require Admin approval before moving from PENDING to CONFIRMED.',
  'Whether Depot users should be allowed to initiate inter-depot stock transfers or require Admin approval.',
  'Whether Sales users should be allowed to record SALES-department expenses (currently defined only as Admin/Depot checkbox in UsersView).',
  'Whether Depot users can see supplier payables / settle supplier or transporter payments directly.',
  'Whether Sales users should see all 5 depots’ full stock quantities or only sellable availability summaries.',
  'Whether expenses require Admin approval before being marked PAID or deducted from cash balance.',
];
