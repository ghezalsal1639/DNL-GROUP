import React from 'react';
import { 
  PieChart, 
  ChevronLeft, 
  Gavel, 
  PackageSearch, 
  TrendingUp, 
  CircleDollarSign,
  History,
  Briefcase,
  Receipt,
  Database
} from 'lucide-react';
import { motion } from 'motion/react';

interface AccountingPageProps {
  setView: (view: any) => void;
  // We can pass optional stats if wanted
  shortagesCount?: number;
  saisieCount?: number;
}

export default function AccountingPage({ setView, shortagesCount = 0, saisieCount = 0 }: AccountingPageProps) {
  const modules = [
    {
      id: 'saisie',
      label: 'إدارة السيزي',
      description: 'متابعة بضائع السيزي والتعويضات المقابلة لها مع الباساجي والزبائن',
      icon: Gavel,
      color: 'indigo',
      gradient: 'from-indigo-500 to-violet-600',
      shadow: 'shadow-indigo-500/20'
    },
    {
      id: 'shortages-view',
      label: 'النواقص',
      description: 'تتبع وحصر السلع الناقصة أو المفقودة أثناء الشحن مع الباساجيا والزبائن',
      icon: PackageSearch,
      color: 'rose',
      gradient: 'from-rose-500 to-pink-600',
      shadow: 'shadow-rose-500/20'
    },
    {
      id: 'profit-view',
      label: 'الفايدة (أرباح الشحن)',
      description: 'حساب وتحليل الأرباح الإجمالية الناتجة عن عمليات شحن وتوصيل البضائع',
      icon: TrendingUp,
      color: 'emerald',
      gradient: 'from-emerald-500 to-teal-600',
      shadow: 'shadow-emerald-500/20'
    },
    {
      id: 'currency-profit',
      label: 'أرباح العملة',
      description: 'تتبع فروقات أسعار الصرف وحساب الأرباح المحققة من فارق سعر الحوالات والمشتريات',
      icon: CircleDollarSign,
      color: 'amber',
      gradient: 'from-amber-500 to-orange-600',
      shadow: 'shadow-amber-500/20'
    },
    {
      id: 'balance-sheet',
      label: 'الرصيد العام والديون',
      description: 'تقرير شامل عن صندوق تركيا وديون الزبائن والمسافرين والالتزامات المستحقة والمطلوبة',
      icon: Briefcase,
      color: 'blue',
      gradient: 'from-blue-500 to-indigo-600',
      shadow: 'shadow-blue-500/20'
    },
    {
      id: 'activity-logs',
      label: 'تقرير حركات العمال',
      description: 'تتبع كامل ومفصل لجميع العمليات والحركات التي قام بها الموظفون في التطبيق',
      icon: History,
      color: 'blue',
      gradient: 'from-blue-500 to-indigo-600',
      shadow: 'shadow-blue-500/20'
    },
    {
      id: 'data-import',
      label: 'استيراد البيانات',
      description: 'استيراد بيانات الزبائن والمسافرين من ملفات إكسل (Excel / CSV)',
      icon: Database,
      color: 'emerald',
      gradient: 'from-emerald-500 to-teal-600',
      shadow: 'shadow-emerald-500/20'
    }
  ];

  const styleMap: Record<string, { bg: string, shadow: string, iconColor: string }> = {
    indigo: { bg: 'from-indigo-400 to-violet-600', shadow: 'shadow-indigo-500/40', iconColor: 'text-white' },
    rose: { bg: 'from-fuchsia-400 to-pink-600', shadow: 'shadow-pink-500/40', iconColor: 'text-white' },
    emerald: { bg: 'from-emerald-400 to-teal-500', shadow: 'shadow-emerald-500/40', iconColor: 'text-white' },
    amber: { bg: 'from-amber-400 to-orange-500', shadow: 'shadow-orange-500/40', iconColor: 'text-white' },
    blue: { bg: 'from-blue-400 to-indigo-500', shadow: 'shadow-indigo-500/40', iconColor: 'text-white' }
  };

  return (
    <div className="min-h-screen bg-neutral-50/50 px-4 sm:px-6 lg:px-8 py-10" dir="rtl">
      <div className="max-w-5xl mx-auto space-y-10">
        
        {/* Header */}
        <header className="flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <button 
              onClick={() => setView('home')}
              className="w-12 h-12 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-rose-600 hover:border-rose-100 transition-all shadow-sm shrink-0"
              title="رجوع للرئيسية"
            >
              <ChevronLeft size={24} className="rotate-180" />
            </button>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-rose-600 rounded-2xl flex items-center justify-center shadow-xl shadow-rose-100 shrink-0">
                <PieChart size={28} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-neutral-900 tracking-tight">إدارة المحاسبة</h1>
                <p className="text-xs font-bold text-neutral-400 mt-0.5">الملخص المالي، الأرباح، النواقص، وتعويضات السيزي وسجل العمال</p>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pt-2">
          {modules.map((module, idx) => {
            const Icon = module.icon;
            const styles = styleMap[module.color] || styleMap.indigo;
            return (
              <motion.button
                key={module.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                onClick={() => setView(module.id)}
                className="group relative p-6 bg-white rounded-[2rem] border border-neutral-100 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_12px_30px_-8px_rgba(0,0,0,0.12)] hover:border-neutral-200 active:scale-95 flex flex-col items-center justify-center gap-4 overflow-hidden w-full"
              >
                {/* Subtle light background on hover */}
                <div className="absolute inset-0 bg-neutral-50/50 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                
                <div className={`w-16 h-16 rounded-[1.5rem] bg-gradient-to-br ${styles.bg} shadow-lg ${styles.shadow} flex items-center justify-center group-hover:scale-110 transition-transform duration-500 relative z-10 overflow-hidden`}>
                  <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="absolute top-0 inset-x-0 h-[2px] bg-white/40" />
                  <div className="absolute -left-[100%] top-0 w-[200%] h-full bg-gradient-to-r from-transparent via-white/30 to-transparent -skew-x-[30deg] group-hover:translate-x-[150%] transition-transform duration-1000 ease-out" />
                  
                  <Icon size={32} className={`${styles.iconColor} relative z-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)] transition-transform duration-500 group-hover:rotate-3 group-hover:scale-110`} strokeWidth={2} />
                </div>

                <span className="text-[13px] font-black tracking-tight text-neutral-700 text-center relative z-10 group-hover:text-neutral-900 transition-colors">
                  {module.label}
                </span>
              </motion.button>
            );
          })}
        </div>

      </div>
    </div>
  );
}
