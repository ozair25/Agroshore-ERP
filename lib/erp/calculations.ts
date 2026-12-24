import {
  ACTIVE_COSTING_METHOD,
  calculateInventoryCost,
  type InventoryCostingMethod,
} from './costing';
import { isDateInRange } from './format';
import type { DashboardFilters, ERPState } from './types';

function roundMT(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 1000) / 1000;
}

export interface InventoryRow {
  depotId: string;
  depotCode: string;
  depotName: string;
  commodityId: string;
  commodityCode: string;
  commodityName: string;
  unit: string;
  reorderLevelMT: number;
  openingMT: number;
  purchasedMT: number;
  transferInMT: number;
  salesMT: number;
  dispatchedMT: number;
  transferOutMT: number;
  otherOutflowMT: number;
  /** Exact signed closing balance from formula (before clamping). */
  closingMT: number;
  /** Non-negative sellable/available stock balance. */
  availableMT: number;
  hasNegativeDiscrepancy: boolean;
  costingMethod: InventoryCostingMethod;
  avgCostPerMT: number;
  stockValue: number;
  status: 'HEALTHY' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}

export function computeInventory(
  state: ERPState,
  depotId?: string,
  commodityId?: string,
  costingMethod: InventoryCostingMethod = ACTIVE_COSTING_METHOD
): InventoryRow[] {
  const depots =
    depotId && depotId !== 'ALL'
      ? state.depots.filter((d) => d.id === depotId)
      : state.depots;
  const commodities =
    commodityId && commodityId !== 'ALL'
      ? state.commodities.filter((c) => c.id === commodityId)
      : state.commodities;

  const rows: InventoryRow[] = [];

  for (const depot of depots) {
    for (const commodity of commodities) {
      const movements = state.stockMovements.filter(
        (m) => m.depotId === depot.id && m.commodityId === commodity.id
      );
      if (movements.length === 0) {
        rows.push({
          depotId: depot.id,
          depotCode: depot.code,
          depotName: depot.name,
          commodityId: commodity.id,
          commodityCode: commodity.code,
          commodityName: commodity.name,
          unit: 'MT',
          reorderLevelMT: commodity.reorderLevelMT,
          openingMT: 0,
          purchasedMT: 0,
          transferInMT: 0,
          salesMT: 0,
          dispatchedMT: 0,
          transferOutMT: 0,
          otherOutflowMT: 0,
          closingMT: 0,
          availableMT: 0,
          hasNegativeDiscrepancy: false,
          costingMethod,
          avgCostPerMT: 0,
          stockValue: 0,
          status: 'OUT_OF_STOCK',
        });
        continue;
      }

      let openingMT = 0;
      let purchasedMT = 0;
      let transferInMT = 0;
      let salesMT = 0;
      let dispatchedMT = 0;
      let transferOutMT = 0;
      let otherOutflowMT = 0;

      for (const m of movements) {
        if (m.type === 'OPENING') {
          openingMT += m.quantityInMT;
        } else if (m.type === 'PURCHASE') {
          purchasedMT += m.quantityInMT;
        } else if (m.type === 'TRANSFER_IN') {
          transferInMT += m.quantityInMT;
        } else if (m.type === 'SALE') {
          salesMT += m.quantityOutMT;
        } else if (m.type === 'DISPATCH') {
          dispatchedMT += m.quantityOutMT;
        } else if (m.type === 'TRANSFER_OUT') {
          transferOutMT += m.quantityOutMT;
        } else if (m.type === 'OTHER_OUTFLOW') {
          otherOutflowMT += m.quantityOutMT;
        }
      }

      openingMT = roundMT(openingMT);
      purchasedMT = roundMT(purchasedMT);
      transferInMT = roundMT(transferInMT);
      salesMT = roundMT(salesMT);
      dispatchedMT = roundMT(dispatchedMT);
      transferOutMT = roundMT(transferOutMT);
      otherOutflowMT = roundMT(otherOutflowMT);

      // Required formula:
      // Closing Stock = Opening Stock + Purchases + Transfers In - Sales - Dispatches - Transfers Out - Other Stock Outflows
      const closingMT = roundMT(
        openingMT +
          purchasedMT +
          transferInMT -
          salesMT -
          dispatchedMT -
          transferOutMT -
          otherOutflowMT
      );
      const hasNegativeDiscrepancy = closingMT < 0;
      const availableMT = Math.max(0, closingMT);

      const cost = calculateInventoryCost(movements, availableMT, costingMethod);
      const avgCostPerMT = cost.unitCostPerMT;
      const stockValue = cost.stockValue;

      let status: InventoryRow['status'] = 'HEALTHY';
      if (availableMT <= 0) status = 'OUT_OF_STOCK';
      else if (availableMT < commodity.reorderLevelMT) status = 'LOW_STOCK';

      rows.push({
        depotId: depot.id,
        depotCode: depot.code,
        depotName: depot.name,
        commodityId: commodity.id,
        commodityCode: commodity.code,
        commodityName: commodity.name,
        unit: 'MT',
        reorderLevelMT: commodity.reorderLevelMT,
        openingMT,
        purchasedMT,
        transferInMT,
        salesMT,
        dispatchedMT,
        transferOutMT,
        otherOutflowMT,
        closingMT,
        availableMT,
        hasNegativeDiscrepancy,
        costingMethod: cost.method,
        avgCostPerMT,
        stockValue,
        status,
      });
    }
  }

  return rows;
}

