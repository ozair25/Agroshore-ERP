// Centralized Agroshore ERP relational types.
// Structured directly for 1:1 mapping to Supabase PostgreSQL tables in Phase 2.

export type UserRole = 'ADMIN' | 'DEPOT' | 'SALES';
export type MeasurementUnit = 'MT' | 'KG' | 'Bags';
export type PaymentMethod = 'RTGS' | 'NEFT' | 'Bank Transfer' | 'UPI' | 'Cash';
export type PaymentStatus = 'PAID' | 'PARTIAL' | 'UNPAID' | 'PENDING' | 'OVERDUE';
export type OrderStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'CONFIRMED'
  | 'DISPATCHED'
  | 'COMPLETED'
  | 'CANCELLED';
export type ExpenseDepartment = 'ADMIN' | 'DEPOT' | 'SALES';
export type StockMovementType =
  | 'OPENING'
  | 'PURCHASE'
  | 'SALE'
  | 'DISPATCH'
  | 'TRANSFER_IN'
  | 'TRANSFER_OUT'
  | 'OTHER_OUTFLOW';

export type ExpenseCategory =
  | 'Transportation'
  | 'Loading/Unloading'
  | 'Fuel'
  | 'Food'
  | 'Salaries'
  | 'Rent'
  | 'Administrative'
  | 'Travel'
  | 'Miscellaneous';

export interface UserPermissions {
  // Depot permissions
  allowPurchaseEntry?: boolean;
  allowDispatch?: boolean;
  allowExpenseEntry?: boolean;
  allowTransportationEntry?: boolean;
  allowInterDepotTransfer?: boolean;
  // Sales permissions
  allowCreateSalesOrder?: boolean;
  allowConfirmSalesOrder?: boolean;
  allowGenerateInvoice?: boolean;
  allowRecordPayment?: boolean;
}

/**
 * Business user profile record (maps 1:1 to `public.user_profiles` in Phase 2).
 * Passwords are NEVER stored on ERPUser — demo login credentials live in
 * `lib/erp/auth/demoAuth.ts`, and production credentials will be managed by Supabase Auth.
 */
export interface ERPUser {
  id: string;
  authUserId?: string | null; // Future link to Supabase auth.users(id)
  name: string;
  email: string;
  role: UserRole;
  assignedDepotId?: string | null;
  active: boolean;
  permissions: UserPermissions;
  createdAt: string;
}

export interface Depot {
  id: string;
  code: string;
  name: string;
  location: string;
  city: string;
  state: string;
  managerName: string;
  phone: string;
  openingCashBalance: number;
  active: boolean;
  createdAt: string;
}

export interface Commodity {
  id: string;
  code: string;
  name: string;
  category: string;
  defaultUnit: MeasurementUnit;
  hsnCode: string;
  gstRate: number; // percentage e.g. 0, 5, 12, 18
  reorderLevelMT: number;
  active: boolean;
  description?: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  gstNumber?: string;
  active: boolean;
}

export interface Customer {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  billingAddress: string;
  gstNumber?: string;
  creditLimit: number;
  paymentTermsDays: number;
  openingBalance: number;
  active: boolean;
}

export interface FundAllocation {
  id: string;
  refNo: string;
  date: string; // YYYY-MM-DD
  depotId: string;
  amount: number;
  method: PaymentMethod;
  transactionRef: string;
  remarks: string;
  status: 'POSTED';
  createdBy: string;
  createdAt: string;
}

