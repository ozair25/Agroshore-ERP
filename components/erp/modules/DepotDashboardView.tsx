'use client';

import React, { useMemo } from 'react';
import {
  Wallet,
  ShoppingCart,
  Boxes,
  Truck,
  Coins,
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  BookOpen,
  Download,
} from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import {
  computeDepotFinancials,
  computeDepotLedger,
  computeInventory,
} from '@/lib/erp/calculations';
import { formatDateIN, formatINR, formatMT, getTodayISO } from '@/lib/erp/format';
import { exportRowsToExcel } from '@/lib/erp/export-utils';
import { btnOutlineCls, btnPrimaryCls, KPICard, PageHeader, StatusLabel } from '../ui';

export function FinancialLedgerView({
  restrictedDepotId,
}: {
  restrictedDepotId: string;
}) {
  const { state } = useERP();
  const depot = state.depots.find((d) => d.id === restrictedDepotId);
  const fin = computeDepotFinancials(state, restrictedDepotId);
  const ledger = computeDepotLedger(state, restrictedDepotId);

  const handleExport = () => {
    exportRowsToExcel(
      `agroshore-ledger-${depot?.code || 'depot'}-${getTodayISO()}`,
      'Financial Ledger',
      ledger.map((e) => ({
        Date: e.date,
        Ref: e.ref,
        Type: e.type,
        Description: e.description,
        'Cash In': e.cashIn,
        'Cash Out': e.cashOut,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Financial Ledger — ${depot?.name || 'Depot'}`}
        subtitle="Real-time cash inflows and outflows. Unpaid liabilities do not reduce available cash balance."
        actions={
          <button type="button" className={btnOutlineCls} onClick={handleExport}>
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KPICard
          label="Opening Cash"
          value={formatINR(depot?.openingCashBalance || 0)}
          subtext="Starting balance"
          icon={BookOpen}
          accent="slate"
        />
        <KPICard
          label="Funds Allocated"
          value={formatINR(fin.fundsAllocated)}
          subtext="Total received from Admin"
          icon={ArrowDownLeft}
          accent="emerald"
        />
        <KPICard
          label="Total Cash Out"
          value={formatINR(fin.purchasePaid + fin.transportationPaid + fin.expensesPaid)}
          subtext="Purchases, freight & paid expenses"
          icon={ArrowUpRight}
          accent="rose"
        />
        <KPICard
          label="Available Cash Balance"
          value={formatINR(fin.availableCashBalance)}
          subtext="Remaining liquid cash"
          icon={Wallet}
          accent="blue"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">Depot Cash Statement</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="text-left py-2.5 px-3 font-semibold">Date</th>
                <th className="text-left py-2.5 px-3 font-semibold">Reference</th>
                <th className="text-left py-2.5 px-3 font-semibold">Type</th>
                <th className="text-left py-2.5 px-3 font-semibold">Description</th>
                <th className="text-right py-2.5 px-3 font-semibold">Cash In</th>
                <th className="text-right py-2.5 px-3 font-semibold">Cash Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledger.map((e) => (
                <tr key={`${e.type}-${e.id}`} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                    {formatDateIN(e.date)}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">{e.ref}</td>
                  <td className="py-2.5 px-3">
                    <StatusLabel status={e.type} />
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">{e.description}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                    {e.cashIn > 0 ? formatINR(e.cashIn) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-rose-700 tabular-nums">
                    {e.cashOut > 0 ? formatINR(e.cashOut) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function DepotDashboardView({
  restrictedDepotId,
  onNavigate,
}: {
  restrictedDepotId: string;
  onNavigate: (tab: string) => void;
}) {
  const { state } = useERP();
  const depot = state.depots.find((d) => d.id === restrictedDepotId);
  const fin = useMemo(
    () => computeDepotFinancials(state, restrictedDepotId),
    [state, restrictedDepotId]
  );
  const inventory = useMemo(
    () => computeInventory(state, restrictedDepotId),
    [state, restrictedDepotId]
  );
  const ledger = useMemo(
    () => computeDepotLedger(state, restrictedDepotId).slice(0, 8),
    [state, restrictedDepotId]
  );

  const pendingDispatchOrders = useMemo(
    () =>
      state.salesOrders.filter(
        (o) => o.depotId === restrictedDepotId && o.status === 'CONFIRMED'
      ),
    [state.salesOrders, restrictedDepotId]
  );

  const purchasedMT = Math.round(inventory.reduce((s, r) => s + r.purchasedMT, 0) * 100) / 100;
  const dispatchedMT = Math.round(inventory.reduce((s, r) => s + r.dispatchedMT, 0) * 100) / 100;
  const totalPayables = fin.supplierPayable + fin.transportationPayable + fin.expensesPayable;

  return (
    <div className="space-y-5">
      <PageHeader
        title={depot ? `${depot.name}` : 'Depot Dashboard'}
        subtitle={
          depot
            ? `${depot.location}, ${depot.city}, ${depot.state} · Isolated depot workspace`
            : 'Assigned depot overview'
        }
        actions={
          <button
            type="button"
            className={btnPrimaryCls}
            onClick={() => onNavigate('dispatch')}
          >
            <Truck className="w-3.5 h-3.5" />
            Dispatch Queue ({pendingDispatchOrders.length})
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <KPICard
          label="Funds Allocated"
          value={formatINR(fin.fundsAllocated)}
          subtext="Transferred from Admin"
          icon={ArrowDownLeft}
          accent="emerald"
        />
        <KPICard
          label="Available Cash Balance"
          value={formatINR(fin.availableCashBalance)}
          subtext="After paid purchases & expenses"
          icon={Wallet}
          accent="blue"
          onClick={() => onNavigate('financial-ledger')}
        />
        <KPICard
          label="Purchase Value"
          value={formatINR(fin.purchaseValue)}
          subtext={`Purchased stock: ${formatMT(purchasedMT)}`}
          icon={ShoppingCart}
          accent="indigo"
          onClick={() => onNavigate('purchases')}
        />
        <KPICard
          label="Available Stock"
          value={formatMT(fin.availableStockMT)}
          subtext={`Value: ${formatINR(fin.stockValue)}`}
          icon={Boxes}
          accent="emerald"
          onClick={() => onNavigate('stock')}
        />
        <KPICard
          label="Dispatched Stock"
          value={formatMT(dispatchedMT)}
          subtext="Delivered against sales orders"
          icon={Truck}
          accent="blue"
        />
        <KPICard
          label="Pending Payables"
          value={formatINR(totalPayables)}
          subtext={`Supplier ${formatINR(fin.supplierPayable)} · Freight ${formatINR(fin.transportationPayable)}`}
          icon={Clock}
          accent="rose"
        />
        <KPICard
          label="Transportation Charges"
          value={formatINR(fin.transportationCharges)}
          subtext={`Paid: ${formatINR(fin.transportationPaid)}`}
          icon={Truck}
          accent="amber"
          onClick={() => onNavigate('transportation')}
        />
        <KPICard
          label="Operational Expenses"
          value={formatINR(fin.operationalExpenses)}
          subtext={`Paid: ${formatINR(fin.expensesPaid)}`}
          icon={Coins}
          accent="slate"
          onClick={() => onNavigate('expenses')}
        />
        <KPICard
          label="Net Depot Contribution"
          value={formatINR(fin.netProfit)}
          subtext={`Revenue: ${formatINR(fin.salesRevenue)}`}
          icon={BookOpen}
          accent={fin.netProfit >= 0 ? 'emerald' : 'rose'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Commodity-wise Stock</h3>
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              View Full Ledger
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="text-left py-2.5 px-3 font-semibold">Commodity</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Available</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Avg Cost/MT</th>
                  <th className="text-left py-2.5 px-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventory.map((r) => (
                  <tr key={r.commodityId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{r.commodityName}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                      {formatMT(r.availableMT)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {r.avgCostPerMT > 0 ? formatINR(r.avgCostPerMT) : '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusLabel status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Confirmed Orders Ready to Dispatch</h3>
            <button
              type="button"
              onClick={() => onNavigate('dispatch')}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              Open Dispatch
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {pendingDispatchOrders.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-400">
                No confirmed orders waiting for dispatch at this depot.
              </p>
            ) : (
              pendingDispatchOrders.map((o) => {
                const cus = state.customers.find((c) => c.id === o.customerId)?.name || '—';
                const com = state.commodities.find((c) => c.id === o.commodityId)?.name || '—';
                return (
                  <div
                    key={o.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {o.orderNo} · {cus}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {com} — {o.quantity} {o.unit} ({formatMT(o.quantityMT)})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('dispatch')}
                      className="px-2.5 py-1.5 rounded bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700 shrink-0 cursor-pointer"
                    >
                      Dispatch
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Recent Depot Transactions</h3>
          <button
            type="button"
            onClick={() => onNavigate('financial-ledger')}
            className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
          >
            Full Cash Ledger
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="text-left py-2.5 px-3 font-semibold">Date</th>
                <th className="text-left py-2.5 px-3 font-semibold">Ref</th>
                <th className="text-left py-2.5 px-3 font-semibold">Type</th>
                <th className="text-left py-2.5 px-3 font-semibold">Description</th>
                <th className="text-right py-2.5 px-3 font-semibold">Cash In</th>
                <th className="text-right py-2.5 px-3 font-semibold">Cash Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledger.map((e) => (
                <tr key={`${e.type}-${e.id}`} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{formatDateIN(e.date)}</td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">{e.ref}</td>
                  <td className="py-2.5 px-3"><StatusLabel status={e.type} /></td>
                  <td className="py-2.5 px-3 text-slate-700">{e.description}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                    {e.cashIn > 0 ? formatINR(e.cashIn) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-rose-700 tabular-nums">
                    {e.cashOut > 0 ? formatINR(e.cashOut) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
