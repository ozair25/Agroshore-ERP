'use client';

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Printer,
  CreditCard,
  Receipt,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Download,
  FileText,
} from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import { formatDateIN, formatINR, getTodayISO } from '@/lib/erp/format';
import { exportRowsToExcel } from '@/lib/erp/export-utils';
import type { Invoice, PaymentMethod } from '@/lib/erp/types';
import {
  btnBlueCls,
  btnOutlineCls,
  btnPrimaryCls,
  inputCls,
  KPICard,
  labelCls,
  Modal,
  PageHeader,
  StatusLabel,
} from '../ui';

const PAYMENT_METHODS: PaymentMethod[] = ['RTGS', 'NEFT', 'Bank Transfer', 'UPI', 'Cash'];

function RecordPaymentModal({
  invoice,
  onClose,
}: {
  invoice: Invoice | null;
  onClose: () => void;
}) {
  if (!invoice) return null;
  return <RecordPaymentForm key={invoice.id} invoice={invoice} onClose={onClose} />;
}

function RecordPaymentForm({
  invoice,
  onClose,
}: {
  invoice: Invoice;
  onClose: () => void;
}) {
  const { state, recordPayment } = useERP();
  const [date, setDate] = useState(getTodayISO());
  const [amount, setAmount] = useState(invoice.outstandingAmount);
  const [method, setMethod] = useState<PaymentMethod>('RTGS');
  const [transactionRef, setTransactionRef] = useState('');
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  const customer = state.customers.find((c) => c.id === invoice.customerId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordPayment({
      invoiceId: invoice.id,
      date,
      amount: Number(amount),
      method,
      transactionRef,
      remarks,
    });
    if (!res.ok) {
      setError(res.error || 'Failed to record payment.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={`Record Payment — ${invoice.invoiceNo}`}
      subtitle={`Customer: ${customer?.name || '—'} · Outstanding: ${formatINR(invoice.outstandingAmount)}`}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
          <div>
            <p className="text-slate-500">Invoice Total</p>
            <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {formatINR(invoice.totalAmount)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Already Received</p>
            <p className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
              {formatINR(invoice.amountReceived)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Balance Due</p>
            <p className="font-mono font-semibold text-rose-700 tabular-nums mt-0.5">
              {formatINR(invoice.outstandingAmount)}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Payment Date</label>
            <input
              type="date"
              className={inputCls}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Amount (₹)</label>
            <input
              type="number"
              className={`${inputCls} font-mono tabular-nums`}
              min={1}
              max={invoice.outstandingAmount}
              step="any"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              required
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
            onClick={() => setAmount(invoice.outstandingAmount)}
          >
            Full Balance ({formatINR(invoice.outstandingAmount)})
          </button>
          <span className="text-slate-300">·</span>
          <button
            type="button"
            className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
            onClick={() => setAmount(Math.round(invoice.outstandingAmount / 2))}
          >
            50% Partial ({formatINR(Math.round(invoice.outstandingAmount / 2))})
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Payment Method</label>
            <select
              className={inputCls}
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>UTR / Transaction Ref</label>
            <input
              type="text"
              className={inputCls}
              placeholder="e.g. RTGS2612239841"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Remarks</label>
          <input
            type="text"
            className={inputCls}
            placeholder="Optional payment note"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button type="button" className={btnOutlineCls} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={btnPrimaryCls}>
            Post Payment Receipt
          </button>
        </div>
      </form>
    </Modal>
  );
}

function PrintableInvoiceModal({
  invoice,
  onClose,
}: {
  invoice: Invoice | null;
  onClose: () => void;
}) {
  const { state } = useERP();
  if (!invoice) return null;

  const customer = state.customers.find((c) => c.id === invoice.customerId);
  const depot = state.depots.find((d) => d.id === invoice.depotId);
  const commodity = state.commodities.find((c) => c.id === invoice.commodityId);
  const relatedPayments = state.payments.filter((p) => p.invoiceId === invoice.id);

  return (
    <Modal
      open={Boolean(invoice)}
      onClose={onClose}
      title={`Tax Invoice Preview — ${invoice.invoiceNo}`}
      subtitle="Use Print / Save as PDF to export a clean invoice copy."
      size="xl"
    >
      <div className="printable-area bg-white p-6 rounded-lg border border-slate-200 text-slate-900 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <p className="text-lg font-bold text-[#0F1A2E]">AGROSHORE TRADING PVT. LTD.</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Supplying Depot: {depot?.name || '—'} ({depot?.location || ''}, {depot?.city || ''})
            </p>
            <p className="text-xs text-slate-500">GSTIN: 23AABCA8412K1Z5 · Contact: {depot?.phone || '—'}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold text-blue-700 uppercase tracking-wider">Tax Invoice</p>
            <p className="text-base font-bold font-mono mt-0.5">{invoice.invoiceNo}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Date: {formatDateIN(invoice.date)} · Due: {formatDateIN(invoice.dueDate)}
            </p>
            <p className="text-xs text-slate-500">Order Ref: {invoice.orderNo}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
            <p className="font-semibold text-slate-500 uppercase tracking-wider text-[10px]">Bill To</p>
            <p className="font-bold text-slate-900 text-sm mt-1">{customer?.name || '—'}</p>
            <p className="text-slate-600 mt-0.5">{customer?.billingAddress || '—'}</p>
            <p className="text-slate-600">Contact: {customer?.contactPerson} · {customer?.phone}</p>
            {customer?.gstNumber && (
              <p className="text-slate-600 font-mono mt-0.5">GSTIN: {customer.gstNumber}</p>
            )}
          </div>
          <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
            <p className="font-semibold text-slate-500 uppercase tracking-wider text-[10px]">Payment Status</p>
            <div className="mt-1.5">
              <StatusLabel status={invoice.status} />
            </div>
            <p className="text-slate-600 mt-2">
              Received: <span className="font-mono font-semibold text-emerald-700">{formatINR(invoice.amountReceived)}</span>
            </p>
            <p className="text-slate-600">
              Outstanding: <span className="font-mono font-semibold text-rose-700">{formatINR(invoice.outstandingAmount)}</span>
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#0F1A2E] text-white">
                <th className="text-left py-2.5 px-3 font-semibold">Commodity / Item</th>
                <th className="text-left py-2.5 px-3 font-semibold">HSN</th>
                <th className="text-right py-2.5 px-3 font-semibold">Quantity</th>
                <th className="text-right py-2.5 px-3 font-semibold">Rate / Unit</th>
                <th className="text-right py-2.5 px-3 font-semibold">Taxable Value</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-200">
                <td className="py-3 px-3 font-medium text-slate-900">
                  {commodity?.name || 'Commodity'}
                  <span className="block text-[11px] text-slate-500">{commodity?.category}</span>
                </td>
                <td className="py-3 px-3 font-mono text-slate-600">{commodity?.hsnCode || '—'}</td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {invoice.quantity} {invoice.unit}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatINR(invoice.ratePerUnit)}
                </td>
                <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                  {formatINR(invoice.subtotal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <div className="w-full sm:w-64 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatINR(invoice.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST ({invoice.gstRate}%)</span>
              <span className="font-mono tabular-nums">{formatINR(invoice.taxAmount)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-300 text-sm font-bold text-slate-900">
              <span>Grand Total</span>
              <span className="font-mono tabular-nums">{formatINR(invoice.totalAmount)}</span>
            </div>
          </div>
        </div>

        {relatedPayments.length > 0 && (
          <div className="pt-3 border-t border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Payments Recorded
            </p>
            <div className="space-y-1 text-xs">
              {relatedPayments.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-slate-700">
                  <span>
                    {p.receiptNo} · {formatDateIN(p.date)} ({p.method} · {p.transactionRef})
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatINR(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 flex items-end justify-between text-[11px] text-slate-500">
          <p>Computer-generated demonstration invoice — Agroshore ERP.</p>
          <p className="font-semibold text-slate-700">Authorised Signatory</p>
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-4 no-print">
        <button type="button" className={btnOutlineCls} onClick={onClose}>
          Close
        </button>
        <button
          type="button"
          className={btnPrimaryCls}
          onClick={() => window.print()}
        >
          <Printer className="w-3.5 h-3.5" />
          Print / Save PDF
        </button>
      </div>
    </Modal>
  );
}

export function InvoicesView() {
  const { state, currentUser, generateInvoice } = useERP();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showCreate, setShowCreate] = useState(false);
  const [previewInv, setPreviewInv] = useState<Invoice | null>(null);
  const [payInv, setPayInv] = useState<Invoice | null>(null);
  const [error, setError] = useState('');

  const canGenerate =
    currentUser?.role === 'ADMIN' ||
    Boolean(currentUser?.permissions.allowGenerateInvoice);
  const canPay =
    currentUser?.role === 'ADMIN' ||
    Boolean(currentUser?.permissions.allowRecordPayment);

  const unbilledOrders = useMemo(
    () =>
      state.salesOrders.filter(
        (o) =>
          (o.status === 'DISPATCHED' || o.status === 'COMPLETED' || o.status === 'CONFIRMED') &&
          !state.invoices.some((i) => i.salesOrderId === o.id)
      ),
    [state.salesOrders, state.invoices]
  );

  const [form, setForm] = useState({
    salesOrderId: unbilledOrders[0]?.id || '',
    date: getTodayISO(),
    dueDate: getTodayISO(),
    gstRate: 5,
  });

  const openCreate = () => {
    const first = unbilledOrders[0];
    const com = first ? state.commodities.find((c) => c.id === first.commodityId) : null;
    setForm({
      salesOrderId: first?.id || '',
      date: getTodayISO(),
      dueDate: first?.expectedPaymentDate || getTodayISO(),
      gstRate: com?.gstRate ?? 5,
    });
    setError('');
    setShowCreate(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (!q) return true;
      const cus = state.customers.find((c) => c.id === inv.customerId)?.name || '';
      const com = state.commodities.find((c) => c.id === inv.commodityId)?.name || '';
      return (
        inv.invoiceNo.toLowerCase().includes(q) ||
        inv.orderNo.toLowerCase().includes(q) ||
        cus.toLowerCase().includes(q) ||
        com.toLowerCase().includes(q)
      );
    });
  }, [state.invoices, state.customers, state.commodities, search, statusFilter]);

  const totals = useMemo(() => {
    const billed = state.invoices.reduce((s, i) => s + i.totalAmount, 0);
    const received = state.invoices.reduce((s, i) => s + i.amountReceived, 0);
    const outstanding = state.invoices.reduce((s, i) => s + i.outstandingAmount, 0);
    const overdue = state.invoices
      .filter((i) => i.status === 'OVERDUE')
      .reduce((s, i) => s + i.outstandingAmount, 0);
    return { billed, received, outstanding, overdue };
  }, [state.invoices]);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.salesOrderId) {
      setError('Please select a sales order.');
      return;
    }
    const res = generateInvoice({
      salesOrderId: form.salesOrderId,
      date: form.date,
      dueDate: form.dueDate,
      gstRate: Number(form.gstRate),
    });
    if (!res.ok) {
      setError(res.error || 'Could not generate invoice.');
      return;
    }
    setShowCreate(false);
  };

  const handleExport = () => {
    exportRowsToExcel(
      `agroshore-invoices-${getTodayISO()}`,
      'Invoices',
      filtered.map((i) => ({
        'Invoice No': i.invoiceNo,
        Date: i.date,
        'Due Date': i.dueDate,
        'Order No': i.orderNo,
        Customer: state.customers.find((c) => c.id === i.customerId)?.name || '',
        Depot: state.depots.find((d) => d.id === i.depotId)?.name || '',
        Commodity: state.commodities.find((c) => c.id === i.commodityId)?.name || '',
        Qty: `${i.quantity} ${i.unit}`,
        Subtotal: i.subtotal,
        'GST %': i.gstRate,
        Tax: i.taxAmount,
        Total: i.totalAmount,
        Received: i.amountReceived,
        Outstanding: i.outstandingAmount,
        Status: i.status,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Invoices & Billing"
        subtitle="Generate GST tax invoices from sales orders, print PDF copies, and track payment settlement."
        actions={
          <>
            <button type="button" className={btnOutlineCls} onClick={handleExport}>
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </button>
            {canGenerate && (
              <button type="button" className={btnPrimaryCls} onClick={openCreate}>
                <Plus className="w-3.5 h-3.5" />
                Generate Invoice
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KPICard
          label="Total Billed"
          value={formatINR(totals.billed)}
          subtext={`${state.invoices.length} invoices issued`}
          icon={Receipt}
          accent="blue"
        />
        <KPICard
          label="Payments Received"
          value={formatINR(totals.received)}
          subtext="Collected against invoices"
          icon={CheckCircle2}
          accent="emerald"
        />
        <KPICard
          label="Outstanding Balance"
          value={formatINR(totals.outstanding)}
          subtext="Receivable from customers"
          icon={Clock}
          accent="amber"
        />
        <KPICard
          label="Overdue Amount"
          value={formatINR(totals.overdue)}
          subtext={`${state.invoices.filter((i) => i.status === 'OVERDUE').length} overdue invoices`}
          icon={AlertTriangle}
          accent="rose"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search invoice, order, customer..."
              className={`${inputCls} pl-8`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {['ALL', 'PAID', 'PARTIAL', 'PENDING', 'OVERDUE'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#0F1A2E] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="text-left py-2.5 px-3 font-semibold">Invoice #</th>
                <th className="text-left py-2.5 px-3 font-semibold">Date / Due</th>
                <th className="text-left py-2.5 px-3 font-semibold">Customer</th>
                <th className="text-left py-2.5 px-3 font-semibold">Order / Item</th>
                <th className="text-right py-2.5 px-3 font-semibold">Total</th>
                <th className="text-right py-2.5 px-3 font-semibold">Received</th>
                <th className="text-right py-2.5 px-3 font-semibold">Outstanding</th>
                <th className="text-left py-2.5 px-3 font-semibold">Status</th>
                <th className="text-right py-2.5 px-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    No invoices match the current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((inv) => {
                  const cus = state.customers.find((c) => c.id === inv.customerId);
                  const com = state.commodities.find((c) => c.id === inv.commodityId);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                        {inv.invoiceNo}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        <div>{formatDateIN(inv.date)}</div>
                        <div className="text-[11px] text-slate-400">Due {formatDateIN(inv.dueDate)}</div>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{cus?.name || '—'}</td>
                      <td className="py-2.5 px-3 text-slate-600">
                        <span className="font-mono text-slate-800">{inv.orderNo}</span>
                        <span className="block text-[11px] text-slate-400">
                          {com?.name} · {inv.quantity} {inv.unit}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatINR(inv.totalAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-700 tabular-nums">
                        {formatINR(inv.amountReceived)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-rose-700 tabular-nums">
                        {formatINR(inv.outstandingAmount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusLabel status={inv.status} />
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewInv(inv)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <FileText className="w-3 h-3" />
                            PDF
                          </button>
                          {canPay && inv.outstandingAmount > 0 && (
                            <button
                              type="button"
                              onClick={() => setPayInv(inv)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 text-[11px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
                            >
                              <CreditCard className="w-3 h-3" />
                              Pay
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Generate Tax Invoice"
        subtitle="Select an unbilled confirmed/dispatched sales order."
        size="md"
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}
          <div>
            <label className={labelCls}>Sales Order</label>
            <select
              className={inputCls}
              value={form.salesOrderId}
              onChange={(e) => {
                const ord = unbilledOrders.find((o) => o.id === e.target.value);
                const com = ord ? state.commodities.find((c) => c.id === ord.commodityId) : null;
                setForm((f) => ({
                  ...f,
                  salesOrderId: e.target.value,
                  dueDate: ord?.expectedPaymentDate || f.dueDate,
                  gstRate: com?.gstRate ?? f.gstRate,
                }));
              }}
              required
            >
              {unbilledOrders.length === 0 ? (
                <option value="">No unbilled orders available</option>
              ) : (
                unbilledOrders.map((o) => {
                  const cus = state.customers.find((c) => c.id === o.customerId)?.name || '';
                  return (
                    <option key={o.id} value={o.id}>
                      {o.orderNo} — {cus} ({formatINR(o.totalValue)}) [{o.status}]
                    </option>
                  );
                })
              )}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Invoice Date</label>
              <input
                type="date"
                className={inputCls}
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Due Date</label>
              <input
                type="date"
                className={inputCls}
                value={form.dueDate}
                onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className={labelCls}>GST Rate (%)</label>
              <select
                className={inputCls}
                value={form.gstRate}
                onChange={(e) => setForm((f) => ({ ...f, gstRate: Number(e.target.value) }))}
              >
                {[0, 5, 12, 18].map((r) => (
                  <option key={r} value={r}>
                    {r}%
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(() => {
            const ord = unbilledOrders.find((o) => o.id === form.salesOrderId);
            if (!ord) return null;
            const tax = Math.round((ord.totalValue * Number(form.gstRate)) / 100);
            return (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Taxable Subtotal</span>
                  <span className="font-mono tabular-nums">{formatINR(ord.totalValue)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">GST ({form.gstRate}%)</span>
                  <span className="font-mono tabular-nums">{formatINR(tax)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-200 font-bold text-slate-900">
                  <span>Invoice Total</span>
                  <span className="font-mono tabular-nums">{formatINR(ord.totalValue + tax)}</span>
                </div>
              </div>
            );
          })()}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" className={btnOutlineCls} onClick={() => setShowCreate(false)}>
              Cancel
            </button>
            <button type="submit" className={btnBlueCls} disabled={unbilledOrders.length === 0}>
              Issue Invoice
            </button>
          </div>
        </form>
      </Modal>

      <PrintableInvoiceModal invoice={previewInv} onClose={() => setPreviewInv(null)} />
      <RecordPaymentModal invoice={payInv} onClose={() => setPayInv(null)} />
    </div>
  );
}

export function PaymentsView() {
  const { state, currentUser, recordPayment } = useERP();
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState('');

  const canPay =
    currentUser?.role === 'ADMIN' ||
    Boolean(currentUser?.permissions.allowRecordPayment);

  const openInvoices = useMemo(
    () => state.invoices.filter((i) => i.outstandingAmount > 0),
    [state.invoices]
  );

  const [form, setForm] = useState({
    invoiceId: openInvoices[0]?.id || '',
    date: getTodayISO(),
    amount: openInvoices[0]?.outstandingAmount || 0,
    method: 'RTGS' as PaymentMethod,
    transactionRef: '',
    remarks: '',
  });

  const openModal = () => {
    const first = openInvoices[0];
    setForm({
      invoiceId: first?.id || '',
      date: getTodayISO(),
      amount: first?.outstandingAmount || 0,
      method: 'RTGS',
      transactionRef: '',
      remarks: '',
    });
    setError('');
    setShowAdd(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.payments.filter((p) => {
      if (!q) return true;
      const cus = state.customers.find((c) => c.id === p.customerId)?.name || '';
      return (
        p.receiptNo.toLowerCase().includes(q) ||
        p.invoiceNo.toLowerCase().includes(q) ||
        cus.toLowerCase().includes(q) ||
        p.transactionRef.toLowerCase().includes(q)
      );
    });
  }, [state.payments, state.customers, search]);

  const totalCollected = state.payments.reduce((s, p) => s + p.amount, 0);
  const totalOpen = openInvoices.reduce((s, i) => s + i.outstandingAmount, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordPayment({
      ...form,
      amount: Number(form.amount),
    });
    if (!res.ok) {
      setError(res.error || 'Could not record payment.');
      return;
    }
    setShowAdd(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customer Payments"
        subtitle="Record full or partial receipts against issued invoices with automatic balance updates."
        actions={
          canPay && (
            <button type="button" className={btnPrimaryCls} onClick={openModal}>
              <Plus className="w-3.5 h-3.5" />
              Record Payment
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <KPICard
          label="Total Collected"
          value={formatINR(totalCollected)}
          subtext={`${state.payments.length} receipt entries`}
          icon={CheckCircle2}
          accent="emerald"
        />
        <KPICard
          label="Pending Receivables"
          value={formatINR(totalOpen)}
          subtext={`${openInvoices.length} open invoices`}
          icon={Clock}
          accent="amber"
        />
        <KPICard
          label="Average Receipt"
          value={formatINR(state.payments.length ? totalCollected / state.payments.length : 0)}
          subtext="Across recorded collections"
          icon={CreditCard}
          accent="blue"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-3.5 border-b border-slate-200">
          <div className="relative w-full sm:w-80">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search receipt #, invoice, customer, UTR..."
              className={`${inputCls} pl-8`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="text-left py-2.5 px-3 font-semibold">Receipt #</th>
                <th className="text-left py-2.5 px-3 font-semibold">Date</th>
                <th className="text-left py-2.5 px-3 font-semibold">Customer</th>
                <th className="text-left py-2.5 px-3 font-semibold">Invoice Ref</th>
                <th className="text-left py-2.5 px-3 font-semibold">Method</th>
                <th className="text-left py-2.5 px-3 font-semibold">UTR / Ref</th>
                <th className="text-right py-2.5 px-3 font-semibold">Amount Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => {
                const cus = state.customers.find((c) => c.id === p.customerId);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                      {p.receiptNo}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                      {formatDateIN(p.date)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{cus?.name || '—'}</td>
                    <td className="py-2.5 px-3 font-mono text-blue-700">{p.invoiceNo}</td>
                    <td className="py-2.5 px-3 text-slate-700">{p.method}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{p.transactionRef}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {formatINR(p.amount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Record Customer Payment"
        subtitle="Select an open invoice to post full or partial receipt."
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}
          <div>
            <label className={labelCls}>Open Invoice</label>
            <select
              className={inputCls}
              value={form.invoiceId}
              onChange={(e) => {
                const inv = openInvoices.find((i) => i.id === e.target.value);
                setForm((f) => ({
                  ...f,
                  invoiceId: e.target.value,
                  amount: inv?.outstandingAmount || 0,
                }));
              }}
              required
            >
              {openInvoices.length === 0 ? (
                <option value="">All invoices are fully paid</option>
              ) : (
                openInvoices.map((inv) => {
                  const cus = state.customers.find((c) => c.id === inv.customerId)?.name || '';
                  return (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoiceNo} — {cus} (Due {formatINR(inv.outstandingAmount)})
                    </option>
                  );
                })
              )}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Receipt Date</label>
              <input
                type="date"
                className={inputCls}
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Amount (₹)</label>
              <input
                type="number"
                className={`${inputCls} font-mono tabular-nums`}
                min={1}
                step="any"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: Number(e.target.value) }))}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Method</label>
              <select
                className={inputCls}
                value={form.method}
                onChange={(e) => setForm((f) => ({ ...f, method: e.target.value as PaymentMethod }))}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>UTR / Reference</label>
              <input
                type="text"
                className={inputCls}
                placeholder="Transaction ref"
                value={form.transactionRef}
                onChange={(e) => setForm((f) => ({ ...f, transactionRef: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Remarks</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Optional remarks"
              value={form.remarks}
              onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" className={btnOutlineCls} onClick={() => setShowAdd(false)}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls} disabled={openInvoices.length === 0}>
              Save Receipt
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function OutstandingView() {
  const { state } = useERP();
  const [search, setSearch] = useState('');
  const [bucket, setBucket] = useState<'ALL' | 'OVERDUE' | 'DUE_TODAY' | 'DUE_7' | 'PARTIAL'>('ALL');
  const [payInv, setPayInv] = useState<Invoice | null>(null);

  const today = getTodayISO();
  const addDays = (iso: string, days: number) => {
    const d = new Date(`${iso}T00:00:00`);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const next7 = addDays(today, 7);

  const openInvoices = useMemo(
    () => state.invoices.filter((i) => i.outstandingAmount > 0),
    [state.invoices]
  );

  const metrics = useMemo(() => {
    const total = openInvoices.reduce((s, i) => s + i.outstandingAmount, 0);
    const overdue = openInvoices
      .filter((i) => i.status === 'OVERDUE' || i.dueDate < today)
      .reduce((s, i) => s + i.outstandingAmount, 0);
    const dueToday = openInvoices
      .filter((i) => i.dueDate === today)
      .reduce((s, i) => s + i.outstandingAmount, 0);
    const due7 = openInvoices
      .filter((i) => i.dueDate > today && i.dueDate <= next7)
      .reduce((s, i) => s + i.outstandingAmount, 0);
    const partial = openInvoices
      .filter((i) => i.status === 'PARTIAL')
      .reduce((s, i) => s + i.outstandingAmount, 0);
    return { total, overdue, dueToday, due7, partial };
  }, [openInvoices, today, next7]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return openInvoices
      .filter((i) => {
        if (bucket === 'OVERDUE' && !(i.status === 'OVERDUE' || i.dueDate < today)) return false;
        if (bucket === 'DUE_TODAY' && i.dueDate !== today) return false;
        if (bucket === 'DUE_7' && !(i.dueDate > today && i.dueDate <= next7)) return false;
        if (bucket === 'PARTIAL' && i.status !== 'PARTIAL') return false;
        if (!q) return true;
        const cus = state.customers.find((c) => c.id === i.customerId)?.name || '';
        return i.invoiceNo.toLowerCase().includes(q) || cus.toLowerCase().includes(q);
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [openInvoices, bucket, search, today, next7, state.customers]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customer Outstanding & Ageing"
        subtitle="Track overdue payments, commitment due dates, and partially received balances for follow-up."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <KPICard
          label="Total Outstanding"
          value={formatINR(metrics.total)}
          subtext={`${openInvoices.length} open invoices`}
          icon={Receipt}
          accent="blue"
        />
        <KPICard
          label="Overdue"
          value={formatINR(metrics.overdue)}
          subtext="Past due date"
          icon={AlertTriangle}
          accent="rose"
        />
        <KPICard
          label="Due Today"
          value={formatINR(metrics.dueToday)}
          subtext={formatDateIN(today)}
          icon={Clock}
          accent="amber"
        />
        <KPICard
          label="Due Next 7 Days"
          value={formatINR(metrics.due7)}
          subtext="Upcoming commitments"
          icon={Clock}
          accent="indigo"
        />
        <KPICard
          label="Partially Paid"
          value={formatINR(metrics.partial)}
          subtext="Remaining balance"
          icon={CreditCard}
          accent="slate"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search customer or invoice..."
              className={`${inputCls} pl-8`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                ['ALL', 'All Open'],
                ['OVERDUE', 'Overdue'],
                ['DUE_TODAY', 'Due Today'],
                ['DUE_7', 'Next 7 Days'],
                ['PARTIAL', 'Partially Paid'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBucket(id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  bucket === id
                    ? 'bg-[#0F1A2E] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="text-left py-2.5 px-3 font-semibold">Invoice #</th>
                <th className="text-left py-2.5 px-3 font-semibold">Customer</th>
                <th className="text-left py-2.5 px-3 font-semibold">Commitment Date</th>
                <th className="text-right py-2.5 px-3 font-semibold">Invoice Amt</th>
                <th className="text-right py-2.5 px-3 font-semibold">Received</th>
                <th className="text-right py-2.5 px-3 font-semibold">Outstanding</th>
                <th className="text-left py-2.5 px-3 font-semibold">Status</th>
                <th className="text-right py-2.5 px-3 font-semibold">Follow-Up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    No outstanding balances in this ageing bucket.
                  </td>
                </tr>
              ) : (
                filtered.map((inv) => {
                  const cus = state.customers.find((c) => c.id === inv.customerId);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                        {inv.invoiceNo}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900">{cus?.name || '—'}</div>
                        <div className="text-[11px] text-slate-400">{cus?.phone}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {formatDateIN(inv.dueDate)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatINR(inv.totalAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                        {formatINR(inv.amountReceived)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-rose-700">
                        {formatINR(inv.outstandingAmount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusLabel status={inv.dueDate < today ? 'OVERDUE' : inv.status} />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setPayInv(inv)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700 cursor-pointer"
                        >
                          <CreditCard className="w-3 h-3" />
                          Record Payment
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <RecordPaymentModal invoice={payInv} onClose={() => setPayInv(null)} />
    </div>
  );
}
