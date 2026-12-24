'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { APP_MODE, type AppMode } from './config';
import { getInitialStateForMode } from './emptyState';
import {
  erpService,
  type AddUserInput,
  type AddTransportTripInput,
  type AllocateFundsInput,
  type ConfirmDispatchInput,
  type CreateSalesOrderInput,
  type GenerateInvoiceInput,
  type RecordExpenseInput,
  type RecordPaymentInput,
  type RecordPurchaseInput,
  type ServiceResult,
  type ToastType,
  type TransferStockInput,
} from './services';
import type {
  Commodity,
  Customer,
  Depot,
  ERPState,
  ERPUser,
  OrderStatus,
  PaymentMethod,
  Supplier,
  UserPermissions,
  UserRole,
} from './types';

interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

interface ERPContextValue {
  state: ERPState;
  currentUser: ERPUser | null;
  hydrated: boolean;
  appMode: AppMode;
  isDemoMode: boolean;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (type: ToastType, message: string) => void;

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

  addUser: (input: AddUserInput) => ActionResult;
  updateUserPermissions: (userId: string, permissions: UserPermissions) => void;
  toggleUserActive: (userId: string) => void;

  // Core Business Workflows
  allocateFunds: (input: AllocateFundsInput) => ActionResult;
  recordPurchase: (input: RecordPurchaseInput) => ActionResult;
  paySupplier: (purchaseId: string, amount: number, method: PaymentMethod) => ActionResult;
  transferStock: (input: TransferStockInput) => ActionResult;
  createSalesOrder: (input: CreateSalesOrderInput) => ActionResult;
  updateOrderStatus: (orderId: string, status: OrderStatus) => ActionResult;
  confirmDispatch: (input: ConfirmDispatchInput) => ActionResult;
  generateInvoice: (input: GenerateInvoiceInput) => ActionResult;
  recordPayment: (input: RecordPaymentInput) => ActionResult;
  recordExpense: (input: RecordExpenseInput) => ActionResult;
  payExpense: (expenseId: string, amount: number, method: PaymentMethod) => ActionResult;
  addTransportTrip: (input: AddTransportTripInput) => ActionResult;
  payTransport: (tripId: string, amount: number) => ActionResult;
}

const ERPContext = createContext<ERPContextValue | null>(null);

/**
 * Thin React Context adapter bridging UI components and `erpService`.
 * Contains no direct `localStorage` calls and no inline business rules.
 */
