import { getAvailableStockMT } from '../calculations';
import { calculateOutflowCost, getInventoryUnitCost } from '../costing';
import { getTodayISO, toMetricTons } from '../format';
import {
  canConfirmSalesOrder,
  canCreateSalesOrder,
  canDispatchOrder,
  canGenerateInvoice,
  canRecordPayment,
  permissionDenied,
} from '../permissions';
import type {
  ERPState,
  ERPUser,
  MeasurementUnit,
  OrderStatus,
  PaymentMethod,
} from '../types';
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

export interface CreateSalesOrderInput {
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
}

export interface ConfirmDispatchInput {
  salesOrderId: string;
  date: string;
  vehicleNumber: string;
  transporterName: string;
  remarks: string;
}

export interface GenerateInvoiceInput {
  salesOrderId: string;
  date: string;
  dueDate: string;
  gstRate: number;
}

export interface RecordPaymentInput {
  invoiceId: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  transactionRef: string;
  remarks: string;
}

export function createSalesOrderOp(
  state: ERPState,
  actor: ERPUser | null,
  input: CreateSalesOrderInput
): ServiceResult {
  if (!canCreateSalesOrder(actor)) {
    return permissionDenied('You are not authorised to create sales orders.');
  }
  if (
    input.status !== 'DRAFT' &&
    input.status !== 'PENDING' &&
    input.status !== 'CONFIRMED'
  ) {
    return fail(
      'New sales orders can only be created as DRAFT, PENDING, or CONFIRMED.'
    );
  }
  if (input.status === 'CONFIRMED' && !canConfirmSalesOrder(actor)) {
    return permissionDenied('You are not authorised to confirm sales orders.');
  }
  if (input.quantity <= 0 || input.sellingRate <= 0) {
    return fail('Quantity and selling rate must be positive.');
  }
  const quantityMT = roundMT(toMetricTons(input.quantity, input.unit));
  if (quantityMT <= 0) {
    return fail('Converted quantity in MT must be greater than zero.');
  }
  const avail = roundMT(
    getAvailableStockMT(state, input.depotId, input.commodityId)
  );

  // Enforce stock check before confirming an order (drafts/pending allowed without deduction)
  if (input.status === 'CONFIRMED' && quantityMT > avail) {
    return fail(`Insufficient stock to confirm. Available at selected depot: ${avail} MT.`);
  }

  const estimatedCostPerMT = getInventoryUnitCost(
    state,
    input.depotId,
    input.commodityId
  );
  const orderNo = nextRefSeq(
    'SO',
    state.salesOrders.map((o) => o.orderNo)
  );
  const totalValue = Math.round(input.quantity * input.sellingRate);
  const customer = state.customers.find((c) => c.id === input.customerId);

  const newOrder = {
    id: makeId('so'),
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
    cogsPerMT: estimatedCostPerMT,
    expectedPaymentDate: input.expectedPaymentDate || getTodayISO(),
    status: input.status,
    remarks: input.remarks,
    createdBy: actor?.name || 'Sales',
    createdAt: new Date().toISOString(),
  };

  return succeed(
    {
      ...state,
      salesOrders: [newOrder, ...state.salesOrders],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Sales Orders',
          'CREATED_ORDER',
          customer?.name || input.customerId,
          orderNo,
          `${input.status} order for ${input.quantity} ${input.unit} (₹${totalValue.toLocaleString('en-IN')})`
        )
      ),
    },
    `Sales Order ${orderNo} created (${input.status}).`
  );
}

