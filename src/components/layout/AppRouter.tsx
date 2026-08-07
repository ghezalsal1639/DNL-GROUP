import React, { useState, useEffect } from 'react';
import { getShipmentFinancials } from "../../financialUtils";
import { motion, AnimatePresence } from 'motion/react';
import { ShoppingBag, AlertCircle, Check, Clock } from 'lucide-react';
import HomeMenu from '../views/HomeMenu';
import CustomersPage from '../../pages/CustomersPage';
import FinancePage from '../../pages/FinancePage';
import WarehousePage from '../../pages/WarehousePage';
import PassagersPage from '../../pages/PassagersPage';
import ShipmentsPage from '../../pages/ShipmentsPage';
import ShortagesPage from '../../pages/ShortagesPage';
import PassagerAccountsPage from '../../pages/PassagerAccountsPage';
import TreasuryPage from '../../pages/TreasuryPage';
import ArrivalConfirmation from '../ArrivalConfirmation';
import AlgeriaWarehousePage from '../../pages/AlgeriaWarehousePage';
import DispatchesPage from '../../pages/DispatchesPage';
import ProfitPage from '../../pages/ProfitPage';
import CustomerAccountsPage from '../../pages/CustomerAccountsPage';
import TransfersPage from '../../pages/TransfersPage';
import PassagerExchangesPage from '../../pages/PassagerExchangesPage';
import GoodForm from '../GoodForm';
import CurrencyProfitPage from '../../pages/CurrencyProfitPage';
import PassagerShipmentForm from '../PassagerShipmentForm';
import CreateDispatchPage from '../../pages/CreateDispatchPage';
import SaisiePage from '../../pages/SaisiePage';
import BalanceSheetPage from '../../pages/BalanceSheetPage';
import LoginPage from '../../pages/LoginPage';
import AccountingPage from '../../pages/AccountingPage';
import ActivityLogsPage from '../../pages/ActivityLogsPage';
import ExpensesPage from '../../pages/ExpensesPage';
import SettingsPage from '../../pages/SettingsPage';
import DataImportPage from '../../pages/DataImportPage';
import { Currency, ShipmentStatus, Office, SystemUser } from '../../types';
import { getLocalTombstones, isItemTombstoned, saveSupabaseDoc } from '../../lib/supabase';

interface AppRouterProps {
  appState: any;
}

