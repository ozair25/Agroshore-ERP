'use client';

import React, { useMemo, useState } from 'react';
import {
  Wallet,
  Banknote,
  ShoppingCart,
  TrendingUp,
  Boxes,
  IndianRupee,
  Receipt,
  Truck,
  BarChart3,
  AlertTriangle,
  Users,
  FileSpreadsheet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useERP } from '@/lib/erp/store';
import {
  computeDepotFinancials,
  computeKPIs,
  computeMonthlyTrend,
} from '@/lib/erp/calculations';
import {
  formatDateIN,
  formatINR,
  formatINRCompact,
  formatMT,
  getPeriodDateRange,
} from '@/lib/erp/format';
import type { DashboardFilters } from '@/lib/erp/types';
import { KPICard, PageHeader, StatusLabel } from '../ui';
import { exportRowsToExcel } from '@/lib/erp/export-utils';

export default function AdminDashboardView({
  onNavigate,
}: {
  onNavigate: (tab: string) => void;
}) {
  const { state } = useERP();
  const [filters, setFilters] = useState<DashboardFilters>({
    depotId: 'ALL',
    fromDate: '',
    toDate: '',
    period: 'ALL',
  });

  const setPeriod = (p: 'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'YEAR') => {
    const range = getPeriodDateRange(p);
    setFilters((prev) => ({
      ...prev,
      period: p,
      fromDate: range.fromDate,
      toDate: range.toDate,
    }));
  };

  const kpis = useMemo(() => computeKPIs(state, filters), [state, filters]);

  const depotSummaries = useMemo(
    () =>
      state.depots
        .filter((d) => filters.depotId === 'ALL' || d.id === filters.depotId)
        .map((d) =>
          computeDepotFinancials(state, d.id, filters.fromDate, filters.toDate)
        ),
    [state, filters]
  );

  const barChartData = useMemo(
    () =>
      depotSummaries.map((d) => ({
        name: d.depotName.split(' ')[0],
        Purchases: Math.round(d.purchaseValue),
        Sales: Math.round(d.salesRevenue),
        CashBalance: Math.round(d.availableCashBalance),
      })),
    [depotSummaries]
  );

  const monthlyData = useMemo(
    () =>
      computeMonthlyTrend(
        state,
        filters.depotId,
        filters.fromDate,
        filters.toDate
      ),
    [state, filters]
  );

  const recentTransactions = useMemo(() => {
    const items: {
      id: string;
      date: string;
      ref: string;
      type: string;
      party: string;
      depot: string;
      amount: number;
      status: string;
    }[] = [];

    for (const p of state.purchases) {
      if (filters.depotId !== 'ALL' && p.depotId !== filters.depotId) continue;
      items.push({
        id: p.id,
        date: p.date,
        ref: p.poNo,
        type: 'PURCHASE',
        party: state.suppliers.find((s) => s.id === p.supplierId)?.name || 'Supplier',
        depot: state.depots.find((d) => d.id === p.depotId)?.city || '',
        amount: p.totalLandedCost,
        status: p.paymentStatus,
      });
    }
    for (const f of state.fundAllocations) {
      if (filters.depotId !== 'ALL' && f.depotId !== filters.depotId) continue;
      items.push({
        id: f.id,
        date: f.date,
        ref: f.refNo,
        type: 'FUND',
        party: `Admin (${f.method})`,
        depot: state.depots.find((d) => d.id === f.depotId)?.city || '',
        amount: f.amount,
        status: f.status,
      });
    }
    for (const i of state.invoices) {
      if (filters.depotId !== 'ALL' && i.depotId !== filters.depotId) continue;
      items.push({
        id: i.id,
        date: i.date,
        ref: i.invoiceNo,
        type: 'INVOICE',
        party: state.customers.find((c) => c.id === i.customerId)?.name || 'Customer',
        depot: state.depots.find((d) => d.id === i.depotId)?.city || '',
        amount: i.totalAmount,
        status: i.status,
      });
    }
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  }, [state, filters.depotId]);

  const handleExportSummary = () => {
    exportRowsToExcel(
      'agroshore_depot_comparison',
      'Depot Summary',
      depotSummaries.map((d) => ({
        Depot: d.depotName,
        'Funds Allocated (INR)': d.fundsAllocated,
        'Cash Balance (INR)': d.availableCashBalance,
        'Purchases (INR)': d.purchaseValue,
        'Sales Revenue (INR)': d.salesRevenue,
        'Available Stock (MT)': d.availableStockMT,
        'Gross Profit (INR)': d.grossProfit,
        'Net Profit (INR)': d.netProfit,
        'Net Margin %': Number(d.netMarginPct.toFixed(2)),
      }))
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Executive Admin Dashboard"
        subtitle={`Consolidated financial and stock overview across ${state.depots.filter((d) => d.active).length} active depots.`}
        actions={
          <>
            <select
              aria-label="Filter by depot"
              value={filters.depotId}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, depotId: e.target.value }))
              }
              className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              <option value="ALL">All Depots</option>
              {state.depots.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <div className="flex items-center p-0.5 bg-slate-200/70 rounded-md">
              {(['ALL', 'TODAY', 'WEEK', 'MONTH', 'YEAR'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                    filters.period === p
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p === 'ALL'
                    ? 'All'
                    : p.charAt(0) + p.slice(1).toLowerCase()}
                </button>
              ))}
            </div>

            <input
              type="date"
              aria-label="From date"
              value={filters.fromDate}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  fromDate: e.target.value,
                  period: 'CUSTOM',
                }))
              }
              className="h-9 px-2.5 rounded-md border border-slate-300 bg-white text-xs text-slate-700"
            />
            <input
              type="date"
              aria-label="To date"
              value={filters.toDate}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  toDate: e.target.value,
                  period: 'CUSTOM',
                }))
              }
              className="h-9 px-2.5 rounded-md border border-slate-300 bg-white text-xs text-slate-700"
            />

            <button
              type="button"
              onClick={handleExportSummary}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
          </>
        }
      />

      {/* Row 1–3 KPI Grid (matching 12 key cards from video) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KPICard
          label="Total Funds Allocated"
          value={formatINRCompact(kpis.totalFundsAllocated)}
          subtext="Capital transferred to depots"
          icon={Wallet}
          accent="blue"
          onClick={() => onNavigate('funds')}
        />
        <KPICard
          label="Available Cash Balance"
          value={formatINRCompact(kpis.availableCashBalance)}
          subtext="After actual cash outflows"
          icon={Banknote}
          accent="emerald"
        />
        <KPICard
          label="Total Purchase Value"
          value={formatINRCompact(kpis.totalPurchaseValue)}
          subtext="Includes landed costs"
          icon={ShoppingCart}
          accent="slate"
          onClick={() => onNavigate('purchases')}
        />
        <KPICard
          label="Total Sales Revenue"
          value={formatINRCompact(kpis.totalSalesRevenue)}
          subtext="Dispatched & completed orders"
          icon={TrendingUp}
          accent="indigo"
          onClick={() => onNavigate('sales-overview')}
        />
        <KPICard
          label="Total Available Stock"
          value={formatMT(kpis.totalAvailableStockMT)}
          subtext={
            filters.depotId === 'ALL' ? 'Across all depots' : 'Selected depot'
          }
          icon={Boxes}
          accent="blue"
          onClick={() => onNavigate('inventory')}
        />
        <KPICard
          label="Total Stock Value"
          value={formatINRCompact(kpis.totalStockValue)}
          subtext="Weighted avg. landed cost"
          icon={IndianRupee}
          accent="emerald"
          onClick={() => onNavigate('inventory')}
        />
        <KPICard
          label="Operational Expenses"
          value={formatINRCompact(kpis.operationalExpenses)}
          subtext="Admin + Sales + Depot OpEx"
          icon={Receipt}
          accent="amber"
          onClick={() => onNavigate('expenses')}
        />
        <KPICard
          label="Transportation Expenses"
          value={formatINRCompact(kpis.transportationExpenses)}
          subtext={`Pending: ${formatINRCompact(kpis.transportationPayable)}`}
          icon={Truck}
          accent="slate"
          onClick={() => onNavigate('transportation')}
        />
        <KPICard
          label="Gross Profit"
          value={formatINRCompact(kpis.grossProfit)}
          subtext={`Margin: ${kpis.grossMarginPct.toFixed(1)}%`}
          icon={BarChart3}
          accent="emerald"
          onClick={() => onNavigate('pnl')}
        />
        <KPICard
          label="Net Profit"
          value={formatINRCompact(kpis.netProfit)}
          subtext={`Margin: ${kpis.netMarginPct.toFixed(1)}%`}
          icon={BarChart3}
          accent={kpis.netProfit >= 0 ? 'emerald' : 'rose'}
          onClick={() => onNavigate('pnl')}
        />
        <KPICard
          label="Customer Outstanding"
          value={formatINRCompact(kpis.customerOutstanding)}
          subtext={`Overdue: ${formatINRCompact(kpis.overdueAmount)}`}
          icon={AlertTriangle}
          accent="rose"
          onClick={() => onNavigate('invoices')}
        />
        <KPICard
          label="Supplier Payables"
          value={formatINRCompact(kpis.supplierPayable)}
          subtext="Purchase bills remaining"
          icon={Users}
          accent="amber"
          onClick={() => onNavigate('suppliers')}
        />
      </div>

      {/* Charts Section matching demo video */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900">
            Depot-wise Purchase vs Sales Comparison
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Purchases, dispatched sales revenue, and remaining cash balance (INR)
          </p>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barChartData} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value))}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Purchases" fill="#0F1A2E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Sales" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar
                  dataKey="CashBalance"
                  name="Cash Balance"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900">
            Monthly Revenue &amp; Profit Trend
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Live revenue, gross profit, and net profit derived from transactions
          </p>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) => `₹${(v / 100000).toFixed(1)}L`}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value))}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="grossProfit"
                  name="Gross Profit"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="netProfit"
                  name="Net Profit"
                  stroke="#0F1A2E"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom 2-column: Depot Comparison & Recent Transactions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 bg-white border border-slate-200/90 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Depot Performance Comparison
              </h3>
              <p className="text-xs text-slate-500">
                Capital allocation, stock, revenue and profitability
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('depots')}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              Manage Depots
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Depot</th>
                  <th className="py-2.5 px-3 text-right">Stock</th>
                  <th className="py-2.5 px-3 text-right">Cash Bal.</th>
                  <th className="py-2.5 px-3 text-right">Revenue</th>
                  <th className="py-2.5 px-4 text-right">Net Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {depotSummaries.map((d) => (
                  <tr key={d.depotId} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {d.depotName}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatMT(d.availableStockMT)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-medium whitespace-nowrap">
                      {formatINRCompact(d.availableCashBalance)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {formatINRCompact(d.salesRevenue)}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        d.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {formatINRCompact(d.netProfit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 bg-white border border-slate-200/90 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Recent Transactions
              </h3>
              <p className="text-xs text-slate-500">
                Latest purchases, allocations &amp; invoices
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              Audit Log
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {recentTransactions.map((tx) => (
              <div
                key={`${tx.type}-${tx.id}`}
                className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-slate-900 truncate">
                    <span className="font-mono text-xs text-blue-700 mr-1.5">
                      {tx.ref}
                    </span>
                    {tx.party}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {formatDateIN(tx.date)} · {tx.type} · {tx.depot}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[13px] font-mono tabular-nums font-semibold text-slate-900">
                    {formatINR(tx.amount)}
                  </p>
                  <StatusLabel status={tx.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
