'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getAvailableStockMT, getWeightedAvgCost } from './calculations';
import { getTodayISO, toMetricTons } from './format';
import { INITIAL_ERP_STATE } from './seed';
import type {
  Commodity,
  Customer,
  Depot,
  ERPState,
  ERPUser,
  ExpenseCategory,
  ExpenseDepartment,
  MeasurementUnit,
  OrderStatus,
  PaymentMethod,
  Supplier,
  UserPermissions,
  UserRole,
} from './types';

const STORAGE_KEY = 'agroshore_erp_state_v1';
const USER_KEY = 'agroshore_erp_current_user_v1';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface ERPContextValue {
  state: ERPState;
  currentUser: ERPUser | null;
  hydrated: boolean;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (type: ToastMessage['type'], message: string) => void;

  // Auth / Demo session
  loginWithCredentials: (email: string, password: string) => ActionResult;
  loginAsUser: (userId: string) => ActionResult;
  loginAsRole: (role: UserRole, depotId?: string) => ActionResult;
  logout: () => void;
  resetDemoData: () => void;

  // Master Management
  addDepot: (input: Omit<Depot, 'id' | 'code' | 'createdAt'>) => ActionResult;
  updateDepot: (id: string, input: Partial<Depot>) => ActionResult;
  toggleDepotActive: (id: string) => void;

  addCommodity: (input: Omit<Commodity, 'id' | 'code'>) => ActionResult;
  updateCommodity: (id: string, input: Partial<Commodity>) => ActionResult;
  toggleCommodityActive: (id: string) => void;

  addSupplier: (input: Omit<Supplier, 'id' | 'code'>) => ActionResult;
  updateSupplier: (id: string, input: Partial<Supplier>) => ActionResult;

  addCustomer: (input: Omit<Customer, 'id' | 'code'>) => ActionResult;
  updateCustomer: (id: string, input: Partial<Customer>) => ActionResult;

  addUser: (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    assignedDepotId?: string | null;
  }) => ActionResult;
  updateUserPermissions: (userId: string, permissions: UserPermissions) => void;
  toggleUserActive: (userId: string) => void;

  // Core Business Workflows
  allocateFunds: (input: {
    date: string;
    depotId: string;
    amount: number;
    method: PaymentMethod;
    transactionRef: string;
    remarks: string;
  }) => ActionResult;

  recordPurchase: (input: {
    date: string;
    depotId: string;
    supplierId: string;
    commodityId: string;
    quantity: number;
    unit: MeasurementUnit;
    ratePerUnit: number;
    transportationCost: number;
    loadingUnloadingCost: number;
    otherCosts: number;
    amountPaid: number;
    paymentMethod: PaymentMethod;
    invoiceRef?: string;
    remarks: string;
  }) => ActionResult;

  paySupplier: (purchaseId: string, amount: number, method: PaymentMethod) => ActionResult;

  transferStock: (input: {
    date: string;
    fromDepotId: string;
    toDepotId: string;
    commodityId: string;
    quantityMT: number;
    remarks: string;
  }) => ActionResult;

  createSalesOrder: (input: {
    date: string;
    customerId: string;
    commodityId: string;
    depotId: string;
    quantity: number;
    unit: MeasurementUnit;
    sellingRate: number;
    expectedPaymentDate: string;
    status: OrderStatus;
    remarks: string;
  }) => ActionResult;

  updateOrderStatus: (orderId: string, status: OrderStatus) => ActionResult;

  confirmDispatch: (input: {
    salesOrderId: string;
    date: string;
    vehicleNumber: string;
    transporterName: string;
    remarks: string;
  }) => ActionResult;

  generateInvoice: (input: {
    salesOrderId: string;
    date: string;
    dueDate: string;
    gstRate: number;
  }) => ActionResult;

  recordPayment: (input: {
    invoiceId: string;
    date: string;
    amount: number;
    method: PaymentMethod;
    transactionRef: string;
    remarks: string;
  }) => ActionResult;

  recordExpense: (input: {
    date: string;
    department: ExpenseDepartment;
    depotId?: string | null;
    category: ExpenseCategory;
    description: string;
    amount: number;
    amountPaid: number;
    paymentMethod: PaymentMethod;
    receiptRef?: string;
    remarks: string;
  }) => ActionResult;

  payExpense: (expenseId: string, amount: number, method: PaymentMethod) => ActionResult;

  addTransportTrip: (input: {
    loadingDate: string;
    transporterName: string;
    sourceDepotId: string;
    vehicleNumber: string;
    destination: string;
    commodityId: string;
    loadingWeightMT: number;
    transportationCharges: number;
    loadingCharges: number;
    advancePaid: number;
    remarks: string;
  }) => ActionResult;

  payTransport: (tripId: string, amount: number) => ActionResult;
}

const ERPContext = createContext<ERPContextValue | null>(null);

function nextSeq(prefix: string, count: number): string {
  return `${prefix}-${String(count + 1).padStart(4, '0')}`;
}