export interface Purchase {
  id: string;
  poNo: string;
  date: string;
  depotId: string;
  supplierId: string;
  commodityId: string;
  quantity: number;
  unit: MeasurementUnit;
  quantityMT: number; // normalized for inventory ledger
  ratePerUnit: number;
  purchaseValue: number; // qty * ratePerUnit
  transportationCost: number;
  loadingUnloadingCost: number;
  otherCosts: number;
  totalLandedCost: number;
  amountPaid: number;
  outstandingAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
  invoiceRef?: string;
  remarks: string;
  createdBy: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  movementNo: string;
  date: string;
  depotId: string;
  commodityId: string;
  type: StockMovementType;
  quantityInMT: number;
  quantityOutMT: number;
  unitRate: number; // landed cost per MT
  totalValue: number;
  referenceId: string; // PO, Dispatch, Transfer, Opening ID
  referenceNo: string;
  description: string;
  createdAt: string;
}

export interface SalesOrder {
  id: string;
  orderNo: string;
  date: string;
  customerId: string;
  commodityId: string;
  depotId: string;
  quantity: number;
  unit: MeasurementUnit;
  quantityMT: number;
  sellingRate: number; // per unit
  totalValue: number; // qty * sellingRate
  cogsPerMT: number; // captured at dispatch or current WAC
  expectedPaymentDate: string;
  status: OrderStatus;
  remarks: string;
  createdBy: string;
  dispatchedAt?: string;
  dispatchNo?: string;
  createdAt: string;
}

export interface DispatchRecord {
  id: string;
  dispatchNo: string;
  date: string;
  salesOrderId: string;
  orderNo: string;
  depotId: string;
  customerId: string;
  commodityId: string;
  quantityMT: number;
  unitCostAtDispatch: number;
  cogsValue: number;
  vehicleNumber: string;
  transporterName: string;
  remarks: string;
  createdBy: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  invoiceNo: string;
  date: string;
  dueDate: string;
  customerId: string;
  salesOrderId: string;
  orderNo: string;
  depotId: string;
  commodityId: string;
  quantity: number;
  unit: MeasurementUnit;
  ratePerUnit: number;
  subtotal: number;
  gstRate: number;
  taxAmount: number;
  totalAmount: number;
  amountReceived: number;
  outstandingAmount: number;
  status: 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE';
  createdAt: string;
}

export interface CustomerPayment {
  id: string;
  receiptNo: string;
  date: string;
  customerId: string;
  invoiceId: string;
  invoiceNo: string;
  amount: number;
  method: PaymentMethod;
  transactionRef: string;
  remarks: string;
  createdBy: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  expNo: string;
  date: string;
  department: ExpenseDepartment;
  depotId?: string | null;
  category: ExpenseCategory;
  description: string;
  amount: number;
  amountPaid: number;
  outstandingAmount: number;
  paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
  paymentMethod: PaymentMethod;
  receiptRef?: string;
  remarks: string;
  createdBy: string;
  createdAt: string;
}

export interface TransportationTrip {
  id: string;
  tripNo: string;
  loadingDate: string;
  transporterName: string;
  sourceDepotId: string;
  vehicleNumber: string;
  destination: string;
  commodityId: string;
  loadingWeightMT: number;
  transportationCharges: number;
  loadingCharges: number;
  totalCharges: number;
  advancePaid: number;
  remainingPayable: number;
  paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
  remarks: string;
  createdBy: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  module: string;
  action: string;
  recordAffected: string;
  reference: string;
  details: string;
}

export interface ERPState {
  depots: Depot[];
  commodities: Commodity[];
  suppliers: Supplier[];
  users: ERPUser[];
  customers: Customer[];
  fundAllocations: FundAllocation[];
  purchases: Purchase[];
  stockMovements: StockMovement[];
  salesOrders: SalesOrder[];
  dispatches: DispatchRecord[];
  invoices: Invoice[];
  payments: CustomerPayment[];
  expenses: Expense[];
  transportations: TransportationTrip[];
  auditLogs: AuditLog[];
}

export interface DashboardFilters {
  depotId: string; // 'ALL' or depot.id
  fromDate: string; // '' or YYYY-MM-DD
  toDate: string; // '' or YYYY-MM-DD
  period: 'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'YEAR' | 'CUSTOM';
  commodityId?: string;
  customerId?: string;
}