export function getAvailableStockMT(
  state: ERPState,
  depotId: string,
  commodityId: string
): number {
  const row = computeInventory(state, depotId, commodityId)[0];
  return row ? row.availableMT : 0;
}

/**
 * Compatibility wrapper delegating to the isolated costing module (`lib/erp/costing.ts`).
 * Provisional until client formally approves FIFO vs. Weighted Average Cost.
 */
export function getWeightedAvgCost(
  state: ERPState,
  depotId: string,
  commodityId: string
): number {
  const row = computeInventory(state, depotId, commodityId)[0];
  return row ? row.avgCostPerMT : 0;
}

export interface DepotFinancialSummary {
  depotId: string;
  depotCode: string;
  depotName: string;
  fundsAllocated: number;
  purchaseValue: number;
  purchasePaid: number;
  supplierPayable: number;
  transportationCharges: number;
  transportationPaid: number;
  transportationPayable: number;
  operationalExpenses: number;
  expensesPaid: number;
  expensesPayable: number;
  availableCashBalance: number;
  availableStockMT: number;
  stockValue: number;
  salesRevenue: number;
  cogs: number;
  grossProfit: number;
  netProfit: number;
  netMarginPct: number;
}

export function computeDepotFinancials(
  state: ERPState,
  depotId: string,
  fromDate?: string,
  toDate?: string
): DepotFinancialSummary {
  const depot = state.depots.find((d) => d.id === depotId);
  const fundsAllocated = state.fundAllocations
    .filter((f) => f.depotId === depotId && isDateInRange(f.date, fromDate, toDate))
    .reduce((sum, f) => sum + f.amount, 0);

  const purchases = state.purchases.filter(
    (p) => p.depotId === depotId && isDateInRange(p.date, fromDate, toDate)
  );
  const purchaseValue = purchases.reduce((sum, p) => sum + p.totalLandedCost, 0);
  const purchasePaid = purchases.reduce((sum, p) => sum + p.amountPaid, 0);
  const supplierPayable = purchases.reduce((sum, p) => sum + p.outstandingAmount, 0);

  const trips = state.transportations.filter(
    (t) => t.sourceDepotId === depotId && isDateInRange(t.loadingDate, fromDate, toDate)
  );
  const transportationCharges = trips.reduce((sum, t) => sum + t.totalCharges, 0);
  const transportationPaid = trips.reduce((sum, t) => sum + t.advancePaid, 0);
  const transportationPayable = trips.reduce((sum, t) => sum + t.remainingPayable, 0);

  const expenses = state.expenses.filter(
    (e) =>
      e.department === 'DEPOT' &&
      e.depotId === depotId &&
      isDateInRange(e.date, fromDate, toDate)
  );
  const operationalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const expensesPaid = expenses.reduce((sum, e) => sum + e.amountPaid, 0);
  const expensesPayable = expenses.reduce((sum, e) => sum + e.outstandingAmount, 0);

  // Cash balance always reflects actual cash in/out for the depot
  const availableCashBalance =
    (depot?.openingCashBalance ?? 0) +
    fundsAllocated -
    purchasePaid -
    transportationPaid -
    expensesPaid;

  const invRows = computeInventory(state, depotId);
  const availableStockMT = roundMT(
    invRows.reduce((sum, r) => sum + r.availableMT, 0)
  );
  const stockValue = invRows.reduce((sum, r) => sum + r.stockValue, 0);

  const dispatches = state.dispatches.filter(
    (d) => d.depotId === depotId && isDateInRange(d.date, fromDate, toDate)
  );
  const salesRevenue = state.salesOrders
    .filter(
      (so) =>
        so.depotId === depotId &&
        (so.status === 'DISPATCHED' || so.status === 'COMPLETED') &&
        isDateInRange(so.dispatchedAt || so.date, fromDate, toDate)
    )
    .reduce((sum, so) => sum + so.totalValue, 0);

  const cogs = dispatches.reduce((sum, d) => sum + d.cogsValue, 0);
  const grossProfit = salesRevenue - cogs;
  const netProfit = grossProfit - operationalExpenses - transportationCharges;
  const netMarginPct = salesRevenue > 0 ? (netProfit / salesRevenue) * 100 : 0;

  return {
    depotId,
    depotCode: depot?.code || '',
    depotName: depot?.name || 'Unknown Depot',
    fundsAllocated,
    purchaseValue,
    purchasePaid,
    supplierPayable,
    transportationCharges,
    transportationPaid,
    transportationPayable,
    operationalExpenses,
    expensesPaid,
    expensesPayable,
    availableCashBalance,
    availableStockMT,
    stockValue,
    salesRevenue,
    cogs,
    grossProfit,
    netProfit,
    netMarginPct,
  };
}

