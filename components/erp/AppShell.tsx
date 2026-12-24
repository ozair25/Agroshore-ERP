'use client';

import React, { useState } from 'react';
import {
  Wheat,
  LayoutDashboard,
  Warehouse,
  Package,
  Truck,
  Users,
  ShoppingCart,
  Boxes,
  Wallet,
  TrendingUp,
  UserCheck,
  FileText,
  Receipt,
  CreditCard,
  Coins,
  BarChart3,
  FileSpreadsheet,
  History,
  LogOut,
  Menu,
  X,
  RotateCcw,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  AlertTriangle,
  ClipboardList,
  FlaskConical,
} from 'lucide-react';
import { useERP } from '@/lib/erp/store';
import { getInitials } from '@/lib/erp/format';
import { ToastStack } from './ui';
import { cn } from '@/lib/utils';

export type NavItem = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

export const ADMIN_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'depots', label: 'Depots', icon: Warehouse },
  { id: 'commodities', label: 'Commodities', icon: Package },
  { id: 'suppliers', label: 'Suppliers', icon: UserCheck },
  { id: 'users', label: 'User Management', icon: Users },
  { id: 'purchases', label: 'Purchases', icon: ShoppingCart },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'funds', label: 'Fund Allocation', icon: Wallet },
  { id: 'sales-overview', label: 'Sales Overview', icon: TrendingUp },
  { id: 'customers', label: 'Customers', icon: UserCheck },
  { id: 'sales-orders', label: 'Sales Orders', icon: ClipboardList },
  { id: 'invoices', label: 'Invoices', icon: Receipt },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'expenses', label: 'Expenses', icon: Coins },
  { id: 'transportation', label: 'Transportation', icon: Truck },
  { id: 'pnl', label: 'Profit & Loss', icon: BarChart3 },
  { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
  { id: 'audit', label: 'Audit Logs', icon: History },
];

export const DEPOT_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'stock', label: 'Stock Overview', icon: Boxes },
  { id: 'ledger', label: 'Stock Ledger', icon: FileText },
  { id: 'incoming', label: 'Incoming Stock', icon: ArrowDownLeft },
  { id: 'outgoing', label: 'Outgoing Stock', icon: ArrowUpRight },
  { id: 'purchases', label: 'Purchase Entry', icon: ShoppingCart },
  { id: 'dispatch', label: 'Dispatch Management', icon: Truck },
  { id: 'transportation', label: 'Transportation', icon: Truck },
  { id: 'expenses', label: 'Expenses', icon: Coins },
  { id: 'financial-ledger', label: 'Financial Ledger', icon: BookOpen },
  { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
];

export const SALES_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers', icon: UserCheck },
  { id: 'sales-orders', label: 'Sales Orders', icon: ClipboardList },
  { id: 'stock', label: 'Stock Availability', icon: Boxes },
  { id: 'invoices', label: 'Invoices', icon: Receipt },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'outstanding', label: 'Outstanding', icon: AlertTriangle },
  { id: 'reports', label: 'Sales Reports', icon: FileSpreadsheet },
];

export default function AppShell({
  activeTab,
  onSelectTab,
  panelLabel,
  navItems,
  children,
}: {
  activeTab: string;
  onSelectTab: (id: string) => void;
  panelLabel: string;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const {
    state,
    currentUser,
    isDemoMode,
    logout,
    loginAsUser,
    resetDemoData,
    toasts,
    dismissToast,
  } = useERP();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!currentUser) return null;

  const assignedDepot = currentUser.assignedDepotId
    ? state.depots.find((d) => d.id === currentUser.assignedDepotId)
    : null;

  const handleNav = (id: string) => {
    onSelectTab(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F1A2E] text-slate-200 select-none">
      {/* Brand Lockup */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
            <Wheat className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white leading-tight truncate">
              Agroshore ERP
            </p>
            <p className="text-[11px] text-slate-400 leading-tight truncate">
              {assignedDepot ? assignedDepot.city + ' Depot' : panelLabel}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation items */}
      <nav className="flex-1 overflow-y-auto sidebar-scroll p-3 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] font-medium transition-colors text-left cursor-pointer whitespace-nowrap',
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom user profile & sign out */}
      <div className="p-3 border-t border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2.5 px-2 py-2">
          <div className="w-8 h-8 rounded-full bg-blue-600/25 border border-blue-400/30 text-blue-300 text-xs font-bold flex items-center justify-center shrink-0">
            {getInitials(currentUser.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">
              {currentUser.name}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {currentUser.role === 'DEPOT' && assignedDepot
                ? assignedDepot.name
                : currentUser.role}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="mt-1 w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full flex bg-[#F4F6FA]">
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 fixed inset-y-0 left-0 z-30 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile drawer sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-slate-950/50 no-print"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-[260px] h-full"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[248px] min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="h-14 bg-white border-b border-slate-200 sticky top-0 z-20 px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md whitespace-nowrap shrink-0">
              {panelLabel}
            </span>
            {isDemoMode ? (
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-md whitespace-nowrap shrink-0"
                title="Running with isolated sample records. Demo changes never affect production data."
              >
                <FlaskConical className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                Demo Mode
              </span>
            ) : (
              <span className="hidden sm:inline-flex items-center text-[11px] font-semibold uppercase tracking-wider text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-md whitespace-nowrap shrink-0">
                Production Environment
              </span>
            )}
            {isDemoMode && (
              <span className="hidden xl:inline text-xs text-slate-400 truncate">
                Isolated sample data · Reset only affects demo records
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Role Switcher (Demo Mode only) */}
            {isDemoMode && (
              <select
                aria-label="Switch demo account"
                value={currentUser.id}
                onChange={(e) => {
                  loginAsUser(e.target.value);
                  onSelectTab('dashboard');
                }}
                className="hidden sm:block h-8 px-2.5 rounded-md border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 cursor-pointer max-w-[200px]"
              >
                {state.users
                  .filter((u) => u.active)
                  .map((u) => {
                    const d = state.depots.find((x) => x.id === u.assignedDepotId);
                    return (
                      <option key={u.id} value={u.id}>
                        {u.role === 'DEPOT' && d
                          ? `${d.city} Depot (${u.name.split(' ')[0]})`
                          : `${u.role}: ${u.name}`}
                      </option>
                    );
                  })}
              </select>
            )}

            {isDemoMode && (
              <button
                type="button"
                onClick={resetDemoData}
                title="Reset Demo Mode sample data (does not affect production records)"
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-amber-200 bg-amber-50/70 text-xs font-medium text-amber-800 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Reset Demo</span>
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Scrollable page body */}
        <main className="flex-1 p-4 lg:p-6 min-w-0 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
