import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { 
  Customer, 
  Good, 
  Currency, 
  Amount, 
  Settlement, 
  WarehouseContent, 
  Passager, 
  PassagerShipment, 
  ShipmentStatus, 
  Dispatch, 
  ShortageResolution, 
  Transfer,
  TreasuryTransaction,
  TreasuryCategory,
  PassagerExchange,
  SaisieRow,
  ActivityLog,
  User,
  UserRole
} from '../types';
import { calculateDispatchProfit } from '../financialUtils';
import { syncAllDataBidirectional, setupRealtimeListeners, saveSupabaseDoc, deleteSupabaseDoc, getSupabaseClient, getLocalTombstones, recordLocalTombstone, isItemTombstoned, deduplicateSystemUsers, recordGlobalActivityLog } from '../lib/supabase';

const WIPED_COLLECTIONS = [
  'goods',
  'passagerShipments',
  'treasuryTransactions',
  'dispatches',
  'transfers',
  'passagerExchanges',
  'saisieRows',
  'activityLogs',
  'expenses'
];

const DEFAULT_RATES: Record<string, Record<string, number>> = {
  [Currency.USD]: { [Currency.EUR]: 0.93, [Currency.TRY]: 32.0 },
  [Currency.EUR]: { [Currency.USD]: 1.08, [Currency.TRY]: 34.6 },
  [Currency.TRY]: { [Currency.USD]: 0.031, [Currency.EUR]: 0.029 },
};

