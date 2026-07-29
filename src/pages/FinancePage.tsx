import { 
  Building2, 
  Search, 
  PlusCircle, 
  ChevronDown, 
  History, 
  AlertCircle, 
  ShoppingBag, 
  Edit2, 
  Trash2, 
  FileText,
  Clock,
  ChevronLeft
} from 'lucide-react';
import { Fragment } from 'react';
import { motion } from 'motion/react';
import { Good, Customer, Currency, Amount, Settlement } from '../types';
import AmountDisplay from '../components/AmountDisplay';

const DEFAULT_RATES: Record<string, Record<string, number>> = {
  [Currency.USD]: { [Currency.EUR]: 0.93, [Currency.TRY]: 32.0 },
  [Currency.EUR]: { [Currency.USD]: 1.08, [Currency.TRY]: 34.6 },
  [Currency.TRY]: { [Currency.USD]: 0.031, [Currency.EUR]: 0.029 },
};

interface FinancePageProps {
  goods: Good[];
  customers: Customer[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  expandedGoodId: string | null;
  setExpandedGoodId: (id: string | null) => void;
  onAddGood: () => void;
  onEditGood: (good: Good) => void;
  onDeleteGood: (id: string) => void;
  onSetSettlementTarget: (target: { good: Good, type: 'store' | 'bag' } | null) => void;
  summaryConfigs: any[];
  currencyStyles: Record<Currency, string>;
  setView: (view: any) => void;
}

export default function FinancePage({
  goods,
  customers,
  searchQuery,
  setSearchQuery,
  expandedGoodId,
  setExpandedGoodId,
  onAddGood,
  onEditGood,
  onDeleteGood,
  onSetSettlementTarget,
  summaryConfigs,
  currencyStyles,
  setView
}: FinancePageProps) {
  const filteredGoods = goods.filter(g => 
    (g.customerCode || '').includes(searchQuery) || 
    (g.storeName || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-10" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setView('home')}
              className="w-12 h-12 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-red-600 hover:border-red-100 transition-all shadow-sm"
            >
              <ChevronLeft size={24} className="rotate-180" />
            </button>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-red-600 rounded-2xl flex items-center justify-center shadow-xl shadow-red-100">
                <Building2 size={28} className="text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-black text-neutral-900 tracking-tight">مكتب تركيا</h1>
                <p className="text-neutral-400 font-bold text-sm">متابعة الحسابات والديون والمدفوعات</p>
              </div>
            </div>
          </div>
          
          <button
            onClick={onAddGood}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-red-600 text-white px-8 py-4 rounded-2xl font-black hover:bg-red-700 transition-all shadow-xl shadow-red-100 active:scale-95"
          >
            <PlusCircle size={20} />
            <span>إضافة بضاعة</span>
          </button>
        </header>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4">
          {summaryConfigs.map((config, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className={`${config.bgColor} rounded-2xl p-4 border border-white/50 backdrop-blur-sm shadow-md group hover:scale-[1.01] transition-all`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-md transition-transform group-hover:rotate-12 ${config.textColor.replace('text-', 'bg-').replace('700', '500')} text-white`}>
                  <config.icon size={18} />
                </div>
                <div className="text-right">
                  <p className="text-[9px] font-black uppercase tracking-widest opacity-55">{config.subtitle}</p>
                  <h3 className={`text-[13px] font-black ${config.textColor}`}>{config.title}</h3>
                </div>
              </div>
              <div className="space-y-1">
                {Object.entries(config.data).length > 0 ? (
                  Object.entries(config.data).map(([curr, val]) => (
                    <div key={curr} className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-neutral-400">{curr}</span>
                      <span className={`text-sm font-mono font-black ${config.textColor}`}>
                        {(val as number).toLocaleString()}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="flex items-center justify-between opacity-20">
                    <span className="text-[10px] font-black italic">فارغ</span>
                    <span className="text-sm font-mono font-black">0</span>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>

        <div className="bg-white rounded-[2.5rem] shadow-xl shadow-neutral-100 border border-neutral-100 overflow-hidden">
          {/* Search section */}
          <div className="px-8 py-6 border-b border-neutral-100">
            <div className="relative group">
              <Search className="absolute right-6 top-1/2 -translate-y-1/2 text-neutral-300 group-focus-within:text-red-500 transition-colors" size={22} />
              <input
                type="text"
                placeholder="البحث بكود الزبون أو اسم المحل..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pr-16 pl-6 py-4 bg-neutral-50 border-none rounded-2xl focus:ring-4 focus:ring-red-50 transition-all text-neutral-900 font-bold text-lg placeholder:text-neutral-300"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="bg-neutral-50/50 text-neutral-400 text-[10px] font-black uppercase tracking-widest text-right">
                  <th className="px-6 py-4">الزبون</th>
                  <th className="px-6 py-4 border-r border-neutral-100/50">المحل</th>
                  <th className="px-6 py-4">عدد الطرود</th>
                  <th className="px-6 py-4">المبلغ الإجمالي</th>
                  <th className="px-6 py-4 bg-emerald-50 text-emerald-600">المدفوع كاش</th>
                  <th className="px-6 py-4 bg-red-50 text-red-600">الدين الباقي</th>
                  <th className="px-6 py-4">مقبوض / ديون حق الشوال</th>
                  <th className="px-6 py-4">التاريخ</th>
                  <th className="px-6 py-4 text-left">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-red-200/60 text-sm">
                {filteredGoods.length > 0 ? (
                  filteredGoods.map(good => {
                    const customer = customers.find(c => c.id === good.customerCode && !c.isEmpty);
                    return (
                      <tr key={good.id} className="hover:bg-neutral-50/30 transition-colors group">
                        <td className="px-6 py-3 whitespace-nowrap">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-mono font-black text-red-600 text-xs px-1.5 py-0.5 bg-red-50 rounded w-fit">
                              {good.customerCode}
                            </span>
                            {customer && (
                              <span className="text-[11px] font-black text-neutral-900">{customer.fullName}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap border-r border-neutral-100/50 font-black text-neutral-800">
                          {good.storeName}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-black text-neutral-900 text-xs">
                             <span className="text-neutral-400">📦</span>
                             {good.packageCount} <span className="text-[10px] text-neutral-400">{good.packageType}</span>
                          </div>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <AmountDisplay amounts={good.paidAmounts} />
                          </div>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap bg-emerald-500/[0.05]">
                          <div className="flex flex-col gap-1">
                            {((good.partialPaidAmounts && good.partialPaidAmounts.length > 0) || good.isPaidDebt) 
                              ? <AmountDisplay amounts={good.partialPaidAmounts || []} />
                              : <AmountDisplay amounts={good.paidAmounts} />
                            }
                            {good.returnAmounts && good.returnAmounts.length > 0 && (
                              <div className="flex items-center gap-1 mt-1 border-t border-emerald-100 pt-1">
                                <span className="text-[9px] font-black text-indigo-500 uppercase tracking-tighter">مسترجع:</span>
                                <AmountDisplay amounts={good.returnAmounts} className="text-indigo-600 text-xs italic" />
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap bg-red-500/[0.05] text-rose-600 font-black">
                          {(() => {
                            const billCurrency = good.paidAmounts[0]?.currency || Currency.EUR;
                            const billValue = good.paidAmounts[0]?.value || 0;
                            
                            // Calculate total paid converted to bill currency
                            const totalPaidInBillCurrency = (good.partialPaidAmounts || []).reduce((acc, p) => {
                              if (p.currency === billCurrency) return acc + p.value;
                              const rate = p.exchangeRate || (DEFAULT_RATES as any)[billCurrency]?.[p.currency] || 1;
                              return acc + (rate === 0 ? 0 : p.value / rate);
                            }, 0);

                            // Calculate total returned converted to bill currency
                            const totalReturnedInBillCurrency = (good.returnAmounts || []).reduce((acc, p) => {
                              if (p.currency === billCurrency) return acc + p.value;
                              const rate = p.exchangeRate || (DEFAULT_RATES as any)[billCurrency]?.[p.currency] || 1;
                              return acc + (rate === 0 ? 0 : p.value / rate);
                            }, 0);

                            const diff = billValue - (totalPaidInBillCurrency - totalReturnedInBillCurrency);

                            if (diff < 0.05) return <span className="text-emerald-500 text-[10px] font-black bg-emerald-50 px-2 py-0.5 rounded-full">تـم التسديد</span>;

                            return (
                              <div className="flex flex-col items-center">
                                <span className="text-rose-600 font-mono">{diff.toLocaleString()} {billCurrency}</span>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            {/* What was actually received */}
                            <AmountDisplay amounts={good.partialBagFeeAmounts || []} />
                            
                            {/* The remaining debt calculated on the fly */}
                            {(() => {
                              const calculatedDebt: Amount[] = [];
                              good.bagFees.forEach(nominal => {
                                const received = (good.partialBagFeeAmounts || []).find(p => p.currency === nominal.currency);
                                const diff = (nominal.value || 0) - (received?.value || 0);
                                if (diff > 0.001) calculatedDebt.push({ value: diff, currency: nominal.currency });
                              });

                              if (calculatedDebt.length === 0) return null;

                              return (
                                <div className="flex flex-wrap gap-1 mt-1 border-t border-neutral-100 pt-1">
                                  <span className="text-[9px] font-black text-rose-400 uppercase tracking-tighter">دين:</span>
                                  <AmountDisplay 
                                    amounts={calculatedDebt} 
                                    className="text-rose-600 italic font-black"
                                  />
                                </div>
                              );
                            })()}
                          </div>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap font-mono text-neutral-400 text-[10px]">
                          {new Date(good.createdAt).toLocaleDateString('ar-DZ')}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-left">
                          <div className="flex items-center justify-start gap-0.5">
                            <button
                              onClick={() => onEditGood(good)}
                              className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-neutral-50 rounded-lg transition-all"
                            >
                              <Edit2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={9} className="px-8 py-32 text-center text-neutral-300 font-black text-xl">
                      لا يوجد نتائج للبحث
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