export interface ConsolidatedKPIs {
  totalFundsAllocated: number;
  availableCashBalance: number;
  totalPurchaseValue: number;
  totalSalesRevenue: number;
  totalCOGS: number;
  totalAvailableStockMT: number;
  totalStockValue: number;
  grossProfit: number;
  grossMarginPct: number;
  netProfit: number;
  netMarginPct: number;
  operationalExpenses: number;
  adminSalesExpenses: number;
  transportationExpenses: number;
  customerOutstanding: number;
  supplierPayable: number;
  transportationPayable: number;
  expensePayable: number;
  totalCollected: number;
  overdueAmount: number;
}

export function computeKPIs(
  state: ERPState,
  filters: DashboardFilters
): ConsolidatedKPIs {
  const { depotId, fromDate, toDate } = filters;
  const targetDepots =
    depotId && depotId !== 'ALL'
      ? state.depots.filter((d) => d.id === depotId)
      : state.depots;

  const summaries = targetDepots.map((d) =>
    computeDepotFinancials(state, d.id, fromDate, toDate)
  );

  const totalFundsAllocated = summaries.reduce((s, r) => s + r.fundsAllocated, 0);
  const availableCashBalance = summaries.reduce((s, r) => s + r.availableCashBalance, 0);
  const totalPurchaseValue = summaries.reduce((s, r) => s + r.purchaseValue, 0);
  const totalSalesRevenue = summaries.reduce((s, r) => s + r.salesRevenue, 0);
  const totalCOGS = summaries.reduce((s, r) => s + r.cogs, 0);
  const totalAvailableStockMT = roundMT(
    summaries.reduce((s, r) => s + r.availableStockMT, 0)
  );
  const totalStockValue = summaries.reduce((s, r) => s + r.stockValue, 0);
  const depotOpEx = summaries.reduce((s, r) => s + r.operationalExpenses, 0);
  const transportationExpenses = summaries.reduce(
    (s, r) => s + r.transportationCharges,
    0
  );
  const supplierPayable = summaries.reduce((s, r) => s + r.supplierPayable, 0);
  const transportationPayable = summaries.reduce(
    (s, r) => s + r.transportationPayable,
    0
  );

  const adminSalesExpenses =
    depotId === 'ALL'
      ? state.expenses
          .filter(
            (e) =>
              (e.department === 'ADMIN' || e.department === 'SALES') &&
              isDateInRange(e.date, fromDate, toDate)
          )
          .reduce((s, e) => s + e.amount, 0)
      : 0;

  const operationalExpenses = depotOpEx + adminSalesExpenses;

  const grossProfit = totalSalesRevenue - totalCOGS;
  const grossMarginPct =
    totalSalesRevenue > 0 ? (grossProfit / totalSalesRevenue) * 100 : 0;
  const netProfit =
    grossProfit - operationalExpenses - transportationExpenses;
  const netMarginPct =
    totalSalesRevenue > 0 ? (netProfit / totalSalesRevenue) * 100 : 0;

  const invoices = state.invoices.filter(
    (inv) =>
      (depotId === 'ALL' || inv.depotId === depotId) &&
      isDateInRange(inv.date, fromDate, toDate)
  );
  const customerOutstanding = invoices.reduce((s, i) => s + i.outstandingAmount, 0);
  const totalCollected = invoices.reduce((s, i) => s + i.amountReceived, 0);
  const overdueAmount = invoices
    .filter((i) => i.status === 'OVERDUE')
    .reduce((s, i) => s + i.outstandingAmount, 0);

  const expensePayable = state.expenses
    .filter(
      (e) =>
        (depotId === 'ALL' || e.depotId === depotId) &&
        isDateInRange(e.date, fromDate, toDate)
    )
    .reduce((s, e) => s + e.outstandingAmount, 0);

  return {
    totalFundsAllocated,
    availableCashBalance,
    totalPurchaseValue,
    totalSalesRevenue,
    totalCOGS,
    totalAvailableStockMT,
    totalStockValue,
    grossProfit,
    grossMarginPct,
    netProfit,
    netMarginPct,
    operationalExpenses,
    adminSalesExpenses,
    transportationExpenses,
    customerOutstanding,
    supplierPayable,
    transportationPayable,
    expensePayable,
    totalCollected,
    overdueAmount,
  };
}

