'use client';

import React, { useState } from 'react';
import { useERP } from '@/lib/erp/store';
import type { ERPUser } from '@/lib/erp/types';
import LoginScreen from '@/components/erp/LoginScreen';
import AppShell, { ADMIN_NAV, DEPOT_NAV, SALES_NAV } from '@/components/erp/AppShell';
import AdminDashboardView from '@/components/erp/modules/AdminDashboardView';
import DepotsView from '@/components/erp/modules/DepotsView';
import { CommoditiesView, SuppliersView } from '@/components/erp/modules/MasterDataViews';
import UsersView from '@/components/erp/modules/UsersView';
import PurchasesView from '@/components/erp/modules/PurchasesView';
import InventoryView from '@/components/erp/modules/InventoryView';
import FundAllocationView from '@/components/erp/modules/FundAllocationView';
import {
  CustomersView,
  SalesOverviewView,
} from '@/components/erp/modules/SalesOverviewAndCustomers';
import {
  DispatchManagementView,
  SalesOrdersView,
} from '@/components/erp/modules/SalesOrdersView';
import {
  InvoicesView,
  OutstandingView,
  PaymentsView,
} from '@/components/erp/modules/InvoicesAndPaymentsView';
import {
  ExpensesView,
  TransportationView,
} from '@/components/erp/modules/ExpensesAndTransportView';
import {
  AuditLogsView,
  ProfitLossView,
  ReportsView,
} from '@/components/erp/modules/ProfitLossAndReportsView';
import DepotDashboardView, {
  FinancialLedgerView,
} from '@/components/erp/modules/DepotDashboardView';

export default function HomePage() {
  const { currentUser, hydrated } = useERP();

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6FA]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-slate-300 border-t-[#0F1A2E] animate-spin" />
          <p className="text-xs font-medium text-slate-500">Loading Agroshore ERP...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginScreen />;
  }

  return <RoleWorkspace key={currentUser.id} currentUser={currentUser} />;
}

function RoleWorkspace({ currentUser }: { currentUser: ERPUser }) {
  const [activeTab, setActiveTab] = useState('dashboard');

  if (currentUser.role === 'ADMIN') {
    const renderAdminContent = () => {
      switch (activeTab) {
        case 'depots':
          return <DepotsView />;
        case 'commodities':
          return <CommoditiesView />;
        case 'suppliers':
          return <SuppliersView />;
        case 'users':
          return <UsersView />;
        case 'purchases':
          return <PurchasesView />;
        case 'inventory':
          return <InventoryView />;
        case 'funds':
          return <FundAllocationView />;
        case 'sales-overview':
          return <SalesOverviewView onNavigate={setActiveTab} />;
        case 'customers':
          return <CustomersView />;
        case 'sales-orders':
          return <SalesOrdersView />;
        case 'invoices':
          return <InvoicesView />;
        case 'payments':
          return <PaymentsView />;
        case 'expenses':
          return <ExpensesView />;
        case 'transportation':
          return <TransportationView />;
        case 'pnl':
          return <ProfitLossView />;
        case 'reports':
          return <ReportsView mode="ADMIN" />;
        case 'audit':
          return <AuditLogsView />;
        default:
          return <AdminDashboardView onNavigate={setActiveTab} />;
      }
    };

    return (
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        panelLabel="Admin Panel"
        navItems={ADMIN_NAV}
      >
        {renderAdminContent()}
      </AppShell>
    );
  }

  if (currentUser.role === 'DEPOT') {
    const depotId = currentUser.assignedDepotId || '';

    const renderDepotContent = () => {
      switch (activeTab) {
        case 'stock':
          return (
            <InventoryView
              restrictedDepotId={depotId}
              defaultTab="availability"
              title="Depot Stock Overview"
            />
          );
        case 'ledger':
          return (
            <InventoryView
              restrictedDepotId={depotId}
              defaultTab="ledger"
              movementMode="ALL"
              title="Depot Stock Ledger"
            />
          );
        case 'incoming':
          return (
            <InventoryView
              restrictedDepotId={depotId}
              defaultTab="ledger"
              movementMode="INCOMING"
              title="Incoming Stock Movements"
            />
          );
        case 'outgoing':
          return (
            <InventoryView
              restrictedDepotId={depotId}
              defaultTab="ledger"
              movementMode="OUTGOING"
              title="Outgoing Stock Movements"
            />
          );
        case 'purchases':
          return <PurchasesView restrictedDepotId={depotId} />;
        case 'dispatch':
          return <DispatchManagementView restrictedDepotId={depotId} />;
        case 'transportation':
          return <TransportationView restrictedDepotId={depotId} />;
        case 'expenses':
          return <ExpensesView restrictedDepotId={depotId} defaultDepartment="DEPOT" />;
        case 'financial-ledger':
          return <FinancialLedgerView restrictedDepotId={depotId} />;
        case 'reports':
          return <ReportsView restrictedDepotId={depotId} mode="DEPOT" />;
        default:
          return <DepotDashboardView restrictedDepotId={depotId} onNavigate={setActiveTab} />;
      }
    };

    return (
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        panelLabel="Depot Panel"
        navItems={DEPOT_NAV}
      >
        {renderDepotContent()}
      </AppShell>
    );
  }

  // SALES PANEL
  const renderSalesContent = () => {
    switch (activeTab) {
      case 'customers':
        return <CustomersView />;
      case 'sales-orders':
        return <SalesOrdersView />;
      case 'stock':
        return <InventoryView readOnly title="Live Stock Availability (All Depots)" />;
      case 'invoices':
        return <InvoicesView />;
      case 'payments':
        return <PaymentsView />;
      case 'outstanding':
        return <OutstandingView />;
      case 'reports':
        return <ReportsView mode="SALES" />;
      default:
        return <SalesOverviewView onNavigate={setActiveTab} />;
    }
  };

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      panelLabel="Sales Panel"
      navItems={SALES_NAV}
    >
      {renderSalesContent()}
    </AppShell>
  );
}
