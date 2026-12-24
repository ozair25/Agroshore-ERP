'use client';

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  ShoppingCart,
  AlertCircle,
  IndianRupee,
  FileSpreadsheet,
  Lock,
} from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import { canRecordPurchase } from '@/lib/erp/permissions';
import { formatDateIN, formatINR, getTodayISO } from '@/lib/erp/format';
import type { MeasurementUnit, PaymentMethod, Purchase } from '@/lib/erp/types';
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

export default function PurchasesView({
  restrictedDepotId,
}: {
  restrictedDepotId?: string;
}) {
  const { state, currentUser, recordPurchase, paySupplier } = useERP();
  const [search, setSearch] = useState('');
  const [depotFilter, setDepotFilter] = useState(restrictedDepotId || 'ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showAdd, setShowAdd] = useState(false);
  const [payTarget, setPayTarget] = useState<Purchase | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('RTGS');

  const canRecord = canRecordPurchase(currentUser, restrictedDepotId);

  const activeDepots = state.depots.filter((d) => d.active);
  const activeCommodities = state.commodities.filter((c) => c.active);
  const activeSuppliers = state.suppliers.filter((s) => s.active);

  const [form, setForm] = useState({
    date: getTodayISO(),
    depotId: restrictedDepotId || activeDepots[0]?.id || '',
    supplierId: activeSuppliers[0]?.id || '',
    commodityId: activeCommodities[0]?.id || '',
    quantity: 10,
    unit: 'MT' as MeasurementUnit,
    ratePerUnit: 25000,
    transportationCost: 0,
    loadingUnloadingCost: 0,
    otherCosts: 0,
    amountPaid: 250000,
    paymentMethod: 'RTGS' as PaymentMethod,
    invoiceRef: '',
    remarks: '',
  });
  const [error, setError] = useState('');

  const purchaseValue = Math.round(form.quantity * form.ratePerUnit);
  const totalLandedCost =
    purchaseValue +
    (Number(form.transportationCost) || 0) +
    (Number(form.loadingUnloadingCost) || 0) +
    (Number(form.otherCosts) || 0);
  const supplierOutstanding = Math.max(
    0,
    totalLandedCost - (Number(form.amountPaid) || 0)
  );

  const filtered = useMemo(() => {
    const depScope = restrictedDepotId || depotFilter;
    return state.purchases.filter((p) => {
      if (depScope !== 'ALL' && p.depotId !== depScope) return false;
      if (statusFilter !== 'ALL' && p.paymentStatus !== statusFilter) return false;
      if (search.trim()) {
        const sup = state.suppliers.find((s) => s.id === p.supplierId)?.name || '';
        const com = state.commodities.find((c) => c.id === p.commodityId)?.name || '';
        const q = search.toLowerCase();
        if (!`${p.poNo} ${sup} ${com} ${p.remarks}`.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [state, restrictedDepotId, depotFilter, statusFilter, search]);

  const totalPurchased = filtered.reduce((s, p) => s + p.totalLandedCost, 0);
  const totalOutstanding = filtered.reduce((s, p) => s + p.outstandingAmount, 0);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = recordPurchase({
      ...form,
      depotId: restrictedDepotId || form.depotId,
    });
    if (!res.ok) {
      setError(res.error || 'Could not record purchase');
      return;
    }
    setShowAdd(false);
  };

  const handlePaySupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const res = paySupplier(payTarget.id, payAmount, payMethod);
    if (res.ok) setPayTarget(null);
  };

  const handleExport = () => {
    exportRowsToExcel(
      'agroshore_purchases',
      'Purchases',
      filtered.map((p) => ({
        'PO No': p.poNo,
        Date: p.date,
        Depot: state.depots.find((d) => d.id === p.depotId)?.name || '',
        Supplier: state.suppliers.find((s) => s.id === p.supplierId)?.name || '',
        Commodity: state.commodities.find((c) => c.id === p.commodityId)?.name || '',
        Qty: p.quantity,
        Unit: p.unit,
        'Purchase Value (INR)': p.purchaseValue,
        'Transport (INR)': p.transportationCost,
        'Loading (INR)': p.loadingUnloadingCost,
        'Landed Cost (INR)': p.totalLandedCost,
        'Paid (INR)': p.amountPaid,
        'Outstanding (INR)': p.outstandingAmount,
        Status: p.paymentStatus,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Purchase Management"
        subtitle="Record procurement with landed cost capitalization, automatic stock additions, and supplier payables."
        actions={
          <>
            <button type="button" onClick={handleExport} className={btnOutlineCls}>
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
            {canRecord ? (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setForm((prev) => ({
                    ...prev,
                    depotId: restrictedDepotId || activeDepots[0]?.id || '',
                    supplierId: activeSuppliers[0]?.id || '',
                    commodityId: activeCommodities[0]?.id || '',
                  }));
                  setShowAdd(true);
                }}
                className={btnPrimaryCls}
              >
                <Plus className="w-4 h-4" />
                New Purchase
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-md">
                <Lock className="w-3.5 h-3.5" />
                Purchase entry disabled by Admin
              </span>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <KPICard
          label="Total Landed Purchases"
          value={formatINR(totalPurchased)}
          subtext="Includes freight & handling"
          icon={IndianRupee}
          accent="blue"
        />
        <KPICard
          label="Supplier Outstanding"
          value={formatINR(totalOutstanding)}
          subtext="Pending settlement"
          icon={AlertCircle}
          accent="rose"
        />
        <KPICard
          label="Purchase Entries"
          value={String(filtered.length)}
          subtext="Matching active filters"
          icon={ShoppingCart}
          accent="slate"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PO no, supplier, commodity..."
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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Status</option>
            <option value="PAID">Paid</option>
            <option value="PARTIAL">Partial</option>
            <option value="UNPAID">Unpaid</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">PO No.</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Depot</th>
                <th className="py-2.5 px-3">Supplier</th>
                <th className="py-2.5 px-3">Commodity</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Landed Cost</th>
                <th className="py-2.5 px-3 text-right">Paid</th>
                <th className="py-2.5 px-3 text-right">Outstanding</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono text-xs font-semibold text-blue-700 whitespace-nowrap">
                    {p.poNo}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                    {formatDateIN(p.date)}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap text-slate-800">
                    {state.depots.find((d) => d.id === p.depotId)?.city}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap text-slate-800">
                    {state.suppliers.find((s) => s.id === p.supplierId)?.name}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap font-medium text-slate-900">
                    {state.commodities.find((c) => c.id === p.commodityId)?.name}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {p.quantity} {p.unit}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                    {formatINR(p.totalLandedCost)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                    {formatINR(p.amountPaid)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                      p.outstandingAmount > 0 ? 'text-rose-600' : 'text-slate-400'
                    }`}
                  >
                    {formatINR(p.outstandingAmount)}
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusLabel status={p.paymentStatus} />
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    {p.outstandingAmount > 0 && canRecord ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPayTarget(p);
                          setPayAmount(p.outstandingAmount);
                        }}
                        className="h-7 px-2.5 rounded border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Pay
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record New Purchase Modal matching video */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Record New Purchase"
        subtitle="Automatically calculates landed cost, updates depot inventory ledger, and tracks supplier payables."
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
              {error}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Purchase Date</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Depot</label>
              <select
                value={restrictedDepotId || form.depotId}
                disabled={Boolean(restrictedDepotId)}
                onChange={(e) => setForm({ ...form, depotId: e.target.value })}
                className={inputCls}
              >
                {activeDepots.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Supplier</label>
              <select
                value={form.supplierId}
                onChange={(e) =>
                  setForm({ ...form, supplierId: e.target.value })
                }
                className={inputCls}
              >
                {activeSuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Commodity</label>
              <select
                value={form.commodityId}
                onChange={(e) =>
                  setForm({ ...form, commodityId: e.target.value })
                }
                className={inputCls}
              >
                {activeCommodities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Quantity</label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                required
                value={form.quantity}
                onChange={(e) =>
                  setForm({ ...form, quantity: Number(e.target.value) || 0 })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Measurement Unit</label>
              <select
                value={form.unit}
                onChange={(e) =>
                  setForm({ ...form, unit: e.target.value as MeasurementUnit })
                }
                className={inputCls}
              >
                <option value="MT">Metric Ton (MT)</option>
                <option value="KG">Kilogram (KG)</option>
                <option value="Bags">Bags (50 KG)</option>
              </select>
            </div>

            <div>
              <label className={labelCls}>Purchase Rate (₹ / {form.unit})</label>
              <input
                type="number"
                min={1}
                required
                value={form.ratePerUnit}
                onChange={(e) =>
                  setForm({ ...form, ratePerUnit: Number(e.target.value) || 0 })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Transportation Cost (₹)</label>
              <input
                type="number"
                min={0}
                value={form.transportationCost}
                onChange={(e) =>
                  setForm({
                    ...form,
                    transportationCost: Number(e.target.value) || 0,
                  })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Loading / Unloading (₹)</label>
              <input
                type="number"
                min={0}
                value={form.loadingUnloadingCost}
                onChange={(e) =>
                  setForm({
                    ...form,
                    loadingUnloadingCost: Number(e.target.value) || 0,
                  })
                }
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Other Additional Costs (₹)</label>
              <input
                type="number"
                min={0}
                value={form.otherCosts}
                onChange={(e) =>
                  setForm({ ...form, otherCosts: Number(e.target.value) || 0 })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Amount Paid Now (₹)</label>
              <input
                type="number"
                min={0}
                value={form.amountPaid}
                onChange={(e) =>
                  setForm({ ...form, amountPaid: Number(e.target.value) || 0 })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Payment Method</label>
              <select
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentMethod: e.target.value as PaymentMethod,
                  })
                }
                className={inputCls}
              >
                <option value="RTGS">RTGS</option>
                <option value="NEFT">NEFT</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
          </div>

          {/* Live Calculated Summary Strip matching video */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div>
              <p className="text-[11px] text-slate-500 font-semibold">
                PURCHASE VALUE
              </p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatINR(purchaseValue)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-semibold">
                TOTAL LANDED COST
              </p>
              <p className="text-sm font-bold font-mono tabular-nums text-blue-700 mt-0.5">
                {formatINR(totalLandedCost)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-semibold">
                CASH OUTFLOW NOW
              </p>
              <p className="text-sm font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                {formatINR(Math.min(form.amountPaid, totalLandedCost))}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-semibold">
                SUPPLIER OUTSTANDING
              </p>
              <p className="text-sm font-bold font-mono tabular-nums text-rose-600 mt-0.5">
                {formatINR(supplierOutstanding)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Supporting Bill Ref (Optional)</label>
              <input
                value={form.invoiceRef}
                onChange={(e) =>
                  setForm({ ...form, invoiceRef: e.target.value })
                }
                className={inputCls}
                placeholder="e.g., BILL-2026-441"
              />
            </div>
            <div>
              <label className={labelCls}>Remarks</label>
              <input
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className={inputCls}
                placeholder="Lot notes, quality details..."
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className={btnOutlineCls}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Confirm &amp; Post Purchase
            </button>
          </div>
        </form>
      </Modal>

      {/* Pay Supplier Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Pay Supplier — ${payTarget?.poNo || ''}`}
        subtitle={`Remaining Payable: ${formatINR(payTarget?.outstandingAmount || 0)}`}
        size="md"
      >
        <form onSubmit={handlePaySupplier} className="space-y-4">
          <div>
            <label className={labelCls}>Payment Amount (₹)</label>
            <input
              type="number"
              required
              min={1}
              max={payTarget?.outstandingAmount || 0}
              value={payAmount}
              onChange={(e) => setPayAmount(Number(e.target.value) || 0)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Payment Method</label>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              className={inputCls}
            >
              <option value="RTGS">RTGS</option>
              <option value="NEFT">NEFT</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="UPI">UPI</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPayTarget(null)}
              className={btnOutlineCls}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Record Payment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