export function ERPProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ERPState>(() =>
    getInitialStateForMode(APP_MODE)
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const stateRef = useRef<ERPState>(state);
  const currentUserRef = useRef<ERPUser | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === currentUserId) || null,
    [state.users, currentUserId]
  );

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Hydrate initial state and active demo user from repository after mount (SSR-safe)
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const loadedState = erpService.loadState();
      const loadedUserId = erpService.loadCurrentUserId();
      stateRef.current = loadedState;
      setState(loadedState);
      if (loadedUserId) setCurrentUserId(loadedUserId);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist state changes through the repository layer
  useEffect(() => {
    if (!hydrated) return;
    erpService.saveState(state);
  }, [state, hydrated]);

  // Persist active demo session user through the repository layer
  useEffect(() => {
    if (!hydrated) return;
    erpService.saveCurrentUserId(currentUserId);
  }, [currentUserId, hydrated]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((type: ToastType, message: string) => {
    const id = `tst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const commit = useCallback(
    (result: ServiceResult): ActionResult => {
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      if (result.nextState) {
        stateRef.current = result.nextState;
        setState(result.nextState);
      }
      if (result.notice) {
        notify(result.noticeType || 'success', result.notice);
      }
      return { ok: true };
    },
    [notify]
  );

  // --- Auth / Demo Session ---
  const loginWithCredentials = useCallback(
    (email: string, password: string): ActionResult => {
      const res = erpService.authenticateWithCredentials(stateRef.current, email, password);
      if (!res.ok || !res.data) return { ok: false, error: res.error };
      setCurrentUserId(res.data.id);
      if (res.notice) notify(res.noticeType || 'success', res.notice);
      return { ok: true };
    },
    [notify]
  );

  const loginAsUser = useCallback(
    (userId: string): ActionResult => {
      const res = erpService.resolveUserById(stateRef.current, userId);
      if (!res.ok || !res.data) return { ok: false, error: res.error };
      setCurrentUserId(res.data.id);
      if (res.notice) notify(res.noticeType || 'success', res.notice);
      return { ok: true };
    },
    [notify]
  );

  const loginAsRole = useCallback(
    (role: UserRole, depotId?: string): ActionResult => {
      const res = erpService.resolveActiveUserByRole(stateRef.current, role, depotId);
      if (!res.ok || !res.data) return { ok: false, error: res.error };
      setCurrentUserId(res.data.id);
      if (res.notice) notify(res.noticeType || 'success', res.notice);
      return { ok: true };
    },
    [notify]
  );

  const logout = useCallback(() => {
    setCurrentUserId(null);
  }, []);

  const resetDemoData = useCallback(() => {
    const res = erpService.resetDemoState();
    if (!res.ok) {
      notify('error', res.error);
      return;
    }
    stateRef.current = res.state;
    setState(res.state);
    notify('info', 'Demo data reset to the initial sample dataset.');
  }, [notify]);

  // --- Master Data ---
  const addDepot = useCallback(
    (input: Omit<Depot, 'id' | 'code' | 'createdAt'>) =>
      commit(erpService.addDepot(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const updateDepot = useCallback(
    (id: string, input: Partial<Depot>) =>
      commit(erpService.updateDepot(stateRef.current, currentUserRef.current, id, input)),
    [commit]
  );

  const toggleDepotActive = useCallback(
    (id: string) => {
      commit(erpService.toggleDepotActive(stateRef.current, currentUserRef.current, id));
    },
    [commit]
  );

  const addCommodity = useCallback(
    (input: Omit<Commodity, 'id' | 'code'>) =>
      commit(erpService.addCommodity(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const updateCommodity = useCallback(
    (id: string, input: Partial<Commodity>) =>
      commit(erpService.updateCommodity(stateRef.current, currentUserRef.current, id, input)),
    [commit]
  );

  const toggleCommodityActive = useCallback(
    (id: string) => {
      commit(erpService.toggleCommodityActive(stateRef.current, currentUserRef.current, id));
    },
    [commit]
  );

  const addSupplier = useCallback(
    (input: Omit<Supplier, 'id' | 'code'>) =>
      commit(erpService.addSupplier(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const updateSupplier = useCallback(
    (id: string, input: Partial<Supplier>) =>
      commit(erpService.updateSupplier(stateRef.current, currentUserRef.current, id, input)),
    [commit]
  );

  const addCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'code'>) =>
      commit(erpService.addCustomer(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const updateCustomer = useCallback(
    (id: string, input: Partial<Customer>) =>
      commit(erpService.updateCustomer(stateRef.current, currentUserRef.current, id, input)),
    [commit]
  );

  const addUser = useCallback(
    (input: AddUserInput) =>
      commit(erpService.addUser(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const updateUserPermissions = useCallback(
    (userId: string, permissions: UserPermissions) => {
      commit(
        erpService.updateUserPermissions(
          stateRef.current,
          currentUserRef.current,
          userId,
          permissions
        )
      );
    },
    [commit]
  );

  const toggleUserActive = useCallback(
    (userId: string) => {
      commit(erpService.toggleUserActive(stateRef.current, currentUserRef.current, userId));
    },
    [commit]
  );

  // --- Core Workflows ---
  const allocateFunds = useCallback(
    (input: AllocateFundsInput) =>
      commit(erpService.allocateFunds(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const recordPurchase = useCallback(
    (input: RecordPurchaseInput) =>
      commit(erpService.recordPurchase(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const paySupplier = useCallback(
    (purchaseId: string, amount: number, method: PaymentMethod) =>
      commit(
        erpService.paySupplier(stateRef.current, currentUserRef.current, purchaseId, amount, method)
      ),
    [commit]
  );

  const transferStock = useCallback(
    (input: TransferStockInput) =>
      commit(erpService.transferStock(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const createSalesOrder = useCallback(
    (input: CreateSalesOrderInput) =>
      commit(erpService.createSalesOrder(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) =>
      commit(
        erpService.updateOrderStatus(stateRef.current, currentUserRef.current, orderId, status)
      ),
    [commit]
  );

  const confirmDispatch = useCallback(
    (input: ConfirmDispatchInput) =>
      commit(erpService.confirmDispatch(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const generateInvoice = useCallback(
    (input: GenerateInvoiceInput) =>
      commit(erpService.generateInvoice(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const recordPayment = useCallback(
    (input: RecordPaymentInput) =>
      commit(erpService.recordPayment(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const recordExpense = useCallback(
    (input: RecordExpenseInput) =>
      commit(erpService.recordExpense(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const payExpense = useCallback(
    (expenseId: string, amount: number, method: PaymentMethod) =>
      commit(
        erpService.payExpense(stateRef.current, currentUserRef.current, expenseId, amount, method)
      ),
    [commit]
  );

  const addTransportTrip = useCallback(
    (input: AddTransportTripInput) =>
      commit(erpService.addTransportTrip(stateRef.current, currentUserRef.current, input)),
    [commit]
  );

  const payTransport = useCallback(
    (tripId: string, amount: number) =>
      commit(erpService.payTransport(stateRef.current, currentUserRef.current, tripId, amount)),
    [commit]
  );

  const value = useMemo<ERPContextValue>(
    () => ({
      state,
      currentUser,
      hydrated,
      appMode: erpService.appMode,
      isDemoMode: erpService.isDemoMode,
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
