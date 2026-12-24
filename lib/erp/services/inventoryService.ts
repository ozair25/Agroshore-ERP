import { getAvailableStockMT } from '../calculations';
import { calculateOutflowCost } from '../costing';
import { getTodayISO } from '../format';
import {
  canOperateDepot,
  canTransferStock,
  isAdmin,
  permissionDenied,
} from '../permissions';
import type { ERPState, ERPUser } from '../types';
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

export interface TransferStockInput {
  date: string;
  fromDepotId: string;
  toDepotId: string;
  commodityId: string;
  quantityMT: number;
  remarks: string;
}

export interface RecordOpeningStockInput {
  date: string;
  depotId: string;
  commodityId: string;
  quantityMT: number;
  unitCostPerMT: number;
  referenceNo?: string;
  remarks: string;
}

export interface RecordOtherOutflowInput {
  date: string;
  depotId: string;
  commodityId: string;
  quantityMT: number;
  reason: string;
  referenceNo?: string;
}

export function transferStockOp(
  state: ERPState,
  actor: ERPUser | null,
  input: TransferStockInput
): ServiceResult {
  if (!canTransferStock(actor, input.fromDepotId)) {
    return permissionDenied('You are not authorised to transfer stock from this depot.');
  }
  if (input.fromDepotId === input.toDepotId) {
    return fail('Source and destination depot must be different.');
  }
  const fromDepot = state.depots.find((d) => d.id === input.fromDepotId);
  const toDepot = state.depots.find((d) => d.id === input.toDepotId);
  if (!fromDepot || !toDepot) {
    return fail('Source or destination depot was not found.');
  }
  const commodity = state.commodities.find((c) => c.id === input.commodityId);
  if (!commodity) {
    return fail('Selected commodity was not found.');
  }

  const quantityMT = roundMT(input.quantityMT);
  if (quantityMT <= 0) {
    return fail('Transfer quantity must be positive.');
  }
  const avail = roundMT(
    getAvailableStockMT(state, input.fromDepotId, input.commodityId)
  );
  if (quantityMT > avail) {
    return fail(`Insufficient stock. Available: ${avail} MT.`);
  }

  const cost = calculateOutflowCost(
    state,
    input.fromDepotId,
    input.commodityId,
    quantityMT
  );
  const transferRefs = state.stockMovements
    .filter((m) => m.type === 'TRANSFER_OUT')
    .map((m) => m.referenceNo);
  const refNo = nextRefSeq('TRF', transferRefs);
  const existingMovNos = state.stockMovements.map((m) => m.movementNo);
  const outMovNo = nextRefSeq('STM', existingMovNos);
  const inMovNo = nextRefSeq('STM', [...existingMovNos, outMovNo]);
  const transferId = makeId('trf');
  const now = new Date().toISOString();

  const outMov = {
    id: makeId('stm-out'),
    movementNo: outMovNo,
    date: input.date || getTodayISO(),
    depotId: input.fromDepotId,
    commodityId: input.commodityId,
    type: 'TRANSFER_OUT' as const,
    quantityInMT: 0,
    quantityOutMT: quantityMT,
    unitRate: cost.unitRate,
    totalValue: cost.totalValue,
    referenceId: transferId,
    referenceNo: refNo,
    description: `Transfer to ${toDepot.name}${input.remarks ? ` — ${input.remarks}` : ''}`,
    createdAt: now,
  };

  const inMov = {
    id: makeId('stm-in'),
    movementNo: inMovNo,
    date: input.date || getTodayISO(),
    depotId: input.toDepotId,
    commodityId: input.commodityId,
    type: 'TRANSFER_IN' as const,
    quantityInMT: quantityMT,
    quantityOutMT: 0,
    unitRate: cost.unitRate,
    totalValue: cost.totalValue,
    referenceId: transferId,
    referenceNo: refNo,
    description: `Transfer from ${fromDepot.name}${input.remarks ? ` — ${input.remarks}` : ''}`,
    createdAt: now,
  };

  return succeed(
    {
      ...state,
      stockMovements: [inMov, outMov, ...state.stockMovements],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Inventory',
          'TRANSFERRED_STOCK',
          `${commodity.name} — ${quantityMT} MT`,
          refNo,
          `${fromDepot.name} → ${toDepot.name}`
        )
      ),
    },
    `Stock transfer ${refNo} completed.`
  );
}

/**
 * Records an explicit opening stock balance for a depot + commodity.
 * Restricted to Admin to prevent tampering with opening balances.
 */
