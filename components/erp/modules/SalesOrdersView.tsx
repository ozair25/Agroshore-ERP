'use client';

import React, { useMemo, useState } from 'react';
import { Plus, Search, Truck, CheckCircle2 } from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import { canCreateSalesOrder, canDispatchOrder } from '@/lib/erp/permissions';
import { getAvailableStockMT } from '@/lib/erp/calculations';
import { formatDateIN, formatINR, formatMT, getTodayISO } from '@/lib/erp/format';
import type { MeasurementUnit, OrderStatus, SalesOrder } from '@/lib/erp/types';
import {
  btnBlueCls,
  btnOutlineCls,
  btnPrimaryCls,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  StatusLabel,
} from '../ui';

export function SalesOrdersView() {
  const { state, currentUser, createSalesOrder, updateOrderStatus, generateInvoice } =
    useERP();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState('');

  const activeDepots = state.depots.filter((d) => d.active);
  const activeCommodities = state.commodities.filter((c) => c.active);

  const [form, setForm] = useState({
    date: getTodayISO(),
    customerId: state.customers[0]?.id || '',
    commodityId: activeCommodities[0]?.id || '',
    depotId: activeDepots[0]?.id || '',
    quantity: 5,
    unit: 'MT' as MeasurementUnit,
    sellingRate: 30000,
    expectedPaymentDate: getTodayISO(),
    status: 'DRAFT' as OrderStatus,
    remarks: '',
  });

  const canCreate = canCreateSalesOrder(currentUser);

  const filtered = useMemo(() => {
    return state.salesOrders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (search.trim()) {
        const cust = state.customers.find((c) => c.id === o.customerId)?.name || '';
        const com = state.commodities.find((c) => c.id === o.commodityId)?.name || '';
        if (!`${o.orderNo} ${cust} ${com}`.toLowerCase().includes(search.toLowerCase())) {
          return false;
        }
      }
      return true;
    });
  }, [state, statusFilter, search]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = createSalesOrder(form);
    if (!res.ok) {
      setError(res.error || 'Could not create order');
      return;
    }
    setShowAdd(false);
  };

  const handleQuickInvoice = (o: SalesOrder) => {
    const com = state.commodities.find((c) => c.id === o.commodityId);
    generateInvoice({
      salesOrderId: o.id,
      date: getTodayISO(),
      dueDate: o.expectedPaymentDate,
      gstRate: com?.gstRate ?? 5,
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sales Orders"
        subtitle="Workflow: Draft → Pending → Confirmed → Dispatched → Completed. Stock is deducted strictly on confirmed dispatch."
        actions={
          canCreate && (
            <button
              type="button"
              onClick={() => {
                setError('');
                setShowAdd(true);
              }}
              className={btnPrimaryCls}
            >
              <Plus className="w-4 h-4" />
              New Sales Order
            </button>
          )
        }
      />

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order no, customer, commodity..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="DISPATCHED">Dispatched</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Order No.</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Commodity</th>
                <th className="py-2.5 px-3">Supply Depot</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Rate</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filtered.map((o) => {
                const hasInvoice = state.invoices.some(
                  (i) => i.salesOrderId === o.id
                );
                return (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-blue-700 whitespace-nowrap">
                      {o.orderNo}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                      {formatDateIN(o.date)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                      {state.customers.find((c) => c.id === o.customerId)?.name}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-800">
                      {state.commodities.find((c) => c.id === o.commodityId)?.name}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                      {state.depots.find((d) => d.id === o.depotId)?.name}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {o.quantity} {o.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatINR(o.sellingRate)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                      {formatINR(o.totalValue)}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusLabel status={o.status} />
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {(o.status === 'DRAFT' || o.status === 'PENDING') && (
                          <button
                            type="button"
                            onClick={() => updateOrderStatus(o.id, 'CONFIRMED')}
                            className="h-7 px-2.5 rounded bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                          >
                            Confirm
                          </button>
                        )}
                        {o.status === 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => updateOrderStatus(o.id, 'CANCELLED')}
                            className="h-7 px-2 rounded border border-slate-200 text-xs text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                        {(o.status === 'DISPATCHED' || o.status === 'COMPLETED') &&
                          !hasInvoice && (
                            <button
                              type="button"
                              onClick={() => handleQuickInvoice(o)}
                              className="h-7 px-2.5 rounded bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                            >
                              Invoice
                            </button>
                          )}
                        {o.status === 'CONFIRMED' && (
                          <span className="text-[11px] text-slate-500">
                            Awaiting Dispatch
                          </span>
                        )}
                        {hasInvoice && (
                          <span className="text-[11px] text-emerald-700 font-medium inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Billed
                          </span>
                        )}
                      </div>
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
        title="Create Sales Order"
        subtitle="Check live depot-wise available stock before selecting the supplying depot."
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
              <label className={labelCls}>Order Date</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Customer</label>
              <select
                value={form.customerId}
                onChange={(e) =>
                  setForm({ ...form, customerId: e.target.value })
                }
                className={inputCls}
              >
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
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
                min={0.1}
                step="0.1"
                required
                value={form.quantity}
                onChange={(e) =>
                  setForm({ ...form, quantity: Number(e.target.value) || 0 })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Unit</label>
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
              <label className={labelCls}>Selling Rate (₹ / {form.unit})</label>
              <input
                type="number"
                min={1}
                required
                value={form.sellingRate}
                onChange={(e) =>
                  setForm({ ...form, sellingRate: Number(e.target.value) || 0 })
                }
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>
              Live Depot-wise Stock Availability — Select Supplying Depot
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {activeDepots.map((d) => {
                const avail = getAvailableStockMT(state, d.id, form.commodityId);
                const selected = form.depotId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setForm({ ...form, depotId: d.id })}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-[11px] font-semibold text-slate-700 truncate">
                      {d.city} Depot
                    </p>
                    <p
                      className={`text-sm font-bold font-mono tabular-nums mt-0.5 ${
                        avail > 0 ? 'text-slate-900' : 'text-rose-600'
                      }`}
                    >
                      {formatMT(avail)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Expected Payment Date</label>
              <input
                type="date"
                required
                value={form.expectedPaymentDate}
                onChange={(e) =>
                  setForm({ ...form, expectedPaymentDate: e.target.value })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Initial Order Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as OrderStatus })
                }
                className={inputCls}
              >
                <option value="DRAFT">Draft (does not deduct stock)</option>
                <option value="PENDING">Pending Approval</option>
                <option value="CONFIRMED">Confirmed (checks stock)</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Remarks</label>
              <input
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className={inputCls}
                placeholder="Delivery instructions..."
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <div>
              <p className="text-[11px] uppercase font-semibold text-slate-500">
                Total Selling Value
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {formatINR(form.quantity * form.sellingRate)}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className={btnOutlineCls}
              >
                Cancel
              </button>
              <button type="submit" className={btnBlueCls}>
                Create Order
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function DispatchManagementView({
  restrictedDepotId,
}: {
  restrictedDepotId?: string;
}) {
  const { state, currentUser, confirmDispatch } = useERP();
  const canDispatch = canDispatchOrder(currentUser, restrictedDepotId);
  const [dispatchTarget, setDispatchTarget] = useState<SalesOrder | null>(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    date: getTodayISO(),
    vehicleNumber: '',
    transporterName: '',
    remarks: '',
  });

  const pendingOrders = state.salesOrders.filter(
    (o) =>
      o.status === 'CONFIRMED' &&
      (!restrictedDepotId || o.depotId === restrictedDepotId)
  );
  const completedDispatches = state.dispatches.filter(
    (d) => !restrictedDepotId || d.depotId === restrictedDepotId
  );

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchTarget) return;
    setError('');
    const res = confirmDispatch({
      salesOrderId: dispatchTarget.id,
      ...form,
    });
    if (!res.ok) {
      setError(res.error || 'Dispatch failed');
      return;
    }
    setDispatchTarget(null);
    setForm({
      date: getTodayISO(),
      vehicleNumber: '',
      transporterName: '',
      remarks: '',
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dispatch Management"
        subtitle="Confirm dispatches for sales orders. Stock is deducted atomically and duplicate dispatches are blocked."
      />

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            Pending Dispatch Queue ({pendingOrders.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                <th className="py-2.5 px-4">Order No.</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Commodity</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pendingOrders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono text-xs font-semibold text-blue-700">
                    {o.orderNo}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                    {formatDateIN(o.date)}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">
                    {state.customers.find((c) => c.id === o.customerId)?.name}
                  </td>
                  <td className="py-2.5 px-3">
                    {state.commodities.find((c) => c.id === o.commodityId)?.name}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                    {o.quantity} {o.unit}
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusLabel status={o.status} />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {canDispatch && canDispatchOrder(currentUser, o.depotId) ? (
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setDispatchTarget(o);
                        }}
                        className={btnPrimaryCls}
                      >
                        <Truck className="w-3.5 h-3.5" />
                        Confirm Dispatch
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-slate-400">
                        Restricted
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {pendingOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-slate-500">
                    No confirmed orders waiting for dispatch.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            Completed Dispatches ({completedDispatches.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                <th className="py-2.5 px-4">Dispatch No.</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Order Ref</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Commodity</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">COGS Value</th>
                <th className="py-2.5 px-3">Vehicle</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {completedDispatches.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono text-xs font-semibold text-blue-700">
                    {d.dispatchNo}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                    {formatDateIN(d.date)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-xs">{d.orderNo}</td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">
                    {state.customers.find((c) => c.id === d.customerId)?.name}
                  </td>
                  <td className="py-2.5 px-3">
                    {state.commodities.find((c) => c.id === d.commodityId)?.name}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {formatMT(d.quantityMT)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                    {formatINR(d.cogsValue)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                    {d.vehicleNumber}
                  </td>
                  <td className="py-2.5 px-4">
                    <StatusLabel status="DISPATCHED" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(dispatchTarget)}
        onClose={() => setDispatchTarget(null)}
        title={`Confirm Dispatch — ${dispatchTarget?.orderNo || ''}`}
        subtitle={`Deducts ${dispatchTarget?.quantity || 0} ${dispatchTarget?.unit || ''} from depot inventory immediately.`}
        size="md"
      >
        <form onSubmit={handleConfirm} className="space-y-3.5">
          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
              {error}
            </p>
          )}
          <div>
            <label className={labelCls}>Dispatch Date</label>
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Vehicle Number</label>
            <input
              required
              value={form.vehicleNumber}
              onChange={(e) =>
                setForm({ ...form, vehicleNumber: e.target.value })
              }
              className={inputCls}
              placeholder="e.g., MP-09-GH-4421"
            />
          </div>
          <div>
            <label className={labelCls}>Transporter Name</label>
            <input
              required
              value={form.transporterName}
              onChange={(e) =>
                setForm({ ...form, transporterName: e.target.value })
              }
              className={inputCls}
              placeholder="e.g., Malwa Roadlines"
            />
          </div>
          <div>
            <label className={labelCls}>Remarks</label>
            <input
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              className={inputCls}
              placeholder="e-Way bill, weighbridge slip..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setDispatchTarget(null)}
              className={btnOutlineCls}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Confirm &amp; Deduct Stock
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