export function computeMonthlyTrend(
  state: ERPState,
  depotId: string = 'ALL',
  fromDate?: string,
  toDate?: string
) {
  const bucketMap = new Map<
    string,
    {
      month: string;
      revenue: number;
      cogs: number;
      grossProfit: number;
      opex: number;
      netProfit: number;
      invoiced: number;
      collected: number;
    }
  >();

  const ensure = (ym: string) => {
    if (!bucketMap.has(ym)) {
      bucketMap.set(ym, {
        month: ym,
        revenue: 0,
        cogs: 0,
        grossProfit: 0,
        opex: 0,
        netProfit: 0,
        invoiced: 0,
        collected: 0,
      });
    }
    return bucketMap.get(ym)!;
  };

  // Seed active business months so chart always has crisp trend lines
  ['2026-09', '2026-10', '2026-11', '2026-12'].forEach(ensure);

  for (const so of state.salesOrders) {
    if (so.status !== 'DISPATCHED' && so.status !== 'COMPLETED') continue;
    if (depotId !== 'ALL' && so.depotId !== depotId) continue;
    const d = (so.dispatchedAt || so.date).slice(0, 10);
    if (!isDateInRange(d, fromDate, toDate)) continue;
    const b = ensure(d.slice(0, 7));
    b.revenue += so.totalValue;
    b.cogs += Math.round(so.quantityMT * so.cogsPerMT);
  }

  for (const exp of state.expenses) {
    if (depotId !== 'ALL' && exp.depotId !== depotId) continue;
    if (!isDateInRange(exp.date, fromDate, toDate)) continue;
    const b = ensure(exp.date.slice(0, 7));
    b.opex += exp.amount;
  }

  for (const trp of state.transportations) {
    if (depotId !== 'ALL' && trp.sourceDepotId !== depotId) continue;
    if (!isDateInRange(trp.loadingDate, fromDate, toDate)) continue;
    const b = ensure(trp.loadingDate.slice(0, 7));
    b.opex += trp.totalCharges;
  }

  for (const inv of state.invoices) {
    if (depotId !== 'ALL' && inv.depotId !== depotId) continue;
    if (!isDateInRange(inv.date, fromDate, toDate)) continue;
    const b = ensure(inv.date.slice(0, 7));
    b.invoiced += inv.totalAmount;
  }

  for (const pay of state.payments) {
    if (depotId !== 'ALL') {
      const inv = state.invoices.find((i) => i.id === pay.invoiceId);
      if (inv && inv.depotId !== depotId) continue;
    }
    if (!isDateInRange(pay.date, fromDate, toDate)) continue;
    const b = ensure(pay.date.slice(0, 7));
    b.collected += pay.amount;
  }

  return Array.from(bucketMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((b) => {
      const grossProfit = b.revenue - b.cogs;
      const netProfit = grossProfit - b.opex;
      return { ...b, grossProfit, netProfit };
    });
}

export interface DepotLedgerEntry {
  id: string;
  date: string;
  ref: string;
  description: string;
  type: 'FUND' | 'PURCHASE' | 'TRANSPORT' | 'EXPENSE';
  cashIn: number;
  cashOut: number;
}

export function computeDepotLedger(
  state: ERPState,
  depotId: string
): DepotLedgerEntry[] {
  const entries: DepotLedgerEntry[] = [];

  for (const f of state.fundAllocations.filter((x) => x.depotId === depotId)) {
    entries.push({
      id: f.id,
      date: f.date,
      ref: f.refNo,
      description: `Fund allocated via ${f.method} — ${f.remarks || f.transactionRef}`,
      type: 'FUND',
      cashIn: f.amount,
      cashOut: 0,
    });
  }

  for (const p of state.purchases.filter((x) => x.depotId === depotId)) {
    const com = state.commodities.find((c) => c.id === p.commodityId)?.name || '';
    entries.push({
      id: p.id,
      date: p.date,
      ref: p.poNo,
      description: `Purchase paid: ${com} (${p.quantity} ${p.unit})`,
      type: 'PURCHASE',
      cashIn: 0,
      cashOut: p.amountPaid,
    });
  }

  for (const t of state.transportations.filter((x) => x.sourceDepotId === depotId)) {
    entries.push({
      id: t.id,
      date: t.loadingDate,
      ref: t.tripNo,
      description: `Transport paid: ${t.transporterName} (${t.vehicleNumber})`,
      type: 'TRANSPORT',
      cashIn: 0,
      cashOut: t.advancePaid,
    });
  }

  for (const e of state.expenses.filter(
    (x) => x.department === 'DEPOT' && x.depotId === depotId
  )) {
    entries.push({
      id: e.id,
      date: e.date,
      ref: e.expNo,
      description: `${e.category}: ${e.description}`,
      type: 'EXPENSE',
      cashIn: 0,
      cashOut: e.amountPaid,
    });
  }

  return entries.sort((a, b) => b.date.localeCompare(a.date));
}
