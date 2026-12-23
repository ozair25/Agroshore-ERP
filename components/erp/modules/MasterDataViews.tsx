'use client';

import React, { useState } from 'react';
import { Plus, Pencil, Power, Eye, Search } from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import { formatDateIN, formatINR } from '@/lib/erp/format';
import type { Commodity, MeasurementUnit, Supplier } from '@/lib/erp/types';
import {
  btnOutlineCls,
  btnPrimaryCls,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  StatusLabel,
} from '../ui';

export function CommoditiesView() {
  const { state, addCommodity, updateCommodity, toggleCommodityActive } = useERP();
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Commodity | null>(null);
  const [form, setForm] = useState({
    name: '',
    category: 'Grains',
    defaultUnit: 'MT' as MeasurementUnit,
    hsnCode: '',
    gstRate: 5,
    reorderLevelMT: 10,
    description: '',
  });

  const filtered = state.commodities.filter((c) =>
    `${c.name} ${c.category} ${c.code}`.toLowerCase().includes(search.toLowerCase())
  );

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: '',
      category: 'Grains',
      defaultUnit: 'MT',
      hsnCode: '',
      gstRate: 5,
      reorderLevelMT: 10,
      description: '',
    });
    setShowModal(true);
  };

  const openEdit = (c: Commodity) => {
    setEditing(c);
    setForm({
      name: c.name,
      category: c.category,
      defaultUnit: c.defaultUnit,
      hsnCode: c.hsnCode,
      gstRate: c.gstRate,
      reorderLevelMT: c.reorderLevelMT,
      description: c.description || '',
    });
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      updateCommodity(editing.id, form);
    } else {
      addCommodity({ ...form, active: true });
    }
    setShowModal(false);
  };

  return (
    <div>
      <PageHeader
        title="Commodity Management"
        subtitle="Configure tradable products dynamically — supports grains, oilseeds, spices, fertilizers, or any custom category."
        actions={
          <button type="button" onClick={openAdd} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            Add Commodity
          </button>
        }
      />

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search commodities or categories..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <span className="text-xs text-slate-500 ml-auto">
            {filtered.length} commodities
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Code</th>
                <th className="py-2.5 px-4">Commodity Name</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-3">Unit</th>
                <th className="py-2.5 px-3">HSN</th>
                <th className="py-2.5 px-3 text-right">GST %</th>
                <th className="py-2.5 px-3 text-right">Reorder (MT)</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-500">
                    {c.code}
                  </td>
                  <td className="py-2.5 px-4">
                    <p className="font-semibold text-slate-900">{c.name}</p>
                    {c.description && (
                      <p className="text-[11px] text-slate-500">{c.description}</p>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{c.category}</td>
                  <td className="py-2.5 px-3 font-mono text-xs">{c.defaultUnit}</td>
                  <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                    {c.hsnCode || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {c.gstRate}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {c.reorderLevelMT}
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusLabel status={c.active ? 'ACTIVE' : 'INACTIVE'} />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        title="Edit commodity"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCommodityActive(c.id)}
                        className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        title={c.active ? 'Deactivate' : 'Activate'}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editing ? 'Edit Commodity' : 'Add New Commodity'}
        subtitle="New commodities immediately appear in Purchase, Inventory, and Sales Order dropdowns."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Commodity Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputCls}
                placeholder="e.g., Groundnut, Turmeric, Urea"
              />
            </div>
            <div>
              <label className={labelCls}>Category</label>
              <input
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={inputCls}
                placeholder="e.g., Spices, Oilseeds, Agri-Inputs"
              />
            </div>
            <div>
              <label className={labelCls}>Default Unit</label>
              <select
                value={form.defaultUnit}
                onChange={(e) =>
                  setForm({
                    ...form,
                    defaultUnit: e.target.value as MeasurementUnit,
                  })
                }
                className={inputCls}
              >
                <option value="MT">Metric Ton (MT)</option>
                <option value="KG">Kilogram (KG)</option>
                <option value="Bags">Bags (50 KG)</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>HSN Code</label>
              <input
                value={form.hsnCode}
                onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
                className={inputCls}
                placeholder="e.g., 1001"
              />
            </div>
            <div>
              <label className={labelCls}>GST Rate (%)</label>
              <input
                type="number"
                min={0}
                max={28}
                value={form.gstRate}
                onChange={(e) =>
                  setForm({ ...form, gstRate: Number(e.target.value) || 0 })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Reorder Level (MT)</label>
              <input
                type="number"
                min={0}
                value={form.reorderLevelMT}
                onChange={(e) =>
                  setForm({
                    ...form,
                    reorderLevelMT: Number(e.target.value) || 0,
                  })
                }
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Description</label>
              <input
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className={inputCls}
                placeholder="Grade, moisture specs, packaging notes..."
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
              {editing ? 'Save Changes' : 'Add Commodity'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function SuppliersView() {
  const { state, addSupplier, updateSupplier } = useERP();
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [historySupplierId, setHistorySupplierId] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    gstNumber: '',
  });

  const filtered = state.suppliers.filter((s) =>
    `${s.name} ${s.contactPerson} ${s.phone} ${s.code}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      address: '',
      gstNumber: '',
    });
    setShowModal(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    setForm({
      name: s.name,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      address: s.address,
      gstNumber: s.gstNumber || '',
    });
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      updateSupplier(editing.id, form);
    } else {
      addSupplier({ ...form, active: true });
    }
    setShowModal(false);
  };

  const historySupplier = historySupplierId
    ? state.suppliers.find((s) => s.id === historySupplierId)
    : null;
  const historyPurchases = historySupplierId
    ? state.purchases.filter((p) => p.supplierId === historySupplierId)
    : [];

  return (
    <div>
      <PageHeader
        title="Supplier Management"
        subtitle="Maintain supplier directory, purchase history, paid amounts, and outstanding payables."
        actions={
          <button type="button" onClick={openAdd} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            Add Supplier
          </button>
        }
      />

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search supplier name, contact, phone..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <span className="text-xs text-slate-500 ml-auto">
            {filtered.length} suppliers
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Code</th>
                <th className="py-2.5 px-4">Supplier Name</th>
                <th className="py-2.5 px-4">Contact</th>
                <th className="py-2.5 px-3 text-right">Purchases</th>
                <th className="py-2.5 px-3 text-right">Total Value</th>
                <th className="py-2.5 px-3 text-right">Paid</th>
                <th className="py-2.5 px-3 text-right">Outstanding</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filtered.map((s) => {
                const purs = state.purchases.filter((p) => p.supplierId === s.id);
                const total = purs.reduce((acc, p) => acc + p.totalLandedCost, 0);
                const paid = purs.reduce((acc, p) => acc + p.amountPaid, 0);
                const out = purs.reduce((acc, p) => acc + p.outstandingAmount, 0);
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500">
                      {s.code}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-slate-900">{s.name}</p>
                      <p className="text-[11px] text-slate-500">{s.address}</p>
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="text-slate-800">{s.contactPerson}</p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {s.phone}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {purs.length}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                      {formatINR(total)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                      {formatINR(paid)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                        out > 0 ? 'text-rose-600' : 'text-slate-400'
                      }`}
                    >
                      {formatINR(out)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setHistorySupplierId(s.id)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="View purchase history"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="Edit supplier"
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

      {/* Add/Edit Modal */}
      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editing ? 'Edit Supplier' : 'Add New Supplier'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Supplier Name</label>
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
              <label className={labelCls}>Phone</label>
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
            <div>
              <label className={labelCls}>GST Number</label>
              <input
                value={form.gstNumber}
                onChange={(e) =>
                  setForm({ ...form, gstNumber: e.target.value })
                }
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Address</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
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
              {editing ? 'Save Changes' : 'Add Supplier'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Supplier History Modal */}
      <Modal
        open={Boolean(historySupplier)}
        onClose={() => setHistorySupplierId(null)}
        title={historySupplier?.name || ''}
        subtitle={`Supplier Purchase History · GST: ${historySupplier?.gstNumber || 'N/A'}`}
        size="xl"
      >
        {historyPurchases.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            No purchase records found for this supplier.
          </p>
        ) : (
          <div className="border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 px-3">PO No.</th>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Depot</th>
                  <th className="py-2 px-3">Commodity</th>
                  <th className="py-2 px-3 text-right">Landed Cost</th>
                  <th className="py-2 px-3 text-right">Outstanding</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyPurchases.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 px-3 font-mono text-blue-700">
                      {p.poNo}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {formatDateIN(p.date)}
                    </td>
                    <td className="py-2 px-3">
                      {state.depots.find((d) => d.id === p.depotId)?.city}
                    </td>
                    <td className="py-2 px-3">
                      {state.commodities.find((c) => c.id === p.commodityId)?.name}{' '}
                      ({p.quantity} {p.unit})
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      {formatINR(p.totalLandedCost)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-rose-600 font-semibold">
                      {formatINR(p.outstandingAmount)}
                    </td>
                    <td className="py-2 px-3">
                      <StatusLabel status={p.paymentStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