export function recordOpeningStockOp(
  state: ERPState,
  actor: ERPUser | null,
  input: RecordOpeningStockInput
): ServiceResult {
  if (!isAdmin(actor)) {
    return permissionDenied('Only Admin can record opening stock balances.');
  }
  const depot = state.depots.find((d) => d.id === input.depotId);
  const commodity = state.commodities.find((c) => c.id === input.commodityId);
  if (!depot || !commodity) {
    return fail('Selected depot or commodity was not found.');
  }
  const quantityMT = roundMT(input.quantityMT);
  if (quantityMT <= 0) {
    return fail('Opening stock quantity must be greater than zero.');
  }
  if (input.unitCostPerMT < 0 || !Number.isFinite(input.unitCostPerMT)) {
    return fail('Opening stock unit cost cannot be negative.');
  }

  const openingRefs = state.stockMovements
    .filter((m) => m.type === 'OPENING')
    .map((m) => m.referenceNo);
  const refNo = input.referenceNo?.trim() || nextRefSeq('OPN', openingRefs);
  const movNo = nextRefSeq(
    'STM',
    state.stockMovements.map((m) => m.movementNo)
  );
  const id = makeId('stm-opn');
  const now = new Date().toISOString();
  const unitRate = Math.round(input.unitCostPerMT);
  const totalValue = Math.round(quantityMT * unitRate);

  const movement = {
    id,
    movementNo: movNo,
    date: input.date || getTodayISO(),
    depotId: input.depotId,
    commodityId: input.commodityId,
    type: 'OPENING' as const,
    quantityInMT: quantityMT,
    quantityOutMT: 0,
    unitRate,
    totalValue,
    referenceId: id,
    referenceNo: refNo,
    description: input.remarks.trim() || `Opening stock for ${depot.name}`,
    createdAt: now,
  };

  return succeed(
    {
      ...state,
      stockMovements: [movement, ...state.stockMovements],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Inventory',
          'RECORDED_OPENING_STOCK',
          `${commodity.name} — ${quantityMT} MT`,
          refNo,
          `Opening stock added at ${depot.name}`
        )
      ),
    },
    `Opening stock ${refNo} recorded.`
  );
}

/**
 * Records traceable non-dispatch stock outflows (e.g., shrinkage, damage, samples)
 * and prevents reducing closing stock below zero.
 */
export function recordOtherStockOutflowOp(
  state: ERPState,
  actor: ERPUser | null,
  input: RecordOtherOutflowInput
): ServiceResult {
  if (!canOperateDepot(actor, input.depotId)) {
    return permissionDenied(
      'You are not authorised to record stock outflows for this depot.'
    );
  }
  const depot = state.depots.find((d) => d.id === input.depotId);
  const commodity = state.commodities.find((c) => c.id === input.commodityId);
  if (!depot || !commodity) {
    return fail('Selected depot or commodity was not found.');
  }
  const quantityMT = roundMT(input.quantityMT);
  if (quantityMT <= 0) {
    return fail('Outflow quantity must be greater than zero.');
  }
  if (!input.reason.trim()) {
    return fail('A reason is required for other stock outflows.');
  }
  const avail = roundMT(
    getAvailableStockMT(state, input.depotId, input.commodityId)
  );
  if (quantityMT > avail) {
    return fail(`Outflow exceeds available stock. Available: ${avail} MT.`);
  }

  const cost = calculateOutflowCost(
    state,
    input.depotId,
    input.commodityId,
    quantityMT
  );
  const outflowRefs = state.stockMovements
    .filter((m) => m.type === 'OTHER_OUTFLOW')
    .map((m) => m.referenceNo);
  const refNo = input.referenceNo?.trim() || nextRefSeq('OUT', outflowRefs);
  const movNo = nextRefSeq(
    'STM',
    state.stockMovements.map((m) => m.movementNo)
  );
  const id = makeId('stm-out');
  const now = new Date().toISOString();

  const movement = {
    id,
    movementNo: movNo,
    date: input.date || getTodayISO(),
    depotId: input.depotId,
    commodityId: input.commodityId,
    type: 'OTHER_OUTFLOW' as const,
    quantityInMT: 0,
    quantityOutMT: quantityMT,
    unitRate: cost.unitRate,
    totalValue: cost.totalValue,
    referenceId: id,
    referenceNo: refNo,
    description: `Other stock outflow: ${input.reason.trim()}`,
    createdAt: now,
  };

  return succeed(
    {
      ...state,
      stockMovements: [movement, ...state.stockMovements],
      auditLogs: appendAudit(
        state,
        makeAudit(
          actor,
          'Inventory',
          'RECORDED_OTHER_OUTFLOW',
          `${commodity.name} — ${quantityMT} MT`,
          refNo,
          `${input.reason.trim()} at ${depot.name}`
        )
      ),
    },
    `Stock outflow ${refNo} recorded.`
  );
}
