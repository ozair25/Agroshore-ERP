'use client';

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Coins,
  CheckCircle2,
  Clock,
  Truck,
  Download,
  CreditCard,
} from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import { canManageTransportation, canRecordExpense } from '@/lib/erp/permissions';
import { formatDateIN, formatINR, formatMT, getTodayISO } from '@/lib/erp/format';
import { exportRowsToExcel } from '@/lib/erp/export-utils';
import type {
  Expense,
  ExpenseCategory,
  ExpenseDepartment,
  PaymentMethod,
  TransportationTrip,
} from '@/lib/erp/types';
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

const CATEGORIES: ExpenseCategory[] = [
  'Transportation',
  'Loading/Unloading',
  'Fuel',
  'Food',
  'Salaries',
  'Rent',
  'Administrative',
  'Travel',
  'Miscellaneous',
];

const PAYMENT_METHODS: PaymentMethod[] = ['RTGS', 'NEFT', 'Bank Transfer', 'UPI', 'Cash'];

export function ExpensesView({
  restrictedDepotId,
  defaultDepartment,
}: {
  restrictedDepotId?: string;
  defaultDepartment?: ExpenseDepartment;
}) {
  const { state, currentUser, recordExpense, payExpense } = useERP();
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<string>(
    restrictedDepotId ? 'DEPOT' : defaultDepartment || 'ALL'
  );
  const [showAdd, setShowAdd] = useState(false);
  const [settleExp, setSettleExp] = useState<Expense | null>(null);
  const [settleAmt, setSettleAmt] = useState(0);
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('Bank Transfer');
  const [error, setError] = useState('');

  const canAdd = canRecordExpense(
    currentUser,
    restrictedDepotId ? 'DEPOT' : defaultDepartment,
    restrictedDepotId
  );

  const [form, setForm] = useState({
    date: getTodayISO(),
    department: (restrictedDepotId ? 'DEPOT' : defaultDepartment || 'ADMIN') as ExpenseDepartment,
    depotId: restrictedDepotId || state.depots[0]?.id || '',
    category: (restrictedDepotId ? 'Loading/Unloading' : 'Administrative') as ExpenseCategory,
    description: '',
    amount: 0,
    amountPaid: 0,
    paymentMethod: 'Bank Transfer' as PaymentMethod,
    receiptRef: '',
    remarks: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.expenses.filter((e) => {
      if (restrictedDepotId && e.depotId !== restrictedDepotId) return false;
      if (!restrictedDepotId && deptFilter !== 'ALL' && e.department !== deptFilter) return false;
      if (!q) return true;
      return (
        e.expNo.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        (e.receiptRef || '').toLowerCase().includes(q)
      );
    });
  }, [state.expenses, restrictedDepotId, deptFilter, search]);

  const totals = useMemo(() => {
    const recorded = filtered.reduce((s, e) => s + e.amount, 0);
    const paid = filtered.reduce((s, e) => s + e.amountPaid, 0);
    const unpaid = filtered.reduce((s, e) => s + e.outstandingAmount, 0);
    return { recorded, paid, unpaid };
  }, [filtered]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordExpense({
      ...form,
      depotId: form.department === 'DEPOT' ? restrictedDepotId || form.depotId : null,
      amount: Number(form.amount),
      amountPaid: Number(form.amountPaid),
    });
    if (!res.ok) {
      setError(res.error || 'Could not record expense.');
      return;
    }
    setShowAdd(false);
    setForm((f) => ({ ...f, description: '', amount: 0, amountPaid: 0, receiptRef: '', remarks: '' }));
  };

  const handleSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleExp) return;
    const res = payExpense(settleExp.id, Number(settleAmt), settleMethod);
    if (res.ok) setSettleExp(null);
  };

  const handleExport = () => {
    exportRowsToExcel(
      `agroshore-expenses-${getTodayISO()}`,
      'Expenses',
      filtered.map((e) => ({
        'Expense No': e.expNo,
        Date: e.date,
        Department: e.department,
        Depot: e.depotId ? state.depots.find((d) => d.id === e.depotId)?.name || '' : 'Central',
        Category: e.category,
        Description: e.description,
        'Recorded Amount': e.amount,
        'Paid Amount': e.amountPaid,
        'Unpaid Liability': e.outstandingAmount,
        Status: e.paymentStatus,
        Method: e.paymentMethod,
        Receipt: e.receiptRef || '',
      }))
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expense Management"
        subtitle="Track operational, administrative, and sales expenses separately from actual cash paid."
        actions={
          <>
            <button type="button" className={btnOutlineCls} onClick={handleExport}>
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </button>
            {canAdd && (
              <button
                type="button"
                className={btnPrimaryCls}
                onClick={() => {
                  setError('');
                  setShowAdd(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Expense
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <KPICard
          label="Total Recorded Expenses"
          value={formatINR(totals.recorded)}
          subtext={`${filtered.length} expense vouchers`}
          icon={Coins}
          accent="blue"
        />
        <KPICard
          label="Actually Paid (Cash Out)"
          value={formatINR(totals.paid)}
          subtext="Deducted from cash balance"
          icon={CheckCircle2}
          accent="emerald"
        />
        <KPICard
          label="Unpaid Liabilities"
          value={formatINR(totals.unpaid)}
          subtext="Accrued, pending settlement"
          icon={Clock}
          accent="rose"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search voucher, category, description..."
              className={`${inputCls} pl-8`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {!restrictedDepotId && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {['ALL', 'ADMIN', 'DEPOT', 'SALES'].map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setDeptFilter(dept)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    deptFilter === dept
                      ? 'bg-[#0F1A2E] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {dept}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="text-left py-2.5 px-3 font-semibold">Voucher #</th>
                <th className="text-left py-2.5 px-3 font-semibold">Date</th>
                <th className="text-left py-2.5 px-3 font-semibold">Dept / Depot</th>
                <th className="text-left py-2.5 px-3 font-semibold">Category</th>
                <th className="text-left py-2.5 px-3 font-semibold">Description</th>
                <th className="text-right py-2.5 px-3 font-semibold">Recorded</th>
                <th className="text-right py-2.5 px-3 font-semibold">Paid</th>
                <th className="text-right py-2.5 px-3 font-semibold">Unpaid</th>
                <th className="text-left py-2.5 px-3 font-semibold">Status</th>
                <th className="text-right py-2.5 px-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    No expense entries found.
                  </td>
                </tr>
              ) : (
                filtered.map((exp) => {
                  const depot = exp.depotId
                    ? state.depots.find((d) => d.id === exp.depotId)?.name
                    : null;
                  return (
                    <tr key={exp.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                        {exp.expNo}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {formatDateIN(exp.date)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-800">{exp.department}</span>
                        {depot && (
                          <span className="block text-[11px] text-slate-400">{depot}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{exp.category}</td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-[240px] truncate">
                        {exp.description}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatINR(exp.amount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-700 tabular-nums">
                        {formatINR(exp.amountPaid)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-rose-700 tabular-nums">
                        {formatINR(exp.outstandingAmount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusLabel status={exp.paymentStatus} />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {exp.outstandingAmount > 0 && canAdd ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSettleExp(exp);
                              setSettleAmt(exp.outstandingAmount);
                              setSettleMethod(exp.paymentMethod);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700 cursor-pointer"
                          >
                            <CreditCard className="w-3 h-3" />
                            Pay
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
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
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Add Expense Voucher"
        subtitle="Unpaid expenses are tracked as liabilities and do not reduce available cash until settled."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Date</label>
              <input
                type="date"
                className={inputCls}
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Department</label>
              <select
                className={inputCls}
                disabled={Boolean(restrictedDepotId)}
                value={form.department}
                onChange={(e) =>
                  setForm((f) => ({ ...f, department: e.target.value as ExpenseDepartment }))
                }
              >
                <option value="ADMIN">ADMIN</option>
                <option value="DEPOT">DEPOT</option>
                <option value="SALES">SALES</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Category</label>
              <select
                className={inputCls}
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value as ExpenseCategory }))
                }
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {form.department === 'DEPOT' && !restrictedDepotId && (
            <div>
              <label className={labelCls}>Depot</label>
              <select
                className={inputCls}
                value={form.depotId}
                onChange={(e) => setForm((f) => ({ ...f, depotId: e.target.value }))}
              >
                {state.depots.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.city})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className={labelCls}>Description</label>
            <input
              type="text"
              className={inputCls}
              placeholder="e.g. Monthly depot labour & weighing charges"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Total Expense (₹)</label>
              <input
                type="number"
                min={1}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.amount || ''}
                onChange={(e) => setForm((f) => ({ ...f, amount: Number(e.target.value) }))}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Amount Paid Now (₹)</label>
              <input
                type="number"
                min={0}
                max={form.amount || undefined}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.amountPaid}
                onChange={(e) => setForm((f) => ({ ...f, amountPaid: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className={labelCls}>Payment Method</label>
              <select
                className={inputCls}
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm((f) => ({ ...f, paymentMethod: e.target.value as PaymentMethod }))
                }
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Receipt / Bill Ref</label>
              <input
                type="text"
                className={inputCls}
                placeholder="Optional bill number"
                value={form.receiptRef}
                onChange={(e) => setForm((f) => ({ ...f, receiptRef: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelCls}>Remarks</label>
              <input
                type="text"
                className={inputCls}
                placeholder="Notes"
                value={form.remarks}
                onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" className={btnOutlineCls} onClick={() => setShowAdd(false)}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Save Expense
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(settleExp)}
        onClose={() => setSettleExp(null)}
        title={`Pay Pending Expense — ${settleExp?.expNo || ''}`}
        subtitle={`Remaining liability: ${formatINR(settleExp?.outstandingAmount || 0)}`}
        size="md"
      >
        <form onSubmit={handleSettle} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Payment Amount (₹)</label>
              <input
                type="number"
                min={1}
                max={settleExp?.outstandingAmount || undefined}
                className={`${inputCls} font-mono tabular-nums`}
                value={settleAmt}
                onChange={(e) => setSettleAmt(Number(e.target.value))}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Method</label>
              <select
                className={inputCls}
                value={settleMethod}
                onChange={(e) => setSettleMethod(e.target.value as PaymentMethod)}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" className={btnOutlineCls} onClick={() => setSettleExp(null)}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Confirm Settlement
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function TransportationView({
  restrictedDepotId,
}: {
  restrictedDepotId?: string;
}) {
  const { state, currentUser, addTransportTrip, payTransport } = useERP();
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [settleTrip, setSettleTrip] = useState<TransportationTrip | null>(null);
  const [settleAmt, setSettleAmt] = useState(0);
  const [error, setError] = useState('');

  const canAdd = canManageTransportation(currentUser, restrictedDepotId);

  const [form, setForm] = useState({
    loadingDate: getTodayISO(),
    transporterName: '',
    sourceDepotId: restrictedDepotId || state.depots[0]?.id || '',
    vehicleNumber: '',
    destination: '',
    commodityId: state.commodities[0]?.id || '',
    loadingWeightMT: 10,
    transportationCharges: 0,
    loadingCharges: 0,
    advancePaid: 0,
    remarks: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.transportations.filter((t) => {
      if (restrictedDepotId && t.sourceDepotId !== restrictedDepotId) return false;
      if (!q) return true;
      return (
        t.tripNo.toLowerCase().includes(q) ||
        t.transporterName.toLowerCase().includes(q) ||
        t.vehicleNumber.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q)
      );
    });
  }, [state.transportations, restrictedDepotId, search]);

  const transporterSummary = useMemo(() => {
    const map = new Map<
      string,
      { name: string; trips: number; total: number; paid: number; remaining: number }
    >();
    for (const t of filtered) {
      const curr = map.get(t.transporterName) || {
        name: t.transporterName,
        trips: 0,
        total: 0,
        paid: 0,
        remaining: 0,
      };
      curr.trips += 1;
      curr.total += t.totalCharges;
      curr.paid += t.advancePaid;
      curr.remaining += t.remainingPayable;
      map.set(t.transporterName, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filtered]);

  const totalCharges = filtered.reduce((s, t) => s + t.totalCharges, 0);
  const totalPaid = filtered.reduce((s, t) => s + t.advancePaid, 0);
  const totalPayable = filtered.reduce((s, t) => s + t.remainingPayable, 0);

  const formTotal = Number(form.transportationCharges) + Number(form.loadingCharges);
  const formRemaining = Math.max(0, formTotal - Number(form.advancePaid));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addTransportTrip({
      ...form,
      sourceDepotId: restrictedDepotId || form.sourceDepotId,
      loadingWeightMT: Number(form.loadingWeightMT),
      transportationCharges: Number(form.transportationCharges),
      loadingCharges: Number(form.loadingCharges),
      advancePaid: Number(form.advancePaid),
    });
    if (!res.ok) {
      setError(res.error || 'Could not save trip.');
      return;
    }
    setShowAdd(false);
    setForm((f) => ({
      ...f,
      transporterName: '',
      vehicleNumber: '',
      destination: '',
      transportationCharges: 0,
      loadingCharges: 0,
      advancePaid: 0,
      remarks: '',
    }));
  };

  const handleSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTrip) return;
    const res = payTransport(settleTrip.id, Number(settleAmt));
    if (res.ok) setSettleTrip(null);
  };

  const handleExport = () => {
    exportRowsToExcel(
      `agroshore-transportation-${getTodayISO()}`,
      'Transportation',
      filtered.map((t) => ({
        'Trip No': t.tripNo,
        Date: t.loadingDate,
        Transporter: t.transporterName,
        'Vehicle No': t.vehicleNumber,
        'Source Depot': state.depots.find((d) => d.id === t.sourceDepotId)?.name || '',
        Destination: t.destination,
        Commodity: state.commodities.find((c) => c.id === t.commodityId)?.name || '',
        'Weight (MT)': t.loadingWeightMT,
        'Freight Charges': t.transportationCharges,
        'Loading Charges': t.loadingCharges,
        'Total Charges': t.totalCharges,
        'Advance Paid': t.advancePaid,
        'Remaining Payable': t.remainingPayable,
        Status: t.paymentStatus,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transportation Management"
        subtitle="Track freight trips, vehicle dispatch weights, loading charges, advances, and remaining transporter payables."
        actions={
          <>
            <button type="button" className={btnOutlineCls} onClick={handleExport}>
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </button>
            {canAdd && (
              <button
                type="button"
                className={btnPrimaryCls}
                onClick={() => {
                  setError('');
                  setShowAdd(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Trip
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <KPICard
          label="Total Freight Value"
          value={formatINR(totalCharges)}
          subtext={`${filtered.length} recorded trips`}
          icon={Truck}
          accent="blue"
        />
        <KPICard
          label="Advances / Paid"
          value={formatINR(totalPaid)}
          subtext="Actual cash paid to transporters"
          icon={CheckCircle2}
          accent="emerald"
        />
        <KPICard
          label="Remaining Payable"
          value={formatINR(totalPayable)}
          subtext="Pending freight settlement"
          icon={Clock}
          accent="rose"
        />
      </div>

      {transporterSummary.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {transporterSummary.slice(0, 4).map((tr) => (
            <div
              key={tr.name}
              className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900 truncate">{tr.name}</p>
                <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                  {tr.trips} trips
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px] pt-1 border-t border-slate-100">
                <div>
                  <p className="text-slate-400">Total</p>
                  <p className="font-mono font-semibold text-slate-800 tabular-nums">
                    {formatINR(tr.total)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Paid</p>
                  <p className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatINR(tr.paid)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Due</p>
                  <p className="font-mono font-semibold text-rose-700 tabular-nums">
                    {formatINR(tr.remaining)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-3.5 border-b border-slate-200">
          <div className="relative w-full sm:w-80">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search trip #, transporter, vehicle, destination..."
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
                <th className="text-left py-2.5 px-3 font-semibold">Trip #</th>
                <th className="text-left py-2.5 px-3 font-semibold">Date</th>
                <th className="text-left py-2.5 px-3 font-semibold">Transporter / Vehicle</th>
                <th className="text-left py-2.5 px-3 font-semibold">Route</th>
                <th className="text-left py-2.5 px-3 font-semibold">Commodity</th>
                <th className="text-right py-2.5 px-3 font-semibold">Total</th>
                <th className="text-right py-2.5 px-3 font-semibold">Paid</th>
                <th className="text-right py-2.5 px-3 font-semibold">Payable</th>
                <th className="text-left py-2.5 px-3 font-semibold">Status</th>
                <th className="text-right py-2.5 px-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((t) => {
                const depot = state.depots.find((d) => d.id === t.sourceDepotId);
                const com = state.commodities.find((c) => c.id === t.commodityId);
                return (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                      {t.tripNo}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                      {formatDateIN(t.loadingDate)}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{t.transporterName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{t.vehicleNumber}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {depot?.city || '—'} → {t.destination}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {com?.name || '—'}
                      <span className="block text-[11px] font-mono text-slate-400">
                        {formatMT(t.loadingWeightMT)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(t.totalCharges)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-emerald-700 tabular-nums">
                      {formatINR(t.advancePaid)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-rose-700 tabular-nums">
                      {formatINR(t.remainingPayable)}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusLabel status={t.paymentStatus} />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {t.remainingPayable > 0 && canAdd ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSettleTrip(t);
                            setSettleAmt(t.remainingPayable);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700 cursor-pointer"
                        >
                          <CreditCard className="w-3 h-3" />
                          Settle
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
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
        title="Add Transportation Trip"
        subtitle="Total charges and remaining payable calculate automatically."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Loading Date</label>
              <input
                type="date"
                className={inputCls}
                value={form.loadingDate}
                onChange={(e) => setForm((f) => ({ ...f, loadingDate: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Transporter Name</label>
              <input
                type="text"
                className={inputCls}
                placeholder="e.g. Sharma Roadlines"
                value={form.transporterName}
                onChange={(e) => setForm((f) => ({ ...f, transporterName: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Vehicle Number</label>
              <input
                type="text"
                className={`${inputCls} font-mono uppercase`}
                placeholder="MP09HG4421"
                value={form.vehicleNumber}
                onChange={(e) => setForm((f) => ({ ...f, vehicleNumber: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Source Depot</label>
              <select
                className={inputCls}
                disabled={Boolean(restrictedDepotId)}
                value={form.sourceDepotId}
                onChange={(e) => setForm((f) => ({ ...f, sourceDepotId: e.target.value }))}
              >
                {state.depots.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Destination</label>
              <input
                type="text"
                className={inputCls}
                placeholder="City / Buyer address"
                value={form.destination}
                onChange={(e) => setForm((f) => ({ ...f, destination: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Commodity</label>
              <select
                className={inputCls}
                value={form.commodityId}
                onChange={(e) => setForm((f) => ({ ...f, commodityId: e.target.value }))}
              >
                {state.commodities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>Weight (MT)</label>
              <input
                type="number"
                step="any"
                min={0.1}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.loadingWeightMT}
                onChange={(e) => setForm((f) => ({ ...f, loadingWeightMT: Number(e.target.value) }))}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Freight (₹)</label>
              <input
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.transportationCharges || ''}
                onChange={(e) =>
                  setForm((f) => ({ ...f, transportationCharges: Number(e.target.value) }))
                }
                required
              />
            </div>
            <div>
              <label className={labelCls}>Loading (₹)</label>
              <input
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.loadingCharges}
                onChange={(e) =>
                  setForm((f) => ({ ...f, loadingCharges: Number(e.target.value) }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>Advance Paid (₹)</label>
              <input
                type="number"
                min={0}
                max={formTotal || undefined}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.advancePaid}
                onChange={(e) => setForm((f) => ({ ...f, advancePaid: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Trip Charges</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {formatINR(formTotal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Remaining Payable</span>
              <span className="font-mono font-bold text-rose-700 tabular-nums">
                {formatINR(formRemaining)}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" className={btnOutlineCls} onClick={() => setShowAdd(false)}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Save Trip
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(settleTrip)}
        onClose={() => setSettleTrip(null)}
        title={`Settle Transporter Payable — ${settleTrip?.tripNo || ''}`}
        subtitle={`${settleTrip?.transporterName || ''} · Remaining: ${formatINR(settleTrip?.remainingPayable || 0)}`}
        size="md"
      >
        <form onSubmit={handleSettle} className="space-y-4">
          <div>
            <label className={labelCls}>Settlement Amount (₹)</label>
            <input
              type="number"
              min={1}
              max={settleTrip?.remainingPayable || undefined}
              className={`${inputCls} font-mono tabular-nums`}
              value={settleAmt}
              onChange={(e) => setSettleAmt(Number(e.target.value))}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" className={btnOutlineCls} onClick={() => setSettleTrip(null)}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Post Payment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