export function useAppState() {
  const [viewState, setViewState] = useState<
    | 'login'
    | 'home'
    | 'manager'
    | 'turkey'
    | 'warehouse'
    | 'passager'
    | 'good-form'
    | 'passager-shipment-view'
    | 'passager-shipment-form'
    | 'shortages-view'
    | 'treasury'
    | 'algeria-treasury'
    | 'arrival-confirmation'
    | 'algeria-warehouse'
    | 'dispatched'
    | 'profit-view'
    | 'currency-profit'
    | 'customer-accounts'
    | 'transfers'
    | 'passager-exchanges'
    | 'passager-accounts'
    | 'accounting'
    | 'expenses'
    | 'balance-sheet'
    | 'saisie'
    | 'data-import'
    | 'activity-logs'
    | 'settings'
    | 'users'
  >(() => {
    const activeOperator = localStorage.getItem('active_operator');
    if (!activeOperator) return 'login';
    const saved = localStorage.getItem('app_view');
    if (saved && saved !== 'login') return saved as any;
    return 'home';
  });

  const view = viewState;
  const viewStackRef = useRef<string[]>([viewState]);

  const getParentView = useCallback((v: string): string | null => {
    switch (v) {
      // Sub-pages of Accounting
      case 'saisie':
      case 'shortages-view':
      case 'profit-view':
      case 'currency-profit':
      case 'balance-sheet':
      case 'activity-logs':
      case 'data-import':
        return 'accounting';

      // Sub-pages of Passager / Shipments
      case 'passager-shipment-form':
        return 'passager-shipment-view';
      case 'passager-shipment-view':
        return 'passager';

      // Sub-pages of Turkey / Warehouse
      case 'good-form':
        return 'turkey';

      // Top-level sections (parent is Home)
      case 'accounting':
      case 'turkey':
      case 'warehouse':
      case 'passager':
      case 'treasury':
      case 'algeria-treasury':
      case 'arrival-confirmation':
      case 'algeria-warehouse':
      case 'dispatched':
      case 'customer-accounts':
      case 'transfers':
      case 'passager-exchanges':
      case 'passager-accounts':
      case 'expenses':
      case 'settings':
      case 'users':
      case 'manager':
        return 'home';

      default:
        return null;
    }
  }, []);

  const setView = useCallback((newView: any) => {
    setViewState(prev => {
      const target = typeof newView === 'function' ? newView(prev) : newView;
      if (target === prev) return prev;

      const stack = viewStackRef.current;
      const targetParent = getParentView(prev);

      if (stack.length > 1 && stack[stack.length - 2] === target) {
        stack.pop();
      } else if (targetParent === target && stack.length === 1) {
        viewStackRef.current = [target];
      } else {
        stack.push(target);
      }

      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState({ view: target }, '', window.location.pathname);
      }
      return target;
    });
  }, [getParentView]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.history) {
      window.history.replaceState({ view: viewState }, '', window.location.pathname);

      const handlePopState = (event: PopStateEvent) => {
        const stack = viewStackRef.current;
        let nextView: string | null = null;

        if (event.state && event.state.view) {
          nextView = event.state.view;
          const idx = stack.lastIndexOf(nextView);
          if (idx !== -1) {
            viewStackRef.current = stack.slice(0, idx + 1);
          } else {
            viewStackRef.current.push(nextView);
          }
        } else if (stack.length > 1) {
          stack.pop();
          nextView = stack[stack.length - 1];
        } else {
          const current = stack[0] || viewState;
          const parent = getParentView(current);
          if (parent) {
            nextView = parent;
            viewStackRef.current = [parent];
            window.history.replaceState({ view: parent }, '', window.location.pathname);
          }
        }

        if (nextView && nextView !== viewState) {
          setViewState(nextView as any);
        }
      };

      window.addEventListener('popstate', handlePopState);
      return () => window.removeEventListener('popstate', handlePopState);
    }
  }, [getParentView, viewState]);

  useEffect(() => {
    if (view && view !== 'login') {
      localStorage.setItem('app_view', view);
    } else if (view === 'login') {
      localStorage.removeItem('app_view');
    }
  }, [view]);

  const saveToLocalAndCloud = async (key: string, item: any) => {
    // Save to local for instant feel
    if (key === 'customers') {
      setCustomers(prev => prev.map(c => c.id === item.id ? item : c));
    }
    // Save to Supabase via our API
    await saveSupabaseDoc(key, item);
  };

  const deleteFromLocalAndCloud = async (key: string, id: string) => {
    recordLocalTombstone(key, id);
    await deleteSupabaseDoc(key, id);
  };

  const normalizeCustomers = (list: Customer[], updateNextId = true): Customer[] => {
    let result = [...list];
    const maxId = result.length > 0 
      ? Math.max(...result.map(c => {
          const parsed = parseInt(c.id, 10);
          return isNaN(parsed) ? 0 : parsed;
        })) 
      : 0;

    if (updateNextId && nextId <= maxId) {
      setNextId(maxId + 1);
    }

    const existingIds = new Set(result.map(c => c.id));
    const targetMax = Math.max(maxId, 1);

    for (let i = 1; i <= targetMax; i++) {
      const id = i.toString().padStart(3, '0');
      if (!existingIds.has(id)) {
        result.push({ id, createdAt: Date.now(), isEmpty: true });
      }
    }

    result.sort((a, b) => {
      const idA = parseInt(a.id, 10);
      const idB = parseInt(b.id, 10);
      return (isNaN(idA) ? 0 : idA) - (isNaN(idB) ? 0 : idB);
    });

    return result;
  };

  const [customers, setCustomers] = useState<Customer[]>(() => {
    const saved = localStorage.getItem('customers');
    return saved ? JSON.parse(saved) : [];
  });
  const [nextId, setNextId] = useState(() => {
    const saved = localStorage.getItem('nextId');
    return saved ? parseInt(saved, 10) : 1;
  });
  const [goods, setGoods] = useState<Good[]>(() => {
    const saved = localStorage.getItem('goods');
    return saved ? JSON.parse(saved) : [];
  });
  const [passagers, setPassagers] = useState<Passager[]>(() => {
    const saved = localStorage.getItem('passagers');
    return saved ? JSON.parse(saved) : [];
  });
  const [passagerShipments, setPassagerShipments] = useState<PassagerShipment[]>(() => {
    const saved = localStorage.getItem('passagerShipments');
    return saved ? JSON.parse(saved) : [];
  });
  const [treasuryTransactions, setTreasuryTransactions] = useState<TreasuryTransaction[]>(() => {
    const saved = localStorage.getItem('treasuryTransactions');
    return saved ? JSON.parse(saved) : [];
  });
  const [dispatches, setDispatches] = useState<Dispatch[]>(() => {
    const saved = localStorage.getItem('dispatches');
    return saved ? JSON.parse(saved) : [];
  });
  const [transfers, setTransfers] = useState<Transfer[]>(() => {
    const saved = localStorage.getItem('transfers');
    return saved ? JSON.parse(saved) : [];
  });
  const [passagerExchanges, setPassagerExchanges] = useState<PassagerExchange[]>(() => {
    const saved = localStorage.getItem('passagerExchanges');
    return saved ? JSON.parse(saved) : [];
  });
  const [saisieRows, setSaisieRows] = useState<SaisieRow[]>(() => {
    const saved = localStorage.getItem('saisieRows');
    return saved ? JSON.parse(saved) : [];
  });
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
    const saved = localStorage.getItem('activityLogs');
    return saved ? JSON.parse(saved) : [];
  });

  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('system_users');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const { cleanUsers } = deduplicateSystemUsers(parsed);
        return cleanUsers;
      } catch {}
    }
    return [];
  });

  // Keep users state synced with localStorage when modified by SettingsPage or LoginPage
  useEffect(() => {
    const handleUserSync = () => {
      try {
        const raw = localStorage.getItem('system_users');
        if (raw) {
          const parsed = JSON.parse(raw);
          const { cleanUsers } = deduplicateSystemUsers(parsed);
          setUsers(cleanUsers);
        }
      } catch {}
    };
    window.addEventListener('storage', handleUserSync);
    window.addEventListener('user_session_updated', handleUserSync);
    return () => {
      window.removeEventListener('storage', handleUserSync);
      window.removeEventListener('user_session_updated', handleUserSync);
    };
  }, []);

  // Local Persistence Effects
  useEffect(() => { localStorage.setItem('customers', JSON.stringify(customers)); }, [customers]);
  useEffect(() => { localStorage.setItem('goods', JSON.stringify(goods)); }, [goods]);
  useEffect(() => { localStorage.setItem('passagers', JSON.stringify(passagers)); }, [passagers]);
  useEffect(() => { localStorage.setItem('passagerShipments', JSON.stringify(passagerShipments)); }, [passagerShipments]);
  useEffect(() => { localStorage.setItem('treasuryTransactions', JSON.stringify(treasuryTransactions)); }, [treasuryTransactions]);
  useEffect(() => { localStorage.setItem('dispatches', JSON.stringify(dispatches)); }, [dispatches]);
  useEffect(() => { localStorage.setItem('transfers', JSON.stringify(transfers)); }, [transfers]);
  useEffect(() => { localStorage.setItem('passagerExchanges', JSON.stringify(passagerExchanges)); }, [passagerExchanges]);
  useEffect(() => { localStorage.setItem('saisieRows', JSON.stringify(saisieRows)); }, [saisieRows]);
  useEffect(() => { localStorage.setItem('activityLogs', JSON.stringify(activityLogs)); }, [activityLogs]);
  useEffect(() => {
    const handleLogUpdate = () => {
      try {
        const raw = localStorage.getItem('activityLogs');
        if (raw) setActivityLogs(JSON.parse(raw));
      } catch {}
    };
    window.addEventListener('activity_log_updated', handleLogUpdate);
    return () => window.removeEventListener('activity_log_updated', handleLogUpdate);
  }, []);
  useEffect(() => {
    if (Array.isArray(users)) {
      const { cleanUsers } = deduplicateSystemUsers(users);
      localStorage.setItem('system_users', JSON.stringify(cleanUsers));
    }
  }, [users]);
  useEffect(() => { localStorage.setItem('nextId', nextId.toString()); }, [nextId]);

  const [currentUser, setCurrentUser] = useState<User | null>(() => ({
    id: 'admin', username: 'المدير', role: UserRole.MANAGER, createdAt: Date.now()
  }));

  const addActivityLog = (action: string, details: string, previousData?: string, newData?: string) => {
    recordGlobalActivityLog(action, details, previousData, newData);
  };

  const expenses = useMemo(() => {
    return treasuryTransactions
      .filter(tx => tx.category === 'مصروف تركيا' || tx.category === 'مصروف الجزائر' || tx.category === TreasuryCategory.Expense)
      .map(tx => {
        const related = treasuryTransactions.find(t => t.relatedGoodId === tx.id);
        return {
          id: tx.id,
          description: tx.note || '',
          amount: tx.amount,
          currency: tx.currency as Currency,
          office: tx.office as 'turkey' | 'algeria',
          date: tx.createdAt,
          costDA: (tx.currency === Currency.TRY) ? undefined : (related ? related.amount : undefined)
        };
      });
  }, [treasuryTransactions]);

  const handleAddExpense = (description: string, amount: number, currency: Currency, office: 'turkey' | 'algeria', costDA?: number) => {
    const id = `TR-EXP-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newTxs: TreasuryTransaction[] = [{
      id,
      amount,
      currency: office === 'algeria' ? Currency.DA : currency,
      type: 'expense',
      category: office === 'algeria' ? 'مصروف الجزائر' : 'مصروف تركيا',
      note: description,
      createdAt: Date.now(),
      office
    }];

    if (office === 'turkey' && costDA && currency !== Currency.TRY) {
      newTxs.push({
        id: `${id}-DA`,
        amount: costDA,
        currency: Currency.DA,
        type: 'expense',
        category: 'مصروف تركيا (تحويل)',
        note: `تكلفة تحويل: ${description}`,
        createdAt: Date.now(),
        office: 'algeria',
        relatedGoodId: id,
        amounts: [{
          value: amount,
          currency: currency,
          exchangeRate: costDA / amount
        }]
      });
    }

    setTreasuryTransactions(prev => [...newTxs, ...prev]);
    newTxs.forEach(tx => saveSupabaseDoc('treasuryTransactions', tx));
    addActivityLog('إضافة مصروف', `إضافة مصروف بقيمة ${amount} ${office === 'algeria' ? 'DA' : currency} في مكتب ${office === 'turkey' ? 'تركيا' : 'الجزائر'} - ${description}`, undefined, JSON.stringify(newTxs[0]));
  };

  const handleDeleteExpense = (id: string) => {
    const target = treasuryTransactions.find(t => t.id === id);
    if (target) {
      setTreasuryTransactions(prev => prev.filter(t => t.id !== id && t.relatedGoodId !== id));
      deleteFromLocalAndCloud('treasuryTransactions', id);
      if (target.relatedGoodId) deleteFromLocalAndCloud('treasuryTransactions', target.relatedGoodId);
      addActivityLog('حذف مصروف', `حذف مصروف بقيمة ${target.amount} ${target.currency} من مكتب ${target.office === 'turkey' ? 'تركيا' : 'الجزائر'} - ${target.note}`, JSON.stringify(target), undefined);
    } else {
      setTreasuryTransactions(prev => prev.filter(t => t.id !== id && t.relatedGoodId !== id));
      deleteFromLocalAndCloud('treasuryTransactions', id);
    }
  };

  // Modal States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isPassagerFormOpen, setIsPassagerFormOpen] = useState(false);
  const [isShipmentFormOpen, setIsShipmentFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | undefined>(undefined);
  const [editingGood, setEditingGood] = useState<Good | undefined>(undefined);
  const [editingPassager, setEditingPassager] = useState<Passager | undefined>(undefined);
  const [editingShipment, setEditingShipment] = useState<PassagerShipment | undefined>(undefined);
  const [activeWarehouseItem, setActiveWarehouseItem] = useState<Good | null>(null);

  const [viewingShipment, setViewingShipment] = useState<PassagerShipment | undefined>();
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [settlementTarget, setSettlementTarget] = useState<{ good: Good, type: 'store' | 'bag' } | null>(null);
  const [dispatchTarget, setDispatchTarget] = useState<{ customerCode: string, contents: any[] } | null>(null);
  const [expandedGoodId, setExpandedGoodId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingGoodId, setDeletingGoodId] = useState<string | null>(null);
  const [deletingShipmentId, setDeletingShipmentId] = useState<string | null>(null);
  const [showShipmentSuccess, setShowShipmentSuccess] = useState(false);
  const [selectedPassagerId, setSelectedPassagerId] = useState<string | null>(null);

  const isSyncingRef = useRef(false);
  const isResettingRef = useRef(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [initialSyncDone, setInitialSyncDone] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<'IDLE' | 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'CLOSED' | 'TIMED_OUT'>('IDLE');

  const triggerCloudSync = async (silent = true) => {
    if (isSyncing || isResettingRef.current) return;
    setIsSyncing(true);
    isSyncingRef.current = true;
    if (!silent) setSyncError(null);
    try {
      const res = await syncAllDataBidirectional();
      if (res.success && res.data && !isResettingRef.current) {
        const cloudData = res.data;
        
        // Read global wipe timestamp from cloud or local
        const lastWipeRow = cloudData.system_config?.find((r: any) => r.id === 'last_data_wipe_timestamp');
        let lastWipeTime = parseInt(localStorage.getItem('last_data_wipe_timestamp') || '0', 10);

        if (lastWipeRow && lastWipeRow.data?.value) {
          const cloudWipeTime = parseInt(lastWipeRow.data.value, 10);
          if (cloudWipeTime > lastWipeTime) {
            lastWipeTime = cloudWipeTime;
            localStorage.setItem('last_data_wipe_timestamp', cloudWipeTime.toString());
          }
        }

        // Helper to merge local and cloud while honoring soft-delete tombstones and wipe timestamps
        const mergeData = (colName: string, cloudItems: any[], localItems: any[], setter: (val: any[]) => void) => {
          if (isResettingRef.current) return;
          if (colName === 'system_users') {
            const activeCloudUsers = (cloudItems || []).filter((u: any) => u && u.id && u.isDeleted !== true);
            const { cleanUsers } = deduplicateSystemUsers(activeCloudUsers);
            localStorage.setItem('system_users', JSON.stringify(cleanUsers));
            setUsers(cleanUsers);
            return;
          }

          const isWipedCol = WIPED_COLLECTIONS.includes(colName);
          const tombstones = getLocalTombstones(colName);

          // Identify soft-deleted IDs from cloud
          const deletedCloudIds = new Set(
            (cloudItems || [])
              .filter((item: any) => item && item.isDeleted === true)
              .map((item: any) => String(item.id || item.code || item.uuid || ''))
          );

          // Filter valid cloud items (not deleted, not tombstoned, not prior to last wipe)
          const validCloudItems = (cloudItems || []).filter((item: any) => {
            if (!item || item.isDeleted === true) return false;
            if (isItemTombstoned(item, tombstones)) return false;
            if (isWipedCol && lastWipeTime > 0) {
              const itemTime = item.updatedAt || item.createdAt || 0;
              if (itemTime <= lastWipeTime) return false;
            }
            return true;
          });

          // Filter valid local items (not deleted, not tombstoned, not marked deleted in cloud, not prior to last wipe)
          const validLocalItems = (localItems || []).filter((item: any) => {
            if (!item || item.isDeleted === true || item.isEmpty === true) return false;
            const idStr = String(item.id || item.code || item.uuid || '');
            if (!idStr || deletedCloudIds.has(idStr)) return false;
            if (isItemTombstoned(item, tombstones)) return false;
            if (isWipedCol && lastWipeTime > 0) {
              const itemTime = item.updatedAt || item.createdAt || 0;
              if (itemTime <= lastWipeTime) return false;
            }
            return true;
          });

          const cloudIds = new Set(validCloudItems.map((item: any) => String(item.id || item.code || item.uuid || '')));
          const localOnly = validLocalItems.filter((item: any) => {
            const idStr = String(item.id || item.code || item.uuid || '');
            return idStr && !cloudIds.has(idStr);
          });

          if (localOnly.length > 0 && !isResettingRef.current) {
            // Upload local-only items to cloud
            localOnly.forEach(item => saveSupabaseDoc(colName, item));
          }

          let combined = [...validCloudItems, ...localOnly];

          if (colName === 'customers') {
            setter(normalizeCustomers(combined, true));
          } else {
            setter(combined);
          }
        };

        mergeData('customers', cloudData.customers || [], customers, setCustomers);
        mergeData('goods', cloudData.goods || [], goods, setGoods);
        mergeData('passagers', cloudData.passagers || [], passagers, setPassagers);
        mergeData('passagerShipments', cloudData.passagerShipments || [], passagerShipments, setPassagerShipments);
        mergeData('treasuryTransactions', cloudData.treasuryTransactions || [], treasuryTransactions, setTreasuryTransactions);
        mergeData('dispatches', cloudData.dispatches || [], dispatches, setDispatches);
        mergeData('transfers', cloudData.transfers || [], transfers, setTransfers);
        mergeData('passagerExchanges', cloudData.passagerExchanges || [], passagerExchanges, setPassagerExchanges);
        mergeData('saisieRows', cloudData.saisieRows || [], saisieRows, setSaisieRows);
        mergeData('activityLogs', cloudData.activityLogs || [], activityLogs, setActivityLogs);
        mergeData('system_users', cloudData.system_users || [], users, setUsers);

        // Sync nextId from Supabase system_config
        const nextIdRow = cloudData.system_config?.find((r: any) => r.id === 'nextId');
        if (nextIdRow && nextIdRow.data?.value) {
          const cloudNextId = parseInt(nextIdRow.data.value, 10);
          if (cloudNextId > nextId) setNextId(cloudNextId);
        }

        // Sync company logo
        const logoRow = cloudData.system_config?.find((r: any) => r.id === 'company_logo');
        if (logoRow) {
          const cloudLogoValue = logoRow.data?.value;
          const cloudLogoUpdatedAt = logoRow.data?.updatedAt || 0;
          const localLogoUpdatedAt = parseInt(localStorage.getItem('company_logo_updatedAt') || '0', 10);
          const currentLocalLogo = localStorage.getItem('company_logo');
          
          if (cloudLogoValue) {
            if (!currentLocalLogo || cloudLogoUpdatedAt >= localLogoUpdatedAt || currentLocalLogo !== cloudLogoValue) {
              localStorage.setItem('company_logo', cloudLogoValue);
              localStorage.setItem('company_logo_updatedAt', String(cloudLogoUpdatedAt || Date.now()));
              window.dispatchEvent(new Event('storage'));
              window.dispatchEvent(new Event('company_logo_updated'));
            }
          } else if (!cloudLogoValue && cloudLogoUpdatedAt > localLogoUpdatedAt) {
            localStorage.removeItem('company_logo');
            localStorage.setItem('company_logo_updatedAt', String(cloudLogoUpdatedAt));
            window.dispatchEvent(new Event('storage'));
            window.dispatchEvent(new Event('company_logo_updated'));
          }
        }

        setLastSyncedTime(Date.now());
        setInitialSyncDone(true);
      } else {
        if (!silent) setSyncError(res.error || 'فشلت المزامنة مع السيرفر');
      }
    } catch (err: any) {
      console.error('Sync error:', err);
      if (!silent) setSyncError(err.message || 'فشلت المزامنة - خطأ في الاتصال');
    } finally {
      setIsSyncing(false);
    }
  };

  // Sync nextId to cloud
  useEffect(() => {
    if (nextId > 1 && !isResettingRef.current) {
      const saveId = async () => {
        try {
          await saveSupabaseDoc('system_config', { id: 'nextId', value: nextId.toString() });
        } catch (err) {}
      };
      saveId();
    }
  }, [nextId]);

  // Real-time synchronization effect
  useEffect(() => {
    let activeCleanup: (() => void) | null = null;

    const initialize = async () => {
      // 1. Initial pull from cloud
      await triggerCloudSync(true);
      
      const filterRealtimeItems = (colName: string, rawItems: any[]) => {
        const lastWipeTime = parseInt(localStorage.getItem('last_data_wipe_timestamp') || '0', 10);
        const isWipedCol = WIPED_COLLECTIONS.includes(colName);
        const tombstones = getLocalTombstones(colName);

        return (rawItems || []).filter((item: any) => {
          if (!item || item.isDeleted === true) return false;
          if (isItemTombstoned(item, tombstones)) return false;
          if (isWipedCol && lastWipeTime > 0) {
            const itemTime = item.updatedAt || item.createdAt || 0;
            if (itemTime <= lastWipeTime) return false;
          }
          return true;
        });
      };

      // 2. Setup real-time listener
      const cleanup = setupRealtimeListeners((colName, items) => {
        if (isResettingRef.current) return;
        if (colName === 'customers') {
          setCustomers(normalizeCustomers(filterRealtimeItems('customers', items)));
        } else if (colName === 'goods') {
          setGoods(filterRealtimeItems('goods', items));
        } else if (colName === 'passagers') {
          setPassagers(filterRealtimeItems('passagers', items));
        } else if (colName === 'passagerShipments') {
          setPassagerShipments(filterRealtimeItems('passagerShipments', items));
        } else if (colName === 'treasuryTransactions') {
          setTreasuryTransactions(filterRealtimeItems('treasuryTransactions', items));
        } else if (colName === 'dispatches') {
          setDispatches(filterRealtimeItems('dispatches', items));
        } else if (colName === 'transfers') {
          setTransfers(filterRealtimeItems('transfers', items));
        } else if (colName === 'passagerExchanges') {
          setPassagerExchanges(filterRealtimeItems('passagerExchanges', items));
        } else if (colName === 'saisieRows') {
          setSaisieRows(filterRealtimeItems('saisieRows', items));
        } else if (colName === 'activityLogs') {
          setActivityLogs(filterRealtimeItems('activityLogs', items));
        } else if (colName === 'system_users') {
          const { cleanUsers, duplicateIdsToDelete } = deduplicateSystemUsers(items);
          if (duplicateIdsToDelete.length > 0) {
            duplicateIdsToDelete.forEach(dupId => deleteSupabaseDoc('system_users', dupId));
          }
          localStorage.setItem('system_users', JSON.stringify(cleanUsers));
          setUsers(cleanUsers);
        } else if (colName === 'system_config') {
          // items here is an array of { id, data }
          items.forEach((row: any) => {
            const rowId = row.id || row.data?.id;
            const rowValue = row.data?.value || row.value;

            if (rowId === 'last_data_wipe_timestamp' && rowValue) {
              const currentWipe = parseInt(localStorage.getItem('last_data_wipe_timestamp') || '0', 10);
              const newWipe = parseInt(rowValue, 10);
              if (newWipe > currentWipe) {
                localStorage.setItem('last_data_wipe_timestamp', rowValue);
                WIPED_COLLECTIONS.forEach(col => localStorage.removeItem(col));
                setGoods([]);
                setPassagerShipments([]);
                setTreasuryTransactions([]);
                setDispatches([]);
                setTransfers([]);
                setPassagerExchanges([]);
                setSaisieRows([]);
                setActivityLogs([]);
              }
            }

            if (rowId === 'nextId' && rowValue) {
              setNextId(parseInt(rowValue, 10));
            }
            if (rowId === 'company_logo') {
              const cloudLogoValue = row.data?.value;
              const cloudLogoUpdatedAt = row.data?.updatedAt || 0;
              const localLogoUpdatedAt = parseInt(localStorage.getItem('company_logo_updatedAt') || '0', 10);
              const currentLocalLogo = localStorage.getItem('company_logo');
              
              if (cloudLogoValue) {
                if (!currentLocalLogo || cloudLogoUpdatedAt >= localLogoUpdatedAt || currentLocalLogo !== cloudLogoValue) {
                  localStorage.setItem('company_logo', cloudLogoValue);
                  localStorage.setItem('company_logo_updatedAt', String(cloudLogoUpdatedAt || Date.now()));
                  window.dispatchEvent(new Event('storage'));
                  window.dispatchEvent(new Event('company_logo_updated'));
                }
              } else if (!cloudLogoValue && cloudLogoUpdatedAt > localLogoUpdatedAt) {
                localStorage.removeItem('company_logo');
                localStorage.setItem('company_logo_updatedAt', String(cloudLogoUpdatedAt));
                window.dispatchEvent(new Event('storage'));
                window.dispatchEvent(new Event('company_logo_updated'));
              }
            }
          });
        }
      }, (status) => {
        setRealtimeStatus(status as any);
      });
      activeCleanup = cleanup;
    };

    initialize();

    return () => {
      if (activeCleanup) activeCleanup();
    };
  }, []);

  // Permanent Background Auto-Sync
  useEffect(() => {
    // Sync every 12 seconds when subscribed to realtime as backup, or every 5 seconds if fallback needed
    const pollInterval = realtimeStatus === 'SUBSCRIBED' ? 12000 : 5000;
    const interval = setInterval(() => {
      if (!isSyncing && !isResettingRef.current) {
        triggerCloudSync(true); // silent background sync
      }
    }, pollInterval);
    return () => {
      clearInterval(interval);
    };
  }, [realtimeStatus, isSyncing]);

  // Logic Memos
  const customerBalances = useMemo(() => {
    const balances: Record<string, { eur: number, usd: number }> = {};
    customers.forEach(c => { if (!c.isEmpty) balances[c.id] = { eur: 0, usd: 0 }; });
    transfers.forEach(t => {
      if (balances[t.customerCode]) {
        if (t.currency === Currency.EUR) balances[t.customerCode].eur += (t.targetAmount || 0);
        else if (t.currency === Currency.USD) balances[t.customerCode].usd += (t.targetAmount || 0);
      }
    });
    goods.forEach(g => {
      if (balances[g.customerCode]) {
        if (g.deductionAmount && g.deductionCurrency) {
          if (g.deductionCurrency === Currency.EUR) balances[g.customerCode].eur -= g.deductionAmount;
          else if (g.deductionCurrency === Currency.USD) balances[g.customerCode].usd -= g.deductionAmount;
        } else {
          const initialPayments = g.paidAmounts || [];
          const settlementPayments = g.settlements?.flatMap(s => s.amounts) || [];
          [...initialPayments, ...settlementPayments].forEach(amt => {
            if (amt.currency === Currency.EUR) balances[g.customerCode].eur -= amt.value;
            else if (amt.currency === Currency.USD) balances[g.customerCode].usd -= amt.value;
          });
        }
      }
    });
    treasuryTransactions.forEach(tx => {
      if (tx.customerCode && balances[tx.customerCode]) {
        const isTransferOrGood = tx.relatedGoodId || tx.transferId || 
                                tx.category === 'رصيد حوالة' || 
                                tx.category === 'خصم رصيد (مشتريات)' || 
                                tx.category === TreasuryCategory.MerchantPayment ||
                                tx.category === 'حوالة زبون' ||
                                tx.isAutomatic;
        if (!isTransferOrGood) {
          const amt = tx.amount || 0;
          if (tx.currency === Currency.EUR) balances[tx.customerCode].eur += (tx.type === 'income' ? amt : -amt);
          else if (tx.currency === Currency.USD) balances[tx.customerCode].usd += (tx.type === 'income' ? amt : -amt);
        }
      }
    });
    return balances;
  }, [customers, treasuryTransactions, transfers, goods]);

  const computedTurkeyTransactions = useMemo(() => {
    const autoTx: TreasuryTransaction[] = [];
    goods.forEach(g => {
      const goodAmounts: Amount[] = [];
      const currencies = new Set<string>();
      const payments = (g.partialPaidAmounts && g.partialPaidAmounts.length > 0) ? g.partialPaidAmounts : (g.isPaidDebt ? [] : g.paidAmounts);
      payments.forEach(p => currencies.add(p.currency));
      (g.returnAmounts || []).forEach(r => currencies.add(r.currency));
      const bagFees = (g.partialBagFeeAmounts && g.partialBagFeeAmounts.length > 0) ? g.partialBagFeeAmounts : (g.isBagFeeDebt ? [] : g.bagFees);
      bagFees.forEach(b => currencies.add(b.currency));

      currencies.forEach(curr => {
        const payVal = payments.filter(p => p.currency === curr).reduce((acc, p) => acc + p.value, 0);
        const retVal = (g.returnAmounts || []).filter(r => r.currency === curr).reduce((acc, r) => acc + r.value, 0);
        const feeVal = bagFees.filter(b => b.currency === curr).reduce((acc, b) => acc + b.value, 0);
        const net = payVal - retVal - feeVal;
        if (Math.abs(net) > 0.001) {
          goodAmounts.push({ value: Math.abs(net), currency: curr as Currency, exchangeRate: 1, type: net > 0 ? 'expense' : 'income' });
        }
      });

      if (goodAmounts.length > 0) {
        autoTx.push({
          id: `auto-good-${g.id}`,
          amount: goodAmounts[0].value,
          currency: goodAmounts[0].currency,
          amounts: goodAmounts,
          type: 'expense',
          category: TreasuryCategory.MerchantPayment,
          note: '',
          customerCode: g.customerCode,
          storeName: g.storeName,
          createdAt: g.createdAt,
          office: 'turkey',
          relatedGoodId: g.id,
          isAutomatic: true
        });
      }
    });

    passagerExchanges.forEach(ex => {
      if (ex.amount > 0) {
        const passager = passagers.find(p => p.id === ex.passagerId);
        const isBuy = ex.type === 'buy' || !ex.type;
        autoTx.push({
          id: `auto-passager-ex-${ex.id}`,
          amount: ex.amount,
          currency: ex.currency as Currency,
          type: isBuy ? 'income' : 'expense',
          category: isBuy ? 'استلام عملة (بساجي)' : 'تسليم عملة (بساجي)',
          note: `${isBuy ? 'شراء' : 'بيع'} - ${passager?.fullName || ex.passagerId}`,
          exchangeRate: ex.exchangeRate,
          createdAt: ex.createdAt,
          office: 'turkey',
          relatedGoodId: 'exchange',
          isAutomatic: true
        });
      }
    });

    const manual = treasuryTransactions.filter(t => 
      (!t.office || t.office === 'turkey') && 
      t.currency !== Currency.DA &&
      !t.isAutomatic && !t.relatedGoodId && !t.transferId &&
      t.category !== 'رصيد حوالة' && t.category !== 'خصم رصيد (مشتريات)' &&
      t.category !== TreasuryCategory.MerchantPayment && t.category !== 'حوالة زبون'
    );
    
    return [...manual, ...autoTx].sort((a, b) => b.createdAt - a.createdAt);
  }, [goods, transfers, passagerExchanges, treasuryTransactions, passagers]);

  const treasuryBalances = useMemo(() => {
    const balances: Record<string, { total: number; confirmed: number; expected: number }> = { 
      [Currency.EUR]: { total: 0, confirmed: 0, expected: 0 }, 
      [Currency.USD]: { total: 0, confirmed: 0, expected: 0 }, 
      [Currency.TRY]: { total: 0, confirmed: 0, expected: 0 } 
    };
    computedTurkeyTransactions.forEach(tx => {
      const processEntry = (amount: number, curr: Currency, entryType?: 'income' | 'expense') => {
        if (curr in balances) {
          const type = entryType || tx.type;
          balances[curr].total += (type === 'income' ? amount : -amount);
        }
      };

      if (tx.amounts && tx.amounts.length > 0) {
        tx.amounts.forEach(a => processEntry(a.value, a.currency, a.type));
      } else {
        processEntry(tx.amount, tx.currency as Currency);
      }
    });
    return balances;
  }, [computedTurkeyTransactions]);

  // Handlers
  const resetAllDataState = async () => {
    isResettingRef.current = true;
    const now = Date.now();
    const nowStr = now.toString();

    // 1. Immediately reset operational React state in memory to empty (preserving customers & passagers)
    setGoods([]);
    setPassagerShipments([]);
    setTreasuryTransactions([]);
    setDispatches([]);
    setTransfers([]);
    setPassagerExchanges([]);
    setSaisieRows([]);
    setActivityLogs([]);

    const collectionsToWipe = [
      'goods',
      'passagerShipments',
      'treasuryTransactions',
      'dispatches',
      'transfers',
      'passagerExchanges',
      'saisieRows',
      'activityLogs',
      'expenses'
    ];

    // 2. Set wipe timestamp locally and in cloud
    localStorage.setItem('last_data_wipe_timestamp', nowStr);
    try {
      await saveSupabaseDoc('system_config', {
        id: 'last_data_wipe_timestamp',
        value: nowStr,
        updatedAt: now
      });
    } catch (e) {
      console.warn('Error saving last_data_wipe_timestamp:', e);
    }

    // 3. Clear transactional collections from Supabase
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        for (const col of collectionsToWipe) {
          try {
            await supabase
              .from('dnl_sync_data')
              .delete()
              .eq('collection', col);
          } catch (e) {
            console.warn(`Error deleting ${col} from Supabase:`, e);
          }
        }

        // Re-upsert active users to preserve system_users in Supabase
        let systemUsersLocal: any[] = [];
        try {
          systemUsersLocal = JSON.parse(localStorage.getItem('system_users') || '[]');
        } catch {}
        const activeUsersLocal = systemUsersLocal.filter((u: any) => u && !u.isDeleted);
        for (const usr of activeUsersLocal) {
          try {
            await supabase.from('dnl_sync_data').upsert({
              collection: 'system_users',
              id: usr.id,
              data: usr,
              updated_at: now
            }, { onConflict: 'collection,id' });
          } catch (e) {}
        }
      }
    } catch (sbErr) {
      console.warn('Supabase error during reset:', sbErr);
    }

    // 4. Clear localStorage for wiped collections
    collectionsToWipe.forEach(col => {
      localStorage.removeItem(col);
    });

    // Clear tombstones except protected collections (system_users, customers, passagers, system_config)
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith('tombstone_')) {
        const isProtected = key.includes('system_users') || key.includes('customers') || key.includes('passagers') || key.includes('system_config');
        if (!isProtected) {
          localStorage.removeItem(key);
        }
      }
    });

    // Record the activity log for wipe
    recordGlobalActivityLog('تفريغ قاعدة البيانات', 'تم تفريغ وحذف جميع سجلات العمليات والبضائع مع الحفاظ على الزبائن والمسافرين من قبل المدير');
  };

  const handleResetSystem = () => {
    const keysToKeep = ['customers', 'nextId', 'passagers', 'system_users', 'active_operator', 'active_role', 'active_office', 'active_permissions', 'current_user', 'active_user_password', 'company_logo'];
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (!keysToKeep.includes(key) && !key.startsWith('tombstone_customers') && !key.startsWith('tombstone_passagers') && !key.startsWith('tombstone_system_users')) {
        localStorage.removeItem(key);
      }
    });
    window.location.reload();
  };

  const handleAddCustomer = (data: Omit<Customer, 'id' | 'createdAt' | 'isEmpty'>, requestedId?: string) => {
    let finalId = '';
    let newCustomerData: Customer;
    if (requestedId) {
      const existingSlotIndex = customers.findIndex(c => c.id === requestedId);
      if (existingSlotIndex !== -1) {
        newCustomerData = { ...data, id: requestedId, createdAt: Date.now(), isEmpty: false };
        const updatedCustomers = [...customers];
        updatedCustomers[existingSlotIndex] = newCustomerData;
        setCustomers(updatedCustomers);
        finalId = requestedId;
      } else {
        newCustomerData = { ...data, id: requestedId, createdAt: Date.now(), isEmpty: false };
        const currentList = [...customers, newCustomerData];
        const maxId = Math.max(...currentList.map(c => parseInt(c.id, 10)));
        const existingIds = new Set(currentList.map(c => c.id));
        for (let i = 1; i <= maxId; i++) {
          const idStr = i.toString().padStart(3, '0');
          if (!existingIds.has(idStr)) currentList.push({ id: idStr, createdAt: Date.now(), isEmpty: true });
        }
        setCustomers(currentList.sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10)));
        setNextId(maxId + 1);
        finalId = requestedId;
      }
    } else {
      const emptySlots = customers.filter(c => c.isEmpty);
      if (emptySlots.length > 0) {
        const lowestEmptySlot = emptySlots.reduce((prev, curr) => parseInt(curr.id, 10) < parseInt(prev.id, 10) ? curr : prev);
        newCustomerData = { ...data, id: lowestEmptySlot.id, createdAt: Date.now(), isEmpty: false };
        setCustomers(prev => prev.map(c => c.id === lowestEmptySlot.id ? newCustomerData : c));
        finalId = lowestEmptySlot.id;
      } else {
        const maxId = customers.reduce((max, c) => Math.max(max, parseInt(c.id, 10)), 0);
        const newId = (maxId + 1).toString().padStart(3, '0');
        newCustomerData = { ...data, id: newId, createdAt: Date.now(), isEmpty: false };
        setCustomers(prev => [...prev, newCustomerData].sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10)));
        setNextId(maxId + 2);
        finalId = newId;
      }
    }
    saveToLocalAndCloud('customers', newCustomerData);
    addActivityLog('إضافة زبون', `تم تسجيل زبون جديد بكود ${finalId} والاسم: ${data.fullName || 'بدون اسم'}`, undefined, JSON.stringify(newCustomerData));
    setIsFormOpen(false);
  };

  const handleEditCustomer = (data: Omit<Customer, 'id' | 'createdAt' | 'isEmpty'>) => {
    if (!editingCustomer) return;
    const isNew = editingCustomer.isEmpty;
    const updated = { ...editingCustomer, ...data, isEmpty: false, updatedAt: Date.now() };
    addActivityLog(
      isNew ? 'إضافة زبون' : 'تعديل زبون', 
      isNew ? `تم تسجيل زبون جديد في كود فارغ ${editingCustomer.id} والاسم: ${data.fullName || 'بدون اسم'}` : `تم تعديل بيانات الزبون ذو الكود ${editingCustomer.id} والاسم الجديد: ${data.fullName || 'بدون اسم'}`,
      JSON.stringify(editingCustomer),
      JSON.stringify(updated)
    );
    setCustomers(prev => prev.map(c => c.id === editingCustomer.id ? updated : c));
    saveToLocalAndCloud('customers', updated);
    setEditingCustomer(undefined);
    setIsFormOpen(false);
  };

  const confirmDeleteCustomer = () => {
    if (deletingId) {
      const targetCust = customers.find(c => c.id === deletingId);
      // Referential Integrity Check
      const hasGoods = goods.some(g => g.customerCode === deletingId);
      const hasTransfers = transfers.some(t => t.customerCode === deletingId);
      const hasDispatches = dispatches.some(d => d.customerCode === deletingId);
      
      if (hasGoods || hasTransfers || hasDispatches) {
        alert('لا يمكن حذف هذا الزبون لوجود عمليات (بضائع، حوالات، أو تسليمات) مسجلة باسمه. يرجى حذف العمليات المرتبطة أولاً.');
        setDeletingId(null);
        return;
      }

      addActivityLog('حذف زبون', `تم حذف وتصفير الزبون ذو الكود ${deletingId}`, targetCust ? JSON.stringify(targetCust) : undefined, undefined);
      setCustomers(prev => prev.map(c => c.id === deletingId ? { id: c.id, createdAt: Date.now(), isEmpty: true } : c));
      deleteFromLocalAndCloud('customers', deletingId);
      setDeletingId(null);
    }
  };

  const handleAddGood = (data: Omit<Good, 'id' | 'createdAt'>) => {
    const newId = Date.now().toString();
    const createdAt = Date.now();
    const newGood: Good = { ...data, id: newId, createdAt };
    
    // Check for negative balance
    if (data.deductionAmount && data.deductionCurrency && (data.deductionCurrency === Currency.EUR || data.deductionCurrency === Currency.USD)) {
      const balance = customerBalances[data.customerCode]?.[data.deductionCurrency === Currency.EUR ? 'eur' : 'usd'] || 0;
      if (balance < data.deductionAmount) {
        const deficit = data.deductionAmount - balance;
        const newTransfer: Transfer = {
          id: `deficit-${Date.now()}`,
          customerCode: data.customerCode,
          targetAmount: deficit,
          currency: data.deductionCurrency as any,
          exchangeRate: 0,
          requiredDA: 0,
          receivedDA: 0,
          receivedForeign: 0,
          createdAt: Date.now() + 1,
          note: `عجز مالي تلقائي (مشتريات)`,
          isDeficit: true
        };
        setTransfers(prev => [newTransfer, ...prev]);
        saveToLocalAndCloud('transfers', newTransfer);
      }
    }

    addActivityLog('إضافة بضاعة', `تم تسجيل شراء بضاعة للمحل "${data.storeName}" كود الزبون: ${data.customerCode} بعدد طرود: ${data.packageCount}`, undefined, JSON.stringify(newGood));
    setGoods(prev => [newGood, ...prev]);
    saveToLocalAndCloud('goods', newGood);
    setView('turkey');
  };

  const handleEditGood = (data: Omit<Good, 'id' | 'createdAt'>) => {
    if (!editingGood) return;
    const updated = { ...editingGood, ...data, updatedAt: Date.now() };
    
    // Check for negative balance difference
    if (data.deductionAmount && data.deductionCurrency && (data.deductionCurrency === Currency.EUR || data.deductionCurrency === Currency.USD)) {
      // Re-calculate balance as if the current good didn't exist
      const prevDeduction = editingGood.deductionAmount || 0;
      const prevCurrency = editingGood.deductionCurrency;
      
      let balance = customerBalances[data.customerCode]?.[data.deductionCurrency === Currency.EUR ? 'eur' : 'usd'] || 0;
      if (prevCurrency === data.deductionCurrency) {
        balance += prevDeduction; // Add back previous deduction to check true available
      }
      
      if (balance < data.deductionAmount) {
        const deficit = data.deductionAmount - balance;
        const newTransfer: Transfer = {
          id: `deficit-${Date.now()}`,
          customerCode: data.customerCode,
          targetAmount: deficit,
          currency: data.deductionCurrency as any,
          exchangeRate: 0,
          requiredDA: 0,
          receivedDA: 0,
          receivedForeign: 0,
          createdAt: Date.now() + 1,
          note: `عجز مالي تلقائي (تعديل مشتريات)`,
          isDeficit: true
        };
        setTransfers(prev => [newTransfer, ...prev]);
        saveToLocalAndCloud('transfers', newTransfer);
      }
    }

    addActivityLog(
      'تعديل بضاعة', 
      `تم تعديل بضاعة المحل "${data.storeName}" كود الزبون: ${data.customerCode}`,
      JSON.stringify(editingGood),
      JSON.stringify(updated)
    );
    setGoods(prev => prev.map(g => g.id === editingGood.id ? updated : g));
    saveToLocalAndCloud('goods', updated);
    setEditingGood(undefined);
    setView('turkey');
  };

  const confirmDeleteGood = () => {
    if (deletingGoodId) {
      const targetGood = goods.find(g => g.id === deletingGoodId);
      if (targetGood) {
        // Referential Integrity Check: Is this good in any shipment?
        const isInShipment = passagerShipments.some(s => 
          s.items.some(item => item.warehouseGoodId === deletingGoodId)
        );

        if (isInShipment) {
          alert('لا يمكن حذف هذه البضاعة لأنها مدرجة بالفعل في فيشة شحن. يرجى حذفها من الفيشة أولاً.');
          setDeletingGoodId(null);
          return;
        }

        addActivityLog('حذف بضاعة', `تم حذف بضاعة المحل "${targetGood.storeName}" كود الزبون: ${targetGood.customerCode}`, JSON.stringify(targetGood), undefined);
      }
      setGoods(prev => prev.filter(g => g.id !== deletingGoodId));
      deleteFromLocalAndCloud('goods', deletingGoodId);
      setDeletingGoodId(null);
    }
  };

  const handleSaveSettlement = (settlementData: Omit<Settlement, 'id'>) => {
    if (!settlementTarget) return;
    const { good, type } = settlementTarget;
    const newSettlement: Settlement = { ...settlementData, id: Date.now().toString() };
    const amtStr = newSettlement.amounts.map(a => `${a.value} ${a.currency}`).join(', ');
    setGoods(prev => prev.map(g => {
      if (g.id !== good.id) return g;
      const updated = { ...g, settlements: [...(g.settlements || []), newSettlement] };
      if (type === 'store') {
        const currentPartial = (updated.partialPaidAmounts || []).map(a => ({ ...a }));
        newSettlement.amounts.forEach(sa => {
          const idx = currentPartial.findIndex(pa => pa.currency === sa.currency);
          if (idx !== -1) currentPartial[idx].value += sa.value; else currentPartial.push({ ...sa });
        });
        updated.partialPaidAmounts = currentPartial;
        const baseCurrency = updated.paidAmounts[0]?.currency || Currency.USD;
        let totalDueBase = 0, totalPaidBase = 0;
        updated.paidAmounts.forEach(na => totalDueBase += na.value);
        (updated.partialPaidAmounts || []).forEach(pa => totalPaidBase += (pa.currency === baseCurrency ? pa.value : pa.value * (pa.exchangeRate || 1)));
        if ((totalDueBase - totalPaidBase) <= 0.05) updated.isPaidDebt = false;
      } else {
        const currentPartial = (updated.partialBagFeeAmounts || []).map(a => ({ ...a }));
        newSettlement.amounts.forEach(sa => {
          const idx = currentPartial.findIndex(pa => pa.currency === sa.currency);
          if (idx !== -1) currentPartial[idx].value += sa.value; else currentPartial.push({ ...sa });
        });
        updated.partialBagFeeAmounts = currentPartial;
        const baseCurrency = updated.bagFees[0]?.currency || Currency.TRY;
        let totalDueBase = 0, totalPaidBase = 0;
        updated.bagFees.forEach(na => totalDueBase += na.value);
        (updated.partialBagFeeAmounts || []).forEach(pa => totalPaidBase += (pa.currency === baseCurrency ? pa.value : pa.value * (pa.exchangeRate || 1)));
        if ((totalDueBase - totalPaidBase) <= 0.05) updated.isBagFeeDebt = false;
      }
      addActivityLog(
        type === 'store' ? 'تسليم للمحل' : 'تسديد حق الشوال',
        `تم تسديد ${type === 'store' ? 'دين محل' : 'حق شوال'} للبضاعة الخاصة بالمحل "${good.storeName}" كود الزبون: ${good.customerCode} بمبالغ: ${amtStr}`,
        JSON.stringify(g),
        JSON.stringify(updated)
      );
      saveToLocalAndCloud('goods', updated);
      return updated;
    }));
    setSettlementTarget(null);
  };

  const handleUpdateWarehouseContents = (id: string, contents: WarehouseContent[]) => {
    const targetGood = goods.find(g => g.id === id);
    if (targetGood) {
      const updatedGood = { ...targetGood, contents };
      addActivityLog(
        'تعديل محتويات البضاعة',
        `تم تعديل تفاصيل ومحتويات بضاعة المحل "${targetGood.storeName}" كود الزبون: ${targetGood.customerCode} (${contents.length} نوع محتويات)`,
        JSON.stringify(targetGood),
        JSON.stringify(updatedGood)
      );
    }
    setGoods(prev => prev.map(item => {
      if (item.id === id) {
        const updated = { ...item, contents };
        saveToLocalAndCloud('goods', updated);
        return updated;
      }
      return item;
    }));
  };

  const getRemainingQuantity = (goodId: string, contentId: string, originalQuantity: number) => {
    const taken = passagerShipments.reduce((sum, shipment) => {
      if (editingShipment && shipment.id === editingShipment.id) return sum;
      const itemsForThisContent = (shipment.items || []).filter(item => item.warehouseGoodId === goodId && item.contentId === contentId);
      return sum + itemsForThisContent.reduce((s, i) => {
        // Use receivedQuantity if it is a surplus (greater than quantity)
        const actualReduced = (i.receivedQuantity !== undefined && i.receivedQuantity > i.quantity) 
          ? i.receivedQuantity 
          : i.quantity;
        return s + actualReduced;
      }, 0);
    }, 0);
    return originalQuantity - taken;
  };

  const handleAddPassagerShipment = (data: Omit<PassagerShipment, 'id' | 'createdAt'>) => {
    const passager = passagers.find(p => p.id === data.passagerId);
    const passengerName = passager?.fullName || data.passagerId;
    if (editingShipment) {
      const updated = { ...editingShipment, ...data, passagerName: passengerName, updatedAt: Date.now() };
      addActivityLog(
        'تعديل فيشة شحن', 
        `تم تعديل فيشة شحن رقم ${editingShipment.shipmentNumber} للمسافر ${passengerName}`,
        JSON.stringify({ ...editingShipment, passagerName: passengerName }),
        JSON.stringify(updated)
      );
      setPassagerShipments(prev => prev.map(s => s.id === editingShipment.id ? updated : s));
      saveToLocalAndCloud('passagerShipments', updated);
    } else {
      const normalShipments = passagerShipments.filter(s => !s.isShortageShipment);
      const globalCount = normalShipments.length + 1;
      const passengerCount = normalShipments.filter(s => s.passagerId === data.passagerId).length + 1;
      const shipmentNumber = `${globalCount.toString().padStart(2, '0')}/${passengerCount.toString().padStart(2, '0')}`;
      const newShipment: PassagerShipment = { ...data, passagerName: passengerName, id: `ship_${Date.now()}`, shipmentNumber, createdAt: Date.now() };
      
      addActivityLog('إنشاء فيشة شحن', `تم إنشاء فيشة شحن جديدة للمسافر ${passengerName} بعدد طرود: ${data.items.reduce((sum, i) => sum + i.quantity, 0)}`, undefined, JSON.stringify(newShipment));
      setPassagerShipments(prev => [newShipment, ...prev]);
      saveToLocalAndCloud('passagerShipments', newShipment);
    }
    setEditingShipment(undefined);
    setIsShipmentFormOpen(false);
    setShowShipmentSuccess(true);
    setTimeout(() => setShowShipmentSuccess(false), 3000);
    setView('passager-shipment-view');
  };

  const handleUpdatePassagerShipmentFromArrival = (updated: PassagerShipment, newShortageShipment?: PassagerShipment) => {
    const prevShipment = passagerShipments.find(s => s.id === updated.id);
    const passager = passagers.find(p => p.id === updated.passagerId);
    const passengerName = passager?.fullName || updated.passagerId;
    
    if (updated.status === ShipmentStatus.ARRIVED && prevShipment?.status !== ShipmentStatus.ARRIVED) {
      addActivityLog('تأكيد وصول شحنة', `تأكيد وصول الشحنة رقم ${updated.shipmentNumber || updated.id.slice(0, 5)} للمسافر ${passengerName}`, prevShipment ? JSON.stringify(prevShipment) : undefined, JSON.stringify(updated));
      
      setTreasuryTransactions(prev => {
        const existingTxIndex = prev.findIndex(t => t.shipmentId === updated.id && t.category === 'مصاريف شحن');
        
        if (existingTxIndex !== -1) {
          const updatedTx = {
            ...prev[existingTxIndex],
            amount: updated.paidAmount,
            passagerId: updated.passagerId,
            updatedAt: Date.now()
          };
          saveToLocalAndCloud('treasuryTransactions', updatedTx);
          const newTxs = [...prev];
          newTxs[existingTxIndex] = updatedTx;
          return newTxs;
        } else if (updated.paidAmount > 0) {
          const newTx: TreasuryTransaction = {
            id: `TR-ARR-${Date.now()}`, 
            amount: updated.paidAmount, 
            currency: Currency.DA, 
            type: 'expense',
            category: 'مصاريف شحن', 
            note: `الفيشة #${updated.shipmentNumber || updated.id.slice(0, 5)}`,
            createdAt: Date.now(), 
            office: 'algeria',
            shipmentId: updated.id,
            passagerId: updated.passagerId
          };
          saveToLocalAndCloud('treasuryTransactions', newTx);
          return [newTx, ...prev];
        }
        return prev;
      });
    } else if (updated.status === ShipmentStatus.IN_TRANSIT && prevShipment?.status === ShipmentStatus.ARRIVED) {
      addActivityLog('إلغاء تأكيد وصول', `تم إعادة الشحنة #${updated.shipmentNumber || updated.id.slice(0, 5)} لحالة "في الطريق" للتعديل`, prevShipment ? JSON.stringify(prevShipment) : undefined, JSON.stringify(updated));
      setTreasuryTransactions(prev => {
        const target = prev.find(t => t.shipmentId === updated.id && t.category === 'مصاريف شحن');
        if (target) deleteFromLocalAndCloud('treasuryTransactions', target.id);
        return prev.filter(t => !(t.shipmentId === updated.id && t.category === 'مصاريف شحن'));
      });
    } else if (prevShipment && JSON.stringify(prevShipment) !== JSON.stringify(updated)) {
      addActivityLog('تعديل فيشة وصول (سيزي / أوزان)', `تم تعديل بيانات الوصول أو السيزي أو الأوزان للفيشة رقم ${updated.shipmentNumber || updated.id.slice(0, 5)} للمسافر ${passengerName}`, JSON.stringify(prevShipment), JSON.stringify(updated));
    }

    setPassagerShipments(prev => {
      let nextList = prev.map(s => s.id === updated.id ? updated : s);
      if (newShortageShipment) {
        saveToLocalAndCloud('passagerShipments', newShortageShipment);
        nextList = [newShortageShipment, ...nextList];
      }
      saveToLocalAndCloud('passagerShipments', updated);
      return nextList;
    });
  };

  const confirmDeletePassagerShipment = () => {
    if (deletingShipmentId) {
      const targetShipment = passagerShipments.find(s => s.id === deletingShipmentId);
      if (targetShipment) {
        const passager = passagers.find(p => p.id === targetShipment.passagerId);
        addActivityLog('حذف فيشة شحن', `تم حذف فيشة الشحن رقم ${targetShipment.shipmentNumber || targetShipment.id.slice(0, 5)} للمسافر ${passager?.fullName || targetShipment.passagerId}`, JSON.stringify(targetShipment), undefined);
        deleteFromLocalAndCloud('passagerShipments', deletingShipmentId);
      }
      setPassagerShipments(prev => prev.filter(s => s.id !== deletingShipmentId));
      setDeletingShipmentId(null);
    }
  };

  const handleDeleteWarehouseRow = (customerCode: string) => {
    const targetCode = (customerCode || '').trim();
    const customerGoods = goods.filter(g => (g.customerCode || '').trim() === targetCode);
    addActivityLog('حذف صف بالمخزن', `تم حذف وسحب سطر المخزن للزبون كود ${targetCode}`, JSON.stringify(customerGoods), undefined);
    const customerGoodIds = new Set(customerGoods.map(g => g.id));
    
    // Update local state
    setPassagerShipments(prev => {
      const next = prev.map(shipment => ({ ...shipment, items: shipment.items.filter(item => !customerGoodIds.has(item.warehouseGoodId)) })).filter(shipment => shipment.items.length > 0);
      // Sync remaining shipments
      next.forEach(s => saveToLocalAndCloud('passagerShipments', s));
      return next;
    });

    setDispatches(prev => {
      const next = prev.filter(d => (d.customerCode || '').trim() !== targetCode);
      // We don't easily know which ones to delete in cloud here without tombstones if we use filter
      // But for now let's assume the user knows what they are doing.
      return next;
    });

    // Also update goods in cloud
    goods.forEach(g => {
      if ((g.customerCode || '').trim() === targetCode) {
        const updated = { ...g, contents: [] };
        saveToLocalAndCloud('goods', updated);
      }
    });
  };
  
  const handleConfirmDispatchPayment = (dispatchId: string, receivedAmount: number, deliveryCompany?: string) => {
    const dispatch = dispatches.find(d => d.id === dispatchId);
    if (!dispatch) return;
    const currentPaid = dispatch.paidAmount || 0;
    const actualReceived = receivedAmount;
    if (actualReceived <= 0) return;

    const nextPaidAmount = currentPaid + actualReceived;
    const isFullyPaid = nextPaidAmount >= dispatch.totalAmount;
    const updatedDispatch = { ...dispatch, paidAmount: nextPaidAmount, isPaid: isFullyPaid, paidAt: isFullyPaid ? Date.now() : dispatch.paidAt, deliveryCompany: deliveryCompany || dispatch.deliveryCompany };
    
    addActivityLog('تسليم بضاعة للزبون', `تم استلام مبلغ ${actualReceived.toLocaleString()} DA للزبون كود ${dispatch.customerCode} لتسليم بضاعته`, JSON.stringify(dispatch), JSON.stringify(updatedDispatch));
    
    setDispatches(prev => prev.map(d => d.id === dispatchId ? updatedDispatch : d));
    saveToLocalAndCloud('dispatches', updatedDispatch);

    const finalProfit = calculateDispatchProfit(dispatch, passagerShipments, goods, dispatches);
    const proportion = dispatch.totalAmount > 0 ? (actualReceived / dispatch.totalAmount) : 1;
    const paymentProfit = finalProfit * proportion;
    const paymentCartonFee = dispatch.cartonFee * proportion;
 
    const newTx: TreasuryTransaction = {
      id: `TR-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, 
      amount: actualReceived, 
      currency: Currency.DA, 
      type: 'income',
      category: 'تسليم بضاعة', 
      note: dispatch.items && dispatch.items.length > 0 ? dispatch.items.map(item => `${item.quantity} ${item.contentName}`).join(' و ') : dispatch.customerCode,
      createdAt: Date.now(),
      customerCode: dispatch.customerCode, office: 'algeria', profit: paymentProfit,
      cartonFee: paymentCartonFee, dispatchId: dispatchId
    };

    setTreasuryTransactions(prev => [newTx, ...prev]);
    saveToLocalAndCloud('treasuryTransactions', newTx);
  };

  const handlePayPassagerShipment = (shipmentId: string, amount: number) => {
    const shipment = passagerShipments.find(s => s.id === shipmentId);
    if (!shipment) return;
    const passager = passagers.find(p => p.id === shipment.passagerId);
    const updatedShipment = { ...shipment, paidAmount: (shipment.paidAmount || 0) + amount };
    addActivityLog('دفع للمسافر', `تم تسديد مبلغ ${amount.toLocaleString()} DA للمسافر ${passager?.fullName || shipment.passagerId} مقابل الفيشة رقم ${shipment.shipmentNumber || shipment.id.slice(0, 5)}`, JSON.stringify(shipment), JSON.stringify(updatedShipment));
    
    setPassagerShipments(prev => prev.map(s => s.id === shipmentId ? updatedShipment : s));
    saveToLocalAndCloud('passagerShipments', updatedShipment);

    const newTx: TreasuryTransaction = {
      id: `TR-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, amount: amount, currency: Currency.DA, type: 'expense', category: 'دفع للمسافر',
      note: `الفيشة #${shipment.shipmentNumber || shipment.id.substring(0, 6)}`,
      createdAt: Date.now(), office: 'algeria',
      shipmentId: shipmentId,
      passagerId: shipment.passagerId
    };
    setTreasuryTransactions(prev => [newTx, ...prev]);
    saveToLocalAndCloud('treasuryTransactions', newTx);
  };

  const handleDeletePassagerPayment = (transactionId: string) => {
    const tx = treasuryTransactions.find(t => t.id === transactionId);
    if (!tx) return;
    addActivityLog('حذف دفع للمسافر', `تم حذف الدفعة بقيمة ${tx.amount} DA للمسافر`, JSON.stringify(tx), undefined);
    if (tx.shipmentId) {
      const shipmentId = tx.shipmentId;
      const amount = tx.amount;
      const shipment = passagerShipments.find(s => s.id === shipmentId);
      if (shipment) {
        const updated = { ...shipment, paidAmount: Math.max(0, (shipment.paidAmount || 0) - amount) };
        setPassagerShipments(prev => prev.map(s => s.id === shipmentId ? updated : s));
        saveToLocalAndCloud('passagerShipments', updated);
      }
    }
    setTreasuryTransactions(prev => prev.filter(t => t.id !== transactionId && t.relatedGoodId !== transactionId));
    deleteFromLocalAndCloud('treasuryTransactions', transactionId);
  };

  const handleEditPassagerPayment = (transactionId: string, newAmount: number, newNote: string) => {
    const tx = treasuryTransactions.find(t => t.id === transactionId);
    if (!tx) return;
    const diff = newAmount - tx.amount;
    const updatedTx = { ...tx, amount: newAmount, note: newNote, updatedAt: Date.now() };
    addActivityLog('تعديل دفع للمسافر', `تم تعديل الدفعة للمسافر من ${tx.amount} إلى ${newAmount} DA`, JSON.stringify(tx), JSON.stringify(updatedTx));
    if (tx.shipmentId) {
      const shipmentId = tx.shipmentId;
      const shipment = passagerShipments.find(s => s.id === shipmentId);
      if (shipment) {
        const updated = { ...shipment, paidAmount: Math.max(0, (shipment.paidAmount || 0) + diff) };
        setPassagerShipments(prev => prev.map(s => s.id === shipmentId ? updated : s));
        saveToLocalAndCloud('passagerShipments', updated);
      }
    }
    setTreasuryTransactions(prev => prev.map(t => t.id === transactionId ? updatedTx : t));
    saveToLocalAndCloud('treasuryTransactions', updatedTx);
  };

  const handleAddPassagerExchange = (exchangeData: Omit<PassagerExchange, 'id' | 'createdAt'>) => {
    const passager = passagers.find(p => p.id === exchangeData.passagerId);
    const passagerName = passager?.fullName || exchangeData.passagerId;
    const newExchange = { ...exchangeData, paidDA: 0, id: `EX-${Date.now()}`, createdAt: Date.now() };
    addActivityLog('إضافة معاملة صرف', `تم تسجيل معاملة صرف جديدة للمسافر ${passagerName} بمبلغ ${exchangeData.amount.toLocaleString()} ${exchangeData.currency} بنوع: ${exchangeData.type === 'buy' ? 'شراء' : 'بيع'}`, undefined, JSON.stringify(newExchange));
    setPassagerExchanges(prev => [newExchange, ...prev]);
    saveToLocalAndCloud('passagerExchanges', newExchange);
  };

  const handleUpdatePassagerExchange = (id: string, data: Omit<PassagerExchange, 'id' | 'createdAt' | 'paidDA'>) => {
    const exchange = passagerExchanges.find(ex => ex.id === id);
    if (exchange) {
      const passager = passagers.find(p => p.id === exchange.passagerId);
      addActivityLog(
        'تعديل معاملة صرف', 
        `تم تعديل معاملة صرف للمسافر ${passager?.fullName || exchange.passagerId} بقيمة ${data.amount.toLocaleString()} ${data.currency}`,
        JSON.stringify(exchange),
        JSON.stringify({ ...exchange, ...data })
      );
      const updated = { ...exchange, ...data, updatedAt: Date.now() };
      setPassagerExchanges(prev => prev.map(ex => ex.id === id ? updated : ex));
      saveToLocalAndCloud('passagerExchanges', updated);
    }
  };

  const handleDeletePassagerExchange = (id: string) => {
    const exchange = passagerExchanges.find(ex => ex.id === id);
    if (exchange) {
      const passager = passagers.find(p => p.id === exchange.passagerId);
      addActivityLog('حذف معاملة صرف', `تم حذف معاملة صرف للمسافر ${passager?.fullName || exchange.passagerId} بقيمة ${exchange.amount.toLocaleString()} ${exchange.currency}`, JSON.stringify(exchange), undefined);
      deleteFromLocalAndCloud('passagerExchanges', id);
    }
    setPassagerExchanges(prev => prev.filter(ex => ex.id !== id));
  };

  const handlePayPassagerExchange = (exchangeId: string, amountDA: number) => {
    const exchange = passagerExchanges.find(ex => ex.id === exchangeId);
    if (!exchange) return;

    const updatedExchange = { ...exchange, paidDA: exchange.paidDA + amountDA, updatedAt: Date.now() };
    const passager = passagers.find(p => p.id === exchange.passagerId);
    const isBuy = exchange.type === 'buy' || !exchange.type;
    addActivityLog('دفع معاملة صرف', `تم دفع مبلغ ${amountDA.toLocaleString()} DA للمسافر/الزبون ${passager?.fullName || exchange.passagerId} مقابل معاملة الصرف`, JSON.stringify(exchange), JSON.stringify(updatedExchange));
    
    setPassagerExchanges(prev => prev.map(ex => ex.id === exchangeId ? updatedExchange : ex));
    saveToLocalAndCloud('passagerExchanges', updatedExchange);
    
    // Check if this payment should satisfy a transfer
    if (exchange.type === 'sell') {
      const customerCode = (exchange.passagerId || '').trim();
      setTransfers(prev => {
        let remainingPayment = amountDA;
        const nextTransfers = prev.map(t => {
          if (remainingPayment > 0.1 && t.customerCode === customerCode && t.isDeficit && (t.requiredDA - t.receivedDA) > 0.1) {
            const remainingNeeded = t.requiredDA - t.receivedDA;
            const appliedDA = Math.min(remainingPayment, remainingNeeded);
            remainingPayment -= appliedDA;
            const updatedTransfer = { 
              ...t, 
              receivedDA: t.receivedDA + appliedDA,
              note: t.note ? `${t.note} (مدفوع عبر المسافر)` : `مدفوع عبر المسافر`
            };
            saveToLocalAndCloud('transfers', updatedTransfer);
            return updatedTransfer;
          }
          return t;
        });
        return nextTransfers;
      });
    }

    const newTx: TreasuryTransaction = {
      id: `TR-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, 
      amount: amountDA, 
      currency: Currency.DA, 
      type: isBuy ? 'expense' : 'income', 
      category: isBuy ? 'تسليم حوالة' : 'استلام مبلغ بيع عملة',
      note: `${isBuy ? 'شراء' : 'بيع'} ${exchange.amount.toLocaleString()} ${exchange.currency}`,
      createdAt: Date.now(), 
      office: 'algeria',
      exchangeId: exchangeId,
      passagerId: exchange.passagerId,
      amounts: [{
        value: exchange.amount,
        currency: exchange.currency as Currency,
        exchangeRate: exchange.exchangeRate
      }]
    };
    setTreasuryTransactions(prev => [newTx, ...prev]);
    saveToLocalAndCloud('treasuryTransactions', newTx);
  };

  const handleDeletePassager = (id: string) => {
    // Referential Integrity Check
    const hasShipments = passagerShipments.some(s => s.passagerId === id);
    const hasExchanges = passagerExchanges.some(ex => ex.passagerId === id);
    
    if (hasShipments || hasExchanges) {
      alert('لا يمكن حذف هذا المسافر لوجود فيشات شحن أو حوالات مسجلة باسمه. يرجى حذف العمليات المرتبطة أولاً.');
      return;
    }

    const target = passagers.find(p => p.id === id);
    if (target) {
      addActivityLog('حذف مسافر', `تم حذف المسافر: ${target.fullName}`, JSON.stringify(target), undefined);
    }
    setPassagers(prev => prev.filter(p => p.id !== id));
    deleteFromLocalAndCloud('passagers', id);
  };

  const handleAddPassager = (data: Omit<Passager, 'id' | 'createdAt'>) => {
    const newPassager = { ...data, id: Date.now().toString(), createdAt: Date.now() };
    addActivityLog('إضافة مسافر', `تم تسجيل مسافر جديد باسم: ${data.fullName}`, undefined, JSON.stringify(newPassager));
    setPassagers(prev => [newPassager, ...prev]);
    saveToLocalAndCloud('passagers', newPassager);
    setIsPassagerFormOpen(false);
  };

  const handleEditPassager = (data: Omit<Passager, 'id' | 'createdAt'>) => {
    if (!editingPassager) return;
    addActivityLog(
      'تعديل مسافر', 
      `تم تعديل بيانات المسافر ذو الكود ${editingPassager.id} باسم: ${data.fullName}`,
      JSON.stringify(editingPassager),
      JSON.stringify({ ...editingPassager, ...data })
    );
    const updated = { ...editingPassager, ...data, updatedAt: Date.now() };
    setPassagers(prev => prev.map(p => p.id === editingPassager.id ? updated : p));
    saveToLocalAndCloud('passagers', updated);
    setEditingPassager(undefined);
    setIsPassagerFormOpen(false);
  };

  const handleResolveShortage = (shipmentId: string, itemId: string, resolution: ShortageResolution) => {
    const shipment = passagerShipments.find(s => s.id === shipmentId);
    if (!shipment) return;

    const updatedShipment = {
      ...shipment,
      paidAmount: (shipment.paidAmount || 0) + (resolution.paidAmount || 0),
      items: shipment.items.map(item => item.id === itemId ? { ...item, resolutions: [...(item.resolutions || []), resolution] } : item),
      updatedAt: Date.now()
    };

    addActivityLog(
      'معالجة نقص شحنة (سيزي/وصول)',
      `تمت معالجة النقص للبند في فيشة رقم ${shipment.shipmentNumber || shipment.id.slice(0, 5)} بنوع: ${resolution.type === 'saisied' ? 'سيزي' : resolution.type === 'brought' ? 'تم الجلب' : 'تعويض'} للكمية ${resolution.quantity}`,
      JSON.stringify(shipment),
      JSON.stringify(updatedShipment)
    );

    setPassagerShipments(prev => prev.map(s => s.id === shipmentId ? updatedShipment : s));
    saveToLocalAndCloud('passagerShipments', updatedShipment);

    if (resolution.type === 'saisied' && resolution.paidAmount > 0) {
      const item = shipment?.items.find(i => i.id === itemId);
      const good = goods.find(g => g.id === item?.warehouseGoodId);
      const passager = passagers.find(p => p.id === shipment?.passagerId);
      
      const passTotal = resolution.paidAmount || 0;
      const custPrice = resolution.customerPricePerPiece || 0;
      const custTotal = resolution.customerTotalAmount || (resolution.quantity * custPrice);
      const computedSaisieProfit = passTotal - custTotal;

      const newTx: TreasuryTransaction = {
        id: Math.random().toString(36).substr(2, 9), amount: resolution.paidAmount, currency: Currency.DA, type: 'income',
        category: 'تحصيل سيزي (مسافر)', note: `استلام مبلغ سيزي: ${passager?.fullName || 'غير معروف'} - ${item?.contentName} (كود: ${good?.customerCode})`,
        createdAt: Date.now(), office: 'algeria',
        customerCode: good?.customerCode,
        saisieResolutionId: resolution.id,
        passagerId: shipment?.passagerId,
        saisieProfit: computedSaisieProfit
      };
      setTreasuryTransactions(prev => [newTx, ...prev]);
      saveToLocalAndCloud('treasuryTransactions', newTx);
    }

    if (resolution.type === 'brought' && resolution.paidAmount && resolution.paidAmount > 0) {
      const newTx: TreasuryTransaction = {
        id: Math.random().toString(36).substr(2, 9), amount: resolution.paidAmount, currency: Currency.DA, type: 'expense',
        category: 'مصاريف شحن (نواقص)', note: `نواقص الفيشة #${shipment?.shipmentNumber || shipment?.id.slice(0, 5)}`,
        createdAt: Date.now(), office: 'algeria',
        shipmentId: shipmentId,
        passagerId: shipment?.passagerId
      };
      setTreasuryTransactions(prev => [newTx, ...prev]);
      saveToLocalAndCloud('treasuryTransactions', newTx);
    }
  };

  const handleImportCustomers = (importedData: Omit<Customer, 'createdAt' | 'isEmpty'>[]) => {
    setCustomers(prev => {
      let currentList = [...prev];
      let importedCount = 0;

      importedData.forEach(data => {
        let updated: Customer;
        if (data.id) {
          const existingIndex = currentList.findIndex(c => c.id === data.id);
          if (existingIndex !== -1 && currentList[existingIndex].isEmpty) {
            updated = { ...currentList[existingIndex], ...data, isEmpty: false };
            currentList[existingIndex] = updated;
            importedCount++;
          } else if (existingIndex === -1) {
            updated = { ...data, id: data.id, createdAt: Date.now(), isEmpty: false };
            currentList.push(updated);
            importedCount++;
          } else {
            return;
          }
        } else {
          const nextIdNumber = currentList.length > 0 
            ? Math.max(...currentList.map(c => parseInt(c.id))) + 1 
            : 1;
          updated = {
            ...data,
            id: nextIdNumber.toString().padStart(3, '0'),
            createdAt: Date.now(),
            isEmpty: false
          };
          currentList.push(updated);
          importedCount++;
        }
        saveToLocalAndCloud('customers', updated);
      });

      const maxId = Math.max(0, ...currentList.map(c => parseInt(c.id, 10)));
      const existingIds = new Set(currentList.map(c => c.id));
      for (let i = 1; i <= maxId; i++) {
        const idStr = i.toString().padStart(3, '0');
        if (!existingIds.has(idStr)) {
          const emptyCust = { id: idStr, createdAt: Date.now(), isEmpty: true };
          currentList.push(emptyCust);
          saveToLocalAndCloud('customers', emptyCust);
        }
      }

      currentList.sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10));
      
      setTimeout(() => addActivityLog('استيراد زبائن', `تم استيراد ${importedCount} زبون بنجاح`), 0);
      return currentList;
    });
  };

  const handleImportPassagers = (importedData: Omit<Passager, 'id' | 'createdAt'>[]) => {
    setPassagers(prev => {
       const newItems = importedData.map((data, index) => {
         const item = {
           ...data,
           id: (Date.now() + index).toString(),
           createdAt: Date.now() + index
         };
         saveToLocalAndCloud('passagers', item);
         return item;
       });
       setTimeout(() => addActivityLog('استيراد مسافرين', `تم استيراد ${newItems.length} مسافر بنجاح`), 0);
       return [...newItems, ...prev];
    });
  };

  // Cloud-safe handlers for Transactions, Transfers and Dispatches
  const handleAddTransaction = (data: any) => {
    setTreasuryTransactions(prev => {
      if (Array.isArray(data)) {
        const newTxs = data.map((item, idx) => {
          const tx = {
            ...item,
            id: (Date.now() + idx).toString(),
            createdAt: Date.now() + idx
          };
          saveToLocalAndCloud('treasuryTransactions', tx);
          addActivityLog('إضافة حركة مالية', `تم تسجيل حركة مالية: ${tx.category || 'صندوق'} بقيمة ${tx.amount} ${tx.currency} (${tx.note || ''})`, undefined, JSON.stringify(tx));
          return tx;
        });
        return [...newTxs, ...prev];
      }
      const newTx = { ...data, id: Date.now().toString(), createdAt: Date.now() };
      saveToLocalAndCloud('treasuryTransactions', newTx);
      addActivityLog('إضافة حركة مالية', `تم تسجيل حركة مالية: ${newTx.category || 'صندوق'} بقيمة ${newTx.amount} ${newTx.currency} (${newTx.note || ''})`, undefined, JSON.stringify(newTx));
      return [newTx, ...prev];
    });
  };

  const handleUpdateTransactions = (updatedTxs: any) => {
    setTreasuryTransactions(prev => {
      let next: TreasuryTransaction[];
      if (typeof updatedTxs === 'function') {
        next = updatedTxs(prev);
      } else if (Array.isArray(updatedTxs)) {
        const existingIds = new Set(prev.map(t => t.id));
        const updatedMap = new Map(updatedTxs.map((t: any) => [t.id, t]));
        
        next = prev.map(t => updatedMap.get(t.id) || t);
        
        const brandNew = updatedTxs.filter((t: any) => !existingIds.has(t.id));
        if (brandNew.length > 0) {
          next = [...brandNew, ...next];
        }
      } else if (updatedTxs && typeof updatedTxs === 'object' && updatedTxs.id) {
        const exists = prev.some(t => t.id === updatedTxs.id);
        if (exists) {
          next = prev.map(t => t.id === updatedTxs.id ? updatedTxs : t);
        } else {
          next = [updatedTxs, ...prev];
        }
      } else {
        return prev;
      }

      if (Array.isArray(next)) {
        if (Array.isArray(prev)) {
          next.forEach((t: any) => {
            if (!t || !t.id) return;
            const old = prev.find(p => p.id === t.id);
            if (old && JSON.stringify(old) !== JSON.stringify(t)) {
              addActivityLog('تعديل حركة مالية', `تم تعديل معاملة مالية: ${t.category || 'صندوق'} بقيمة ${t.amount} ${t.currency}`, JSON.stringify(old), JSON.stringify(t));
            } else if (!old) {
              addActivityLog('تسجيل حركة مالية', `تم تسجيل معاملة مالية جديدة: ${t.category || 'صندوق'} بقيمة ${t.amount} ${t.currency}`, undefined, JSON.stringify(t));
            }
          });
          prev.forEach((old: any) => {
            if (!next.some(t => t && t.id === old.id)) {
              addActivityLog('حذف حركة مالية', `تم حذف معاملة مالية: ${old.category || 'صندوق'} بقيمة ${old.amount} ${old.currency}`, JSON.stringify(old), undefined);
            }
          });
        }
        next.forEach((t: any) => {
          if (t && t.id) {
            saveToLocalAndCloud('treasuryTransactions', t);
          }
        });
      }
      return next;
    });
  };

  const handleDeleteTransaction = (id: string) => {
    const target = treasuryTransactions.find(t => t.id === id);
    if (target) {
      addActivityLog('حذف حركة مالية', `تم حذف المعاملة من قسم ${target.category || 'صندوق'} بقيمة ${target.amount} ${target.currency}`, JSON.stringify(target), undefined);
    }
    setTreasuryTransactions(prev => prev.filter(t => t.id !== id && t.relatedGoodId !== id));
    deleteFromLocalAndCloud('treasuryTransactions', id);
  };

  const handleUpdateTransfers = (updatedTransfers: Transfer[]) => {
    setTransfers(prev => {
      if (Array.isArray(prev) && Array.isArray(updatedTransfers)) {
        updatedTransfers.forEach(t => {
          const old = prev.find(p => p.id === t.id);
          if (old && JSON.stringify(old) !== JSON.stringify(t)) {
            addActivityLog('تعديل حوالة', `تم تعديل الحوالة للزبون كود ${t.customerCode}`, JSON.stringify(old), JSON.stringify(t));
          } else if (!old) {
            addActivityLog('إضافة حوالة', `تم إضافة حوالة جديدة للزبون كود ${t.customerCode}`, undefined, JSON.stringify(t));
          }
        });
      }
      updatedTransfers.forEach(t => saveToLocalAndCloud('transfers', t));
      return updatedTransfers;
    });
  };

  const handleUpdateDispatches = (updatedDispatches: Dispatch[]) => {
    setDispatches(prev => {
      if (Array.isArray(prev) && Array.isArray(updatedDispatches)) {
        updatedDispatches.forEach(d => {
          const old = prev.find(p => p.id === d.id);
          if (old && JSON.stringify(old) !== JSON.stringify(d)) {
            addActivityLog('تعديل بضاعة مرسلة', `تم تعديل شحنة الجزائر للزبون كود ${d.customerCode}`, JSON.stringify(old), JSON.stringify(d));
          } else if (!old) {
            addActivityLog('إضافة بضاعة مرسلة', `تم تسجيل شحنة جديدة للجزائر للزبون كود ${d.customerCode}`, undefined, JSON.stringify(d));
          }
        });
      }
      updatedDispatches.forEach(d => saveToLocalAndCloud('dispatches', d));
      return updatedDispatches;
    });
  };

  const handleUpdateGoods = (updatedGoods: any) => {
    setGoods(prev => {
      const next = typeof updatedGoods === 'function' ? updatedGoods(prev) : (Array.isArray(updatedGoods) ? updatedGoods : prev);
      if (Array.isArray(prev) && Array.isArray(next)) {
        next.forEach((g: any) => {
          const old = prev.find(p => p.id === g.id);
          if (old && JSON.stringify(old) !== JSON.stringify(g)) {
            addActivityLog('تعديل بضاعة في المخزن', `تم تعديل بضاعة المحل "${g.storeName}" كود ${g.customerCode}`, JSON.stringify(old), JSON.stringify(g));
          } else if (!old) {
            addActivityLog('إضافة بضاعة للمخزن', `تم إضافة بضاعة جديدة للمحل "${g.storeName}" كود ${g.customerCode}`, undefined, JSON.stringify(g));
          }
        });
      }
      if (Array.isArray(next)) {
        next.forEach((g: any) => saveToLocalAndCloud('goods', g));
      }
      return next;
    });
  };

  const handleUpdateShipments = (updatedShipments: any) => {
    setPassagerShipments(prev => {
      const next = typeof updatedShipments === 'function' ? updatedShipments(prev) : (Array.isArray(updatedShipments) ? updatedShipments : prev);
      if (Array.isArray(prev) && Array.isArray(next)) {
        next.forEach((s: any) => {
          const old = prev.find(p => p.id === s.id);
          if (old && JSON.stringify(old) !== JSON.stringify(s)) {
            addActivityLog('تعديل فيشة شحن', `تم تعديل الفيشة #${s.shipmentNumber || s.id.slice(0, 5)} للمسافر ${s.passagerId}`, JSON.stringify(old), JSON.stringify(s));
          } else if (!old) {
            addActivityLog('إضافة فيشة شحن', `تم إضافة فيشة جديدة #${s.shipmentNumber || s.id.slice(0, 5)} للمسافر ${s.passagerId}`, undefined, JSON.stringify(s));
          }
        });
        prev.forEach((old: any) => {
          if (!next.some(s => s && s.id === old.id)) {
            addActivityLog('حذف فيشة شحن', `تم حذف الفيشة #${old.shipmentNumber || old.id.slice(0, 5)} للمسافر ${old.passagerId}`, JSON.stringify(old), undefined);
          }
        });
      }
      if (Array.isArray(next)) {
        next.forEach((s: any) => saveToLocalAndCloud('passagerShipments', s));
      }
      return next;
    });
  };

  return {
    view, setView,
    customers, setCustomers,
    goods, setGoods,
    passagers, setPassagers,
    passagerShipments, setPassagerShipments,
    treasuryTransactions, setTreasuryTransactions,
    customerBalances,
    dispatches, setDispatches,
    transfers, setTransfers,
    passagerExchanges, setPassagerExchanges,
    saisieRows, setSaisieRows,
    computedTurkeyTransactions,
    treasuryBalances,
    activityLogs, setActivityLogs, addActivityLog,
    // Modals
    isFormOpen, setIsFormOpen,
    isPassagerFormOpen, setIsPassagerFormOpen,
    isShipmentFormOpen, setIsShipmentFormOpen,
    editingCustomer, setEditingCustomer,
    editingGood, setEditingGood,
    editingPassager, setEditingPassager,
    editingShipment, setEditingShipment,
    activeWarehouseItem, setActiveWarehouseItem,
    viewingShipment, setViewingShipment,
    zoomedImage, setZoomedImage,
    settlementTarget, setSettlementTarget,
    dispatchTarget, setDispatchTarget,
    expandedGoodId, setExpandedGoodId,
    searchQuery, setSearchQuery,
    deletingId, setDeletingId,
    deletingGoodId, setDeletingGoodId,
    deletingShipmentId, setDeletingShipmentId,
    showShipmentSuccess, setShowShipmentSuccess,
    selectedPassagerId, setSelectedPassagerId,
    // Handlers
    expenses,
    handleAddExpense,
    handleDeleteExpense,
    handleResetSystem,
    resetAllDataState,
    handleAddCustomer,
    handleEditCustomer,
    confirmDeleteCustomer,
    handleAddGood,
    handleEditGood,
    handleDeletePassager,
    confirmDeleteGood,
    handleSaveSettlement,
    handleUpdateWarehouseContents,
    getRemainingQuantity,
    handleAddPassagerShipment,
    handleUpdatePassagerShipmentFromArrival,
    confirmDeletePassagerShipment,
    handleDeleteWarehouseRow,
    handleConfirmDispatchPayment,
    handlePayPassagerShipment,
    handleDeletePassagerPayment,
    handleEditPassagerPayment,
    handleAddPassagerExchange,
    handleUpdatePassagerExchange,
    handleDeletePassagerExchange,
    handlePayPassagerExchange,
    handleAddPassager,
    handleEditPassager,
    handleResolveShortage,
    handleImportCustomers,
    handleImportPassagers,
    handleAddTransaction,
    handleUpdateTransactions,
    handleDeleteTransaction,
    handleUpdateTransfers,
    handleUpdateDispatches,
    handleUpdateGoods,
    handleUpdateShipments,
    users, setUsers,
    currentUser, setCurrentUser,
    isSyncing,
    initialSyncDone,
    lastSyncedTime,
    syncError,
    realtimeStatus,
    triggerCloudSync,
    setInitialSyncDone
  };
}
