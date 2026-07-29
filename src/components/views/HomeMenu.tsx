import { 
  Users, 
  Building2, 
  Package, 
  User as UserIcon, 
  FileText, 
  AlertCircle, 
  Wallet,
  CheckCircle2,
  Send,
  Plane,
  Truck,
  Calculator,
  ArrowLeftRight,
  RefreshCcw,
  Trash2,
  Coins,
  ClipboardList,
  ChevronLeft,
  Warehouse,
  Vault,
  Flag,
  Globe,
  RefreshCw,
  Map,
  CheckSquare,
  Home,
  Navigation,
  Banknote,
  UserCog,
  PieChart,
  Receipt,
  Gavel,
  PackageSearch,
  TrendingUp,
  CircleDollarSign,
  UserRoundSearch,
  Repeat,
  UserSquare2,
  Settings,
  Upload,
  Image as ImageIcon,
  Edit2,
  Eye,
  EyeOff,
  LogOut,
  Smartphone,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import React, { useState, useEffect } from 'react';
import { Customer, Transfer, Currency, SystemUser, Office, PassagerShipment, ShipmentStatus, Good } from '../../types';
import CompanyLogo from '../CompanyLogo';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface HomeMenuProps {
  onViewChange: (view: any) => void;
  onResetSystem?: () => void;
  transfers?: Transfer[];
  customers?: Customer[];
  passagerShipments?: PassagerShipment[];
  goods?: Good[];
  isSyncing?: boolean;
  lastSyncedTime?: number | null;
  syncError?: string | null;
  realtimeStatus?: 'IDLE' | 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'CLOSED' | 'TIMED_OUT';
  onTriggerSync?: () => void;
}

export default function HomeMenu({ 
  onViewChange, 
  onResetSystem, 
  transfers = [], 
  customers = [], 
  passagerShipments = [],
  goods = [],
  isSyncing = false,
  lastSyncedTime = null,
  syncError = null,
  realtimeStatus = 'IDLE',
  onTriggerSync
}: HomeMenuProps) {
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const { isInstallable, isInstalled, installApp } = usePWAInstall();
  const [showPWAHelp, setShowPWAHelp] = useState(false);
  const [companyLogo, setCompanyLogo] = useState<string | null>(localStorage.getItem('company_logo'));
  
  useEffect(() => {
    const handleStorageChange = () => {
      setCompanyLogo(localStorage.getItem('company_logo'));
    };
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('company_logo_updated', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('company_logo_updated', handleStorageChange);
    };
  }, []);
  
  const [activeOffice, setActiveOffice] = useState(localStorage.getItem('active_office') || 'admin');
  const [activeRole, setActiveRole] = useState(localStorage.getItem('active_role') || 'MANAGER');
  const [activeOperator, setActiveOperator] = useState(localStorage.getItem('active_operator') || '');
  const [activePermissions, setActivePermissions] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('active_permissions') || '[]') || [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const syncSessionState = () => {
      setActiveOffice(localStorage.getItem('active_office') || 'admin');
      setActiveRole(localStorage.getItem('active_role') || 'MANAGER');
      setActiveOperator(localStorage.getItem('active_operator') || '');
      try {
        setActivePermissions(JSON.parse(localStorage.getItem('active_permissions') || '[]') || []);
      } catch {
        setActivePermissions([]);
      }
    };

    window.addEventListener('user_session_updated', syncSessionState);
    window.addEventListener('storage', syncSessionState);
    return () => {
      window.removeEventListener('user_session_updated', syncSessionState);
      window.removeEventListener('storage', syncSessionState);
    };
  }, []);

  const [showUnpricedPopup, setShowUnpricedPopup] = useState(true);
  const unpricedTransfers = (transfers || []).filter(t => t.isDeficit && !t.exchangeRate);

  const surplusShipmentsCount = passagerShipments.filter(s => 
    s.status === ShipmentStatus.ARRIVED &&
    s.items.some(item => (item.receivedQuantity || 0) > item.quantity)
  ).length;

  // New attention counts
  const warehouseAttentionCount = goods.filter(g => !g.contents || g.contents.length === 0).length;
  const transitShipmentsCount = passagerShipments.filter(s => 
    s.status !== ShipmentStatus.ARRIVED && !s.isShortageShipment
  ).length;

  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem('active_operator');
    localStorage.removeItem('active_role');
    localStorage.removeItem('active_office');
    localStorage.removeItem('active_permissions');
    localStorage.removeItem('current_user');
    localStorage.removeItem('app_view');
    onViewChange('login');
    window.location.reload();
  };

  const allSections = [
    {
      id: 'turkey_section',
      title: 'قسم تركيا',
      icon: Flag,
      color: 'blue',
      office: Office.TURKEY,
      modules: [
        { id: 'turkey', label: 'مكتب تركيا', icon: Globe, color: 'red' },
        { id: 'warehouse', label: 'مخزن تركيا', icon: Warehouse, color: 'amber' },
        { id: 'passager-shipment-view', label: 'فيش الشحن', icon: Truck, color: 'indigo' },
        { id: 'manager', label: 'الزبائن', icon: UserSquare2, color: 'blue' },
        { id: 'passager', label: 'المسافرين', icon: Plane, color: 'cyan' },
        { id: 'treasury', label: 'صندوق تركيا', icon: Vault, color: 'emerald' },
      ]
    },
    {
      id: 'algeria_section',
      title: 'قسم الجزائر',
      icon: Map,
      color: 'emerald',
      office: Office.ALGERIA,
      modules: [
        { id: 'arrival-confirmation', label: 'تأكيد الوصول', icon: CheckSquare, color: 'emerald' },
        { id: 'algeria-warehouse', label: 'مخزن الجزائر', icon: Home, color: 'blue' },
        { id: 'dispatched', label: 'بضاعة مرسلة', icon: Navigation, color: 'indigo' },
        { id: 'algeria-treasury', label: 'صندوق الجزائر', icon: Banknote, color: 'emerald' },
        { id: 'passager-accounts', label: 'حسابات الباساجي', icon: UserCog, color: 'emerald' },
        { id: 'customer-accounts', label: 'حسابات الزبائن', icon: UserRoundSearch, color: 'blue' },
      ]
    },
    {
      id: 'transfers_section',
      title: 'قسم الحوالات',
      icon: Repeat,
      color: 'indigo',
      office: Office.ADMIN,
      modules: [
        { id: 'transfers', label: 'الحوالات', icon: Repeat, color: 'emerald' },
        { id: 'passager-exchanges', label: 'حوالات الباساجي', icon: RefreshCw, color: 'emerald' },
      ]
    },
    {
      id: 'accounting_section',
      title: 'قسم المحاسبة',
      icon: PieChart,
      color: 'rose',
      office: Office.ADMIN,
      modules: [
        { id: 'accounting', label: 'إدارة المحاسبة', icon: PieChart, color: 'rose' },
        { id: 'expenses', label: 'المصاريف', icon: Receipt, color: 'rose' }
      ]
    }
  ];

  const currentUserRaw = localStorage.getItem('current_user');
  let currentUserObj: any = null;
  try { currentUserObj = currentUserRaw ? JSON.parse(currentUserRaw) : null; } catch {}

  const activeRoleNorm = (activeRole || localStorage.getItem('active_role') || '').toUpperCase();
  const activeOfficeNorm = (activeOffice || localStorage.getItem('active_office') || '').toLowerCase();

  const isManager = 
    activeRoleNorm === 'MANAGER' || 
    activeRoleNorm === 'ADMIN' || 
    activeOfficeNorm === 'ADMIN' || 
    activeOfficeNorm === 'admin' || 
    currentUserObj?.role === 'MANAGER' || 
    currentUserObj?.office === 'admin';

  // Filter sections and modules based on role and permissions
  const sections = allSections
    .map(section => {
      // If manager or admin, show all modules in section
      if (isManager) {
        return section;
      }
      
      // For workers, filter modules based on their specific permissions
      const currentPerms = activePermissions.length > 0 ? activePermissions : (() => {
        try { return JSON.parse(localStorage.getItem('active_permissions') || '[]') || []; } catch { return []; }
      })();

      const allowedModules = section.modules.filter(m => currentPerms.includes(m.id));
      
      return {
        ...section,
        modules: allowedModules
      };
    })
    .filter(section => section.modules.length > 0);

  const styleMap: Record<string, { bg: string, shadow: string, iconColor: string }> = {
    blue: { bg: 'from-blue-400 to-blue-600', shadow: 'shadow-blue-500/40', iconColor: 'text-white' },
    amber: { bg: 'from-amber-400 to-orange-500', shadow: 'shadow-orange-500/40', iconColor: 'text-white' },
    indigo: { bg: 'from-indigo-400 to-violet-600', shadow: 'shadow-indigo-500/40', iconColor: 'text-white' },
    red: { bg: 'from-rose-400 to-red-600', shadow: 'shadow-red-500/40', iconColor: 'text-white' },
    emerald: { bg: 'from-emerald-400 to-teal-500', shadow: 'shadow-emerald-500/40', iconColor: 'text-white' },
    cyan: { bg: 'from-cyan-400 to-blue-500', shadow: 'shadow-cyan-500/40', iconColor: 'text-white' },
    rose: { bg: 'from-fuchsia-400 to-pink-600', shadow: 'shadow-pink-500/40', iconColor: 'text-white' },
  };

  return (
    <div className="min-h-screen bg-neutral-50/50" dir="rtl">
      {/* Top Navigation Bar */}
      <div className="bg-white/80 backdrop-blur-xl border-b border-neutral-200/60 sticky top-0 z-40 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex-1 flex justify-start items-center gap-3">
          {(activeRole === 'MANAGER' || activeOffice === 'admin') && (
            <button
              onClick={() => onViewChange('settings')}
              className="p-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-600 hover:text-neutral-900 rounded-full transition-all flex items-center gap-2 group"
              title="الإعدادات"
            >
              <span className="font-bold text-sm pr-2 hidden sm:block">الإعدادات</span>
              <Settings size={22} className="group-hover:rotate-45 transition-transform duration-500" />
            </button>
          )}

          {!isInstalled && (
            <button
              onClick={() => {
                if (isInstallable) {
                  installApp();
                } else {
                  setShowPWAHelp(true);
                }
              }}
              className="px-3.5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-full transition-all flex items-center gap-2 shadow-sm hover:shadow-md active:scale-95 cursor-pointer text-xs font-bold shrink-0"
              title="تثبيت التطبيق على شاشة الهاتف الرئيسية"
            >
              <Smartphone size={18} className="animate-bounce shrink-0" />
              <span className="hidden sm:inline">تثبيت على الهاتف</span>
            </button>
          )}
        </div>

        <div className="flex-shrink-0 flex items-center justify-center">
          {companyLogo ? (
            <img src={companyLogo} alt="Company Logo" className="h-10 md:h-14 w-auto object-contain mix-blend-multiply" />
          ) : (
            <CompanyLogo size="md" />
          )}
        </div>

        <div className="flex-1 flex justify-end items-center">
          <div className="flex flex-col items-end gap-1">
            <span className="font-black text-xs md:text-sm text-neutral-900 whitespace-nowrap">
              {activeOperator || 'المستخدم'}
            </span>
            <button
              onClick={handleLogout}
              className="p-2 bg-rose-600 hover:bg-rose-700 text-white rounded-full transition-all flex items-center justify-center shadow-md shadow-rose-500/20 active:scale-95"
              title="تسجيل الخروج"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex flex-col gap-12">
          
          {/* Unpriced Transfers Notification */}
          {unpricedTransfers.length > 0 && showUnpricedPopup && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-rose-50 border border-rose-100 rounded-[2.5rem] p-8 flex flex-col md:flex-row items-center gap-8 relative overflow-hidden group shadow-xl shadow-rose-200/20"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-rose-200/20 rounded-full -mr-16 -mt-16 blur-2xl group-hover:bg-rose-200/30 transition-all duration-700" />
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-rose-200/20 rounded-full -ml-24 -mb-24 blur-3xl group-hover:bg-rose-200/30 transition-all duration-700" />
              
              <div className="flex items-center gap-5 relative z-10 w-full md:w-auto">
                <div className="w-14 h-14 rounded-2xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-600 shadow-inner shrink-0 animate-pulse">
                  <AlertCircle size={28} />
                </div>
                <div className="text-right flex-1">
                  <h3 className="text-lg font-black text-rose-950 tracking-tight">تنبيه: حوالات زبائن غير مسعرة!</h3>
                  <p className="text-xs font-bold text-rose-700/80 mt-1">يوجد حوالات لم يتم تحديد تكلفتها (سعر الصرف) بعد. يرجى تسعيرها لتحديث الحسابات والصناديق.</p>
                  
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-right" dir="rtl">
                    {unpricedTransfers.map((t) => {
                      const cust = (customers || []).find(c => c.id === t.customerCode);
                      const displayName = cust ? `${cust.id} - ${cust.fullName || 'بدون اسم'}` : t.customerCode;
                      return (
                        <div 
                          key={t.id} 
                          className="flex items-center gap-2.5 px-3.5 py-2.5 bg-white border border-rose-100 rounded-xl shadow-sm text-neutral-800 text-xs font-bold"
                        >
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0 animate-ping" />
                          <div className="flex flex-col text-right">
                            <span className="font-black text-neutral-900">زبون: {displayName}</span>
                            <span className="text-[10px] text-neutral-500 font-medium font-mono mt-0.5">
                              المبلغ: {t.targetAmount} {t.currency === Currency.EUR ? 'EUR' : 'USD'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              
              <button
                onClick={() => onViewChange('transfers')}
                className="w-full md:w-auto px-6 py-4 bg-rose-600 hover:bg-rose-700 text-white rounded-[1.5rem] font-black text-sm shadow-[0_10px_20px_-5px_rgba(225,29,72,0.3)] transition-all active:scale-95 flex items-center justify-center gap-2 group shrink-0"
              >
                <span>تسعير الحوالات الآن</span>
                <ChevronLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
              </button>
            </motion.div>
          )}

          {sections.map((section, sIdx) => (
          <motion.section 
            key={section.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: sIdx * 0.1 }}
            className="space-y-6"
          >
            <div className="flex items-center gap-4 px-2">
              <div className="flex flex-col">
                <div className="flex items-center gap-3">
                  <section.icon size={28} className={`text-${section.color}-600 drop-shadow-sm`} />
                  <h2 className="text-2xl font-black text-neutral-800 tracking-tight">{section.title}</h2>
                </div>
                <div className={`h-1.5 w-12 rounded-full bg-${section.color}-500/20 mt-2`} />
              </div>
              <div className="h-px flex-1 bg-neutral-200/60 mt-2" />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {section.modules.map((module) => {
                const Icon = module.icon;
                const styles = styleMap[module.color];
                return (
                  <button
                    key={module.id}
                    onClick={() => onViewChange(module.id)}
                    className="group relative p-6 bg-white rounded-[2rem] border border-neutral-100 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_12px_30px_-8px_rgba(0,0,0,0.12)] hover:border-neutral-200 active:scale-95 flex flex-col items-center justify-center gap-4 overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-neutral-50/50 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                    
                    <div className="relative group-hover:scale-110 transition-transform duration-500 z-10">
                      <div className={`w-16 h-16 rounded-[1.5rem] bg-gradient-to-br ${styles.bg} shadow-lg ${styles.shadow} flex items-center justify-center relative overflow-hidden`}>
                        <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="absolute top-0 inset-x-0 h-[2px] bg-white/40" />
                        <div className="absolute -left-[100%] top-0 w-[200%] h-full bg-gradient-to-r from-transparent via-white/30 to-transparent -skew-x-[30deg] group-hover:translate-x-[150%] transition-transform duration-1000 ease-out" />
                        
                        <Icon size={32} className={`${styles.iconColor} relative z-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)] transition-transform duration-500 group-hover:rotate-3`} strokeWidth={2} />
                      </div>

                      {/* Warehouse Attention Badge (Goods without contents) */}
                      {module.id === 'warehouse' && warehouseAttentionCount > 0 && (
                        <div className="absolute -top-2 -left-2 min-w-[22px] h-[22px] px-1 rounded-full flex items-center justify-center text-[11px] font-black text-white z-20 bg-gradient-to-b from-red-400 to-red-700 shadow-[0_0_12px_2px_rgba(239,68,68,0.8),inset_0_-2px_4px_rgba(127,29,29,0.8),inset_0_2px_4px_rgba(255,255,255,0.9)] border border-red-300/50 animate-pulse">
                          <div className="absolute top-[1px] left-[15%] w-[70%] h-[35%] bg-gradient-to-b from-white/90 to-transparent rounded-[50%] pointer-events-none" />
                          <span className="relative z-10 drop-shadow-md">{warehouseAttentionCount}</span>
                        </div>
                      )}

                      {/* Passenger Shipments Attention Badge (Surplus) */}
                      {module.id === 'passager-shipment-view' && surplusShipmentsCount > 0 && (
                        <div className="absolute -top-2 -left-2 min-w-[22px] h-[22px] px-1 rounded-full flex items-center justify-center text-[11px] font-black text-white z-20 bg-gradient-to-b from-red-400 to-red-700 shadow-[0_0_12px_2px_rgba(239,68,68,0.8),inset_0_-2px_4px_rgba(127,29,29,0.8),inset_0_2px_4px_rgba(255,255,255,0.9)] border border-red-300/50 animate-pulse">
                          <div className="absolute top-[1px] left-[15%] w-[70%] h-[35%] bg-gradient-to-b from-white/90 to-transparent rounded-[50%] pointer-events-none" />
                          <span className="relative z-10 drop-shadow-md">{surplusShipmentsCount}</span>
                        </div>
                      )}
                    </div>
                    
                    <span className="text-[13px] font-black tracking-tight text-neutral-700 text-center relative z-10 group-hover:text-neutral-900 transition-colors">
                      {module.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </motion.section>
        ))}

        </div>
      </div>

      {/* Custom Modern Logout Confirmation Modal */}
      <AnimatePresence>
        {showLogoutModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLogoutModal(false)}
              className="fixed inset-0 bg-neutral-950/60 backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 320 }}
              className="relative w-full max-w-sm bg-white rounded-3xl p-6 md:p-8 shadow-2xl border border-neutral-100 text-center z-10 overflow-hidden"
              dir="rtl"
            >
              {/* Subtle accent bar */}
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-rose-500 via-rose-600 to-rose-500" />

              <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-rose-100 shadow-inner">
                <LogOut size={30} className="mr-0.5" />
              </div>

              <h3 className="text-xl font-black text-neutral-900 mb-2">
                تسجيل الخروج
              </h3>

              <p className="text-sm font-bold text-neutral-500 mb-5 leading-relaxed">
                هل أنت متأكد من رغبتك في تسجيل الخروج من النظام؟
              </p>

              {activeOperator && (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-neutral-100 text-neutral-700 rounded-xl text-xs font-black mb-6 border border-neutral-200/60">
                  <UserIcon size={14} className="text-neutral-500" />
                  <span>الحساب الحالي: <strong className="text-neutral-900">{activeOperator}</strong></span>
                </div>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={confirmLogout}
                  className="flex-1 py-3 px-4 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-2xl transition-all shadow-lg shadow-rose-600/20 active:scale-95 text-sm flex items-center justify-center gap-2"
                >
                  <LogOut size={16} />
                  <span>تأكيد الخروج</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLogoutModal(false)}
                  className="flex-1 py-3 px-4 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-black rounded-2xl transition-all active:scale-95 text-sm"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showPWAHelp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-gradient-to-br from-blue-950 via-indigo-950 to-slate-900 rounded-[2.5rem] p-8 max-w-lg w-full text-white shadow-2xl border border-white/10 relative space-y-6 text-right"
              dir="rtl"
            >
              <button
                onClick={() => setShowPWAHelp(false)}
                className="absolute top-6 left-6 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X size={20} />
              </button>

              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-400">
                  <Smartphone size={26} className="animate-pulse" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white">تثبيت تطبيق DNL GROUP</h3>
                  <p className="text-xs text-blue-200 mt-0.5">يعمل كتطبيق أصلي سريع على شاشة هاتفك الرئيسية</p>
                </div>
              </div>

              <p className="text-sm text-blue-100 font-semibold leading-relaxed">
                التطبيق مجهز كـ Progressive Web App (PWA) مع أيقونة رسمية وشعار مخصص. لتثبيته على هاتفك، اتبع الإرشادات السريعة حسب نوع جهازك:
              </p>

              <div className="space-y-4">
                <div className="bg-white/5 rounded-2xl p-4 border border-white/10 space-y-2">
                  <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                    <span className="w-5 h-5 rounded-md bg-amber-400/20 flex items-center justify-center text-amber-300 text-xs">1</span>
                    <span>لأجهزة أندرويد وكروم (Android / Chrome):</span>
                  </div>
                  <p className="text-xs text-neutral-300 font-medium leading-relaxed">
                    • اضغط على زر القائمة (<span className="font-mono bg-white/10 px-1 rounded">⋮</span>) أعلى المتصفح.<br />
                    • اختر <span className="text-white font-bold">"تثبيت التطبيق" (Install app)</span> أو <span className="text-white font-bold">"إضافة إلى الشاشة الرئيسية"</span>.
                  </p>
                </div>

                <div className="bg-white/5 rounded-2xl p-4 border border-white/10 space-y-2">
                  <div className="flex items-center gap-2 text-blue-300 font-bold text-sm">
                    <span className="w-5 h-5 rounded-md bg-blue-400/20 flex items-center justify-center text-blue-300 text-xs">2</span>
                    <span>لأجهزة الآيفون والآيباد (iPhone - Safari):</span>
                  </div>
                  <p className="text-xs text-neutral-300 font-medium leading-relaxed">
                    • اضغط على زر المشاركة (<span className="font-mono bg-white/10 px-1.5 rounded">⎋</span> Share) أسفل شاشة Safari.<br />
                    • مرر واختر <span className="text-white font-bold">"إضافة إلى الشاشة الرئيسية"</span> (Add to Home Screen).
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowPWAHelp(false)}
                className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl shadow-lg transition-all"
              >
                فهمت، شكراً لك
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