export function updateOrderStatusOp(
  state: ERPState,
  actor: ERPUser | null,
  orderId: string,
  status: OrderStatus
): ServiceResult {
  const order = state.salesOrders.find((o) => o.id === orderId);
  if (!order) return fail('Order not found.');
  if (order.status === status) {
    return fail(`Order ${order.orderNo} is already ${status}.`);
  }
  if (status === 'DISPATCHED') {
    return fail('Orders can only become DISPATCHED via confirmed dispatch.');
  }
  if (order.status === 'DISPATCHED' || order.status === 'COMPLETED') {
    if (!(order.status === 'DISPATCHED' && status === 'COMPLETED')) {
      return fail(
        `Cannot change order ${order.orderNo} from ${order.status} to ${status}.`
      );
    }
  }
  if (order.status === 'CANCELLED') {
    return fail(`Cancelled order ${order.orderNo} cannot be reopened.`);
  }
  if (status === 'COMPLETED' && order.status !== 'DISPATCHED') {
    return fail('Only dispatched orders can be marked COMPLETED.');
  }
  if (status === 'CONFIRMED' && !canConfirmSalesOrder(actor)) {
    return permissionDenied('You are not authorised to confirm sales orders.');
  }
  if (status !== 'CONFIRMED' && !canCreateSalesOrder(actor)) {
    return permissionDenied('You are not authorised to modify sales order status.');
  }
  if (status === 'CONFIRMED') {
    const avail = roundMT(
      getAvailableStockMT(state, order.depotId, order.commodityId)
    );
    if (roundMT(order.quantityMT) > avail) {
      return fail(
        `Cannot confirm: available stock is ${avail} MT, required ${order.quantityMT} MT.`
      );
    }
  }

  return succeed(
    {
      ...state,
      salesOrders: state.salesOrders.map((o) =>
        o.id === orderId ? { ...o, status } : o
      ),
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Sales Orders',
          `ORDER_${status}`,
          order.orderNo,
          order.orderNo,
          `Order status changed from ${order.status} to ${status}`
        )
      ),
    },
    `Order ${order.orderNo} updated to ${status}.`
  );
}

/**
 * Stock deduction happens ONLY here upon confirmed dispatch (never on draft/confirmed order).
 */
export function confirmDispatchOp(
  state: ERPState,
  actor: ERPUser | null,
  input: ConfirmDispatchInput
): ServiceResult {
  const order = state.salesOrders.find((o) => o.id === input.salesOrderId);
  if (!order) return fail('Sales order not found.');
  if (!canDispatchOrder(actor, order.depotId)) {
    return permissionDenied('You are not authorised to dispatch orders for this depot.');
  }
  if (order.status === 'DISPATCHED' || order.status === 'COMPLETED') {
    return fail('Duplicate dispatch blocked: order is already dispatched.');
  }
  const existingDispatch = state.dispatches.find(
    (d) => d.salesOrderId === order.id
  );
  if (existingDispatch) {
    return fail(
      `Duplicate dispatch blocked: ${existingDispatch.dispatchNo} already exists for ${order.orderNo}.`
    );
  }
  if (order.status !== 'CONFIRMED') {
    return fail('Only CONFIRMED orders can be dispatched.');
  }
  const existingDispatchMovement = state.stockMovements.find(
    (m) =>
      m.type === 'DISPATCH' &&
      (m.description.includes(order.orderNo) && m.depotId === order.depotId && m.commodityId === order.commodityId && m.quantityOutMT === order.quantityMT)
  );
  if (existingDispatchMovement) {
    return fail(
      `Duplicate dispatch blocked: stock movement ${existingDispatchMovement.movementNo} already deducted ${order.orderNo}.`
    );
  }
  const quantityMT = roundMT(order.quantityMT);
  const avail = roundMT(
    getAvailableStockMT(state, order.depotId, order.commodityId)
  );
  if (quantityMT > avail) {
    return fail(`Insufficient stock to dispatch. Available: ${avail} MT.`);
  }

  const cost = calculateOutflowCost(
    state,
    order.depotId,
    order.commodityId,
    quantityMT
  );
  const dispatchNo = nextRefSeq(
    'DSP',
    state.dispatches.map((d) => d.dispatchNo)
  );
  const stmNo = nextRefSeq(
    'STM',
    state.stockMovements.map((m) => m.movementNo)
  );
  const customer = state.customers.find((c) => c.id === order.customerId);
  const depot = state.depots.find((d) => d.id === order.depotId);
  const now = new Date().toISOString();

  const newDispatch = {
    id: makeId('dsp'),
    dispatchNo,
    date: input.date || getTodayISO(),
    salesOrderId: order.id,
    orderNo: order.orderNo,
    depotId: order.depotId,
    customerId: order.customerId,
    commodityId: order.commodityId,
    quantityMT,
    unitCostAtDispatch: cost.unitRate,
    cogsValue: cost.totalValue,
    vehicleNumber: input.vehicleNumber || 'TBD',
    transporterName: input.transporterName || 'Direct Pickup',
    remarks: input.remarks,
    createdBy: actor?.name || 'Depot',
    createdAt: now,
  };

  const newMovement = {
    id: makeId('stm'),
    movementNo: stmNo,
    date: newDispatch.date,
    depotId: order.depotId,
    commodityId: order.commodityId,
    type: 'DISPATCH' as const,
    quantityInMT: 0,
    quantityOutMT: quantityMT,
    unitRate: cost.unitRate,
    totalValue: cost.totalValue,
    referenceId: newDispatch.id,
    referenceNo: dispatchNo,
    description: `Dispatch for ${order.orderNo} (${customer?.name || ''})`,
    createdAt: now,
  };

  return succeed(
    {
      ...state,
      dispatches: [newDispatch, ...state.dispatches],
      stockMovements: [newMovement, ...state.stockMovements],
      salesOrders: state.salesOrders.map((o) =>
        o.id === order.id
          ? {
              ...o,
              status: 'DISPATCHED',
              cogsPerMT: cost.unitRate,
              dispatchedAt: now,
              dispatchNo,
            }
          : o
      ),
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Dispatch',
          'CONFIRMED_DISPATCH',
          `${order.orderNo} (${order.quantityMT} MT)`,
          dispatchNo,
          `Stock reduced by ${order.quantityMT} MT at ${depot?.name || ''}`
        )
      ),
    },
    `Dispatch ${dispatchNo} confirmed & stock deducted.`
  );
}

