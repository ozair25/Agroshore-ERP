'use client';

import React, { useState } from 'react';
import {
  Plus,
  MapPin,
  User,
  Eye,
  Pencil,
  Power,
} from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import {
  computeDepotFinancials,
  computeDepotLedger,
  computeInventory,
} from '@/lib/erp/calculations';
import {
  formatDateIN,
  formatINR,
  formatINRCompact,
  formatMT,
} from '@/lib/erp/format';
import type { Depot } from '@/lib/erp/types';
import {
  btnOutlineCls,
  btnPrimaryCls,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  StatusLabel,
} from '../ui';

export default function DepotsView() {
  const { state, addDepot, updateDepot, toggleDepotActive } = useERP();
  const [selectedDepotId, setSelectedDepotId] = useState<string | null>(null);
  const [editingDepot, setEditingDepot] = useState<Depot | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [form, setForm] = useState({
    name: '',
    location: '',
    city: '',
    state: '',
    managerName: '',
    phone: '',
    openingCashBalance: 0,
  });

  const openAdd = () => {
    setForm({
      name: '',
      location: '',
      city: '',
      state: '',
      managerName: '',
      phone: '',
      openingCashBalance: 0,
    });
    setShowAdd(true);
  };

  const openEdit = (d: Depot) => {
    setForm({
      name: d.name,
      location: d.location,
      city: d.city,
      state: d.state,
      managerName: d.managerName,
      phone: d.phone,
      openingCashBalance: d.openingCashBalance,
    });
    setEditingDepot(d);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingDepot) {
      updateDepot(editingDepot.id, form);
      setEditingDepot(null);
    } else {
      const res = addDepot({ ...form, active: true });
      if (res.ok) setShowAdd(false);
    }
  };

  const detailDepot = selectedDepotId
    ? state.depots.find((d) => d.id === selectedDepotId)
    : null;
  const detailSummary = detailDepot
    ? computeDepotFinancials(state, detailDepot.id)
    : null;
  const detailInventory = detailDepot
    ? computeInventory(state, detailDepot.id)
    : [];
  const detailLedger = detailDepot
    ? computeDepotLedger(state, detailDepot.id)
    : [];

  return (
    <div>
      <PageHeader
        title="Depot Management"
        subtitle="Manage regional depots, assigned managers, stock, cash balances, and profitability."
        actions={
          <button type="button" onClick={openAdd} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            Add Depot
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {state.depots.map((depot) => {
          const sum = computeDepotFinancials(state, depot.id);
          return (
            <div
              key={depot.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-bold text-slate-900 truncate">
                      {depot.name}
                    </h3>
                    <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                      {depot.code}
                    </p>
                  </div>
                  <StatusLabel status={depot.active ? 'ACTIVE' : 'INACTIVE'} />
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-1.5 truncate">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      {depot.location}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5 truncate">
                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Manager: {depot.managerName}</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-slate-100">
                  <div>
                    <p className="text-[11px] text-slate-500">Available Stock</p>
                    <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {formatMT(sum.availableStockMT)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Cash Balance</p>
                    <p className="text-sm font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                      {formatINRCompact(sum.availableCashBalance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Purchases</p>
                    <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {formatINRCompact(sum.purchaseValue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Net Profit</p>
                    <p
                      className={`text-sm font-bold font-mono tabular-nums mt-0.5 ${
                        sum.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {formatINRCompact(sum.netProfit)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedDepotId(depot.id)}
                  className={`${btnPrimaryCls} flex-1`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  View Details
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(depot)}
                  className={btnOutlineCls}
                  title="Edit depot"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => toggleDepotActive(depot.id)}
                  className={btnOutlineCls}
                  title={depot.active ? 'Deactivate depot' : 'Activate depot'}
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Depot Detail Modal (matching video: Funds, Cash Balance, Revenue, Net Profit, Stock Snapshot, Financial Ledger) */}
      <Modal
        open={Boolean(detailDepot && detailSummary)}
        onClose={() => setSelectedDepotId(null)}
        title={detailDepot?.name || ''}
        subtitle={`${detailDepot?.code} · ${detailDepot?.location} · Manager: ${detailDepot?.managerName}`}
        size="2xl"
      >
        {detailSummary && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Funds Allocated
                </p>
                <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {formatINR(detailSummary.fundsAllocated)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <p className="text-[11px] font-semibold uppercase text-emerald-700">
                  Cash Balance
                </p>
                <p className="text-base font-bold font-mono tabular-nums text-emerald-800 mt-1">
                  {formatINR(detailSummary.availableCashBalance)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
                <p className="text-[11px] font-semibold uppercase text-blue-700">
                  Sales Revenue
                </p>
                <p className="text-base font-bold font-mono tabular-nums text-blue-800 mt-1">
                  {formatINR(detailSummary.salesRevenue)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Net Profit
                </p>
                <p
                  className={`text-base font-bold font-mono tabular-nums mt-1 ${
                    detailSummary.netProfit >= 0
                      ? 'text-emerald-700'
                      : 'text-rose-600'
                  }`}
                >
                  {formatINR(detailSummary.netProfit)}
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Stock Snapshot
              </h4>
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-2 px-3">Commodity</th>
                      <th className="py-2 px-3 text-right">Available</th>
                      <th className="py-2 px-3 text-right">WAC / MT</th>
                      <th className="py-2 px-3 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailInventory.map((r) => (
                      <tr key={r.commodityId}>
                        <td className="py-2 px-3 font-medium text-slate-900">
                          {r.commodityName}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatMT(r.availableMT)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                          {formatINR(r.avgCostPerMT)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                          {formatINR(r.stockValue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Recent Financial Ledger
              </h4>
              <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-64">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Ref</th>
                      <th className="py-2 px-3">Description</th>
                      <th className="py-2 px-3 text-right">In (₹)</th>
                      <th className="py-2 px-3 text-right">Out (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailLedger.slice(0, 15).map((entry) => (
                      <tr key={`${entry.type}-${entry.id}`}>
                        <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                          {formatDateIN(entry.date)}
                        </td>
                        <td className="py-2 px-3 font-mono text-blue-700 whitespace-nowrap">
                          {entry.ref}
                        </td>
                        <td className="py-2 px-3 text-slate-800">
                          {entry.description}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                          {entry.cashIn > 0 ? formatINR(entry.cashIn) : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-rose-600 whitespace-nowrap">
                          {entry.cashOut > 0 ? formatINR(entry.cashOut) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Depot Modal */}
      <Modal
        open={showAdd || Boolean(editingDepot)}
        onClose={() => {
          setShowAdd(false);
          setEditingDepot(null);
        }}
        title={editingDepot ? 'Edit Depot Information' : 'Add New Depot'}
        subtitle="Depots are dynamic — adding a depot makes it immediately available across all modules."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Depot Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputCls}
                placeholder="e.g., Nagpur West Warehouse"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Address / Location</label>
              <input
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className={inputCls}
                placeholder="Industrial Area, Highway Road"
              />
            </div>
            <div>
              <label className={labelCls}>City</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>State</label>
              <input
                required
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Manager Name</label>
              <input
                required
                value={form.managerName}
                onChange={(e) =>
                  setForm({ ...form, managerName: e.target.value })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Phone Number</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputCls}
                placeholder="+91 98XXX XXXXX"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Opening Cash Balance (INR)</label>
              <input
                type="number"
                min={0}
                value={form.openingCashBalance}
                onChange={(e) =>
                  setForm({
                    ...form,
                    openingCashBalance: Number(e.target.value) || 0,
                  })
                }
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setShowAdd(false);
                setEditingDepot(null);
              }}
              className={btnOutlineCls}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              {editingDepot ? 'Save Changes' : 'Create Depot'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
