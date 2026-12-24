import { erpRepository } from '../repositories';
import { createERPService } from './erpService';

export type { ServiceResult, ToastType } from './helpers';
export type { ERPService } from './erpService';
export type { AddUserInput } from './masterDataService';
export type { RecordPurchaseInput } from './purchaseService';
export type { TransferStockInput } from './inventoryService';
export type {
  CreateSalesOrderInput,
  ConfirmDispatchInput,
  GenerateInvoiceInput,
  RecordPaymentInput,
} from './salesService';
export type {
  AllocateFundsInput,
  RecordExpenseInput,
  AddTransportTripInput,
} from './financeService';

export { createERPService } from './erpService';

/**
 * Default application ERP service wired to the active repository.
 */
export const erpService = createERPService(erpRepository);