export default function AppRouter({ appState }: AppRouterProps) {
  const { 
    view, setView, customers, goods, passagers, passagerShipments, 
    treasuryTransactions, customerBalances, dispatches, transfers, 
    passagerExchanges, computedTurkeyTransactions, searchQuery, setSearchQuery,
    expandedGoodId, setExpandedGoodId, setEditingCustomer, setIsFormOpen,
    setEditingGood, setEditingPassager, setIsPassagerFormOpen, setEditingShipment,
    setDeletingGoodId, setSettlementTarget, setActiveWarehouseItem, getRemainingQuantity,
    setDeletingShipmentId, setViewingShipment, handleResolveShortage, handlePayPassagerShipment,
    handleDeletePassagerPayment, handleEditPassagerPayment,
    handleUpdatePassagerShipmentFromArrival, setDispatchTarget, dispatchTarget,
    handleDeleteWarehouseRow, handleConfirmDispatchPayment, handleAddPassagerExchange,
    handleUpdatePassagerExchange, handleDeletePassagerExchange, handlePayPassagerExchange,
    handleEditGood, handleAddGood, handleAddPassagerShipment, setTreasuryTransactions,
    handleDeleteTransaction, handleUpdateTransactions, handleAddTransaction, handleUpdateTransfers,
    handleUpdateDispatches, handleUpdateGoods, handleUpdateShipments,
    handleDeletePassager, handleResetSystem, setGoods, setTransfers,
    activityLogs, setActivityLogs,
    isSyncing, initialSyncDone, users: systemUsers
  } = appState;

  const [activeRole, setActiveRole] = useState(() => localStorage.getItem('active_role') || 'MANAGER');
  const [activeOffice, setActiveOffice] = useState(() => localStorage.getItem('active_office') || 'admin');
  const [activePermissions, setActivePermissions] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('active_permissions') || '[]') || [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const syncSession = () => {
      const currentOp = localStorage.getItem('active_operator');
      const role = localStorage.getItem('active_role') || 'MANAGER';
      const office = localStorage.getItem('active_office') || 'admin';
      let perms: string[] = [];
      try {
        perms = JSON.parse(localStorage.getItem('active_permissions') || '[]') || [];
      } catch {
        perms = [];
      }

      // Always update state immediately from localStorage
      setActiveRole(role);
      setActiveOffice(office);
      setActivePermissions(perms);

      // Verify active operator session against system_users
      if (currentOp && currentOp.trim() !== '') {
        const tombstones = getLocalTombstones('system_users');
        
        // Always read users directly from localStorage to complement React state
        let localUsers: any[] = [];
        try {
          const raw = localStorage.getItem('system_users');
          if (raw) localUsers = JSON.parse(raw);
        } catch {}

        // Combine state users and localStorage users to prevent race conditions during updates
        const allUsersMap = new Map();
        (systemUsers || []).forEach((u: any) => u && u.id && allUsersMap.set(String(u.id), u));
        localUsers.forEach((u: any) => u && u.id && allUsersMap.set(String(u.id), u));
        const combinedUsers = Array.from(allUsersMap.values());

        const currentUserRaw = localStorage.getItem('current_user');
        let currentUserObj: any = null;
        try { currentUserObj = currentUserRaw ? JSON.parse(currentUserRaw) : null; } catch {}

        // Match current logged in user in system_users list
        const foundUser = combinedUsers.find((u: any) => {
          if (!u || u.isDeleted === true) return false;
          const matchId = currentUserObj && u.id && String(u.id) === String(currentUserObj.id);
          const matchName = u.name && u.name.trim().toLowerCase() === currentOp.trim().toLowerCase();
          const matchEmail = u.email && u.email.trim().toLowerCase() === currentOp.trim().toLowerCase();
          return matchId || matchName || matchEmail;
        });

        // Determine if account is deleted or absent from Supabase system_users
        const isUserInvalidOrDeleted = combinedUsers.length > 0 && (!foundUser || foundUser.isDeleted === true);

        if (isUserInvalidOrDeleted) {
          localStorage.removeItem('active_operator');
          localStorage.removeItem('active_office');
          localStorage.removeItem('active_role');
          localStorage.removeItem('active_permissions');
          localStorage.removeItem('current_user');
          localStorage.removeItem('active_user_password');
          setActiveRole('WORKER');
          setActiveOffice('turkey');
          setActivePermissions([]);
          setView('login');
          alert('هذا الحساب غير موجود في قائمة المستخدمين أو تم إلغاؤه من قبل المسؤول. تم تسجيل الخروج تلقائياً.');
          return;
        }

        if (foundUser && !foundUser.isDeleted) {
          // Keep role & permissions synced in case manager edited them
          const updatedRole = foundUser.role || role;
          const updatedOffice = foundUser.office || office;
          const updatedPerms = Array.isArray(foundUser.permissions) && foundUser.permissions.length > 0
            ? foundUser.permissions
            : perms;
          
          localStorage.setItem('active_role', updatedRole);
          localStorage.setItem('active_office', updatedOffice);
          localStorage.setItem('active_permissions', JSON.stringify(updatedPerms));
          
          setActiveRole(updatedRole);
          setActiveOffice(updatedOffice);
          setActivePermissions(updatedPerms);
        }
      }
    };

    syncSession();

    window.addEventListener('user_session_updated', syncSession);
    window.addEventListener('storage', syncSession);
    return () => {
      window.removeEventListener('user_session_updated', syncSession);
      window.removeEventListener('storage', syncSession);
    };
  }, [setView, initialSyncDone, systemUsers]);

  const activeRoleNorm = (activeRole || localStorage.getItem('active_role') || '').toUpperCase();
  const activeOfficeNorm = (activeOffice || localStorage.getItem('active_office') || '').toLowerCase();
  const currentUserRaw = localStorage.getItem('current_user');
  let currentUserObj: any = null;
  try { currentUserObj = currentUserRaw ? JSON.parse(currentUserRaw) : null; } catch {}

  const isManager = 
    activeRoleNorm === 'MANAGER' || 
    activeRoleNorm === 'ADMIN' || 
    activeOfficeNorm === 'ADMIN' || 
    activeOfficeNorm === 'admin' || 
    currentUserObj?.role === 'MANAGER' || 
    currentUserObj?.office === 'admin';

  const isViewAllowed = (v: string): boolean => {
    if (isManager || v === 'home' || v === 'login') return true;

    const moduleMap: Record<string, string> = {
      'turkey': 'turkey',
      'good-form': 'turkey',
      'warehouse': 'warehouse',
      'passager-shipment-view': 'passager-shipment-view',
      'passager-shipment-form': 'passager-shipment-view',
      'shortages-view': 'passager-shipment-view',
      'manager': 'manager',
      'passager': 'passager',
      'treasury': 'treasury',
      'arrival-confirmation': 'arrival-confirmation',
      'algeria-warehouse': 'algeria-warehouse',
      'dispatched': 'dispatched',
      'algeria-treasury': 'algeria-treasury',
      'passager-accounts': 'passager-accounts',
      'customer-accounts': 'customer-accounts',
      'transfers': 'transfers',
      'passager-exchanges': 'passager-exchanges',
      'accounting': 'accounting',
      'expenses': 'expenses',
      'saisie': 'saisie',
      'profit-view': 'accounting',
      'currency-profit': 'accounting',
      'balance-sheet': 'accounting',
      'data-import': 'accounting',
      'activity-logs': 'accounting',
      'settings': 'home'
    };

    const reqPerm = moduleMap[v];
    if (!reqPerm) return false;
    return activePermissions.includes(reqPerm);
  };

  const effectiveView = isViewAllowed(view) ? view : 'home';

  const currencyStyles: Record<Currency, string> = {
    [Currency.USD]: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    [Currency.EUR]: 'bg-blue-50 text-blue-700 border-blue-100',
    [Currency.TRY]: 'bg-violet-50 text-violet-700 border-violet-100',
    [Currency.DA]: 'bg-neutral-50 text-neutral-700 border-neutral-100'
  };

  const calculateTotals = () => {
    const totals = {
      delivered: {} as any,
      debt: {} as any,
      bagFeesTotal: {} as any,
      bagFeeDebt: {} as any
    };

    goods.filter((g: any) => 
      (g.customerCode || '').includes(searchQuery) ||
      (g.storeName || '').toLowerCase().includes(searchQuery.toLowerCase())
    ).forEach((good: any) => {
      const billCurrency = good.paidAmounts[0]?.currency || Currency.EUR;
      const billValue = good.paidAmounts[0]?.value || 0;
      const totalsPaidInBillCurrency = (good.partialPaidAmounts || []).reduce((acc: number, p: any) => acc + (p.currency === billCurrency ? p.value : p.value / (p.exchangeRate || 1)), 0);
      const totalsReturnedInBillCurrency = (good.returnAmounts || []).reduce((acc: number, p: any) => acc + (p.currency === billCurrency ? p.value : p.value / (p.exchangeRate || 1)), 0);
      const payments = (good.partialPaidAmounts?.length > 0) ? good.partialPaidAmounts : (good.isPaidDebt ? [] : good.paidAmounts);
      payments.forEach((a: any) => totals.delivered[a.currency] = (totals.delivered[a.currency] || 0) + a.value);
      (good.returnAmounts || []).forEach((a: any) => totals.delivered[a.currency] = (totals.delivered[a.currency] || 0) - a.value);
      const debt = Math.max(0, billValue - (totalsPaidInBillCurrency - totalsReturnedInBillCurrency));
      if (debt > 0.05) totals.debt[billCurrency] = (totals.debt[billCurrency] || 0) + debt;
      good.bagFees.forEach((a: any) => {
        const r = (good.partialBagFeeAmounts?.find((p: any) => p.currency === a.currency)?.value || 0);
        totals.bagFeesTotal[a.currency] = (totals.bagFeesTotal[a.currency] || 0) + r;
        totals.bagFeeDebt[a.currency] = (totals.bagFeeDebt[a.currency] || 0) + (a.value - r);
      });
    });
    return totals;
  };

  const totals = calculateTotals();
  const summaryConfigs = [
    { title: 'ديون للمحلات', subtitle: 'متبقي علينا', data: totals.debt, color: 'rose', icon: AlertCircle, textColor: 'text-rose-700', bgColor: 'bg-rose-50/50' },
    { title: 'حق الشوال', subtitle: 'المستلم كاش', data: totals.bagFeesTotal, color: 'blue', icon: Check, textColor: 'text-blue-700', bgColor: 'bg-blue-50/50' }
  ];

  if (!initialSyncDone && systemUsers.length <= 1 && view !== 'login') {
    return (
      <div className="min-h-screen bg-neutral-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-6"></div>
        <h2 className="text-xl font-black text-neutral-900 mb-2">جاري مزامنة بيانات السحابة...</h2>
        <p className="text-neutral-500 font-bold mb-8">يرجى الانتظار قليلاً لضمان دقة البيانات وتفعيل الحسابات</p>
        
        <button 
          onClick={() => appState.triggerCloudSync(false)}
          className="px-6 py-2 bg-white border border-neutral-200 rounded-lg text-sm font-bold text-neutral-600 hover:bg-neutral-50 transition-colors mb-4"
        >
          إعادة محاولة المزامنة
        </button>

        <div className="pt-4 border-t border-neutral-100">
          <button 
            onClick={() => {
              window.location.reload();
            }}
            className="text-xs text-neutral-400 hover:text-neutral-600 font-bold underline"
          >
            تخطي الانتظار (للمطورين فقط)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col" dir="rtl">
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div key={effectiveView} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
            {(() => {
              switch (effectiveView) {
                case 'home': return <HomeMenu onViewChange={setView} onResetSystem={handleResetSystem} transfers={transfers} customers={customers} passagerShipments={passagerShipments} goods={goods} isSyncing={appState.isSyncing} lastSyncedTime={appState.lastSyncedTime} syncError={appState.syncError} realtimeStatus={appState.realtimeStatus} onTriggerSync={() => appState.triggerCloudSync(false)} />;
                case 'login': return <LoginPage onLogin={() => setView('home')} onBack={() => setView('home')} />;
                case 'manager': return <CustomersPage customers={customers} searchQuery={searchQuery} setSearchQuery={setSearchQuery} onAddCustomer={() => { setEditingCustomer(undefined); setIsFormOpen(true); }} onEditCustomer={(c) => { setEditingCustomer(c); setIsFormOpen(true); }} onDeleteCustomer={appState.setDeletingId} setView={setView} />;
                case 'turkey': return <FinancePage goods={goods} customers={customers} searchQuery={searchQuery} setSearchQuery={setSearchQuery} expandedGoodId={expandedGoodId} setExpandedGoodId={setExpandedGoodId} onAddGood={() => { setEditingGood(undefined); setView('good-form'); }} onEditGood={(g) => { setEditingGood(g); setView('good-form'); }} onDeleteGood={setDeletingGoodId} onSetSettlementTarget={setSettlementTarget} summaryConfigs={summaryConfigs as any} currencyStyles={currencyStyles} setView={setView} />;
                case 'warehouse': return <WarehousePage goods={goods} customers={customers} passagerShipments={passagerShipments} passagers={passagers} searchQuery={searchQuery} setSearchQuery={setSearchQuery} expandedGoodId={expandedGoodId} setExpandedGoodId={setExpandedGoodId} setActiveWarehouseItem={setActiveWarehouseItem} getRemainingQuantity={getRemainingQuantity} onDeleteGood={setDeletingGoodId} setView={setView} />;
                case 'passager': return <PassagersPage passagers={passagers} searchQuery={searchQuery} setSearchQuery={setSearchQuery} onAddPassager={() => { setEditingPassager(undefined); setIsPassagerFormOpen(true); }} onEditPassager={(p) => { setEditingPassager(p); setIsPassagerFormOpen(true); }} onDeletePassager={handleDeletePassager} setView={setView} />;
                case 'passager-shipment-view': return <ShipmentsPage passagerShipments={passagerShipments} passagers={passagers} goods={goods} searchQuery={searchQuery} setSearchQuery={setSearchQuery} onAddShipment={() => { setEditingShipment(undefined); setView('passager-shipment-form'); }} onEditShipment={(s) => { setEditingShipment(s); setView('passager-shipment-form'); }} onDeleteShipment={setDeletingShipmentId} onViewShipment={setViewingShipment} setView={setView} />;
                case 'shortages-view': return <ShortagesPage goods={goods} customers={customers} passagers={passagers} passagerShipments={passagerShipments} getRemainingQuantity={getRemainingQuantity} setView={setView} onResolveShortage={handleResolveShortage} />;
                case 'passager-accounts': return <PassagerAccountsPage passagers={passagers} passagerShipments={passagerShipments} treasuryTransactions={treasuryTransactions}
                    setView={setView} onPayShipment={handlePayPassagerShipment} onDeletePayment={handleDeletePassagerPayment} onEditPayment={handleEditPassagerPayment} selectedPassagerId={appState.selectedPassagerId} setSelectedPassagerId={appState.setSelectedPassagerId} goods={goods} setPassagerShipments={handleUpdateShipments} setTreasuryTransactions={handleUpdateTransactions} />;
                case 'treasury': return <TreasuryPage title="صندوق تركيا" transactions={computedTurkeyTransactions} exchanges={passagerExchanges} transfers={transfers} goods={goods} passagers={passagers} customerBalances={customerBalances} passagerShipments={passagerShipments} dispatches={dispatches} onAddTransaction={(data: any) => {
                  handleAddTransaction(Array.isArray(data) ? data.map(d => ({ ...d, office: 'turkey' })) : { ...data, office: 'turkey' });
                }} onDeleteTransaction={(id) => {
                  const tx = treasuryTransactions.find((t: any) => t.id === id);
                  if (tx && tx.shipmentId) {
                    handleDeletePassagerPayment(id);
                  } else {
                    handleDeleteTransaction(id);
                  }
                }} onEditTransaction={(id, data) => {
                  const tx = treasuryTransactions.find((t: any) => t.id === id);
                  if (tx && tx.shipmentId && (data.amount !== undefined || data.note !== undefined)) {
                    handleEditPassagerPayment(id, data.amount ?? tx.amount, data.note ?? tx.note ?? '');
                  } else {
                    handleUpdateTransactions([ { ...tx, ...data } ]);
                  }
                }} currencyStyles={currencyStyles} setView={setView} />;
                case 'algeria-treasury': return <TreasuryPage title="صندوق الجزائر" transactions={treasuryTransactions.filter((t: any) => t.office === 'algeria' || (!t.office && t.currency === Currency.DA))} allTransactions={treasuryTransactions} exchanges={passagerExchanges} transfers={transfers} goods={goods} passagers={passagers} customerBalances={customerBalances} passagerShipments={passagerShipments} dispatches={dispatches} onAddTransaction={(data: any) => {
                    handleAddTransaction(Array.isArray(data) ? data.map(d => ({ ...d, office: 'algeria' })) : { ...data, office: 'algeria' });
                  }} onDeleteTransaction={(id) => {
                    const tx = treasuryTransactions.find((t: any) => t.id === id);
                    if (tx && tx.shipmentId) {
                      handleDeletePassagerPayment(id);
                    } else {
                      handleDeleteTransaction(id);
                    }
                  }} onEditTransaction={(id, data) => {
                    const tx = treasuryTransactions.find((t: any) => t.id === id);
                    if (tx && tx.shipmentId && (data.amount !== undefined || data.note !== undefined)) {
                      handleEditPassagerPayment(id, data.amount ?? tx.amount, data.note ?? tx.note ?? '');
                    } else {
                      handleUpdateTransactions([ { ...tx, ...data } ]);
                    }
                  }} currencyStyles={currencyStyles} setView={setView} />;
                case 'arrival-confirmation': return <ArrivalConfirmation shipments={passagerShipments} passagers={passagers} goods={goods} onUpdateShipment={handleUpdatePassagerShipmentFromArrival} onResolveShortage={handleResolveShortage} onUpdateGoods={handleUpdateGoods} onClose={() => setView('home')} onViewPassagerAccount={(passagerId) => { appState.setSelectedPassagerId(passagerId); setView('passager-accounts'); }} onEditShipment={(shipment) => { appState.setEditingShipment(shipment); setView('passager-shipment-form'); }} onEditArrivedShipmentWeights={(updatedShipment) => { 
  handleUpdateShipments((prev: any) => prev.map((s: any) => s.id === updatedShipment.id ? updatedShipment : s)); 
  const fin = getShipmentFinancials(updatedShipment); 
  handleUpdateTransactions((prev: any) => prev.map((t: any) => (t.shipmentId === updatedShipment.id && t.category === 'مصاريف شحن') ? { ...t, amount: fin.grossEarned } : t)); 
}} />;
                case 'algeria-warehouse': if (dispatchTarget) return <CreateDispatchPage customerCode={dispatchTarget.customerCode} customers={customers} arrivedContents={dispatchTarget.contents} onClose={() => setDispatchTarget(null)} onSave={(data) => { handleUpdateDispatches([{ ...data, id: Date.now().toString(), createdAt: Date.now() }]); setDispatchTarget(null); }} />;
                  return <AlgeriaWarehousePage passagerShipments={passagerShipments} goods={goods} customers={customers} passagers={passagers} setView={setView} onSetDispatchTarget={setDispatchTarget} dispatches={dispatches} onDeleteRow={handleDeleteWarehouseRow} />;
                case 'dispatched': return <DispatchesPage dispatches={dispatches} customers={customers} setView={setView} onConfirmPayment={handleConfirmDispatchPayment} />;
                case 'accounting': return <AccountingPage setView={setView} />;
                case 'profit-view': return <ProfitPage onBack={() => setView('accounting')} shipments={passagerShipments} dispatches={dispatches} goods={goods} />;
                case 'currency-profit': return <CurrencyProfitPage onBack={() => setView('accounting')} transactions={treasuryTransactions} transfers={transfers} exchanges={passagerExchanges} goods={goods} passagers={passagers} />;
                case 'customer-accounts': return <CustomerAccountsPage customers={customers} dispatches={dispatches} goods={goods} customerBalances={customerBalances} onUpdateBalances={() => {}} onAddTransaction={handleAddTransaction} onConfirmDispatchPayment={handleConfirmDispatchPayment} treasuryTransactions={treasuryTransactions} transfers={transfers} onUpdateTransfers={handleUpdateTransfers} setView={setView} passagers={passagers} passagerShipments={passagerShipments} setPassagerShipments={handleUpdateShipments} setTreasuryTransactions={handleUpdateTransactions} />;
                case 'transfers': return <TransfersPage customers={customers} customerBalances={customerBalances} onUpdateBalances={() => {}} transfers={transfers} onUpdateTransfers={handleUpdateTransfers} onAddTransaction={handleAddTransaction} treasuryTransactions={treasuryTransactions} onUpdateTransactions={handleUpdateTransactions} setView={setView} />;
                case 'passager-exchanges': return <PassagerExchangesPage passagers={passagers} exchanges={passagerExchanges} treasuryTransactions={treasuryTransactions} onAddExchange={handleAddPassagerExchange} onUpdateExchange={handleUpdatePassagerExchange} onDeleteExchange={handleDeletePassagerExchange} onPayExchange={handlePayPassagerExchange} onAddPassager={() => setIsPassagerFormOpen(true)} setView={setView} treasuryBalances={appState.treasuryBalances} />;
                case 'good-form': return <GoodForm good={appState.editingGood} onCancel={() => { setView('turkey'); appState.setEditingGood(undefined); }} onSave={appState.editingGood ? handleEditGood : handleAddGood} customers={customers} customerBalances={customerBalances} treasuryBalances={appState.treasuryBalances} />;
                case 'passager-shipment-form': return <PassagerShipmentForm shipment={appState.editingShipment} passagers={passagers} warehouseItems={goods} onCancel={() => { setView('passager-shipment-view'); appState.setEditingShipment(undefined); }} onSave={(data) => { handleAddPassagerShipment({ ...data, status: data.status || ShipmentStatus.IN_TRANSIT }); }} getRemainingQuantity={getRemainingQuantity} />;
                case 'saisie': return <SaisiePage passagerShipments={passagerShipments} customers={customers} passagers={passagers} goods={goods} treasuryTransactions={treasuryTransactions} setView={setView} />;
                case 'expenses': return (
                  <ExpensesPage 
                    onBack={() => setView('home')}
                    expenses={appState.expenses}
                    onAddExpense={appState.handleAddExpense}
                    onDeleteExpense={appState.handleDeleteExpense}
                    shipments={passagerShipments}
                    dispatches={dispatches}
                    goods={goods}
                    transfers={transfers}
                    passagers={passagers}
                    exchanges={passagerExchanges}
                    treasuryTransactions={treasuryTransactions}
                    algeriaBalance={appState.algeriaBalance}
                    treasuryBalances={appState.treasuryBalances}
                  />
                );
                case 'balance-sheet': return <BalanceSheetPage setView={setView} shipments={passagerShipments} dispatches={dispatches} goods={goods} treasuryTransactions={treasuryTransactions} transfers={transfers} passagers={passagers} exchanges={passagerExchanges} treasuryBalances={appState.treasuryBalances} customers={customers} />;
                case 'data-import': return <DataImportPage onBack={() => setView('accounting')} onImportCustomers={(data) => {
                  appState.handleImportCustomers(data);
                }} onImportPassagers={(data) => {
                  appState.handleImportPassagers(data);
                }} />;
                case 'activity-logs': return <ActivityLogsPage onBack={() => setView('accounting')} logs={activityLogs} setLogs={setActivityLogs} />;
                case 'settings': return <SettingsPage onBack={() => setView('home')} onResetAppEntirely={appState.resetAllDataState} />;
                default: return <HomeMenu onViewChange={setView} onResetSystem={handleResetSystem} transfers={transfers} customers={customers} />;
              }
            })()}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
