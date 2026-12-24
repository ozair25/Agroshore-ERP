'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  IndianRupee,
  BarChart3,
  Download,
  Printer,
  FileSpreadsheet,
  Search,
  Coins,
  Percent,
} from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import {
  computeDepotFinancials,
  computeInventory,
  computeKPIs,
  computeMonthlyTrend,
} from '@/lib/erp/calculations';
import {
  formatDateIN,
  formatDateTimeIN,
  formatINR,
  formatINRCompact,
  formatMT,
  getTodayISO,
  isDateInRange,
} from '@/lib/erp/format';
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

export function ProfitLossView() {
  const { state } = useERP();
  const [tab, setTab] = useState<'depot' | 'product' | 'customer' | 'transaction' | 'monthly'>(
    'depot'
  );
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const kpis = useMemo(
    () =>
      computeKPIs(state, {
        depotId: 'ALL',
        fromDate,
        toDate,
        period: fromDate || toDate ? 'CUSTOM' : 'ALL',
      }),
    [state, fromDate, toDate]
  );

  const monthly = useMemo(
    () => computeMonthlyTrend(state, 'ALL', fromDate, toDate),
    [state, fromDate, toDate]
  );

  const depotRows = useMemo(
    () => state.depots.map((d) => computeDepotFinancials(state, d.id, fromDate, toDate)),
    [state, fromDate, toDate]
  );

  const productRows = useMemo(() => {
    return state.commodities.map((c) => {
      const orders = state.salesOrders.filter(
        (o) =>
          o.commodityId === c.id &&
          (o.status === 'DISPATCHED' || o.status === 'COMPLETED') &&
          isDateInRange(o.dispatchedAt || o.date, fromDate, toDate)
      );
      const revenue = orders.reduce((s, o) => s + o.totalValue, 0);
      const cogs = orders.reduce((s, o) => s + Math.round(o.quantityMT * o.cogsPerMT), 0);
      const qtyMT = Math.round(orders.reduce((s, o) => s + o.quantityMT, 0) * 100) / 100;
      const gp = revenue - cogs;
      return {
        id: c.id,
        name: c.name,
        category: c.category,
        qtyMT,
        revenue,
        cogs,
        grossProfit: gp,
        marginPct: revenue > 0 ? (gp / revenue) * 100 : 0,
      };
    });
  }, [state.commodities, state.salesOrders, fromDate, toDate]);

  const customerRows = useMemo(() => {
    return state.customers
      .map((cus) => {
        const orders = state.salesOrders.filter(
          (o) =>
            o.customerId === cus.id &&
            (o.status === 'DISPATCHED' || o.status === 'COMPLETED') &&
            isDateInRange(o.dispatchedAt || o.date, fromDate, toDate)
        );
        const revenue = orders.reduce((s, o) => s + o.totalValue, 0);
        const cogs = orders.reduce((s, o) => s + Math.round(o.quantityMT * o.cogsPerMT), 0);
        const gp = revenue - cogs;
        return {
          id: cus.id,
          name: cus.name,
          ordersCount: orders.length,
          revenue,
          cogs,
          grossProfit: gp,
          marginPct: revenue > 0 ? (gp / revenue) * 100 : 0,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }, [state.customers, state.salesOrders, fromDate, toDate]);

  const transactionRows = useMemo(() => {
    return state.salesOrders
      .filter(
        (o) =>
          (o.status === 'DISPATCHED' || o.status === 'COMPLETED') &&
          isDateInRange(o.dispatchedAt || o.date, fromDate, toDate)
      )
      .map((o) => {
        const cogs = Math.round(o.quantityMT * o.cogsPerMT);
        const gp = o.totalValue - cogs;
        return {
          id: o.id,
          orderNo: o.orderNo,
          date: (o.dispatchedAt || o.date).slice(0, 10),
          customer: state.customers.find((c) => c.id === o.customerId)?.name || '—',
          depot: state.depots.find((d) => d.id === o.depotId)?.name || '—',
          commodity: state.commodities.find((c) => c.id === o.commodityId)?.name || '—',
          qtyMT: o.quantityMT,
          revenue: o.totalValue,
          cogs,
          grossProfit: gp,
          marginPct: o.totalValue > 0 ? (gp / o.totalValue) * 100 : 0,
        };
      });
  }, [state.salesOrders, state.customers, state.depots, state.commodities, fromDate, toDate]);

  const handleExport = () => {
    if (tab === 'depot') {
      exportRowsToExcel(
        `agroshore-pnl-depot-${getTodayISO()}`,
        'Depot P&L',
        depotRows.map((d) => ({
          Depot: d.depotName,
          Revenue: d.salesRevenue,
          COGS: d.cogs,
          'Gross Profit': d.grossProfit,
          OpEx: d.operationalExpenses,
          Transport: d.transportationCharges,
          'Net Profit': d.netProfit,
          'Net Margin %': Number(d.netMarginPct.toFixed(1)),
        }))
      );
    } else if (tab === 'product') {
      exportRowsToExcel(
        `agroshore-pnl-product-${getTodayISO()}`,
        'Product P&L',
        productRows.map((p) => ({
          Commodity: p.name,
          Category: p.category,
          'Sold MT': p.qtyMT,
          Revenue: p.revenue,
          COGS: p.cogs,
          'Gross Profit': p.grossProfit,
          'Margin %': Number(p.marginPct.toFixed(1)),
        }))
      );
    } else if (tab === 'customer') {
      exportRowsToExcel(
        `agroshore-pnl-customer-${getTodayISO()}`,
        'Customer P&L',
        customerRows.map((c) => ({
          Customer: c.name,
          Orders: c.ordersCount,
          Revenue: c.revenue,
          COGS: c.cogs,
          'Gross Profit': c.grossProfit,
          'Margin %': Number(c.marginPct.toFixed(1)),
        }))
      );
    } else if (tab === 'transaction') {
      exportRowsToExcel(
        `agroshore-pnl-tx-${getTodayISO()}`,
        'Transaction P&L',
        transactionRows.map((t) => ({
          'Order No': t.orderNo,
          Date: t.date,
          Customer: t.customer,
          Depot: t.depot,
          Commodity: t.commodity,
          'Qty MT': t.qtyMT,
          Revenue: t.revenue,
          COGS: t.cogs,
          'Gross Profit': t.grossProfit,
          'Margin %': Number(t.marginPct.toFixed(1)),
        }))
      );
    } else {
      exportRowsToExcel(
        `agroshore-pnl-monthly-${getTodayISO()}`,
        'Monthly P&L',
        monthly.map((m) => ({
          Month: m.month,
          Revenue: m.revenue,
          COGS: m.cogs,
          'Gross Profit': m.grossProfit,
          'OpEx + Transport': m.opex,
          'Net Profit': m.netProfit,
        }))
      );
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Profit & Loss Analytics"
        subtitle="Consolidated profitability using weighted-average landed COGS captured at dispatch."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="date"
              aria-label="From date"
              className={`${inputCls} w-36`}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
            <input
              type="date"
              aria-label="To date"
              className={`${inputCls} w-36`}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
            <button type="button" className={btnOutlineCls} onClick={handleExport}>
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
        <KPICard
          label="Revenue"
          value={formatINRCompact(kpis.totalSalesRevenue)}
          subtext="Dispatched sales"
          icon={IndianRupee}
          accent="blue"
        />
        <KPICard
          label="COGS"
          value={formatINRCompact(kpis.totalCOGS)}
          subtext="Landed stock cost"
          icon={Coins}
          accent="slate"
        />
        <KPICard
          label="Gross Profit"
          value={formatINRCompact(kpis.grossProfit)}
          subtext={`${kpis.grossMarginPct.toFixed(1)}% gross margin`}
          icon={TrendingUp}
          accent="emerald"
        />
        <KPICard
          label="OpEx + Transport"
          value={formatINRCompact(kpis.operationalExpenses + kpis.transportationExpenses)}
          subtext="Operating & freight"
          icon={BarChart3}
          accent="amber"
        />
        <KPICard
          label="Net Profit"
          value={formatINRCompact(kpis.netProfit)}
          subtext="After all expenses"
          icon={TrendingUp}
          accent={kpis.netProfit >= 0 ? 'emerald' : 'rose'}
        />
        <KPICard
          label="Net Margin"
          value={`${kpis.netMarginPct.toFixed(1)}%`}
          subtext="Profit / Revenue"
          icon={Percent}
          accent="indigo"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <h3 className="text-sm font-bold text-slate-900 mb-3">
          Monthly Revenue vs Gross Profit vs Net Profit
        </h3>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthly} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickFormatter={(v) => formatINRCompact(Number(v))}
              />
              <Tooltip
                formatter={(val) => formatINR(Number(val ?? 0))}
                contentStyle={{ borderRadius: 8, borderColor: '#cbd5e1', fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="revenue" name="Revenue" fill="#2563eb" radius={[4, 4, 0, 0]} />
              <Bar dataKey="grossProfit" name="Gross Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="netProfit" name="Net Profit" fill="#0f1a2e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex items-center gap-1.5 flex-wrap">
          {(
            [
              ['depot', 'Depot-wise'],
              ['product', 'Product-wise'],
              ['customer', 'Customer-wise'],
              ['transaction', 'Transaction-wise'],
              ['monthly', 'Monthly'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                tab === id ? 'bg-[#0F1A2E] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          {tab === 'depot' && (
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="text-left py-2.5 px-3 font-semibold">Depot</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Revenue</th>
                  <th className="text-right py-2.5 px-3 font-semibold">COGS</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Gross Profit</th>
                  <th className="text-right py-2.5 px-3 font-semibold">OpEx</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Transport</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Net Profit</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {depotRows.map((d) => (
                  <tr key={d.depotId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{d.depotName}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatINR(d.salesRevenue)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatINR(d.cogs)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">{formatINR(d.grossProfit)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatINR(d.operationalExpenses)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatINR(d.transportationCharges)}</td>
                    <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${d.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {formatINR(d.netProfit)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{d.netMarginPct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'product' && (
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="text-left py-2.5 px-3 font-semibold">Commodity</th>
                  <th className="text-left py-2.5 px-3 font-semibold">Category</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Dispatched</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Revenue</th>
                  <th className="text-right py-2.5 px-3 font-semibold">COGS</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Gross Profit</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {productRows.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{p.name}</td>
                    <td className="py-2.5 px-3 text-slate-500">{p.category}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatMT(p.qtyMT)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatINR(p.revenue)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatINR(p.cogs)}</td>
                    <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${p.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {formatINR(p.grossProfit)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{p.marginPct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'customer' && (
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="text-left py-2.5 px-3 font-semibold">Customer</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Orders</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Revenue</th>
                  <th className="text-right py-2.5 px-3 font-semibold">COGS</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Gross Profit</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customerRows.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{c.name}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{c.ordersCount}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatINR(c.revenue)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatINR(c.cogs)}</td>
                    <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${c.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {formatINR(c.grossProfit)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{c.marginPct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'transaction' && (
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="text-left py-2.5 px-3 font-semibold">Order #</th>
                  <th className="text-left py-2.5 px-3 font-semibold">Date</th>
                  <th className="text-left py-2.5 px-3 font-semibold">Customer</th>
                  <th className="text-left py-2.5 px-3 font-semibold">Depot / Item</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Revenue</th>
                  <th className="text-right py-2.5 px-3 font-semibold">COGS</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Gross Profit</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactionRows.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">{t.orderNo}</td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{formatDateIN(t.date)}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{t.customer}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {t.depot} · {t.commodity} ({formatMT(t.qtyMT)})
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatINR(t.revenue)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatINR(t.cogs)}</td>
                    <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${t.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {formatINR(t.grossProfit)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{t.marginPct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'monthly' && (
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="text-left py-2.5 px-3 font-semibold">Month</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Revenue</th>
                  <th className="text-right py-2.5 px-3 font-semibold">COGS</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Gross Profit</th>
                  <th className="text-right py-2.5 px-3 font-semibold">OpEx + Transport</th>
                  <th className="text-right py-2.5 px-3 font-semibold">Net Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthly.map((m) => (
                  <tr key={m.month} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">{m.month}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatINR(m.revenue)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatINR(m.cogs)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">{formatINR(m.grossProfit)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatINR(m.opex)}</td>
                    <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${m.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {formatINR(m.netProfit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

type ReportDef = {
  id: string;
  label: string;
  modes: ('ADMIN' | 'DEPOT' | 'SALES')[];
};

const REPORTS: ReportDef[] = [
  { id: 'depot-purchase', label: 'Depot-wise Purchase Report', modes: ['ADMIN', 'DEPOT'] },
  { id: 'depot-sales', label: 'Depot-wise Sales Report', modes: ['ADMIN', 'DEPOT', 'SALES'] },
  { id: 'stock-availability', label: 'Stock Availability Report', modes: ['ADMIN', 'DEPOT', 'SALES'] },
  { id: 'stock-ledger', label: 'Stock Movement Ledger', modes: ['ADMIN', 'DEPOT'] },
  { id: 'fund-allocation', label: 'Fund Allocation Report', modes: ['ADMIN'] },
  { id: 'cash-balance', label: 'Depot Cash Balance Report', modes: ['ADMIN', 'DEPOT'] },
  { id: 'expense-breakdown', label: 'Expense Breakdown Report', modes: ['ADMIN', 'DEPOT'] },
  { id: 'transport-payment', label: 'Transportation Payment Report', modes: ['ADMIN', 'DEPOT'] },
  { id: 'customer-outstanding', label: 'Customer Outstanding Report', modes: ['ADMIN', 'SALES'] },
  { id: 'supplier-outstanding', label: 'Supplier Outstanding Report', modes: ['ADMIN', 'DEPOT'] },
  { id: 'profit-loss', label: 'Profit & Loss Report', modes: ['ADMIN', 'DEPOT', 'SALES'] },
  { id: 'monthly-business', label: 'Monthly Business Report', modes: ['ADMIN', 'DEPOT', 'SALES'] },
];

export function ReportsView({
  restrictedDepotId,
  mode = 'ADMIN',
}: {
  restrictedDepotId?: string;
  mode?: 'ADMIN' | 'DEPOT' | 'SALES';
}) {
  const { state } = useERP();
  const availableReports = useMemo(() => REPORTS.filter((r) => r.modes.includes(mode)), [mode]);
  const [selectedId, setSelectedId] = useState(availableReports[0]?.id || 'depot-sales');
  const [depotFilter, setDepotFilter] = useState(restrictedDepotId || 'ALL');
  const [commodityFilter, setCommodityFilter] = useState('ALL');
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [showPrint, setShowPrint] = useState(false);

  const effDepot = restrictedDepotId || depotFilter;
  const activeReport = availableReports.find((r) => r.id === selectedId) || availableReports[0];

  const rows: Record<string, string | number>[] = useMemo(() => {
    const depotName = (id: string) => state.depots.find((d) => d.id === id)?.name || '—';
    const comName = (id: string) => state.commodities.find((c) => c.id === id)?.name || '—';
    const cusName = (id: string) => state.customers.find((c) => c.id === id)?.name || '—';
    const supName = (id: string) => state.suppliers.find((s) => s.id === id)?.name || '—';

    switch (activeReport.id) {
      case 'depot-purchase':
        return state.purchases
          .filter(
            (p) =>
              (effDepot === 'ALL' || p.depotId === effDepot) &&
              (commodityFilter === 'ALL' || p.commodityId === commodityFilter) &&
              isDateInRange(p.date, fromDate, toDate)
          )
          .map((p) => ({
            'PO No': p.poNo,
            Date: p.date,
            Depot: depotName(p.depotId),
            Supplier: supName(p.supplierId),
            Commodity: comName(p.commodityId),
            'Qty (MT)': p.quantityMT,
            'Landed Cost': p.totalLandedCost,
            Paid: p.amountPaid,
            Outstanding: p.outstandingAmount,
            Status: p.paymentStatus,
          }));
      case 'depot-sales':
        return state.salesOrders
          .filter(
            (o) =>
              (effDepot === 'ALL' || o.depotId === effDepot) &&
              (commodityFilter === 'ALL' || o.commodityId === commodityFilter) &&
              (customerFilter === 'ALL' || o.customerId === customerFilter) &&
              isDateInRange(o.date, fromDate, toDate)
          )
          .map((o) => ({
            'Order No': o.orderNo,
            Date: o.date,
            Depot: depotName(o.depotId),
            Customer: cusName(o.customerId),
            Commodity: comName(o.commodityId),
            'Qty (MT)': o.quantityMT,
            'Order Value': o.totalValue,
            Status: o.status,
          }));
      case 'stock-availability':
        return computeInventory(state, effDepot, commodityFilter).map((r) => ({
          Depot: r.depotName,
          Commodity: r.commodityName,
          'Opening MT': r.openingMT,
          'Purchased MT': r.purchasedMT,
          'Transfer In': r.transferInMT,
          'Sales MT': r.salesMT,
          'Dispatched MT': r.dispatchedMT,
          'Transfer Out': r.transferOutMT,
          'Other Outflow MT': r.otherOutflowMT,
          'Available MT': r.availableMT,
          'Unit Cost/MT': r.avgCostPerMT,
          'Stock Value': r.stockValue,
          Status: r.status,
        }));
      case 'stock-ledger':
        return state.stockMovements
          .filter(
            (m) =>
              (effDepot === 'ALL' || m.depotId === effDepot) &&
              (commodityFilter === 'ALL' || m.commodityId === commodityFilter) &&
              isDateInRange(m.date, fromDate, toDate)
          )
          .map((m) => ({
            'Mov No': m.movementNo,
            Date: m.date,
            Depot: depotName(m.depotId),
            Commodity: comName(m.commodityId),
            Type: m.type,
            'In (MT)': m.quantityInMT,
            'Out (MT)': m.quantityOutMT,
            Reference: m.referenceNo,
            Value: m.totalValue,
          }));
      case 'fund-allocation':
        return state.fundAllocations
          .filter(
            (f) =>
              (effDepot === 'ALL' || f.depotId === effDepot) &&
              isDateInRange(f.date, fromDate, toDate)
          )
          .map((f) => ({
            'Ref No': f.refNo,
            Date: f.date,
            Depot: depotName(f.depotId),
            Amount: f.amount,
            Method: f.method,
            'UTR Ref': f.transactionRef,
            Remarks: f.remarks,
          }));
      case 'cash-balance':
        return state.depots
          .filter((d) => effDepot === 'ALL' || d.id === effDepot)
          .map((d) => {
            const fin = computeDepotFinancials(state, d.id, fromDate, toDate);
            return {
              Depot: d.name,
              'Funds Allocated': fin.fundsAllocated,
              'Purchase Paid': fin.purchasePaid,
              'Transport Paid': fin.transportationPaid,
              'Expenses Paid': fin.expensesPaid,
              'Cash Balance': fin.availableCashBalance,
            };
          });
      case 'expense-breakdown':
        return state.expenses
          .filter(
            (e) =>
              (effDepot === 'ALL' || e.depotId === effDepot) &&
              isDateInRange(e.date, fromDate, toDate)
          )
          .map((e) => ({
            'Voucher No': e.expNo,
            Date: e.date,
            Department: e.department,
            Depot: e.depotId ? depotName(e.depotId) : 'Central',
            Category: e.category,
            Description: e.description,
            Amount: e.amount,
            Paid: e.amountPaid,
            Unpaid: e.outstandingAmount,
            Status: e.paymentStatus,
          }));
      case 'transport-payment':
        return state.transportations
          .filter(
            (t) =>
              (effDepot === 'ALL' || t.sourceDepotId === effDepot) &&
              (commodityFilter === 'ALL' || t.commodityId === commodityFilter) &&
              isDateInRange(t.loadingDate, fromDate, toDate)
          )
          .map((t) => ({
            'Trip No': t.tripNo,
            Date: t.loadingDate,
            Transporter: t.transporterName,
            Vehicle: t.vehicleNumber,
            Depot: depotName(t.sourceDepotId),
            Destination: t.destination,
            'Total Charges': t.totalCharges,
            Paid: t.advancePaid,
            Payable: t.remainingPayable,
            Status: t.paymentStatus,
          }));
      case 'customer-outstanding':
        return state.invoices
          .filter(
            (i) =>
              i.outstandingAmount > 0 &&
              (effDepot === 'ALL' || i.depotId === effDepot) &&
              (customerFilter === 'ALL' || i.customerId === customerFilter) &&
              isDateInRange(i.date, fromDate, toDate)
          )
          .map((i) => ({
            'Invoice No': i.invoiceNo,
            Date: i.date,
            'Due Date': i.dueDate,
            Customer: cusName(i.customerId),
            Depot: depotName(i.depotId),
            Total: i.totalAmount,
            Received: i.amountReceived,
            Outstanding: i.outstandingAmount,
            Status: i.status,
          }));
      case 'supplier-outstanding':
        return state.purchases
          .filter(
            (p) =>
              p.outstandingAmount > 0 &&
              (effDepot === 'ALL' || p.depotId === effDepot) &&
              isDateInRange(p.date, fromDate, toDate)
          )
          .map((p) => ({
            'PO No': p.poNo,
            Date: p.date,
            Supplier: supName(p.supplierId),
            Depot: depotName(p.depotId),
            'Landed Cost': p.totalLandedCost,
            Paid: p.amountPaid,
            Outstanding: p.outstandingAmount,
            Status: p.paymentStatus,
          }));
      case 'profit-loss':
        return state.depots
          .filter((d) => effDepot === 'ALL' || d.id === effDepot)
          .map((d) => {
            const fin = computeDepotFinancials(state, d.id, fromDate, toDate);
            return {
              Depot: d.name,
              Revenue: fin.salesRevenue,
              COGS: fin.cogs,
              'Gross Profit': fin.grossProfit,
              OpEx: fin.operationalExpenses,
              Transport: fin.transportationCharges,
              'Net Profit': fin.netProfit,
              'Net Margin %': Number(fin.netMarginPct.toFixed(1)),
            };
          });
      default:
        return computeMonthlyTrend(state, effDepot, fromDate, toDate).map((m) => ({
          Month: m.month,
          Revenue: m.revenue,
          COGS: m.cogs,
          'Gross Profit': m.grossProfit,
          'OpEx + Transport': m.opex,
          'Net Profit': m.netProfit,
          Invoiced: m.invoiced,
          Collected: m.collected,
        }));
    }
  }, [activeReport.id, state, effDepot, commodityFilter, customerFilter, fromDate, toDate]);

  const headers = rows.length ? Object.keys(rows[0]) : [];

  const handleExcel = () => {
    exportRowsToExcel(
      `agroshore-${activeReport.id}-${getTodayISO()}`,
      activeReport.label,
      rows
    );
  };

  const formatCell = (header: string, val: string | number) => {
    if (typeof val !== 'number') return val;
    if (header.includes('MT') || header.includes('Transfer')) return val.toLocaleString('en-IN');
    if (header.includes('%')) return `${val.toFixed(1)}%`;
    return formatINR(val);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports Center"
        subtitle="Filterable business reports exportable directly to Excel (.xlsx) or printable PDF."
        actions={
          <>
            <button type="button" className={btnOutlineCls} onClick={() => setShowPrint(true)} disabled={!rows.length}>
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
            <button type="button" className={btnPrimaryCls} onClick={handleExcel} disabled={!rows.length}>
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-2 space-y-0.5">
          {availableReports.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedId(r.id)}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium text-left transition-colors cursor-pointer ${
                activeReport.id === r.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{r.label}</span>
            </button>
          ))}
        </div>

        <div className="lg:col-span-9 space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className={labelCls}>From Date</label>
              <input
                type="date"
                className={inputCls}
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>To Date</label>
              <input
                type="date"
                className={inputCls}
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
            {!restrictedDepotId && (
              <div>
                <label className={labelCls}>Depot</label>
                <select
                  className={inputCls}
                  value={depotFilter}
                  onChange={(e) => setDepotFilter(e.target.value)}
                >
                  <option value="ALL">All Depots</option>
                  {state.depots.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className={labelCls}>Commodity</label>
              <select
                className={inputCls}
                value={commodityFilter}
                onChange={(e) => setCommodityFilter(e.target.value)}
              >
                <option value="ALL">All Commodities</option>
                {state.commodities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Customer</label>
              <select
                className={inputCls}
                value={customerFilter}
                onChange={(e) => setCustomerFilter(e.target.value)}
              >
                <option value="ALL">All Customers</option>
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{activeReport.label}</h3>
              <span className="text-xs text-slate-500">{rows.length} rows</span>
            </div>
            <div className="overflow-x-auto">
              {rows.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No records match the selected filters.
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                    <tr>
                      {headers.map((h) => (
                        <th
                          key={h}
                          className={`py-2.5 px-3 font-semibold whitespace-nowrap ${
                            typeof rows[0]?.[h] === 'number' ? 'text-right' : 'text-left'
                          }`}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70">
                        {headers.map((h) => (
                          <td
                            key={h}
                            className={`py-2.5 px-3 whitespace-nowrap ${
                              typeof row[h] === 'number'
                                ? 'text-right font-mono tabular-nums text-slate-900'
                                : 'text-slate-700'
                            }`}
                          >
                            {h === 'Status' && typeof row[h] === 'string' ? (
                              <StatusLabel status={row[h]} />
                            ) : (
                              formatCell(h, row[h])
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={showPrint}
        onClose={() => setShowPrint(false)}
        title={`Printable Report — ${activeReport.label}`}
        subtitle={`Generated ${formatDateIN(getTodayISO())} · ${rows.length} rows`}
        size="2xl"
      >
        <div className="printable-area bg-white p-4 space-y-4">
          <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#0F1A2E]">Agroshore ERP — {activeReport.label}</h2>
              <p className="text-xs text-slate-500">
                Date range: {fromDate || 'Start'} to {toDate || 'Latest'} · Depot:{' '}
                {effDepot === 'ALL' ? 'All Depots' : state.depots.find((d) => d.id === effDepot)?.name}
              </p>
            </div>
            <p className="text-xs font-mono text-slate-500">{getTodayISO()}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300">
                  {headers.map((h) => (
                    <th key={h} className="text-left py-2 px-2 font-semibold text-slate-700">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((row, i) => (
                  <tr key={i}>
                    {headers.map((h) => (
                      <td key={h} className="py-1.5 px-2 whitespace-nowrap font-mono">
                        {formatCell(h, row[h])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4 no-print">
          <button type="button" className={btnOutlineCls} onClick={() => setShowPrint(false)}>
            Close
          </button>
          <button type="button" className={btnPrimaryCls} onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </Modal>
    </div>
  );
}

export function AuditLogsView() {
  const { state } = useERP();
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');

  const modules = useMemo(
    () => Array.from(new Set(state.auditLogs.map((l) => l.module))).sort(),
    [state.auditLogs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.auditLogs.filter((l) => {
      if (moduleFilter !== 'ALL' && l.module !== moduleFilter) return false;
      if (!q) return true;
      return (
        l.userName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.recordAffected.toLowerCase().includes(q) ||
        l.reference.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q)
      );
    });
  }, [state.auditLogs, search, moduleFilter]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Trail & Activity Logs"
        subtitle="Chronological trace of logins, master updates, fund allocations, stock moves, dispatches, and settlements."
      />

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search user, action, reference, details..."
              className={`${inputCls} pl-8`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className={`${inputCls} sm:w-48`}
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
          >
            <option value="ALL">All Modules</option>
            {modules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="text-left py-2.5 px-3 font-semibold">Timestamp</th>
                <th className="text-left py-2.5 px-3 font-semibold">User</th>
                <th className="text-left py-2.5 px-3 font-semibold">Module</th>
                <th className="text-left py-2.5 px-3 font-semibold">Action</th>
                <th className="text-left py-2.5 px-3 font-semibold">Record / Ref</th>
                <th className="text-left py-2.5 px-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                    {formatDateTimeIN(log.timestamp)}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="font-semibold text-slate-900">{log.userName}</span>
                    <span className="block text-[10px] text-slate-400 uppercase">{log.userRole}</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 font-medium">{log.module}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-blue-700 font-semibold">
                    {log.action.replace(/_/g, ' ')}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="font-medium text-slate-900">{log.recordAffected}</span>
                    <span className="block font-mono text-[11px] text-slate-400">{log.reference}</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 max-w-[300px]">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
