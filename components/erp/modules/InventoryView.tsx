'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Boxes,
  IndianRupee,
  AlertTriangle,
  FileSpreadsheet,
  Search,
} from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import { canTransferStock } from '@/lib/erp/permissions';
import { computeInventory } from '@/lib/erp/calculations';
import { formatDateIN, formatINR, formatMT, getTodayISO } from '@/lib/erp/format';
import { exportRowsToExcel } from '@/lib/erp/export-utils';
import {
  btnOutlineCls,
  btnPrimaryCls,
  inputCls,
  KPICard,
  labelCls,
  Modal,
  PageHeader,
  StatusLabel,
} from '../ui';

export default function InventoryView({
  restrictedDepotId,
  defaultTab = 'availability',
  movementMode = 'ALL',
  readOnly = false,
  title = 'Inventory & Stock Ledger',
}: {
  restrictedDepotId?: string;
  defaultTab?: 'availability' | 'ledger';
  movementMode?: 'ALL' | 'INCOMING' | 'OUTGOING';
  readOnly?: boolean;
  title?: string;
}) {
  const { state, currentUser, transferStock } = useERP();
  const [tab, setTab] = useState<'availability' | 'ledger'>(defaultTab);
  const [depotFilter, setDepotFilter] = useState(restrictedDepotId || 'ALL');
  const [commodityFilter, setCommodityFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showTransfer, setShowTransfer] = useState(false);

  const [trfForm, setTrfForm] = useState({
    date: getTodayISO(),
    fromDepotId: restrictedDepotId || state.depots[0]?.id || '',
    toDepotId: state.depots[1]?.id || state.depots[0]?.id || '',
    commodityId: state.commodities[0]?.id || '',
    quantityMT: 5,
    remarks: '',
  });
  const [error, setError] = useState('');

  const effectiveDepot = restrictedDepotId || depotFilter;

  const inventoryRows = useMemo(() => {
    const rows = computeInventory(state, effectiveDepot, commodityFilter);
    return rows.filter((r) => {
      if (!search.trim()) return true;
      return `${r.depotName} ${r.commodityName} ${r.commodityCode}`
        .toLowerCase()
        .includes(search.toLowerCase());
    });
  }, [state, effectiveDepot, commodityFilter, search]);

  const movements = useMemo(() => {
    return state.stockMovements
      .filter((m) => {
        if (effectiveDepot !== 'ALL' && m.depotId !== effectiveDepot) return false;
        if (commodityFilter !== 'ALL' && m.commodityId !== commodityFilter)
          return false;
        if (movementMode === 'INCOMING' && m.quantityInMT <= 0) return false;
        if (movementMode === 'OUTGOING' && m.quantityOutMT <= 0) return false;
        if (search.trim()) {
          const dName = state.depots.find((d) => d.id === m.depotId)?.name || '';
          const cName =
            state.commodities.find((c) => c.id === m.commodityId)?.name || '';
          if (
            !`${m.movementNo} ${m.referenceNo} ${m.description} ${dName} ${cName}`
              .toLowerCase()
              .includes(search.toLowerCase())
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state, effectiveDepot, commodityFilter, movementMode, search]);

  const totalMT = inventoryRows.reduce((s, r) => s + r.availableMT, 0);
  const totalValue = inventoryRows.reduce((s, r) => s + r.stockValue, 0);
  const lowAlerts = inventoryRows.filter((r) => r.status !== 'HEALTHY').length;

  const canTransfer = !readOnly && canTransferStock(currentUser, restrictedDepotId);

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = transferStock({
      ...trfForm,
      fromDepotId: restrictedDepotId || trfForm.fromDepotId,
    });
    if (!res.ok) {
      setError(res.error || 'Transfer failed');
      return;
    }
    setShowTransfer(false);
  };

  const handleExport = () => {
    if (tab === 'availability') {
      exportRowsToExcel(
        'agroshore_stock_availability',
        'Stock Availability',
        inventoryRows.map((r) => ({
          Depot: r.depotName,
          Commodity: r.commodityName,
          'Opening (MT)': r.openingMT,
          'Purchased (MT)': r.purchasedMT,
          'Transfer In (MT)': r.transferInMT,
          'Sales (MT)': r.salesMT,
          'Dispatched (MT)': r.dispatchedMT,
          'Transfer Out (MT)': r.transferOutMT,
          'Other Outflow (MT)': r.otherOutflowMT,
          'Closing / Available (MT)': r.availableMT,
          'Costing Method': r.costingMethod,
          'Unit Cost/MT (INR)': r.avgCostPerMT,
          'Stock Value (INR)': r.stockValue,
          Status: r.status,
        }))
      );
    } else {
      exportRowsToExcel(
        'agroshore_stock_ledger',
        'Stock Ledger',
        movements.map((m) => ({
          'Movement No': m.movementNo,
          Date: m.date,
          Depot: state.depots.find((d) => d.id === m.depotId)?.name || '',
          Commodity: state.commodities.find((c) => c.id === m.commodityId)?.name || '',
          Type: m.type,
          'In (MT)': m.quantityInMT,
          'Out (MT)': m.quantityOutMT,
          'Unit Rate (INR/MT)': m.unitRate,
          'Value (INR)': m.totalValue,
          Reference: m.referenceNo,
          Description: m.description,
        }))
      );
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={title}
        subtitle="Real-time depot inventory using provisional costing (pending client confirmation: FIFO vs. Weighted Average). Every movement is traceable and prevents negative stock."
        actions={
          <>
            <button type="button" onClick={handleExport} className={btnOutlineCls}>
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
            {canTransfer && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setShowTransfer(true);
                }}
                className={btnPrimaryCls}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Transfer Stock
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <KPICard
          label="Total Available Stock"
          value={formatMT(totalMT)}
          subtext={effectiveDepot === 'ALL' ? 'Across filtered depots' : 'Selected depot'}
          icon={Boxes}
          accent="blue"
        />
        <KPICard
          label="Inventory Valuation"
          value={formatINR(totalValue)}
          subtext="Provisional costing (WAC/FIFO pending)"
          icon={IndianRupee}
          accent="emerald"
        />
        <KPICard
          label="Low / Out-of-Stock Alerts"
          value={`${lowAlerts} Rows`}
          subtext="Below reorder threshold"
          icon={AlertTriangle}
          accent="amber"
        />
      </div>

      {/* Mode Tabs */}
      {movementMode === 'ALL' && (
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setTab('availability')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'availability'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Stock Availability
          </button>
          <button
            type="button"
            onClick={() => setTab('ledger')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'ledger'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Movement Ledger ({movements.length})
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search depot, commodity, or ref..."
              className={`${inputCls} pl-9`}
            />
          </div>
          {!restrictedDepotId && (
            <select
              value={depotFilter}
              onChange={(e) => setDepotFilter(e.target.value)}
              className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Depots</option>
              {state.depots.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
          <select
            value={commodityFilter}
            onChange={(e) => setCommodityFilter(e.target.value)}
            className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Commodities</option>
            {state.commodities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {tab === 'availability' && movementMode === 'ALL' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Depot</th>
                  <th className="py-2.5 px-3">Commodity</th>
                  <th className="py-2.5 px-3 text-right">Purchased</th>
                  <th className="py-2.5 px-3 text-right">Trans. In</th>
                  <th className="py-2.5 px-3 text-right">Dispatched</th>
                  <th className="py-2.5 px-3 text-right">Trans. Out</th>
                  <th className="py-2.5 px-3 text-right">Available</th>
                  <th className="py-2.5 px-3 text-right">Avg Cost</th>
                  <th className="py-2.5 px-3 text-right">Stock Value</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {inventoryRows.map((r) => (
                  <tr
                    key={`${r.depotId}-${r.commodityId}`}
                    className="hover:bg-slate-50"
                  >
                    <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {r.depotName}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                      {r.commodityName}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {r.purchasedMT}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-700">
                      {r.transferInMT}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {r.dispatchedMT}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600">
                      {r.transferOutMT}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {formatMT(r.availableMT)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatINR(r.avgCostPerMT)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatINR(r.stockValue)}
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusLabel status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Movement No.</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Depot</th>
                  <th className="py-2.5 px-3">Commodity</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3 text-right">In (MT)</th>
                  <th className="py-2.5 px-3 text-right">Out (MT)</th>
                  <th className="py-2.5 px-3 text-right">Unit Rate</th>
                  <th className="py-2.5 px-3">Reference</th>
                  <th className="py-2.5 px-4">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {movements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {m.movementNo}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                      {formatDateIN(m.date)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-800">
                      {state.depots.find((d) => d.id === m.depotId)?.city}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                      {state.commodities.find((c) => c.id === m.commodityId)?.name}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusLabel status={m.type} />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                      {m.quantityInMT > 0 ? `+${m.quantityInMT}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600 font-semibold">
                      {m.quantityOutMT > 0 ? `-${m.quantityOutMT}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatINR(m.unitRate)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-blue-700 whitespace-nowrap">
                      {m.referenceNo}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      {m.description}
                    </td>
                  </tr>
                ))}
                {movements.length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-sm text-slate-500">
                      No stock movements match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Transfer Stock Modal */}
      <Modal
        open={showTransfer}
        onClose={() => setShowTransfer(false)}
        title="Inter-Depot Stock Transfer"
        subtitle="Moves stock at provisional unit cost with paired TRANSFER_OUT and TRANSFER_IN ledger entries."
        size="md"
      >
        <form onSubmit={handleTransfer} className="space-y-3.5">
          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
              {error}
            </p>
          )}
          <div>
            <label className={labelCls}>Transfer Date</label>
            <input
              type="date"
              required
              value={trfForm.date}
              onChange={(e) => setTrfForm({ ...trfForm, date: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>From Depot</label>
            <select
              value={restrictedDepotId || trfForm.fromDepotId}
              disabled={Boolean(restrictedDepotId)}
              onChange={(e) =>
                setTrfForm({ ...trfForm, fromDepotId: e.target.value })
              }
              className={inputCls}
            >
              {state.depots.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>To Depot</label>
            <select
              value={trfForm.toDepotId}
              onChange={(e) =>
                setTrfForm({ ...trfForm, toDepotId: e.target.value })
              }
              className={inputCls}
            >
              {state.depots.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Commodity</label>
            <select
              value={trfForm.commodityId}
              onChange={(e) =>
                setTrfForm({ ...trfForm, commodityId: e.target.value })
              }
              className={inputCls}
            >
              {state.commodities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Quantity (MT)</label>
            <input
              type="number"
              min={0.1}
              step="0.1"
              required
              value={trfForm.quantityMT}
              onChange={(e) =>
                setTrfForm({
                  ...trfForm,
                  quantityMT: Number(e.target.value) || 0,
                })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Remarks</label>
            <input
              value={trfForm.remarks}
              onChange={(e) =>
                setTrfForm({ ...trfForm, remarks: e.target.value })
              }
              className={inputCls}
              placeholder="Reason for reallocation..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowTransfer(false)}
              className={btnOutlineCls}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Confirm Transfer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
