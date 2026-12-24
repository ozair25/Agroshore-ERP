import type { ERPState, StockMovement } from './types';

/**
 * Isolated Inventory Costing Module.
 *
 * IMPORTANT: The client has NOT yet formally confirmed whether inventory costing
 * should use FIFO or Weighted Average Cost (Requirements Brief Section 17).
 * All inventory valuation, transfer costing, and dispatch COGS calculations are
 * centralized here so switching methods later requires changing ONLY
 * `ACTIVE_COSTING_METHOD`.
 */
export type InventoryCostingMethod = 'WEIGHTED_AVERAGE' | 'FIFO';

/** Provisional default pending client approval (FIFO vs. WEIGHTED_AVERAGE). */
export const ACTIVE_COSTING_METHOD: InventoryCostingMethod = 'WEIGHTED_AVERAGE';

export const COSTING_METHOD_PENDING_APPROVAL = true;

export const COSTING_METHOD_LABEL: Record<InventoryCostingMethod, string> = {
  WEIGHTED_AVERAGE: 'Weighted Average (Provisional)',
  FIFO: 'FIFO (First-In, First-Out)',
};

export interface InventoryCostResult {
  method: InventoryCostingMethod;
  unitCostPerMT: number;
  stockValue: number;
  pendingClientApproval: boolean;
}

interface CostLayer {
  qtyMT: number;
  unitRate: number;
}

function isInboundMovement(m: StockMovement): boolean {
  return (
    m.type === 'OPENING' || m.type === 'PURCHASE' || m.type === 'TRANSFER_IN'
  );
}

function isOutboundMovement(m: StockMovement): boolean {
  return (
    m.type === 'SALE' ||
    m.type === 'DISPATCH' ||
    m.type === 'TRANSFER_OUT' ||
    m.type === 'OTHER_OUTFLOW'
  );
}

function sortChronologically(movements: StockMovement[]): StockMovement[] {
  return [...movements].sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

function buildFIFOLayers(movements: StockMovement[]): CostLayer[] {
  const layers: CostLayer[] = [];
  for (const m of sortChronologically(movements)) {
    if (isInboundMovement(m) && m.quantityInMT > 0) {
      layers.push({
        qtyMT: m.quantityInMT,
        unitRate:
          m.unitRate > 0 ? m.unitRate : m.totalValue / m.quantityInMT,
      });
    } else if (isOutboundMovement(m) && m.quantityOutMT > 0) {
      let remainingToConsume = m.quantityOutMT;
      while (remainingToConsume > 1e-9 && layers.length > 0) {
        const front = layers[0];
        const take = Math.min(front.qtyMT, remainingToConsume);
        front.qtyMT -= take;
        remainingToConsume -= take;
        if (front.qtyMT <= 1e-9) {
          layers.shift();
        }
      }
    }
  }
  return layers;
}

function computeWeightedAverage(
  movements: StockMovement[],
  closingMT: number
): { unitCostPerMT: number; stockValue: number } {
  let totalInQty = 0;
  let totalInValue = 0;
  for (const m of movements) {
    if (isInboundMovement(m) && m.quantityInMT > 0) {
      totalInQty += m.quantityInMT;
      totalInValue += m.totalValue;
    }
  }
  const unitCostPerMT =
    totalInQty > 0 ? Math.round(totalInValue / totalInQty) : 0;
  const stockValue = Math.round(Math.max(0, closingMT) * unitCostPerMT);
  return { unitCostPerMT, stockValue };
}

function computeFIFOValuation(
  movements: StockMovement[],
  closingMT: number
): { unitCostPerMT: number; stockValue: number } {
  const layers = buildFIFOLayers(movements);
  const layerQty = layers.reduce((sum, l) => sum + l.qtyMT, 0);
  const layerValue = layers.reduce((sum, l) => sum + l.qtyMT * l.unitRate, 0);
  if (layerQty <= 1e-9 || closingMT <= 0) {
    return { unitCostPerMT: 0, stockValue: 0 };
  }
  return {
    unitCostPerMT: Math.round(layerValue / layerQty),
    stockValue: Math.round(layerValue),
  };
}

/**
 * Evaluates unit cost and closing stock valuation using the configured costing strategy.
 */
export function calculateInventoryCost(
  movements: StockMovement[],
  closingMT: number,
  method: InventoryCostingMethod = ACTIVE_COSTING_METHOD
): InventoryCostResult {
  const { unitCostPerMT, stockValue } =
    method === 'FIFO'
      ? computeFIFOValuation(movements, closingMT)
      : computeWeightedAverage(movements, closingMT);

  return {
    method,
    unitCostPerMT,
    stockValue,
    pendingClientApproval: COSTING_METHOD_PENDING_APPROVAL,
  };
}

/**
 * Computes unit cost and total COGS value for a proposed outbound stock movement
 * (dispatch, stock transfer out, sale, or other outflow) without mutating state.
 */
export function calculateOutflowCost(
  state: ERPState,
  depotId: string,
  commodityId: string,
  quantityOutMT: number,
  method: InventoryCostingMethod = ACTIVE_COSTING_METHOD
): { method: InventoryCostingMethod; unitRate: number; totalValue: number } {
  const movements = state.stockMovements.filter(
    (m) => m.depotId === depotId && m.commodityId === commodityId
  );

  if (quantityOutMT <= 0 || movements.length === 0) {
    return { method, unitRate: 0, totalValue: 0 };
  }

  if (method === 'FIFO') {
    const layers = buildFIFOLayers(movements);
    let remaining = quantityOutMT;
    let totalValue = 0;
    let consumed = 0;
    for (const layer of layers) {
      if (remaining <= 1e-9) break;
      const take = Math.min(layer.qtyMT, remaining);
      totalValue += take * layer.unitRate;
      consumed += take;
      remaining -= take;
    }
    const roundedTotal = Math.round(totalValue);
    const unitRate = consumed > 0 ? Math.round(totalValue / consumed) : 0;
    return { method, unitRate, totalValue: roundedTotal };
  }

  const { unitCostPerMT } = computeWeightedAverage(movements, quantityOutMT);
  return {
    method,
    unitRate: unitCostPerMT,
    totalValue: Math.round(quantityOutMT * unitCostPerMT),
  };
}

export function getInventoryUnitCost(
  state: ERPState,
  depotId: string,
  commodityId: string,
  method: InventoryCostingMethod = ACTIVE_COSTING_METHOD
): number {
  const movements = state.stockMovements.filter(
    (m) => m.depotId === depotId && m.commodityId === commodityId
  );
  const closingMT = movements.reduce(
    (sum, m) => sum + m.quantityInMT - m.quantityOutMT,
    0
  );
  return calculateInventoryCost(movements, Math.max(0, closingMT), method)
    .unitCostPerMT;
}
