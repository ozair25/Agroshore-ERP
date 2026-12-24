'use client';

import React, { useState } from 'react';
import {
  Wheat,
  ShieldCheck,
  Warehouse,
  TrendingUp,
  ArrowRight,
  AlertCircle,
  FlaskConical,
} from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import { ToastStack } from './ui';

export default function LoginScreen() {
  const {
    state,
    isDemoMode,
    loginWithCredentials,
    loginAsUser,
    toasts,
    dismissToast,
  } = useERP();
  const [email, setEmail] = useState(isDemoMode ? 'admin@agroshore.in' : '');
  const [password, setPassword] = useState(isDemoMode ? 'demo' : '');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = loginWithCredentials(email, password);
    if (!res.ok) setError(res.error || 'Unable to sign in.');
  };

  const adminUser = state.users.find((u) => u.role === 'ADMIN' && u.active);
  const salesUser = state.users.find((u) => u.role === 'SALES' && u.active);
  const depotUsers = state.users.filter((u) => u.role === 'DEPOT' && u.active);

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#F4F6FA]">
      {/* Left dark navy brand panel matching the demo video */}
      <div className="lg:col-span-5 bg-[#0F1A2E] text-white p-8 lg:p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <Wheat className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight leading-none">
                Agroshore ERP
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Multi-depot management system
              </p>
            </div>
          </div>

          <div className="mt-14 lg:mt-20">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-400">
              {isDemoMode
                ? `Demo Mode · ${state.depots.filter((d) => d.active).length} Sample Depots Connected`
                : 'Production Mode · Clean Environment'}
            </p>
            <h1 className="mt-3 text-3xl lg:text-[40px] font-bold leading-[1.15] tracking-tight text-balance">
              Unified Operations Across Admin, Depots &amp; Sales.
            </h1>
            <p className="mt-4 text-sm lg:text-[15px] text-slate-300 leading-relaxed max-w-md">
              Synchronized fund allocations, purchases, landed-cost inventory,
              stock dispatches, GST-ready invoicing, partial payments, expenses,
              and live P&amp;L reporting on one shared state layer.
            </p>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-700/60">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-2xl font-bold font-mono tabular-nums">
                {state.depots.filter((d) => d.active).length}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">Active Depots</p>
            </div>
            <div>
              <p className="text-2xl font-bold font-mono tabular-nums">3</p>
              <p className="text-xs text-slate-400 mt-0.5">Role Panels</p>
            </div>
            <div>
              <p className="text-2xl font-bold font-mono tabular-nums">12+</p>
              <p className="text-xs text-slate-400 mt-0.5">Live Reports</p>
            </div>
          </div>
          <p className="mt-6 text-[11px] text-slate-400 leading-relaxed">
            {isDemoMode
              ? 'Demo Mode uses isolated fictional INR sample data in browser storage and cannot mix with production records.'
              : 'Production Mode starts with zero sample records. Connect your centralized database and authentication before onboarding users.'}
          </p>
        </div>
      </div>

      {/* Right light login & quick demo selector */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md">
          {isDemoMode && (
            <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-medium">
              <FlaskConical className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                <strong className="font-bold uppercase tracking-wide">Demo Mode:</strong>{' '}
                Fictional sample data only. Changes stay isolated to demo storage.
              </span>
            </div>
          )}
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Sign in to your panel
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {isDemoMode
              ? 'Enter demo credentials or select a sample account below.'
              : 'Sign in with your assigned Agroshore account.'}
          </p>

          <form
            onSubmit={handleSubmit}
            className="mt-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                placeholder="admin@agroshore.in"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                placeholder="demo"
              />
            </div>

            <button
              type="submit"
              className="w-full h-10 rounded-md bg-[#0F1A2E] text-white text-sm font-semibold hover:bg-[#1a2944] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              Sign In
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Access (Demo Mode only) */}
          {isDemoMode ? (
            <div className="mt-6">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Quick Demo Access (Click to Sign In)
              </p>
              <div className="space-y-2">
              {adminUser && (
                <button
                  type="button"
                  onClick={() => loginAsUser(adminUser.id)}
                  className="w-full flex items-center gap-3 p-3 rounded-lg bg-white border border-slate-200 hover:border-blue-400 hover:bg-blue-50/30 transition-colors text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      Admin Panel
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      All {state.depots.length} depots, purchases, funds, P&amp;L, users &amp; reports
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              )}

              {depotUsers[0] && (
                <button
                  type="button"
                  onClick={() => loginAsUser(depotUsers[0].id)}
                  className="w-full flex items-center gap-3 p-3 rounded-lg bg-white border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/30 transition-colors text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Warehouse className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      Depot 1 — {state.depots.find((d) => d.id === depotUsers[0].assignedDepotId)?.name || 'Indore'}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      Isolated stock, purchase entry, dispatch &amp; expenses
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              )}

              {salesUser && (
                <button
                  type="button"
                  onClick={() => loginAsUser(salesUser.id)}
                  className="w-full flex items-center gap-3 p-3 rounded-lg bg-white border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      Sales Panel
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      Cross-depot stock, sales orders, invoices &amp; payments
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              )}
            </div>

            {/* Individual depot switch buttons */}
            {depotUsers.length > 0 && (
              <div className="mt-4">
                <p className="text-[11px] font-medium text-slate-500 mb-2">
                  All Depot Accounts (password: <span className="font-mono">demo</span>)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {depotUsers.map((u, idx) => {
                    const dep = state.depots.find((d) => d.id === u.assignedDepotId);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => loginAsUser(u.id)}
                        className="px-2.5 py-1.5 rounded-md bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:border-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        Depot {idx + 1} ({dep?.city || u.name.split(' ')[0]})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          ) : (
            <div className="mt-6 p-4 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-600 leading-relaxed">
              <p className="font-semibold text-slate-800">Production Environment Ready</p>
              <p className="mt-1">
                No sample users or fictional business records are loaded in Production Mode.
                Connect the production database and authentication service before signing in.
              </p>
            </div>
          )}
        </div>
      </div>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
