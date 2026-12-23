'use client';

import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  TrendingUp,
  CreditCard,
  AlertTriangle,
  Truck,
  CheckCircle2,
  Plus,
  Search,
  Eye,
  Pencil,
  Boxes,
  FileSpreadsheet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useERP } from '@/lib/erp/store';
import { computeMonthlyTrend } from '@/lib/erp/calculations';
import {
  formatDateIN,
  formatINR,
  formatINRCompact,
} from '@/lib/erp/format';
import type { Customer } from '@/lib/erp/types';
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

export function SalesOverviewView({
  onNavigate,
}: {
  onNavigate: (tab: string) => void;
}) {
  const { state } = useERP();
  const monthlyData = useMemo(() => computeMonthlyTrend(state, 'ALL'), [state]);

  const totalOrders = state.salesOrders.length;
  const dispatchedCount = state.salesOrders.filter(
    (o) => o.status === 'DISPATCHED'
  ).length;
  const completedCount = state.salesOrders.filter(
    (o) => o.status === 'COMPLETED'
  ).length;
  const totalSalesRevenue = state.invoices.reduce(
    (s, i) => s + i.totalAmount,
    0
  );
  const totalCollected = state.invoices.reduce(
    (s, i) => s + i.amountReceived,
    0
  );
  const totalOutstanding = state.invoices.reduce(
    (s, i) => s + i.outstandingAmount,
    0
  );
  const overdueAmount = state.invoices
    .filter((i) => i.status === 'OVERDUE')
    .reduce((s, i) => s + i.outstandingAmount, 0);
  const upcomingAmount = state.invoices
    .filter((i) => i.status === 'PENDING' || i.status === 'PARTIAL')
    .reduce((s, i) => s + i.outstandingAmount, 0);

  const customerChartData = useMemo(() => {
    return state.customers
      .map((c) => {
        const invs = state.invoices.filter((i) => i.customerId === c.id);
        return {
          name: c.name.split(' ')[0],
          TotalSales: invs.reduce((s, i) => s + i.totalAmount, 0),
          Outstanding: invs.reduce((s, i) => s + i.outstandingAmount, 0),
        };
      })
      .filter((r) => r.TotalSales > 0)
      .sort((a, b) => b.TotalSales - a.TotalSales)
      .slice(0, 7);
  }, [state]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Centralized Sales Dashboard"
        subtitle="Manage customer orders, GST-ready invoicing, partial payments, and cross-depot stock availability."
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className={btnOutlineCls}
            >
              <Boxes className="w-3.5 h-3.5" />
              View Depot Stock
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sales-orders')}
              className={btnPrimaryCls}
            >
              <Plus className="w-4 h-4" />
              New Sales Order
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KPICard
          label="Total Orders"
          value={String(totalOrders)}
          subtext="Across all statuses"
          icon={ClipboardList}
          accent="blue"
        />
        <KPICard
          label="Total Billed Sales"
          value={formatINRCompact(totalSalesRevenue)}
          subtext="Including GST"
          icon={TrendingUp}
          accent="indigo"
        />
        <KPICard
          label="Customer Payments"
          value={formatINRCompact(totalCollected)}
          subtext="Collected receipts"
          icon={CreditCard}
          accent="emerald"
        />
        <KPICard
          label="Outstanding Payments"
          value={formatINRCompact(totalOutstanding)}
          subtext="Pending receivables"
          icon={AlertTriangle}
          accent="amber"
        />
        <KPICard
          label="Dispatched Orders"
          value={String(dispatchedCount)}
          subtext="In transit / billed"
          icon={Truck}
          accent="blue"
        />
        <KPICard
          label="Completed Orders"
          value={String(completedCount)}
          subtext="Fully settled"
          icon={CheckCircle2}
          accent="emerald"
        />
        <KPICard
          label="Upcoming Payments"
          value={formatINRCompact(upcomingAmount)}
          subtext="Pending & partial invoices"
          icon={CreditCard}
          accent="slate"
        />
        <KPICard
          label="Overdue Amount"
          value={formatINRCompact(overdueAmount)}
          subtext="Past commitment date"
          icon={AlertTriangle}
          accent="rose"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900">
            Monthly Sales vs Collections
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Invoiced totals vs actual customer receipts
          </p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `₹${(v / 100000).toFixed(1)}L`}
                />
                <Tooltip formatter={(v) => formatINR(Number(v))} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="invoiced"
                  name="Invoiced"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="collected"
                  name="Collected"
                  stroke="#10B981"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900">
            Top Customer Performance
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Total sales vs remaining outstanding balance
          </p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={customerChartData} barGap={3}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`}
                />
                <Tooltip formatter={(v) => formatINR(Number(v))} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="TotalSales"
                  name="Total Sales"
                  fill="#0F1A2E"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="Outstanding"
                  fill="#DC2626"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Recent Sales Orders
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('sales-orders')}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 px-3">Order</th>
                  <th className="py-2 px-3">Customer</th>
                  <th className="py-2 px-3">Depot</th>
                  <th className="py-2 px-3 text-right">Value</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.salesOrders.slice(0, 6).map((o) => (
                  <tr key={o.id}>
                    <td className="py-2.5 px-3 font-mono text-blue-700 whitespace-nowrap">
                      {o.orderNo}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 truncate max-w-[160px]">
                      {state.customers.find((c) => c.id === o.customerId)?.name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                      {state.depots.find((d) => d.id === o.depotId)?.city}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                      {formatINR(o.totalValue)}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusLabel status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Upcoming &amp; Overdue Commitments
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              Invoices
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 px-3">Invoice</th>
                  <th className="py-2 px-3">Customer</th>
                  <th className="py-2 px-3">Due Date</th>
                  <th className="py-2 px-3 text-right">Remaining</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.invoices
                  .filter((i) => i.outstandingAmount > 0)
                  .slice(0, 6)
                  .map((i) => (
                    <tr key={i.id}>
                      <td className="py-2.5 px-3 font-mono text-blue-700 whitespace-nowrap">
                        {i.invoiceNo}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 truncate max-w-[160px]">
                        {state.customers.find((c) => c.id === i.customerId)?.name}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                        {formatDateIN(i.dueDate)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-rose-600">
                        {formatINR(i.outstandingAmount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusLabel status={i.status} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CustomersView() {
  const { state, addCustomer, updateCustomer } = useERP();
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    billingAddress: '',
    gstNumber: '',
    creditLimit: 1000000,
    paymentTermsDays: 15,
    openingBalance: 0,
  });

  const filtered = state.customers.filter((c) =>
    `${c.name} ${c.contactPerson} ${c.phone} ${c.code}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const totalBilled = state.invoices.reduce((s, i) => s + i.totalAmount, 0);
  const totalOut = state.invoices.reduce((s, i) => s + i.outstandingAmount, 0);

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      billingAddress: '',
      gstNumber: '',
      creditLimit: 1000000,
      paymentTermsDays: 15,
      openingBalance: 0,
    });
    setShowModal(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({
      name: c.name,
      contactPerson: c.contactPerson,
      phone: c.phone,
      email: c.email,
      billingAddress: c.billingAddress,
      gstNumber: c.gstNumber || '',
      creditLimit: c.creditLimit,
      paymentTermsDays: c.paymentTermsDays,
      openingBalance: c.openingBalance,
    });
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) updateCustomer(editing.id, form);
    else addCustomer({ ...form, active: true });
    setShowModal(false);
  };

  const detailCustomer = detailId
    ? state.customers.find((c) => c.id === detailId)
    : null;
  const detailInvoices = detailId
    ? state.invoices.filter((i) => i.customerId === detailId)
    : [];
  const detailPayments = detailId
    ? state.payments.filter((p) => p.customerId === detailId)
    : [];

  const handleExport = () => {
    exportRowsToExcel(
      'agroshore_customers',
      'Customers',
      filtered.map((c) => {
        const invs = state.invoices.filter((i) => i.customerId === c.id);
        return {
          Code: c.code,
          Customer: c.name,
          Contact: c.contactPerson,
          Phone: c.phone,
          'Terms (Days)': c.paymentTermsDays,
          'Total Sales (INR)': invs.reduce((s, i) => s + i.totalAmount, 0),
          'Collected (INR)': invs.reduce((s, i) => s + i.amountReceived, 0),
          'Outstanding (INR)': invs.reduce((s, i) => s + i.outstandingAmount, 0),
        };
      })
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customer Management"
        subtitle="Manage buyers, credit limits, payment terms, invoices, and outstanding balances."
        actions={
          <>
            <button type="button" onClick={handleExport} className={btnOutlineCls}>
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
            <button type="button" onClick={openAdd} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              Add Customer
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <KPICard
          label="Total Customers"
          value={String(state.customers.length)}
          subtext="Registered B2B accounts"
          icon={CheckCircle2}
          accent="blue"
        />
        <KPICard
          label="Total Billed Sales"
          value={formatINR(totalBilled)}
          subtext="All invoices incl. GST"
          icon={TrendingUp}
          accent="emerald"
        />
        <KPICard
          label="Total Outstanding"
          value={formatINR(totalOut)}
          subtext="Receivable across customers"
          icon={AlertTriangle}
          accent="rose"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer name, code, phone..."
              className={`${inputCls} pl-9`}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Code</th>
                <th className="py-2.5 px-3">Customer Name</th>
                <th className="py-2.5 px-3">Contact</th>
                <th className="py-2.5 px-3">Terms</th>
                <th className="py-2.5 px-3 text-right">Total Sales</th>
                <th className="py-2.5 px-3 text-right">Collected</th>
                <th className="py-2.5 px-3 text-right">Outstanding</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filtered.map((c) => {
                const invs = state.invoices.filter((i) => i.customerId === c.id);
                const sales = invs.reduce((s, i) => s + i.totalAmount, 0);
                const rec = invs.reduce((s, i) => s + i.amountReceived, 0);
                const out = invs.reduce((s, i) => s + i.outstandingAmount, 0);
                return (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500">
                      {c.code}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      {c.name}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <p className="text-slate-800">{c.contactPerson}</p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {c.phone}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {c.paymentTermsDays} days
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatINR(sales)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                      {formatINR(rec)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                        out > 0 ? 'text-rose-600' : 'text-slate-400'
                      }`}
                    >
                      {formatINR(out)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailId(c.id)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="Customer history"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="Edit customer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Detail Modal (matching video: Invoices + Payments Received) */}
      <Modal
        open={Boolean(detailCustomer)}
        onClose={() => setDetailId(null)}
        title={detailCustomer?.name || ''}
        subtitle={`${detailCustomer?.code} · ${detailCustomer?.contactPerson} · ${detailCustomer?.phone}`}
        size="xl"
      >
        <div className="space-y-5">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Invoices ({detailInvoices.length})
            </h4>
            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2 px-3">Invoice</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Due</th>
                    <th className="py-2 px-3 text-right">Total</th>
                    <th className="py-2 px-3 text-right">Received</th>
                    <th className="py-2 px-3 text-right">Outstanding</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detailInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2 px-3 font-mono text-blue-700">
                        {inv.invoiceNo}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {formatDateIN(inv.date)}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {formatDateIN(inv.dueDate)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {formatINR(inv.totalAmount)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700">
                        {formatINR(inv.amountReceived)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-rose-600 font-semibold">
                        {formatINR(inv.outstandingAmount)}
                      </td>
                      <td className="py-2 px-3">
                        <StatusLabel status={inv.status} />
                      </td>
                    </tr>
                  ))}
                  {detailInvoices.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-4 text-center text-slate-500">
                        No invoices yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Payments Received ({detailPayments.length})
            </h4>
            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2 px-3">Receipt</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Invoice</th>
                    <th className="py-2 px-3">Method</th>
                    <th className="py-2 px-3">Ref</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detailPayments.map((pay) => (
                    <tr key={pay.id}>
                      <td className="py-2 px-3 font-mono text-blue-700">
                        {pay.receiptNo}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {formatDateIN(pay.date)}
                      </td>
                      <td className="py-2 px-3 font-mono">{pay.invoiceNo}</td>
                      <td className="py-2 px-3">{pay.method}</td>
                      <td className="py-2 px-3 font-mono text-slate-500">
                        {pay.transactionRef}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        {formatINR(pay.amount)}
                      </td>
                    </tr>
                  ))}
                  {detailPayments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-slate-500">
                        No payments received yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </Modal>

      {/* Add/Edit Customer Modal */}
      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editing ? 'Edit Customer' : 'Add New Customer'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Customer Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Contact Person</label>
              <input
                required
                value={form.contactPerson}
                onChange={(e) =>
                  setForm({ ...form, contactPerson: e.target.value })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Mobile Number</label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Billing Address</label>
              <input
                value={form.billingAddress}
                onChange={(e) =>
                  setForm({ ...form, billingAddress: e.target.value })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>GST Number (Optional)</label>
              <input
                value={form.gstNumber}
                onChange={(e) =>
                  setForm({ ...form, gstNumber: e.target.value })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Credit Limit (₹)</label>
              <input
                type="number"
                min={0}
                value={form.creditLimit}
                onChange={(e) =>
                  setForm({
                    ...form,
                    creditLimit: Number(e.target.value) || 0,
                  })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Payment Terms (Days)</label>
              <input
                type="number"
                min={0}
                value={form.paymentTermsDays}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentTermsDays: Number(e.target.value) || 0,
                  })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Opening Balance (₹)</label>
              <input
                type="number"
                min={0}
                value={form.openingBalance}
                onChange={(e) =>
                  setForm({
                    ...form,
                    openingBalance: Number(e.target.value) || 0,
                  })
                }
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className={btnOutlineCls}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              {editing ? 'Save Changes' : 'Save Customer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
