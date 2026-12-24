import { registerDemoCredential, resetDemoCredentials } from '../auth/demoAuth';
import type { ISyncERPRepository } from '../repositories/types';
import {
  authenticateWithCredentials,
  resolveActiveUserByRole,
  resolveUserById,
} from './authService';
import {
  addTransportTripOp,
  allocateFundsOp,
  payExpenseOp,
  payTransportOp,
  recordExpenseOp,
} from './financeService';
import {
  recordOpeningStockOp,
  recordOtherStockOutflowOp,
  transferStockOp,
} from './inventoryService';
import {
  addCommodityOp,
  addCustomerOp,
  addDepotOp,
  addSupplierOp,
  addUserOp,
  toggleCommodityActiveOp,
  toggleDepotActiveOp,
  toggleUserActiveOp,
  updateCommodityOp,
  updateCustomerOp,
  updateDepotOp,
  updateSupplierOp,
  updateUserPermissionsOp,
} from './masterDataService';
import { paySupplierOp, recordPurchaseOp } from './purchaseService';
import {
  confirmDispatchOp,
  createSalesOrderOp,
  generateInvoiceOp,
  recordPaymentOp,
  updateOrderStatusOp,
} from './salesService';

/**
 * Unified ERP Service facade.
 *
 * Bridges pure domain services and the configured persistence repository.
 * UI components never call `localStorage` directly — they invoke methods via `useERP()`,
 * which delegates through this service. In Phase 2, swap the repository implementation
 * or convert these methods to async Supabase table/RPC calls inside this layer.
 */
export function createERPService(repository: ISyncERPRepository) {
  const isDemo = repository.appMode === 'demo';

  return {
    repository,
    appMode: repository.appMode,
    isDemoMode: isDemo,

    // Storage / Session lifecycle
    loadState: () => repository.loadStateSync(),
    saveState: (state: Parameters<ISyncERPRepository['saveStateSync']>[0]) =>
      repository.saveStateSync(state),
    resetDemoState: () => {
      if (!isDemo) {
        return {
          ok: false as const,
          error: 'Demo reset is disabled outside Demo Mode.',
        };
      }
      resetDemoCredentials(repository.appMode);
      return {
        ok: true as const,
        state: repository.resetDemoStateSync(),
      };
    },
    loadCurrentUserId: () => repository.loadCurrentUserIdSync(),
    saveCurrentUserId: (userId: string | null) =>
      repository.saveCurrentUserIdSync(userId),

    // Auth
    authenticateWithCredentials: (
      state: Parameters<typeof authenticateWithCredentials>[0],
      email: string,
      password: string
    ) => authenticateWithCredentials(state, email, password, repository.appMode),
    resolveUserById: (
      state: Parameters<typeof resolveUserById>[0],
      userId: string
    ) => {
      if (!isDemo) {
        return {
          ok: false as const,
          error: 'Quick demo login is disabled outside Demo Mode.',
        };
      }
      return resolveUserById(state, userId);
    },
    resolveActiveUserByRole: (
      state: Parameters<typeof resolveActiveUserByRole>[0],
      role: Parameters<typeof resolveActiveUserByRole>[1],
      depotId?: string
    ) => {
      if (!isDemo) {
        return {
          ok: false as const,
          error: 'Quick role switching is disabled outside Demo Mode.',
        };
      }
      return resolveActiveUserByRole(state, role, depotId);
    },

    // Master Data
    addDepot: addDepotOp,
    updateDepot: updateDepotOp,
    toggleDepotActive: toggleDepotActiveOp,
    addCommodity: addCommodityOp,
    updateCommodity: updateCommodityOp,
    toggleCommodityActive: toggleCommodityActiveOp,
    addSupplier: addSupplierOp,
    updateSupplier: updateSupplierOp,
    addCustomer: addCustomerOp,
    updateCustomer: updateCustomerOp,
    addUser: (
      state: Parameters<typeof addUserOp>[0],
      actor: Parameters<typeof addUserOp>[1],
      input: Parameters<typeof addUserOp>[2]
    ) => {
      const res = addUserOp(state, actor, input);
      if (res.ok && isDemo && input.demoPassword !== undefined) {
        registerDemoCredential(input.email, input.demoPassword, repository.appMode);
      }
      return res;
    },
    updateUserPermissions: updateUserPermissionsOp,
    toggleUserActive: toggleUserActiveOp,

    // Purchases
    recordPurchase: recordPurchaseOp,
    paySupplier: paySupplierOp,

    // Inventory
    transferStock: transferStockOp,
    recordOpeningStock: recordOpeningStockOp,
    recordOtherStockOutflow: recordOtherStockOutflowOp,

    // Sales, Dispatch, Billing & Payments
    createSalesOrder: createSalesOrderOp,
    updateOrderStatus: updateOrderStatusOp,
    confirmDispatch: confirmDispatchOp,
    generateInvoice: generateInvoiceOp,
    recordPayment: recordPaymentOp,

    // Finance, Expenses & Transportation
    allocateFunds: allocateFundsOp,
    recordExpense: recordExpenseOp,
    payExpense: payExpenseOp,
    addTransportTrip: addTransportTripOp,
    payTransport: payTransportOp,
  };
}

export type ERPService = ReturnType<typeof createERPService>;