export function generateInvoiceOp(
  state: ERPState,
  actor: ERPUser | null,
  input: GenerateInvoiceInput
): ServiceResult {
  if (!canGenerateInvoice(actor)) {
    return permissionDenied('You are not authorised to generate invoices.');
  }
  const order = state.salesOrders.find((o) => o.id === input.salesOrderId);
  if (!order) return fail('Sales order not found.');
  const existing = state.invoices.find((i) => i.salesOrderId === order.id);
  if (existing) {
    return fail(`Invoice ${existing.invoiceNo} already exists for ${order.orderNo}.`);
  }

  const invoiceNo = nextRefSeq(
    'INV',
    state.invoices.map((i) => i.invoiceNo)
  );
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

  return succeed(
    {
      ...state,
      invoices: [newInvoice, ...state.invoices],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Invoices',
          'GENERATED_INVOICE',
          customer?.name || order.customerId,
          invoiceNo,
          `Billed ₹${totalAmount.toLocaleString('en-IN')} incl. ${input.gstRate}% GST for ${order.orderNo}`
        )
      ),
    },
    `Invoice ${invoiceNo} generated.`
  );
}

export function recordPaymentOp(
  state: ERPState,
  actor: ERPUser | null,
  input: RecordPaymentInput
): ServiceResult {
  if (!canRecordPayment(actor)) {
    return permissionDenied('You are not authorised to record customer payments.');
  }
  const inv = state.invoices.find((i) => i.id === input.invoiceId);
  if (!inv) return fail('Invoice not found.');
  if (input.amount <= 0) return fail('Amount must be positive.');
  if (input.amount > inv.outstandingAmount) {
    return fail(
      `Amount exceeds outstanding balance of ₹${inv.outstandingAmount.toLocaleString('en-IN')}.`
    );
  }

  const receiptNo = nextRefSeq(
    'CPY',
    state.payments.map((p) => p.receiptNo)
  );
  const newReceived = inv.amountReceived + input.amount;
  const newOutstanding = inv.totalAmount - newReceived;
  const newStatus: 'PAID' | 'PARTIAL' = newOutstanding === 0 ? 'PAID' : 'PARTIAL';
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
    createdBy: actor?.name || 'Sales',
    createdAt: new Date().toISOString(),
  };

  return succeed(
    {
      ...state,
      payments: [newPayment, ...state.payments],
      invoices: state.invoices.map((i) =>
        i.id === inv.id
          ? {
              ...i,
              amountReceived: newReceived,
              outstandingAmount: newOutstanding,
              status: newStatus,
            }
          : i
      ),
      salesOrders:
        newOutstanding === 0
          ? state.salesOrders.map((o) =>
              o.id === inv.salesOrderId && o.status === 'DISPATCHED'
                ? { ...o, status: 'COMPLETED' }
                : o
            )
          : state.salesOrders,
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Payments',
          'RECORDED_PAYMENT',
          customer?.name || inv.customerId,
          receiptNo,
          `Received ₹${input.amount.toLocaleString('en-IN')} against ${inv.invoiceNo}`
        )
      ),
    },
    `Payment ${receiptNo} recorded against ${inv.invoiceNo}.`
  );
}
