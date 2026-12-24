'use client';

import React, { useState } from 'react';
import { Plus, Search, Shield, Power } from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import type { ERPUser, UserPermissions, UserRole } from '@/lib/erp/types';
import {
  btnOutlineCls,
  btnPrimaryCls,
  inputCls,
  labelCls,
  Modal,
  PageHeader,
  StatusLabel,
} from '../ui';

export default function UsersView() {
  const { state, isDemoMode, addUser, updateUserPermissions, toggleUserActive } = useERP();
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [permUser, setPermUser] = useState<ERPUser | null>(null);
  const [tempPerms, setTempPerms] = useState<UserPermissions>({});

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: 'demo',
    role: 'DEPOT' as UserRole,
    assignedDepotId: state.depots[0]?.id || '',
  });
  const [error, setError] = useState('');

  const filtered = state.users.filter((u) =>
    `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = addUser({
      name: form.name,
      email: form.email,
      demoPassword: isDemoMode ? form.password : undefined,
      role: form.role,
      assignedDepotId: form.role === 'DEPOT' ? form.assignedDepotId : null,
    });
    if (!res.ok) {
      setError(res.error || 'Could not create user');
      return;
    }
    setShowAdd(false);
    setForm({
      name: '',
      email: '',
      password: 'demo',
      role: 'DEPOT',
      assignedDepotId: state.depots[0]?.id || '',
    });
  };

  const openPermissions = (u: ERPUser) => {
    setPermUser(u);
    setTempPerms({ ...u.permissions });
  };

  const savePermissions = () => {
    if (!permUser) return;
    updateUserPermissions(permUser.id, tempPerms);
    setPermUser(null);
  };

  const depotPermDefs: { key: keyof UserPermissions; label: string }[] = [
    { key: 'allowPurchaseEntry', label: 'Allow Depot Purchase Entry' },
    { key: 'allowDispatch', label: 'Allow Stock Dispatches' },
    { key: 'allowExpenseEntry', label: 'Allow Expense Entries' },
    { key: 'allowTransportationEntry', label: 'Allow Transportation Entries' },
    { key: 'allowInterDepotTransfer', label: 'Allow Inter-Depot Transfers' },
  ];

  const salesPermDefs: { key: keyof UserPermissions; label: string }[] = [
    { key: 'allowCreateSalesOrder', label: 'Allow Creating Sales Orders' },
    { key: 'allowConfirmSalesOrder', label: 'Allow Confirming Sales Orders' },
    { key: 'allowGenerateInvoice', label: 'Allow Generating Invoices' },
    { key: 'allowRecordPayment', label: 'Allow Recording Customer Payments' },
  ];

  return (
    <div>
      <PageHeader
        title="User Management & Permissions"
        subtitle="Create employee accounts, assign depot staff to specific depots, and configure granular module permissions."
        actions={
          <button
            type="button"
            onClick={() => {
              setError('');
              setShowAdd(true);
            }}
            className={btnPrimaryCls}
          >
            <Plus className="w-4 h-4" />
            Add User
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
              placeholder="Search name, email, role..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <span className="text-xs text-slate-500 ml-auto">
            Showing {filtered.length} of {state.users.length} accounts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Name</th>
                <th className="py-2.5 px-4">Email</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-4">Assigned Depot</th>
                <th className="py-2.5 px-4">Key Permissions</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filtered.map((u) => {
                const depot = u.assignedDepotId
                  ? state.depots.find((d) => d.id === u.assignedDepotId)
                  : null;
                const permSummary =
                  u.role === 'ADMIN'
                    ? 'Full Access'
                    : u.role === 'DEPOT'
                    ? `Purchase: ${u.permissions.allowPurchaseEntry ? 'Yes' : 'No'} · Dispatch: ${u.permissions.allowDispatch ? 'Yes' : 'No'}`
                    : `Orders + Invoices + Payments`;
                return (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {u.name}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {u.email}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                      {u.role === 'ADMIN'
                        ? 'All | HQ'
                        : depot
                        ? depot.name
                        : 'Sales Dept.'}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {permSummary}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusLabel status={u.active ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {u.role !== 'ADMIN' && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPermissions(u)}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <Shield className="w-3 h-3" />
                            Permissions
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleUserActive(u.id)}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <Power className="w-3 h-3" />
                            {u.active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      )}
                      {u.role === 'ADMIN' && (
                        <span className="text-xs text-slate-400">Protected</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create New User Modal */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Create New User"
        subtitle="New accounts can immediately sign in via the Login screen or account switcher."
        size="md"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2.5">
              {error}
            </p>
          )}
          <div>
            <label className={labelCls}>Full Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputCls}
              placeholder="e.g., Rohan Joshi"
            />
          </div>
          <div>
            <label className={labelCls}>Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={inputCls}
              placeholder="rohan@agroshore.in"
            />
          </div>
          {isDemoMode && (
            <div>
              <label className={labelCls}>Password (Demo Auth Only)</label>
              <input
                type="text"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className={inputCls}
              />
            </div>
          )}
          <div>
            <label className={labelCls}>Role</label>
            <select
              value={form.role}
              onChange={(e) =>
                setForm({ ...form, role: e.target.value as UserRole })
              }
              className={inputCls}
            >
              <option value="DEPOT">Depot Manager</option>
              <option value="SALES">Sales Team</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          {form.role === 'DEPOT' && (
            <div>
              <label className={labelCls}>Assign Depot</label>
              <select
                value={form.assignedDepotId}
                onChange={(e) =>
                  setForm({ ...form, assignedDepotId: e.target.value })
                }
                className={inputCls}
              >
                {state.depots.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className={btnOutlineCls}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryCls}>
              Create User
            </button>
          </div>
        </form>
      </Modal>

      {/* Granular Permissions Modal (matching video!) */}
      <Modal
        open={Boolean(permUser)}
        onClose={() => setPermUser(null)}
        title={`Permissions — ${permUser?.name || ''}`}
        subtitle={`Configure allowed modules for this ${permUser?.role} account.`}
        size="md"
      >
        <div className="space-y-3">
          {(permUser?.role === 'DEPOT' ? depotPermDefs : salesPermDefs).map(
            (def) => (
              <label
                key={def.key}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <span className="text-sm font-medium text-slate-800">
                  {def.label}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(tempPerms[def.key])}
                  onChange={(e) =>
                    setTempPerms((prev) => ({
                      ...prev,
                      [def.key]: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
              </label>
            )
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPermUser(null)}
              className={btnOutlineCls}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={savePermissions}
              className={btnPrimaryCls}
            >
              Save Permissions
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