function makeAudit(
  user: ERPUser | null,
  module: string,
  action: string,
  recordAffected: string,
  reference: string,
  details: string
) {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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

export function ERPProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ERPState>(INITIAL_ERP_STATE);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as ERPState;
          if (parsed && Array.isArray(parsed.depots)) {
            setState(parsed);
          }
        }
        const savedUser = window.localStorage.getItem(USER_KEY);
        if (savedUser) setCurrentUserId(savedUser);
      } catch {
        // ignore corrupted storage
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage full or unavailable
    }
  }, [state, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (currentUserId) {
        window.localStorage.setItem(USER_KEY, currentUserId);
      } else {
        window.localStorage.removeItem(USER_KEY);
      }
    } catch {
      // ignore
    }
  }, [currentUserId, hydrated]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === currentUserId) || null,
    [state.users, currentUserId]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `tst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const loginWithCredentials = useCallback(
    (email: string, password: string): ActionResult => {
      const normalized = email.trim().toLowerCase();
      const user = state.users.find(
        (u) => u.email.toLowerCase() === normalized && u.password === password
      );
      if (!user) return { ok: false, error: 'Invalid email or password.' };
      if (!user.active) return { ok: false, error: 'This account has been deactivated by Admin.' };
      setCurrentUserId(user.id);
      notify('success', `Signed in as ${user.name}`);
      return { ok: true };
    },
    [state.users, notify]
  );

  const loginAsUser = useCallback(
    (userId: string): ActionResult => {
      const user = state.users.find((u) => u.id === userId);
      if (!user) return { ok: false, error: 'User not found.' };
      if (!user.active) return { ok: false, error: 'This account is inactive.' };
      setCurrentUserId(user.id);
      notify('success', `Signed in as ${user.name}`);
      return { ok: true };
    },
    [state.users, notify]
  );

  const loginAsRole = useCallback(
    (role: UserRole, depotId?: string): ActionResult => {
      const user = state.users.find(
        (u) =>
          u.role === role &&
          u.active &&
          (role !== 'DEPOT' || !depotId || u.assignedDepotId === depotId)
      );
      if (!user) return { ok: false, error: 'No active account found for this role.' };
      setCurrentUserId(user.id);
      notify('success', `Switched to ${user.name} (${role})`);
      return { ok: true };
    },
    [state.users, notify]
  );

  const logout = useCallback(() => {
    setCurrentUserId(null);
  }, []);

  const resetDemoData = useCallback(() => {
    setState(INITIAL_ERP_STATE);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_ERP_STATE));
    } catch {
      // ignore
    }
    notify('info', 'Demonstration data reset to initial baseline.');
  }, [notify]);

  // --- Depots ---
  const addDepot = useCallback(
    (input: Omit<Depot, 'id' | 'code' | 'createdAt'>): ActionResult => {
      if (!input.name.trim()) return { ok: false, error: 'Depot name is required.' };
      const code = `DEP-${String(state.depots.length + 1).padStart(2, '0')}`;
      const newDepot: Depot = {
        ...input,
        id: `dep-${Date.now()}`,
        code,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        depots: [...prev.depots, newDepot],
        auditLogs: [
          makeAudit(
            currentUser,
            'Depots',
            'CREATED_DEPOT',
            newDepot.name,
            newDepot.code,
            `Added new depot in ${newDepot.city}, ${newDepot.state}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Depot "${newDepot.name}" created.`);
      return { ok: true };
    },
    [state.depots.length, currentUser, notify]
  );

  const updateDepot = useCallback(
    (id: string, input: Partial<Depot>): ActionResult => {
      setState((prev) => ({
        ...prev,
        depots: prev.depots.map((d) => (d.id === id ? { ...d, ...input } : d)),
        auditLogs: [
          makeAudit(
            currentUser,
            'Depots',
            'UPDATED_DEPOT',
            input.name || id,
            id,
            'Updated depot details'
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', 'Depot details updated.');
      return { ok: true };
    },
    [currentUser, notify]
  );

  const toggleDepotActive = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.depots.find((d) => d.id === id);
        if (!target) return prev;
        const nextActive = !target.active;
        return {
          ...prev,
          depots: prev.depots.map((d) => (d.id === id ? { ...d, active: nextActive } : d)),
          auditLogs: [
            makeAudit(
              currentUser,
              'Depots',
              nextActive ? 'ACTIVATED_DEPOT' : 'DEACTIVATED_DEPOT',
              target.name,
              target.code,
              `Depot status set to ${nextActive ? 'ACTIVE' : 'INACTIVE'}`
            ),
            ...prev.auditLogs,
          ],
        };
      });
      notify('info', 'Depot status updated.');
    },
    [currentUser, notify]
  );

  // --- Commodities ---
  const addCommodity = useCallback(
    (input: Omit<Commodity, 'id' | 'code'>): ActionResult => {
      if (!input.name.trim()) return { ok: false, error: 'Commodity name is required.' };
      const code = `COM-${input.name
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 3)
        .toUpperCase()}-${state.commodities.length + 1}`;
      const newCom: Commodity = {
        ...input,
        id: `com-${Date.now()}`,
        code,
      };
      setState((prev) => ({
        ...prev,
        commodities: [...prev.commodities, newCom],
        auditLogs: [
          makeAudit(
            currentUser,
            'Commodities',
            'CREATED_COMMODITY',
            newCom.name,
            newCom.code,
            `Added commodity in category ${newCom.category} (${newCom.defaultUnit})`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Commodity "${newCom.name}" added.`);
      return { ok: true };
    },
    [state.commodities.length, currentUser, notify]
  );

  const updateCommodity = useCallback(
    (id: string, input: Partial<Commodity>): ActionResult => {
      setState((prev) => ({
        ...prev,
        commodities: prev.commodities.map((c) => (c.id === id ? { ...c, ...input } : c)),
        auditLogs: [
          makeAudit(
            currentUser,
            'Commodities',
            'UPDATED_COMMODITY',
            input.name || id,
            id,
            'Updated commodity specification'
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', 'Commodity updated.');
      return { ok: true };
    },
    [currentUser, notify]
  );

  const toggleCommodityActive = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.commodities.find((c) => c.id === id);
        if (!target) return prev;
        return {
          ...prev,
          commodities: prev.commodities.map((c) =>
            c.id === id ? { ...c, active: !c.active } : c
          ),
        };
      });
      notify('info', 'Commodity status updated.');
    },
    [notify]
  );

  // --- Suppliers ---
  const addSupplier = useCallback(
    (input: Omit<Supplier, 'id' | 'code'>): ActionResult => {
      if (!input.name.trim()) return { ok: false, error: 'Supplier name is required.' };
      const code = `SUP-${String(state.suppliers.length + 1).padStart(2, '0')}`;
      const newSup: Supplier = { ...input, id: `sup-${Date.now()}`, code };
      setState((prev) => ({
        ...prev,
        suppliers: [...prev.suppliers, newSup],
        auditLogs: [
          makeAudit(
            currentUser,
            'Suppliers',
            'CREATED_SUPPLIER',
            newSup.name,
            newSup.code,
            `Added supplier contact ${newSup.contactPerson}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Supplier "${newSup.name}" added.`);
      return { ok: true };
    },
    [state.suppliers.length, currentUser, notify]
  );

  const updateSupplier = useCallback(
    (id: string, input: Partial<Supplier>): ActionResult => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) => (s.id === id ? { ...s, ...input } : s)),
      }));
      notify('success', 'Supplier updated.');
      return { ok: true };
    },
    [notify]
  );

  // --- Customers ---
  const addCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'code'>): ActionResult => {
      if (!input.name.trim()) return { ok: false, error: 'Customer name is required.' };
      const code = `CUS-${String(state.customers.length + 1).padStart(2, '0')}`;
      const newCus: Customer = { ...input, id: `cus-${Date.now()}`, code };
      setState((prev) => ({
        ...prev,
        customers: [...prev.customers, newCus],
        auditLogs: [
          makeAudit(
            currentUser,
            'Customers',
            'CREATED_CUSTOMER',
            newCus.name,
            newCus.code,
            `Credit limit ₹${newCus.creditLimit.toLocaleString('en-IN')}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Customer "${newCus.name}" added.`);
      return { ok: true };
    },
    [state.customers.length, currentUser, notify]
  );

  const updateCustomer = useCallback(
    (id: string, input: Partial<Customer>): ActionResult => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === id ? { ...c, ...input } : c)),
      }));
      notify('success', 'Customer updated.');
      return { ok: true };
    },
    [notify]
  );

  // --- Users ---
  const addUser = useCallback(
    (input: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
      assignedDepotId?: string | null;
    }): ActionResult => {
      if (!input.name.trim() || !input.email.trim()) {
        return { ok: false, error: 'Name and email are required.' };
      }
      if (state.users.some((u) => u.email.toLowerCase() === input.email.trim().toLowerCase())) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      const defaultPerms: UserPermissions =
        input.role === 'ADMIN'
          ? {
              allowPurchaseEntry: true,
              allowDispatch: true,
              allowExpenseEntry: true,
              allowTransportationEntry: true,
              allowInterDepotTransfer: true,
              allowCreateSalesOrder: true,
              allowConfirmSalesOrder: true,
              allowGenerateInvoice: true,
              allowRecordPayment: true,
            }
          : input.role === 'DEPOT'
          ? {
              allowPurchaseEntry: true,
              allowDispatch: true,
              allowExpenseEntry: true,
              allowTransportationEntry: true,
              allowInterDepotTransfer: false,
            }
          : {
              allowCreateSalesOrder: true,
              allowConfirmSalesOrder: true,
              allowGenerateInvoice: true,
              allowRecordPayment: true,
            };

      const newUser: ERPUser = {
        id: `usr-${Date.now()}`,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        password: input.password || 'demo',
        role: input.role,
        assignedDepotId: input.role === 'DEPOT' ? input.assignedDepotId || null : null,
        active: true,
        permissions: defaultPerms,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
        auditLogs: [
          makeAudit(
            currentUser,
            'User Management',
            'CREATED_USER',
            newUser.name,
            newUser.email,
            `Role: ${newUser.role}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `User "${newUser.name}" created.`);
      return { ok: true };
    },
    [state.users, currentUser, notify]
  );

  const updateUserPermissions = useCallback(
    (userId: string, permissions: UserPermissions) => {
      setState((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === userId ? { ...u, permissions: { ...u.permissions, ...permissions } } : u
          ),
          auditLogs: [
            makeAudit(
              currentUser,
              'User Management',
              'UPDATED_PERMISSIONS',
              target?.name || userId,
              target?.email || userId,
              'Modified role module permissions'
            ),
            ...prev.auditLogs,
          ],
        };
      });
      notify('success', 'User permissions saved.');
    },
    [currentUser, notify]
  );

  const toggleUserActive = useCallback(
    (userId: string) => {
      setState((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        if (!target) return prev;
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === userId ? { ...u, active: !u.active } : u
          ),
          auditLogs: [
            makeAudit(
              currentUser,
              'User Management',
              target.active ? 'DEACTIVATED_USER' : 'ACTIVATED_USER',
              target.name,
              target.email,
              `Account marked ${target.active ? 'INACTIVE' : 'ACTIVE'}`
            ),
            ...prev.auditLogs,
          ],
        };
      });
      notify('info', 'User account status updated.');
    },
    [currentUser, notify]
  );

  // --- Fund Allocation ---
  const allocateFunds = useCallback(
    (input: {
      date: string;
      depotId: string;
      amount: number;
      method: PaymentMethod;
      transactionRef: string;
      remarks: string;
    }): ActionResult => {
      if (!input.depotId || input.amount <= 0) {
        return { ok: false, error: 'Select a depot and enter a positive amount.' };
      }
      const depot = state.depots.find((d) => d.id === input.depotId);
      const refNo = nextSeq('FND', state.fundAllocations.length);
      const alloc = {
        id: `fnd-${Date.now()}`,
        refNo,
        date: input.date || getTodayISO(),
        depotId: input.depotId,
        amount: input.amount,
        method: input.method,
        transactionRef: input.transactionRef || `UTR-${refNo}`,
        remarks: input.remarks,
        status: 'POSTED' as const,
        createdBy: currentUser?.name || 'Admin',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        fundAllocations: [alloc, ...prev.fundAllocations],
        auditLogs: [
          makeAudit(
            currentUser,
            'Fund Allocation',
            'ALLOCATED_FUNDS',
            depot?.name || input.depotId,
            refNo,
            `Allocated ₹${input.amount.toLocaleString('en-IN')} via ${input.method}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Allocated ₹${input.amount.toLocaleString('en-IN')} (${refNo}).`);
      return { ok: true };
    },
    [state.depots, state.fundAllocations.length, currentUser, notify]
  );

  // --- Purchase Management ---
  const recordPurchase = useCallback(
    (input: {
      date: string;
      depotId: string;
      supplierId: string;
      commodityId: string;
      quantity: number;
      unit: MeasurementUnit;
      ratePerUnit: number;
      transportationCost: number;
      loadingUnloadingCost: number;
      otherCosts: number;
      amountPaid: number;
      paymentMethod: PaymentMethod;
      invoiceRef?: string;
      remarks: string;
    }): ActionResult => {
      if (input.quantity <= 0 || input.ratePerUnit <= 0) {
        return { ok: false, error: 'Quantity and rate must be greater than zero.' };
      }
      const purchaseValue = Math.round(input.quantity * input.ratePerUnit);
      const totalLandedCost =
        purchaseValue +
        Math.max(0, input.transportationCost) +
        Math.max(0, input.loadingUnloadingCost) +
        Math.max(0, input.otherCosts);
      const amountPaid = Math.min(Math.max(0, input.amountPaid), totalLandedCost);
      const outstandingAmount = totalLandedCost - amountPaid;
      const paymentStatus =
        outstandingAmount === 0 ? 'PAID' : amountPaid > 0 ? 'PARTIAL' : 'UNPAID';
      const quantityMT = toMetricTons(input.quantity, input.unit);
      const poNo = nextSeq('PUR', state.purchases.length);
      const stmNo = nextSeq('STM', state.stockMovements.length);
      const depot = state.depots.find((d) => d.id === input.depotId);
      const supplier = state.suppliers.find((s) => s.id === input.supplierId);
      const commodity = state.commodities.find((c) => c.id === input.commodityId);

      const newPurchase = {
        id: `pur-${Date.now()}`,
        poNo,
        date: input.date || getTodayISO(),
        depotId: input.depotId,
        supplierId: input.supplierId,
        commodityId: input.commodityId,
        quantity: input.quantity,
        unit: input.unit,
        quantityMT,
        ratePerUnit: input.ratePerUnit,
        purchaseValue,
        transportationCost: input.transportationCost,
        loadingUnloadingCost: input.loadingUnloadingCost,
        otherCosts: input.otherCosts,
        totalLandedCost,
        amountPaid,
        outstandingAmount,
        paymentMethod: input.paymentMethod,
        paymentStatus: paymentStatus as 'PAID' | 'PARTIAL' | 'UNPAID',
        invoiceRef: input.invoiceRef,
        remarks: input.remarks,
        createdBy: currentUser?.name || 'User',
        createdAt: new Date().toISOString(),
      };

      const newMovement = {
        id: `stm-${Date.now()}`,
        movementNo: stmNo,
        date: newPurchase.date,
        depotId: input.depotId,
        commodityId: input.commodityId,
        type: 'PURCHASE' as const,
        quantityInMT: quantityMT,
        quantityOutMT: 0,
        unitRate: quantityMT > 0 ? Math.round(totalLandedCost / quantityMT) : 0,
        totalValue: totalLandedCost,
        referenceId: newPurchase.id,
        referenceNo: poNo,
        description: `Purchase from ${supplier?.name || 'Supplier'}`,
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        purchases: [newPurchase, ...prev.purchases],
        stockMovements: [newMovement, ...prev.stockMovements],
        auditLogs: [
          makeAudit(
            currentUser,
            'Purchases',
            'RECORDED_PURCHASE',
            `${commodity?.name || ''} — ${input.quantity} ${input.unit}`,
            poNo,
            `Landed cost ₹${totalLandedCost.toLocaleString('en-IN')} at ${depot?.name || ''}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Purchase ${poNo} recorded & stock updated.`);
      return { ok: true };
    },
    [state.purchases.length, state.stockMovements.length, state.depots, state.suppliers, state.commodities, currentUser, notify]
  );

  const paySupplier = useCallback(
    (purchaseId: string, amount: number, method: PaymentMethod): ActionResult => {
      if (amount <= 0) return { ok: false, error: 'Payment amount must be positive.' };
      const target = state.purchases.find((p) => p.id === purchaseId);
      if (!target) return { ok: false, error: 'Purchase record not found.' };
      const payAmt = Math.min(amount, target.outstandingAmount);
      if (payAmt <= 0) return { ok: false, error: 'This purchase is already fully paid.' };

      const newPaid = target.amountPaid + payAmt;
      const newOut = target.totalLandedCost - newPaid;
      setState((prev) => ({
        ...prev,
        purchases: prev.purchases.map((p) =>
          p.id === purchaseId
            ? {
                ...p,
                amountPaid: newPaid,
                outstandingAmount: newOut,
                paymentStatus: newOut === 0 ? 'PAID' : 'PARTIAL',
                paymentMethod: method,
              }
            : p
        ),
        auditLogs: [
          makeAudit(
            currentUser,
            'Purchases',
            'PAID_SUPPLIER',
            target.poNo,
            target.poNo,
            `Paid ₹${payAmt.toLocaleString('en-IN')} via ${method}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Supplier payment of ₹${payAmt.toLocaleString('en-IN')} recorded.`);
      return { ok: true };
    },
    [state.purchases, currentUser, notify]
  );

  // --- Inter-Depot Stock Transfer ---
  const transferStock = useCallback(
    (input: {
      date: string;
      fromDepotId: string;
      toDepotId: string;
      commodityId: string;
      quantityMT: number;
      remarks: string;
    }): ActionResult => {
      if (input.fromDepotId === input.toDepotId) {
        return { ok: false, error: 'Source and destination depot must be different.' };
      }
      if (input.quantityMT <= 0) {
        return { ok: false, error: 'Transfer quantity must be positive.' };
      }
      const avail = getAvailableStockMT(state, input.fromDepotId, input.commodityId);
      if (input.quantityMT > avail) {
        return {
          ok: false,
          error: `Insufficient stock. Available: ${avail} MT.`,
        };
      }
      const wac = getWeightedAvgCost(state, input.fromDepotId, input.commodityId);
      const val = Math.round(input.quantityMT * wac);
      const refNo = `TRF-${String(
        Math.floor(state.stockMovements.length / 2) + 1
      ).padStart(4, '0')}`;
      const fromDepot = state.depots.find((d) => d.id === input.fromDepotId);
      const toDepot = state.depots.find((d) => d.id === input.toDepotId);
      const now = new Date().toISOString();

      const outMov = {
        id: `stm-out-${Date.now()}`,
        movementNo: nextSeq('STM', state.stockMovements.length),
        date: input.date || getTodayISO(),
        depotId: input.fromDepotId,
        commodityId: input.commodityId,
        type: 'TRANSFER_OUT' as const,
        quantityInMT: 0,
        quantityOutMT: input.quantityMT,
        unitRate: wac,
        totalValue: val,
        referenceId: refNo,
        referenceNo: refNo,
        description: `Transfer to ${toDepot?.name || ''}`,
        createdAt: now,
      };
      const inMov = {
        id: `stm-in-${Date.now() + 1}`,
        movementNo: nextSeq('STM', state.stockMovements.length + 1),
        date: input.date || getTodayISO(),
        depotId: input.toDepotId,
        commodityId: input.commodityId,
        type: 'TRANSFER_IN' as const,
        quantityInMT: input.quantityMT,
        quantityOutMT: 0,
        unitRate: wac,
        totalValue: val,
        referenceId: refNo,
        referenceNo: refNo,
        description: `Transfer from ${fromDepot?.name || ''}`,
        createdAt: now,
      };

      setState((prev) => ({
        ...prev,
        stockMovements: [inMov, outMov, ...prev.stockMovements],
        auditLogs: [
          makeAudit(
            currentUser,
            'Inventory',
            'TRANSFERRED_STOCK',
            `${input.quantityMT} MT`,
            refNo,
            `${fromDepot?.name || ''} → ${toDepot?.name || ''}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Stock transfer ${refNo} completed.`);
      return { ok: true };
    },
    [state, currentUser, notify]
  );

  // --- Sales Orders ---
  const createSalesOrder = useCallback(
    (input: {
      date: string;
      customerId: string;
      commodityId: string;
      depotId: string;
      quantity: number;
      unit: MeasurementUnit;
      sellingRate: number;
      expectedPaymentDate: string;
      status: OrderStatus;
      remarks: string;
    }): ActionResult => {
      if (input.quantity <= 0 || input.sellingRate <= 0) {
        return { ok: false, error: 'Quantity and selling rate must be positive.' };
      }
      const quantityMT = toMetricTons(input.quantity, input.unit);
      const avail = getAvailableStockMT(state, input.depotId, input.commodityId);

      // Enforce stock check before confirming an order (drafts allowed without deduction)
      if (input.status === 'CONFIRMED' && quantityMT > avail) {
        return {
          ok: false,
          error: `Insufficient stock to confirm. Available at selected depot: ${avail} MT.`,
        };
      }

      const wac = getWeightedAvgCost(state, input.depotId, input.commodityId);
      const orderNo = nextSeq('SO', state.salesOrders.length);
      const totalValue = Math.round(input.quantity * input.sellingRate);
      const customer = state.customers.find((c) => c.id === input.customerId);

      const newOrder = {
        id: `so-${Date.now()}`,
        orderNo,
        date: input.date || getTodayISO(),
        customerId: input.customerId,
        commodityId: input.commodityId,
        depotId: input.depotId,
        quantity: input.quantity,
        unit: input.unit,
        quantityMT,
        sellingRate: input.sellingRate,
        totalValue,
        cogsPerMT: wac,
        expectedPaymentDate: input.expectedPaymentDate || getTodayISO(),
        status: input.status,
        remarks: input.remarks,
        createdBy: currentUser?.name || 'Sales',
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        salesOrders: [newOrder, ...prev.salesOrders],
        auditLogs: [
          makeAudit(
            currentUser,
            'Sales Orders',
            'CREATED_ORDER',
            customer?.name || input.customerId,
            orderNo,
            `${input.status} order for ${input.quantity} ${input.unit} (₹${totalValue.toLocaleString('en-IN')})`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Sales Order ${orderNo} created (${input.status}).`);
      return { ok: true };
    },
    [state, currentUser, notify]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus): ActionResult => {
      const order = state.salesOrders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Order not found.' };
      if (status === 'CONFIRMED') {
        const avail = getAvailableStockMT(state, order.depotId, order.commodityId);
        if (order.quantityMT > avail) {
          return {
            ok: false,
            error: `Cannot confirm: available stock is ${avail} MT, required ${order.quantityMT} MT.`,
          };
        }
      }
      setState((prev) => ({
        ...prev,
        salesOrders: prev.salesOrders.map((o) =>
          o.id === orderId ? { ...o, status } : o
        ),
        auditLogs: [
          makeAudit(
            currentUser,
            'Sales Orders',
            `ORDER_${status}`,
            order.orderNo,
            order.orderNo,
            `Order status changed from ${order.status} to ${status}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Order ${order.orderNo} updated to ${status}.`);
      return { ok: true };
    },
    [state, currentUser, notify]
  );

  // --- Dispatch (Stock deduction happens ONLY here!) ---
  const confirmDispatch = useCallback(
    (input: {
      salesOrderId: string;
      date: string;
      vehicleNumber: string;
      transporterName: string;
      remarks: string;
    }): ActionResult => {
      const order = state.salesOrders.find((o) => o.id === input.salesOrderId);
      if (!order) return { ok: false, error: 'Sales order not found.' };
      if (order.status === 'DISPATCHED' || order.status === 'COMPLETED') {
        return { ok: false, error: 'Duplicate dispatch blocked: order is already dispatched.' };
      }
      if (order.status !== 'CONFIRMED') {
        return { ok: false, error: 'Only CONFIRMED orders can be dispatched.' };
      }
      const avail = getAvailableStockMT(state, order.depotId, order.commodityId);
      if (order.quantityMT > avail) {
        return {
          ok: false,
          error: `Insufficient stock to dispatch. Available: ${avail} MT.`,
        };
      }

      const wac = getWeightedAvgCost(state, order.depotId, order.commodityId);
      const cogsValue = Math.round(order.quantityMT * wac);
      const dispatchNo = nextSeq('DSP', state.dispatches.length);
      const stmNo = nextSeq('STM', state.stockMovements.length);
      const customer = state.customers.find((c) => c.id === order.customerId);
      const depot = state.depots.find((d) => d.id === order.depotId);
      const now = new Date().toISOString();

      const newDispatch = {
        id: `dsp-${Date.now()}`,
        dispatchNo,
        date: input.date || getTodayISO(),
        salesOrderId: order.id,
        orderNo: order.orderNo,
        depotId: order.depotId,
        customerId: order.customerId,
        commodityId: order.commodityId,
        quantityMT: order.quantityMT,
        unitCostAtDispatch: wac,
        cogsValue,
        vehicleNumber: input.vehicleNumber || 'TBD',
        transporterName: input.transporterName || 'Direct Pickup',
        remarks: input.remarks,
        createdBy: currentUser?.name || 'Depot',
        createdAt: now,
      };

      const newMovement = {
        id: `stm-${Date.now()}`,
        movementNo: stmNo,
        date: newDispatch.date,
        depotId: order.depotId,
        commodityId: order.commodityId,
        type: 'DISPATCH' as const,
        quantityInMT: 0,
        quantityOutMT: order.quantityMT,
        unitRate: wac,
        totalValue: cogsValue,
        referenceId: newDispatch.id,
        referenceNo: dispatchNo,
        description: `Dispatch for ${order.orderNo} (${customer?.name || ''})`,
        createdAt: now,
      };

      setState((prev) => ({
        ...prev,
        dispatches: [newDispatch, ...prev.dispatches],
        stockMovements: [newMovement, ...prev.stockMovements],
        salesOrders: prev.salesOrders.map((o) =>
          o.id === order.id
            ? {
                ...o,
                status: 'DISPATCHED',
                cogsPerMT: wac,
                dispatchedAt: now,
                dispatchNo,
              }
            : o
        ),
        auditLogs: [
          makeAudit(
            currentUser,
            'Dispatch',
            'CONFIRMED_DISPATCH',
            `${order.orderNo} (${order.quantityMT} MT)`,
            dispatchNo,
            `Stock reduced by ${order.quantityMT} MT at ${depot?.name || ''}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Dispatch ${dispatchNo} confirmed & stock deducted.`);
      return { ok: true };
    },
    [state, currentUser, notify]
  );

  // --- Invoices ---
  const generateInvoice = useCallback(
    (input: {
      salesOrderId: string;
      date: string;
      dueDate: string;
      gstRate: number;
    }): ActionResult => {
      const order = state.salesOrders.find((o) => o.id === input.salesOrderId);
      if (!order) return { ok: false, error: 'Sales order not found.' };
      const existing = state.invoices.find((i) => i.salesOrderId === order.id);
      if (existing) {
        return {
          ok: false,
          error: `Invoice ${existing.invoiceNo} already exists for ${order.orderNo}.`,
        };
      }
      const invoiceNo = nextSeq('INV', state.invoices.length);
      const subtotal = order.totalValue;
      const taxAmount = Math.round((subtotal * input.gstRate) / 100);
      const totalAmount = subtotal + taxAmount;
      const customer = state.customers.find((c) => c.id === order.customerId);

      const newInvoice = {
        id: `inv-${Date.now()}`,
        invoiceNo,
        date: input.date || getTodayISO(),
        dueDate: input.dueDate || order.expectedPaymentDate,
        customerId: order.customerId,
        salesOrderId: order.id,
        orderNo: order.orderNo,
        depotId: order.depotId,
        commodityId: order.commodityId,
        quantity: order.quantity,
        unit: order.unit,
        ratePerUnit: order.sellingRate,
        subtotal,
        gstRate: input.gstRate,
        taxAmount,
        totalAmount,
        amountReceived: 0,
        outstandingAmount: totalAmount,
        status: 'PENDING' as const,
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        invoices: [newInvoice, ...prev.invoices],
        auditLogs: [
          makeAudit(
            currentUser,
            'Invoices',
            'GENERATED_INVOICE',
            customer?.name || order.customerId,
            invoiceNo,
            `Billed ₹${totalAmount.toLocaleString('en-IN')} incl. ${input.gstRate}% GST for ${order.orderNo}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Invoice ${invoiceNo} generated.`);
      return { ok: true };
    },
    [state.salesOrders, state.invoices, state.customers, currentUser, notify]
  );

  // --- Customer Payments ---
  const recordPayment = useCallback(
    (input: {
      invoiceId: string;
      date: string;
      amount: number;
      method: PaymentMethod;
      transactionRef: string;
      remarks: string;
    }): ActionResult => {
      const inv = state.invoices.find((i) => i.id === input.invoiceId);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      if (input.amount <= 0) return { ok: false, error: 'Amount must be positive.' };
      if (input.amount > inv.outstandingAmount) {
        return {
          ok: false,
          error: `Amount exceeds outstanding balance of ₹${inv.outstandingAmount.toLocaleString('en-IN')}.`,
        };
      }

      const receiptNo = nextSeq('CPY', state.payments.length);
      const newReceived = inv.amountReceived + input.amount;
      const newOutstanding = inv.totalAmount - newReceived;
      const newStatus =
        newOutstanding === 0 ? 'PAID' : 'PARTIAL';
      const customer = state.customers.find((c) => c.id === inv.customerId);

      const newPayment = {
        id: `pay-${Date.now()}`,
        receiptNo,
        date: input.date || getTodayISO(),
        customerId: inv.customerId,
        invoiceId: inv.id,
        invoiceNo: inv.invoiceNo,
        amount: input.amount,
        method: input.method,
        transactionRef: input.transactionRef || `UTR-${receiptNo}`,
        remarks: input.remarks,
        createdBy: currentUser?.name || 'Sales',
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        payments: [newPayment, ...prev.payments],
        invoices: prev.invoices.map((i) =>
          i.id === inv.id
            ? {
                ...i,
                amountReceived: newReceived,
                outstandingAmount: newOutstanding,
                status: newStatus as 'PAID' | 'PARTIAL',
              }
            : i
        ),
        salesOrders:
          newOutstanding === 0
            ? prev.salesOrders.map((o) =>
                o.id === inv.salesOrderId ? { ...o, status: 'COMPLETED' } : o
              )
            : prev.salesOrders,
        auditLogs: [
          makeAudit(
            currentUser,
            'Payments',
            'RECORDED_PAYMENT',
            customer?.name || inv.customerId,
            receiptNo,
            `Received ₹${input.amount.toLocaleString('en-IN')} against ${inv.invoiceNo}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Payment ${receiptNo} recorded against ${inv.invoiceNo}.`);
      return { ok: true };
    },
    [state.invoices, state.payments.length, state.customers, currentUser, notify]
  );

  // --- Expenses ---
  const recordExpense = useCallback(
    (input: {
      date: string;
      department: ExpenseDepartment;
      depotId?: string | null;
      category: ExpenseCategory;
      description: string;
      amount: number;
      amountPaid: number;
      paymentMethod: PaymentMethod;
      receiptRef?: string;
      remarks: string;
    }): ActionResult => {
      if (input.amount <= 0) return { ok: false, error: 'Expense amount must be positive.' };
      const amountPaid = Math.min(Math.max(0, input.amountPaid), input.amount);
      const outstandingAmount = input.amount - amountPaid;
      const paymentStatus =
        outstandingAmount === 0 ? 'PAID' : amountPaid > 0 ? 'PARTIAL' : 'UNPAID';
      const expNo = nextSeq('EXP', state.expenses.length);

      const newExp = {
        id: `exp-${Date.now()}`,
        expNo,
        date: input.date || getTodayISO(),
        department: input.department,
        depotId: input.department === 'DEPOT' ? input.depotId || null : null,
        category: input.category,
        description: input.description,
        amount: input.amount,
        amountPaid,
        outstandingAmount,
        paymentStatus: paymentStatus as 'PAID' | 'PARTIAL' | 'UNPAID',
        paymentMethod: input.paymentMethod,
        receiptRef: input.receiptRef,
        remarks: input.remarks,
        createdBy: currentUser?.name || 'User',
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        expenses: [newExp, ...prev.expenses],
        auditLogs: [
          makeAudit(
            currentUser,
            'Expenses',
            'RECORDED_EXPENSE',
            `${input.category} (${input.department})`,
            expNo,
            `₹${input.amount.toLocaleString('en-IN')} (${paymentStatus})`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Expense ${expNo} recorded.`);
      return { ok: true };
    },
    [state.expenses.length, currentUser, notify]
  );

  const payExpense = useCallback(
    (expenseId: string, amount: number, method: PaymentMethod): ActionResult => {
      const target = state.expenses.find((e) => e.id === expenseId);
      if (!target) return { ok: false, error: 'Expense not found.' };
      const payAmt = Math.min(Math.max(0, amount), target.outstandingAmount);
      if (payAmt <= 0) return { ok: false, error: 'No pending balance on this expense.' };
      const newPaid = target.amountPaid + payAmt;
      const newOut = target.amount - newPaid;
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) =>
          e.id === expenseId
            ? {
                ...e,
                amountPaid: newPaid,
                outstandingAmount: newOut,
                paymentStatus: newOut === 0 ? 'PAID' : 'PARTIAL',
                paymentMethod: method,
              }
            : e
        ),
        auditLogs: [
          makeAudit(
            currentUser,
            'Expenses',
            'PAID_EXPENSE',
            target.expNo,
            target.expNo,
            `Settled ₹${payAmt.toLocaleString('en-IN')} via ${method}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Expense payment of ₹${payAmt.toLocaleString('en-IN')} posted.`);
      return { ok: true };
    },
    [state.expenses, currentUser, notify]
  );

  // --- Transportation ---
  const addTransportTrip = useCallback(
    (input: {
      loadingDate: string;
      transporterName: string;
      sourceDepotId: string;
      vehicleNumber: string;
      destination: string;
      commodityId: string;
      loadingWeightMT: number;
      transportationCharges: number;
      loadingCharges: number;
      advancePaid: number;
      remarks: string;
    }): ActionResult => {
      if (!input.transporterName.trim() || !input.vehicleNumber.trim()) {
        return { ok: false, error: 'Transporter name and vehicle number are required.' };
      }
      const totalCharges =
        Math.max(0, input.transportationCharges) + Math.max(0, input.loadingCharges);
      const advancePaid = Math.min(Math.max(0, input.advancePaid), totalCharges);
      const remainingPayable = totalCharges - advancePaid;
      const paymentStatus =
        remainingPayable === 0 ? 'PAID' : advancePaid > 0 ? 'PARTIAL' : 'UNPAID';
      const tripNo = nextSeq('TRP', state.transportations.length);

      const newTrip = {
        id: `trp-${Date.now()}`,
        tripNo,
        loadingDate: input.loadingDate || getTodayISO(),
        transporterName: input.transporterName.trim(),
        sourceDepotId: input.sourceDepotId,
        vehicleNumber: input.vehicleNumber.trim().toUpperCase(),
        destination: input.destination.trim(),
        commodityId: input.commodityId,
        loadingWeightMT: input.loadingWeightMT,
        transportationCharges: input.transportationCharges,
        loadingCharges: input.loadingCharges,
        totalCharges,
        advancePaid,
        remainingPayable,
        paymentStatus: paymentStatus as 'PAID' | 'PARTIAL' | 'UNPAID',
        remarks: input.remarks,
        createdBy: currentUser?.name || 'User',
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        transportations: [newTrip, ...prev.transportations],
        auditLogs: [
          makeAudit(
            currentUser,
            'Transportation',
            'ADDED_TRIP',
            newTrip.transporterName,
            tripNo,
            `Vehicle ${newTrip.vehicleNumber}, Total ₹${totalCharges.toLocaleString('en-IN')}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Transport trip ${tripNo} saved.`);
      return { ok: true };
    },
    [state.transportations.length, currentUser, notify]
  );

  const payTransport = useCallback(
    (tripId: string, amount: number): ActionResult => {
      const target = state.transportations.find((t) => t.id === tripId);
      if (!target) return { ok: false, error: 'Trip not found.' };
      const payAmt = Math.min(Math.max(0, amount), target.remainingPayable);
      if (payAmt <= 0) return { ok: false, error: 'Already fully paid.' };
      const newPaid = target.advancePaid + payAmt;
      const newRem = target.totalCharges - newPaid;
      setState((prev) => ({
        ...prev,
        transportations: prev.transportations.map((t) =>
          t.id === tripId
            ? {
                ...t,
                advancePaid: newPaid,
                remainingPayable: newRem,
                paymentStatus: newRem === 0 ? 'PAID' : 'PARTIAL',
              }
            : t
        ),
        auditLogs: [
          makeAudit(
            currentUser,
            'Transportation',
            'PAID_TRANSPORTER',
            target.transporterName,
            target.tripNo,
            `Settled ₹${payAmt.toLocaleString('en-IN')}`
          ),
          ...prev.auditLogs,
        ],
      }));
      notify('success', `Paid ₹${payAmt.toLocaleString('en-IN')} to ${target.transporterName}.`);
      return { ok: true };
    },
    [state.transportations, currentUser, notify]
  );

  const value = useMemo<ERPContextValue>(
    () => ({
      state,
      currentUser,
      hydrated,
      toasts,
      dismissToast,
      notify,
      loginWithCredentials,
      loginAsUser,
      loginAsRole,
      logout,
      resetDemoData,
      addDepot,
      updateDepot,
      toggleDepotActive,
      addCommodity,
      updateCommodity,
      toggleCommodityActive,
      addSupplier,
      updateSupplier,
      addCustomer,
      updateCustomer,
      addUser,
      updateUserPermissions,
      toggleUserActive,
      allocateFunds,
      recordPurchase,
      paySupplier,
      transferStock,
      createSalesOrder,
      updateOrderStatus,
      confirmDispatch,
      generateInvoice,
      recordPayment,
      recordExpense,
      payExpense,
      addTransportTrip,
      payTransport,
    }),
    [
      state,
      currentUser,
      hydrated,
      toasts,
      dismissToast,
      notify,
      loginWithCredentials,
      loginAsUser,
      loginAsRole,
      logout,
      resetDemoData,
      addDepot,
      updateDepot,
      toggleDepotActive,
      addCommodity,
      updateCommodity,
      toggleCommodityActive,
      addSupplier,
      updateSupplier,
      addCustomer,
      updateCustomer,
      addUser,
      updateUserPermissions,
      toggleUserActive,
      allocateFunds,
      recordPurchase,
      paySupplier,
      transferStock,
      createSalesOrder,
      updateOrderStatus,
      confirmDispatch,
      generateInvoice,
      recordPayment,
      recordExpense,
      payExpense,
      addTransportTrip,
      payTransport,
    ]
  );

  return <ERPContext.Provider value={value}>{children}</ERPContext.Provider>;
}

export function useERP() {
  const ctx = useContext(ERPContext);
  if (!ctx) {
    throw new Error('useERP must be used within ERPProvider');
  }
  return ctx;
}
