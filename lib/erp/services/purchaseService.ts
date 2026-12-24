import { getTodayISO, toMetricTons } from '../format';
import { canPaySupplier, canRecordPurchase, permissionDenied } from '../permissions';
import type { ERPState, ERPUser, MeasurementUnit, PaymentMethod } from '../types';
import {
  appendAudit,
  fail,
  makeAudit,
  makeId,
  nextRefSeq,
  roundMT,
  succeed,
  type ServiceResult,
} from './helpers';

export interface RecordPurchaseInput {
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
}

export function recordPurchaseOp(
  state: ERPState,
  actor: ERPUser | null,
  input: RecordPurchaseInput
): ServiceResult {
  if (!canRecordPurchase(actor, input.depotId)) {
    return permissionDenied('You are not authorised to record purchases for this depot.');
  }
  if (input.quantity <= 0 || input.ratePerUnit <= 0) {
    return fail('Quantity and rate must be greater than zero.');
  }

  const depot = state.depots.find((d) => d.id === input.depotId);
  if (!depot) return fail('Selected depot was not found.');
  const supplier = state.suppliers.find((s) => s.id === input.supplierId);
  if (!supplier) return fail('Selected supplier was not found.');
  const commodity = state.commodities.find((c) => c.id === input.commodityId);
  if (!commodity) return fail('Selected commodity was not found.');

  const quantityMT = roundMT(toMetricTons(input.quantity, input.unit));
  if (quantityMT <= 0) {
    return fail('Converted quantity in MT must be greater than zero.');
  }

  const purchaseValue = Math.round(input.quantity * input.ratePerUnit);
  const totalLandedCost =
    purchaseValue +
    Math.max(0, input.transportationCost) +
    Math.max(0, input.loadingUnloadingCost) +
    Math.max(0, input.otherCosts);
  const amountPaid = Math.min(Math.max(0, input.amountPaid), totalLandedCost);
  const outstandingAmount = totalLandedCost - amountPaid;
  const paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' =
    outstandingAmount === 0 ? 'PAID' : amountPaid > 0 ? 'PARTIAL' : 'UNPAID';

  const poNo = nextRefSeq(
    'PUR',
    state.purchases.map((p) => p.poNo)
  );
  const stmNo = nextRefSeq(
    'STM',
    state.stockMovements.map((m) => m.movementNo)
  );
  const timestamp = new Date().toISOString();

  const newPurchase = {
    id: makeId('pur'),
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
    paymentStatus,
    invoiceRef: input.invoiceRef,
    remarks: input.remarks,
    createdBy: actor?.name || 'User',
    createdAt: timestamp,
  };

  const newMovement = {
    id: makeId('stm'),
    movementNo: stmNo,
    date: newPurchase.date,
    depotId: input.depotId,
    commodityId: input.commodityId,
    type: 'PURCHASE' as const,
    quantityInMT: quantityMT,
    quantityOutMT: 0,
    unitRate: Math.round(totalLandedCost / quantityMT),
    totalValue: totalLandedCost,
    referenceId: newPurchase.id,
    referenceNo: poNo,
    description: `Purchase from ${supplier.name} (${poNo})`,
    createdAt: timestamp,
  };

  return succeed(
    {
      ...state,
      purchases: [newPurchase, ...state.purchases],
      stockMovements: [newMovement, ...state.stockMovements],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Purchases',
          'RECORDED_PURCHASE',
          `${commodity?.name || ''} — ${input.quantity} ${input.unit}`,
          poNo,
          `Landed cost ₹${totalLandedCost.toLocaleString('en-IN')} at ${depot?.name || ''}`
        )
      ),
    },
    `Purchase ${poNo} recorded & stock updated.`
  );
}

export function paySupplierOp(
  state: ERPState,
  actor: ERPUser | null,
  purchaseId: string,
  amount: number,
  method: PaymentMethod
): ServiceResult {
  if (amount <= 0) return fail('Payment amount must be positive.');
  const target = state.purchases.find((p) => p.id === purchaseId);
  if (!target) return fail('Purchase record not found.');
  if (!canPaySupplier(actor, target.depotId)) {
    return permissionDenied('You are not authorised to record supplier payments for this depot.');
  }
  const payAmt = Math.min(amount, target.outstandingAmount);
  if (payAmt <= 0) return fail('This purchase is already fully paid.');

  const newPaid = target.amountPaid + payAmt;
  const newOut = target.totalLandedCost - newPaid;

  return succeed(
    {
      ...state,
      purchases: state.purchases.map((p) =>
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
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Purchases',
          'PAID_SUPPLIER',
          target.poNo,
          target.poNo,
          `Paid ₹${payAmt.toLocaleString('en-IN')} via ${method}`
        )
      ),
    },
    `Supplier payment of ₹${payAmt.toLocaleString('en-IN')} recorded.`
  );
}
