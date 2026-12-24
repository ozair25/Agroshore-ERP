import { getTodayISO } from '../format';
import {
  canAllocateFunds,
  canManageTransportation,
  canPayExpense,
  canRecordExpense,
  permissionDenied,
} from '../permissions';
import type {
  ERPState,
  ERPUser,
  ExpenseCategory,
  ExpenseDepartment,
  PaymentMethod,
} from '../types';
import { appendAudit, fail, makeAudit, nextSeq, succeed, type ServiceResult } from './helpers';

export interface AllocateFundsInput {
  date: string;
  depotId: string;
  amount: number;
  method: PaymentMethod;
  transactionRef: string;
  remarks: string;
}

export interface RecordExpenseInput {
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
}

export interface AddTransportTripInput {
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
}

export function allocateFundsOp(
  state: ERPState,
  actor: ERPUser | null,
  input: AllocateFundsInput
): ServiceResult {
  if (!canAllocateFunds(actor)) {
    return permissionDenied('Only Admin can allocate funds to depots.');
  }
  if (!input.depotId || input.amount <= 0) {
    return fail('Select a depot and enter a positive amount.');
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
    createdBy: actor?.name || 'Admin',
    createdAt: new Date().toISOString(),
  };

  return succeed(
    {
      ...state,
      fundAllocations: [alloc, ...state.fundAllocations],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Fund Allocation',
          'ALLOCATED_FUNDS',
          depot?.name || input.depotId,
          refNo,
          `Allocated ₹${input.amount.toLocaleString('en-IN')} via ${input.method}`
        )
      ),
    },
    `Allocated ₹${input.amount.toLocaleString('en-IN')} (${refNo}).`
  );
}

export function recordExpenseOp(
  state: ERPState,
  actor: ERPUser | null,
  input: RecordExpenseInput
): ServiceResult {
  const targetDepotId = input.department === 'DEPOT' ? input.depotId || null : null;
  if (!canRecordExpense(actor, input.department, targetDepotId)) {
    return permissionDenied('You are not authorised to record this expense.');
  }
  if (input.amount <= 0) return fail('Expense amount must be positive.');
  const amountPaid = Math.min(Math.max(0, input.amountPaid), input.amount);
  const outstandingAmount = input.amount - amountPaid;
  const paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' =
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
    paymentStatus,
    paymentMethod: input.paymentMethod,
    receiptRef: input.receiptRef,
    remarks: input.remarks,
    createdBy: actor?.name || 'User',
    createdAt: new Date().toISOString(),
  };

  return succeed(
    {
      ...state,
      expenses: [newExp, ...state.expenses],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Expenses',
          'RECORDED_EXPENSE',
          `${input.category} (${input.department})`,
          expNo,
          `₹${input.amount.toLocaleString('en-IN')} (${paymentStatus})`
        )
      ),
    },
    `Expense ${expNo} recorded.`
  );
}

export function payExpenseOp(
  state: ERPState,
  actor: ERPUser | null,
  expenseId: string,
  amount: number,
  method: PaymentMethod
): ServiceResult {
  const target = state.expenses.find((e) => e.id === expenseId);
  if (!target) return fail('Expense not found.');
  if (!canPayExpense(actor, target.department, target.depotId)) {
    return permissionDenied('You are not authorised to settle this expense.');
  }
  const payAmt = Math.min(Math.max(0, amount), target.outstandingAmount);
  if (payAmt <= 0) return fail('No pending balance on this expense.');
  const newPaid = target.amountPaid + payAmt;
  const newOut = target.amount - newPaid;

  return succeed(
    {
      ...state,
      expenses: state.expenses.map((e) =>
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
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Expenses',
          'PAID_EXPENSE',
          target.expNo,
          target.expNo,
          `Settled ₹${payAmt.toLocaleString('en-IN')} via ${method}`
        )
      ),
    },
    `Expense payment of ₹${payAmt.toLocaleString('en-IN')} posted.`
  );
}

export function addTransportTripOp(
  state: ERPState,
  actor: ERPUser | null,
  input: AddTransportTripInput
): ServiceResult {
  if (!canManageTransportation(actor, input.sourceDepotId)) {
    return permissionDenied('You are not authorised to add transportation trips for this depot.');
  }
  if (!input.transporterName.trim() || !input.vehicleNumber.trim()) {
    return fail('Transporter name and vehicle number are required.');
  }
  const totalCharges =
    Math.max(0, input.transportationCharges) + Math.max(0, input.loadingCharges);
  const advancePaid = Math.min(Math.max(0, input.advancePaid), totalCharges);
  const remainingPayable = totalCharges - advancePaid;
  const paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' =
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
    paymentStatus,
    remarks: input.remarks,
    createdBy: actor?.name || 'User',
    createdAt: new Date().toISOString(),
  };

  return succeed(
    {
      ...state,
      transportations: [newTrip, ...state.transportations],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Transportation',
          'ADDED_TRIP',
          newTrip.transporterName,
          tripNo,
          `Vehicle ${newTrip.vehicleNumber}, Total ₹${totalCharges.toLocaleString('en-IN')}`
        )
      ),
    },
    `Transport trip ${tripNo} saved.`
  );
}

export function payTransportOp(
  state: ERPState,
  actor: ERPUser | null,
  tripId: string,
  amount: number
): ServiceResult {
  const target = state.transportations.find((t) => t.id === tripId);
  if (!target) return fail('Trip not found.');
  if (!canManageTransportation(actor, target.sourceDepotId)) {
    return permissionDenied('You are not authorised to settle transportation payments for this depot.');
  }
  const payAmt = Math.min(Math.max(0, amount), target.remainingPayable);
  if (payAmt <= 0) return fail('Already fully paid.');
  const newPaid = target.advancePaid + payAmt;
  const newRem = target.totalCharges - newPaid;

  return succeed(
    {
      ...state,
      transportations: state.transportations.map((t) =>
        t.id === tripId
          ? {
              ...t,
              advancePaid: newPaid,
              remainingPayable: newRem,
              paymentStatus: newRem === 0 ? 'PAID' : 'PARTIAL',
            }
          : t
      ),
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Transportation',
          'PAID_TRANSPORTER',
          target.transporterName,
          target.tripNo,
          `Settled ₹${payAmt.toLocaleString('en-IN')}`
        )
      ),
    },
    `Paid ₹${payAmt.toLocaleString('en-IN')} to ${target.transporterName}.`
  );
}
