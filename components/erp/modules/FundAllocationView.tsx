'use client';

import React, { useState } from 'react';
import { Plus, FileSpreadsheet } from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import { computeDepotFinancials } from '@/lib/erp/calculations';
import {
  formatDateIN,
  formatINR,
  formatINRCompact,
  getTodayISO,
} from '@/lib/erp/format';
import type { PaymentMethod } from '@/lib/erp/types';
import { exportRowsToExcel } from '@/lib/erp/export-utils';
import {
  btnOutlineCls,
  btnPrimaryCls,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  StatusLabel,
} from '../ui';

export default function FundAllocationView() {
  const { state, allocateFunds } = useERP();
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    date: getTodayISO(),
    depotId: state.depots[0]?.id || '',
    amount: 500000,
    method: 'RTGS' as PaymentMethod,
    transactionRef: '',
    remarks: '',
  });

  const totalAllocated = state.fundAllocations.reduce(
    (s, f) => s + f.amount,
    0
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = allocateFunds(form);
    if (!res.ok) {
      setError(res.error || 'Failed to allocate funds');
      return;
    }
    setShowAdd(false);
    setForm((prev) => ({
      ...prev,
      amount: 500000,
      transactionRef: '',
      remarks: '',
    }));
  };

  const handleExport = () => {
    exportRowsToExcel(
      'agroshore_fund_allocations',
      'Fund Allocations',
      state.fundAllocations.map((f) => ({
        'Ref No': f.refNo,
        Date: f.date,
        Depot: state.depots.find((d) => d.id === f.depotId)?.name || '',
        Method: f.method,
        'UTR / Reference': f.transactionRef,
        'Amount (INR)': f.amount,
        Remarks: f.remarks,
        Status: f.status,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fund Allocation"
        subtitle="Allocate working capital from head office to regional depots and track remaining cash balances."
        actions={
          <>
            <button type="button" onClick={handleExport} className={btnOutlineCls}>
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
            <button
              type="button"
              onClick={() => {
                setError('');
                setShowAdd(true);
              }}
              className={btnPrimaryCls}
            >
              <Plus className="w-4 h-4" />
              Allocate Funds
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {state.depots.map((d) => {
          const sum = computeDepotFinancials(state, d.id);
          return (
            <div
              key={d.id}
              className="bg-white border border-slate-200 rounded-lg p-3.5"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 truncate">
                {d.name}
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {formatINRCompact(sum.availableCashBalance)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                Alloc: {formatINRCompact(sum.fundsAllocated)}
              </p>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Fund Allocation History
          </h3>
          <span className="text-xs font-mono tabular-nums font-semibold text-slate-700">
            Total Allocated: {formatINR(totalAllocated)}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Ref No.</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Depot</th>
                <th className="py-2.5 px-3">Method</th>
                <th className="py-2.5 px-3">UTR / Reference</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3">Remarks</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {state.fundAllocations.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono text-xs font-semibold text-blue-700 whitespace-nowrap">
                    {f.refNo}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                    {formatDateIN(f.date)}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                    {state.depots.find((d) => d.id === f.depotId)?.name}
                  </td>
                  <td className="py-2.5 px-3 text-xs font-semibold text-slate-700 whitespace-nowrap">
                    {f.method}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                    {f.transactionRef}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                    {formatINR(f.amount)}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600">
                    {f.remarks || '—'}
                  </td>
                  <td className="py-2.5 px-4">
                    <StatusLabel status={f.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Allocate Funds to Depot"
        subtitle="Immediately updates the selected depot's available cash balance and financial ledger."
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
              {error}
            </p>
          )}
          <div>
            <label className={labelCls}>Allocation Date</label>
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Target Depot</label>
            <select
              value={form.depotId}
              onChange={(e) => setForm({ ...form, depotId: e.target.value })}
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
            <label className={labelCls}>Amount (₹)</label>
            <input
              type="number"
              required
              min={1}
              value={form.amount}
              onChange={(e) =>
                setForm({ ...form, amount: Number(e.target.value) || 0 })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Payment Method</label>
            <select
              value={form.method}
              onChange={(e) =>
                setForm({ ...form, method: e.target.value as PaymentMethod })
              }
              className={inputCls}
            >
              <option value="RTGS">RTGS</option>
              <option value="NEFT">NEFT</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="UPI">UPI</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Transaction ID / UTR Reference</label>
            <input
              value={form.transactionRef}
              onChange={(e) =>
                setForm({ ...form, transactionRef: e.target.value })
              }
              className={inputCls}
              placeholder="e.g., UTR-FND-2026-0099"
            />
          </div>
          <div>
            <label className={labelCls}>Remarks</label>
            <input
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              className={inputCls}
              placeholder="Procurement advance, working capital..."
            />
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
              Confirm Allocation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
