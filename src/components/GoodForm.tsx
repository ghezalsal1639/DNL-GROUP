import React, { useState, FormEvent, useEffect, useMemo } from 'react';
import { Good, PackageType, Currency, Amount } from '../types';
import { X, Plus, Trash2, Users, Package, Coins, Box, Archive, ShoppingBag, Pocket, AlertCircle, CheckCircle, RefreshCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const packageConfigs = {
  [PackageType.KOLI]: {
    color: 'emerald',
    icon: Box,
    label: 'كولي',
    selected: 'bg-emerald-500 border-emerald-500 text-white shadow-emerald-100',
    unselected: 'bg-emerald-50/40 border-emerald-100 text-emerald-600 hover:border-emerald-200',
    iconColor: 'bg-emerald-500'
  },
  [PackageType.CHAWAL]: {
    color: 'amber',
    icon: ShoppingBag,
    label: 'شوال',
    selected: 'bg-amber-500 border-amber-500 text-white shadow-amber-100',
    unselected: 'bg-amber-50/40 border-amber-100 text-amber-600 hover:border-amber-200',
    iconColor: 'bg-amber-500'
  },
  [PackageType.POCHET]: {
    color: 'rose',
    icon: Pocket,
    label: 'ساشي',
    selected: 'bg-rose-500 border-rose-500 text-white shadow-rose-100',
    unselected: 'bg-rose-50/40 border-rose-100 text-rose-600 hover:border-rose-200',
    iconColor: 'bg-rose-500'
  },
  [PackageType.FRAK]: {
    color: 'blue',
    icon: Archive,
    label: 'فراك',
    selected: 'bg-blue-500 border-blue-500 text-white shadow-blue-100',
    unselected: 'bg-blue-50/40 border-blue-100 text-blue-600 hover:border-blue-200',
    iconColor: 'bg-blue-500'
  }
};

const currencyColors = {
  [Currency.USD]: { text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', activeRing: 'focus-within:border-emerald-400 focus-within:ring-emerald-50' },
  [Currency.EUR]: { text: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200', activeRing: 'focus-within:border-blue-400 focus-within:ring-blue-50' },
  [Currency.TRY]: { text: 'text-fuchsia-700', bg: 'bg-fuchsia-50', border: 'border-fuchsia-200', activeRing: 'focus-within:border-fuchsia-400 focus-within:ring-fuchsia-50' },
  [Currency.DA]: { text: 'text-neutral-700', bg: 'bg-neutral-50', border: 'border-neutral-200', activeRing: 'focus-within:border-neutral-400 focus-within:ring-neutral-50' }
};

const billCurrencyStyles = {
  [Currency.EUR]: {
    gradient: 'from-blue-500 via-blue-600 to-blue-700',
    shadow: 'shadow-blue-200',
    symbol: '€',
  },
  [Currency.USD]: {
    gradient: 'from-emerald-500 via-emerald-600 to-emerald-700',
    shadow: 'shadow-emerald-200',
    symbol: '$',
  },
  [Currency.TRY]: {
    gradient: 'from-fuchsia-500 via-fuchsia-600 to-fuchsia-700',
    shadow: 'shadow-fuchsia-200',
    symbol: '₺',
  }
};

const DEFAULT_RATES: Record<string, Record<string, number>> = {
  [Currency.USD]: { [Currency.EUR]: 0.93, [Currency.TRY]: 32.0 },
  [Currency.EUR]: { [Currency.USD]: 1.08, [Currency.TRY]: 34.6 },
  [Currency.TRY]: { [Currency.USD]: 0.031, [Currency.EUR]: 0.029 },
};

interface GoodFormProps {
  good?: Good;
  onSave: (good: Omit<Good, 'id' | 'createdAt'>) => void;
  onCancel: () => void;
  customers: { id: string; fullName?: string; wilaya?: string; isEmpty?: boolean }[];
  customerBalances?: Record<string, any>;
  treasuryBalances: Record<string, { total: number }>;
}

export default function GoodForm({ good, onSave, onCancel, customers, customerBalances, treasuryBalances }: GoodFormProps) {
  const [customerCode, setCustomerCode] = useState(() => {
    const saved = localStorage.getItem(`pending_good_customerCode_${good?.id || 'new'}`);
    if (saved === 'undefined' || saved === 'null') return good?.customerCode || '';
    return saved !== null ? saved : (good?.customerCode || '');
  });
  const [storeName, setStoreName] = useState(() => {
    const saved = localStorage.getItem(`pending_good_storeName_${good?.id || 'new'}`);
    if (saved === 'undefined' || saved === 'null') return good?.storeName || '';
    return saved !== null ? saved : (good?.storeName || '');
  });
  const [packageCount, setPackageCount] = useState<number | ''>(() => {
    const saved = localStorage.getItem(`pending_good_packageCount_${good?.id || 'new'}`);
    if (!saved || saved === 'undefined' || saved === 'null') return good?.packageCount || '';
    try {
      return saved === '' ? '' : JSON.parse(saved);
    } catch {
      return good?.packageCount || '';
    }
  });
  const [packageType, setPackageType] = useState<PackageType | undefined>(() => {
    const saved = localStorage.getItem(`pending_good_packageType_${good?.id || 'new'}`);
    if (!saved || saved === 'undefined' || saved === 'null') return good?.packageType;
    try {
      return JSON.parse(saved);
    } catch {
      return good?.packageType;
    }
  });
  
  const [totalBillValue, setTotalBillValue] = useState<number | ''>(() => {
    const saved = localStorage.getItem(`pending_good_totalBillValue_${good?.id || 'new'}`);
    if (saved && saved !== 'undefined' && saved !== 'null') return parseFloat(saved);
    return good?.paidAmounts?.[0]?.value || '';
  });

  const [paidToStore, setPaidToStore] = useState<number | ''>(() => {
    const saved = localStorage.getItem(`pending_good_paidToStore_${good?.id || 'new'}`);
    if (saved && saved !== 'undefined' && saved !== 'null') return parseFloat(saved);
    return good?.partialPaidAmounts?.[0]?.value ?? '';
  });

  const [totalBillCurrency, setTotalBillCurrency] = useState<Currency | ''>(() => {
    const saved = localStorage.getItem(`pending_good_totalBillCurrency_${good?.id || 'new'}`);
    if (saved && Object.values(Currency).includes(saved as Currency)) return saved as Currency;
    return (good?.paidAmounts?.[0]?.currency as any) || Currency.EUR;
  });

  const [bagFeeTRY, setBagFeeTRY] = useState<number | ''>(() => {
    const saved = localStorage.getItem(`pending_good_bagFeeTRY_${good?.id || 'new'}`);
    if (saved && saved !== 'undefined' && saved !== 'null') return parseFloat(saved);
    const tryFee = good?.bagFees?.find(f => f.currency === Currency.TRY);
    return tryFee ? tryFee.value : '';
  });

  const [isBagFeeDebtMode, setIsBagFeeDebtMode] = useState(good?.isBagFeeDebt || false);

  const [step, setStep] = useState<1 | 2>(1);
  const [formError, setFormError] = useState('');
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);


  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  useEffect(() => {
    const keyPrefix = `pending_good_`;
    const idKey = good?.id || 'new';
    localStorage.setItem(`${keyPrefix}customerCode_${idKey}`, customerCode);
    localStorage.setItem(`${keyPrefix}storeName_${idKey}`, storeName);
    localStorage.setItem(`${keyPrefix}packageCount_${idKey}`, packageCount.toString());
    localStorage.setItem(`${keyPrefix}packageType_${idKey}`, JSON.stringify(packageType));
    localStorage.setItem(`${keyPrefix}paidToStore_${idKey}`, paidToStore.toString());
    localStorage.setItem(`${keyPrefix}bagFeeTRY_${idKey}`, bagFeeTRY.toString());
    localStorage.setItem(`${keyPrefix}totalBillValue_${idKey}`, totalBillValue.toString());
    localStorage.setItem(`${keyPrefix}totalBillCurrency_${idKey}`, totalBillCurrency);
  }, [customerCode, storeName, packageCount, packageType, paidToStore, bagFeeTRY, totalBillValue, totalBillCurrency, good]);

  const clearPersistence = () => {
    const keyPrefix = `pending_good_`;
    const idKey = good?.id || 'new';
    localStorage.removeItem(`${keyPrefix}customerCode_${idKey}`);
    localStorage.removeItem(`${keyPrefix}storeName_${idKey}`);
    localStorage.removeItem(`${keyPrefix}packageCount_${idKey}`);
    localStorage.removeItem(`${keyPrefix}packageType_${idKey}`);
    localStorage.removeItem(`${keyPrefix}totalBillValue_${idKey}`);
    localStorage.removeItem(`${keyPrefix}totalBillCurrency_${idKey}`);
    localStorage.removeItem(`${keyPrefix}paidToStore_${idKey}`);
    localStorage.removeItem(`${keyPrefix}bagFeeTRY_${idKey}`);
  };

  const handleCancel = () => {
    clearPersistence();
    onCancel();
  };

  const customer = customers.find(c => c.id === customerCode.padStart(3, '0') && !c.isEmpty);
  const customerName = customer?.fullName;
  const customerWilaya = customer?.wilaya;

  const balances = useMemo(() => {
    if (!customer) return { eur: 0, usd: 0 };
    const code = customer.id;
    const loadedBalances = customerBalances || {};
    const rawVal = loadedBalances[code];
    if (typeof rawVal === 'number') return { eur: rawVal, usd: 0 };
    return { eur: rawVal?.eur || 0, usd: rawVal?.usd || 0 };
  }, [customer, customerBalances]);

  useEffect(() => {
    if (invalidFields.length > 0) {
      const timer = setTimeout(() => setInvalidFields([]), 1000);
      return () => clearTimeout(timer);
    }
  }, [invalidFields]);


  const totalPaidInBillCurrency = useMemo(() => {
    return paidToStore === '' ? 0 : paidToStore;
  }, [paidToStore]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setFormError('');
    const newInvalidFields: string[] = [];
    const formattedCode = customerCode.padStart(3, '0');

    if (!customer) newInvalidFields.push('customerCode');
    if (!storeName.trim()) newInvalidFields.push('storeName');
    if (packageCount === '' || packageCount <= 0) newInvalidFields.push('packageCount');
    if (!packageType) newInvalidFields.push('packageType');
    if (!totalBillCurrency) newInvalidFields.push('totalBillCurrency');

    if (newInvalidFields.length > 0) {
      setInvalidFields(newInvalidFields);
      setFormError('يرجى التحقق من البيانات الأساسية');
      setIsSubmitting(false);
      return;
    }

    const billValue = totalBillValue !== '' ? Number(totalBillValue) : 0;
    const paidValue = paidToStore !== '' ? Number(paidToStore) : 0;

    if (billValue > 0 && paidValue > (billValue + 0.05)) {
      setFormError('لا يمكن دفع مبلغ أكبر من قيمة الفاتورة');
      setIsSubmitting(false);
      return;
    }

    // Treasury balance check
    if (paidValue > 0 && totalBillCurrency && totalBillCurrency !== Currency.DA) {
      const balanceObj = treasuryBalances[totalBillCurrency as keyof typeof treasuryBalances];
      const available = typeof balanceObj === 'number' ? balanceObj : (balanceObj?.total || 0);
      const originalAmount = good?.partialPaidAmounts?.[0]?.value || 0;
      const diff = paidValue - originalAmount;
      if (diff > available + 0.05) {
        setFormError(`رصيد صندوق ${totalBillCurrency} غير كافٍ. المتوفر: ${available.toLocaleString()} ${totalBillCurrency}`);
        setIsSubmitting(false);
        return;
      }
    }

    const finalPartialPaidAmounts = paidValue > 0 
      ? [{ currency: totalBillCurrency as Currency, value: paidValue, exchangeRate: 1 }]
      : [];

    const finalReturnAmounts: Amount[] = [];

    const finalPaidAmounts: Amount[] = billValue > 0 
      ? [{ currency: totalBillCurrency as Currency, value: billValue }]
      : [];

    const hasDebtFromBill = billValue > (paidValue + 0.05);

    const feeValue = bagFeeTRY === '' ? 0 : Number(bagFeeTRY);
    const finalBagFees: Amount[] = [{ currency: Currency.TRY, value: feeValue }];
    
    const finalPartialBagFeeAmounts = [{ currency: Currency.TRY, value: feeValue, exchangeRate: 1 }];

    clearPersistence();
    onSave({
      customerCode: formattedCode,
      storeName,
      packageCount: packageCount as number,
      packageType,
      paidAmounts: finalPaidAmounts,
      isPaidDebt: hasDebtFromBill,
      partialPaidAmounts: finalPartialPaidAmounts,
      returnAmounts: finalReturnAmounts,
      bagFees: finalBagFees,
      isBagFeeDebt: false,
      partialBagFeeAmounts: finalPartialBagFeeAmounts,
      bagFeeDebtAmounts: [],
      deductionCurrency: totalBillCurrency as any,
      deductionAmount: billValue,
    });
  };

  const handleNextStep = () => {
    setFormError('');
    const newInvalidFields: string[] = [];
    if (!customer) newInvalidFields.push('customerCode');
    if (!storeName.trim()) newInvalidFields.push('storeName');
    if (packageCount === '' || packageCount <= 0) newInvalidFields.push('packageCount');
    if (!packageType) newInvalidFields.push('packageType');
    if (newInvalidFields.length > 0) {
      setInvalidFields(newInvalidFields);
      setFormError('يرجى ملء كافة الخانات المطلوبة');
      return;
    }
    setStep(2);
  };

  const inputAnimation = (fieldName: string) => ({
    animate: invalidFields.includes(fieldName) ? {
      x: [0, -5, 5, -5, 5, 0],
      borderColor: ['rgba(229, 231, 235, 1)', 'rgba(239, 68, 68, 1)', 'rgba(239, 68, 68, 0.5)'],
    } : {},
    transition: { duration: 0.5 }
  });

  return (
    <div className="min-h-screen bg-neutral-50 pb-20" dir="rtl">
      <header className="bg-white/80 backdrop-blur-md border-b border-neutral-200 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={handleCancel} className="p-1.5 hover:bg-neutral-100 rounded-lg transition-colors text-neutral-400">
              <X size={20} />
            </button>
            <h1 className="text-xl font-black text-neutral-900 leading-none">
              {good ? 'تعديل بضاعة' : 'إضافة بضاعة'}
            </h1>
          </div>
          <button 
            onClick={handleSubmit} 
            disabled={isSubmitting}
            className={`bg-red-600 text-white px-6 py-2.5 rounded-xl font-black text-sm hover:bg-red-700 transition-all shadow-lg shadow-red-100 active:scale-95 ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {isSubmitting ? (
              <RefreshCcw className="animate-spin" size={20} />
            ) : (
              good ? 'حفظ التعديلات' : 'حفظ البضاعة'
            )}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-4 space-y-4">
        <div className="flex items-center justify-center gap-4 mb-6">
          <div className={`flex items-center gap-2 ${step === 1 ? 'text-red-600' : 'text-neutral-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-sm border-2 ${step === 1 ? 'border-red-600 bg-red-50' : 'border-neutral-200 bg-white'}`}>1</div>
            <span className="text-sm font-black hidden sm:block">البيانات الأساسية</span>
          </div>
          <div className="w-16 h-0.5 bg-neutral-200">
            <div className={`h-full bg-red-600 transition-all ${step === 2 ? 'w-full' : 'w-0'}`} />
          </div>
          <div className={`flex items-center gap-2 ${step === 2 ? 'text-red-600' : 'text-neutral-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-sm border-2 ${step === 2 ? 'border-red-600 bg-red-50' : 'border-neutral-200 bg-white'}`}>2</div>
            <span className="text-sm font-black hidden sm:block">الأمور المالية</span>
          </div>
        </div>

        {step === 1 && (
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-4">
            <section className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-100 bg-neutral-50/50 flex items-center gap-2">
                <Users size={16} className="text-red-600" />
                <h2 className="text-sm font-black text-neutral-900">بيانات الزبون والمصدر</h2>
              </div>
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-neutral-400 uppercase tracking-wider">كود الزبون</label>
                    <motion.input
                      {...inputAnimation('customerCode')}
                      type="text"
                      value={customerCode}
                      onChange={e => { setCustomerCode(e.target.value); setFormError(''); }}
                      className="w-full px-4 py-2.5 rounded-xl border-2 border-neutral-100 focus:border-red-600 focus:outline-none transition-all text-left font-mono text-lg font-black bg-neutral-50/30"
                      placeholder="000"
                    />
                  </div>
                  {customerName && (
                    <div className="p-3 bg-blue-50/50 rounded-2xl border border-blue-100 animate-in fade-in slide-in-from-right-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-100 shrink-0">
                            <Users size={20} />
                          </div>
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-sm font-black text-blue-900 leading-tight truncate">{customerName}</p>
                            <p className="text-[10px] font-bold text-blue-500 truncate">{customerWilaya}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-neutral-400 uppercase tracking-wider">اسم المحل / المصنع</label>
                  <motion.input
                    {...inputAnimation('storeName')}
                    type="text"
                    value={storeName}
                    onChange={e => { setStoreName(e.target.value); setFormError(''); }}
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-neutral-100 focus:border-red-600 focus:outline-none transition-all text-sm font-bold bg-neutral-50/30"
                    placeholder="ادخل اسم المحل"
                  />
                </div>
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-100 bg-neutral-50/50 flex items-center gap-2">
                <Package size={16} className="text-red-600" />
                <h2 className="text-sm font-black text-neutral-900">تفاصيل الطرود</h2>
              </div>
              <div className="p-4 flex flex-col md:flex-row gap-6">
                <div className="w-full md:w-32 space-y-1 shrink-0">
                  <label className="text-[10px] font-black text-neutral-400 uppercase tracking-wider">عدد الطرود</label>
                  <motion.input
                    {...inputAnimation('packageCount')}
                    type="number"
                    min="1"
                    value={packageCount}
                    onChange={e => setPackageCount(e.target.value === '' ? '' : parseInt(e.target.value))}
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-neutral-100 focus:border-red-600 focus:outline-none transition-all text-lg font-black bg-neutral-50/30"
                    placeholder="0"
                  />
                </div>
                <div className="flex-1 space-y-2">
                  <label className="text-[10px] font-black text-neutral-400 uppercase tracking-wider">نوع الطرد</label>
                  <motion.div {...inputAnimation('packageType')} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.values(PackageType).map(type => {
                      const config = packageConfigs[type];
                      const Icon = config.icon;
                      const isSelected = packageType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => { setPackageType(type); setFormError(''); }}
                          className={`h-11 rounded-xl flex flex-col items-center justify-center transition-all border relative overflow-hidden group backdrop-blur-md ${isSelected ? `${config.selected} shadow-lg ring-2 ring-white/20 scale-[1.03] border-opacity-0` : `${config.unselected} hover:shadow-md`}`}
                        >
                          <Icon size={40} className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-700 pointer-events-none ${isSelected ? 'opacity-20 scale-125 rotate-6' : 'opacity-[0.03] scale-100 rotate-0 group-hover:opacity-10'}`} />
                          <span className="text-[11px] font-black relative z-10 tracking-tight">{config.label}</span>
                        </button>
                      );
                    })}
                  </motion.div>
                </div>
              </div>
            </section>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
            <section className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-neutral-100 bg-neutral-50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 shrink-0"><ShoppingBag size={16} /></div>
                  <h2 className="text-base font-black text-neutral-900">مستحقات المحل (المشتريات)</h2>
                </div>
                {customerName && (
                  <div className="flex gap-2">
                    <div className="flex flex-col items-end">
                      <span className="text-[10px] font-black text-neutral-400 uppercase leading-none mb-1">رصيد الزبون المتاح:</span>
                      <div className="flex gap-2">
                        <div className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-xl border-2 border-emerald-100 font-mono text-sm font-black whitespace-nowrap shadow-sm">{balances.usd.toLocaleString()} $</div>
                        <div className="bg-blue-50 text-blue-700 px-3 py-1 rounded-xl border-2 border-blue-100 font-mono text-sm font-black whitespace-nowrap shadow-sm">{balances.eur.toLocaleString()} €</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="p-5 space-y-6">
                {customerName && totalBillValue !== '' && totalBillCurrency && (
                  <div className="animate-in fade-in slide-in-from-top-4">
                    {totalBillCurrency === Currency.EUR && Number(totalBillValue) > balances.eur && (
                      <div className="flex items-center gap-3 p-4 bg-rose-50 text-rose-700 rounded-2xl border-2 border-rose-100 shadow-sm animate-bounce">
                        <div className="w-10 h-10 bg-rose-600 rounded-xl flex items-center justify-center text-white shrink-0 shadow-lg shadow-rose-100">
                          <AlertCircle size={24} />
                        </div>
                        <div className="space-y-0.5">
                          <p className="font-black text-sm">تنبيه: رصيد غير كافٍ!</p>
                          <p className="text-[11px] font-bold opacity-80 leading-tight">قيمة الفاتورة ({totalBillValue} €) تتجاوز رصيد اليورو المتاح للزبون ({balances.eur} €)</p>
                        </div>
                      </div>
                    )}
                    {totalBillCurrency === Currency.USD && Number(totalBillValue) > balances.usd && (
                      <div className="flex items-center gap-3 p-4 bg-rose-50 text-rose-700 rounded-2xl border-2 border-rose-100 shadow-sm animate-bounce">
                        <div className="w-10 h-10 bg-rose-600 rounded-xl flex items-center justify-center text-white shrink-0 shadow-lg shadow-rose-100">
                          <AlertCircle size={24} />
                        </div>
                        <div className="space-y-0.5">
                          <p className="font-black text-sm">تنبيه: رصيد غير كافٍ!</p>
                          <p className="text-[11px] font-bold opacity-80 leading-tight">قيمة الفاتورة ({totalBillValue} $) تتجاوز رصيد الدولار المتاح للزبون ({balances.usd} $)</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="bg-red-50 border-2 border-red-100 rounded-[2rem] p-6 space-y-4 shadow-inner">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-red-600 text-white flex items-center justify-center italic font-bold text-[10px]">!</div>
                    <label className="text-xs font-black text-red-900 uppercase tracking-widest leading-none">المبلغ الإجمالي الواجب دفعه للمحل</label>
                  </div>
                  <div className="flex gap-4 items-stretch">
                     <div className="relative flex-[4] group">
                       <input 
                         type="number"
                         value={totalBillValue}
                         onChange={e => setTotalBillValue(e.target.value === '' ? '' : parseFloat(e.target.value))}
                         className="w-full bg-white border-2 border-red-200 rounded-2xl px-6 py-4 text-3xl font-mono font-black text-red-600 focus:border-red-500 focus:ring-4 focus:ring-red-100 transition-all outline-none"
                         placeholder="0.00"
                        />
                        <AnimatePresence>
                          {totalBillValue !== '' && totalPaidInBillCurrency > (Number(totalBillValue) + 0.05) && (
                            <motion.div 
                              initial={{ opacity: 0, scale: 0.9, y: 10 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.9, y: 10 }}
                              className="absolute -bottom-2 right-4 translate-y-full flex items-center gap-2 z-10"
                            >
                              <div className="bg-red-600 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-lg shadow-red-100 flex items-center gap-1.5 border border-white">
                                <AlertCircle size={12} /> خطأ: تجاوزت قيمة الفاتورة بـ {(totalPaidInBillCurrency - Number(totalBillValue)).toLocaleString()} {totalBillCurrency}
                              </div>
                            </motion.div>
                          )}
                          {totalBillValue !== '' && totalPaidInBillCurrency <= (Number(totalBillValue) + 0.05) && totalPaidInBillCurrency >= (Number(totalBillValue) - 0.05) && (
                             <motion.div 
                               initial={{ opacity: 0, scale: 0.9, y: 10 }}
                               animate={{ opacity: 1, scale: 1, y: 0 }}
                               exit={{ opacity: 0, scale: 0.9, y: 10 }}
                               className="absolute -bottom-2 right-4 translate-y-full flex items-center gap-2 z-10"
                             >
                               <div className="bg-emerald-500 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-lg shadow-emerald-100 flex items-center gap-1.5 border border-white"><CheckCircle size={12} /> تم الدفع بالكامل</div>
                             </motion.div>
                          )}
                          {totalBillValue !== '' && totalPaidInBillCurrency < (Number(totalBillValue) - 0.05) && (
                             <motion.div 
                               initial={{ opacity: 0, scale: 0.9, y: 10 }}
                               animate={{ opacity: 1, scale: 1, y: 0 }}
                               exit={{ opacity: 0, scale: 0.9, y: 10 }}
                               className="absolute -bottom-2 right-4 translate-y-full flex items-center gap-2 z-10"
                             >
                               <div className="bg-amber-500 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-lg shadow-amber-100 flex items-center gap-1.5 border border-white"><AlertCircle size={12} /> دين متبقي: {(Number(totalBillValue) - totalPaidInBillCurrency).toLocaleString()} {totalBillCurrency}</div>
                             </motion.div>
                          )}
                        </AnimatePresence>
                     </div>

                     <div className="flex-1 relative flex">
                       <button
                         type="button"
                         onClick={() => {
                           const currs = [Currency.EUR, Currency.USD, Currency.TRY];
                           const nextIdx = (currs.indexOf(totalBillCurrency as Currency) + 1) % 3;
                           setTotalBillCurrency(currs[nextIdx]);
                         }}
                         className={`
                           relative w-full rounded-2xl font-black text-sm transition-all duration-500 flex flex-col items-center justify-center
                           ${totalBillCurrency 
                             ? `text-white shadow-xl ${billCurrencyStyles[totalBillCurrency as keyof typeof billCurrencyStyles].shadow} -translate-y-1 scale-[1.05]` 
                             : 'bg-white text-neutral-400 border-2 border-dashed border-red-100 hover:border-red-200'}
                           overflow-hidden group min-w-[80px]
                         `}
                       >
                         {totalBillCurrency && (
                           <>
                             <div className={`absolute inset-0 bg-gradient-to-br ${billCurrencyStyles[totalBillCurrency as keyof typeof billCurrencyStyles].gradient} animate-in fade-in duration-500`} />
                             <div className="absolute inset-0 opacity-20 flex items-center justify-center text-6xl pointer-events-none -rotate-12 select-none">
                               {billCurrencyStyles[totalBillCurrency as keyof typeof billCurrencyStyles].symbol}
                             </div>
                             {/* 3D Crystal Reflections */}
                             <div className="absolute top-0 left-0 w-full h-[40%] bg-gradient-to-b from-white/40 to-transparent skew-y-[-10deg] origin-top-left pointer-events-none" />
                             <div className="absolute bottom-0 right-0 w-[60%] h-full bg-gradient-to-l from-white/20 to-transparent skew-x-[-15deg] origin-bottom-right pointer-events-none" />
                             <div className="absolute inset-0 border-2 border-white/40 rounded-2xl pointer-events-none" />
                             <div className="absolute inset-[2px] border border-white/10 rounded-2xl pointer-events-none shadow-[inset_0_0_15px_rgba(255,255,255,0.3)]" />
                           </>
                         )}
                         <span className={`relative z-10 text-[10px] opacity-70 mb-1 ${totalBillCurrency ? 'text-white' : ''}`}>العملة</span>
                         <span className={`relative z-10 text-lg ${totalBillCurrency ? 'drop-shadow-md text-white' : ''}`}>{totalBillCurrency || '?'}</span>
                       </button>
                       <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-600 border-2 border-white rounded-full flex items-center justify-center text-white text-[8px] animate-pulse z-20">
                         !
                       </div>
                     </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between mb-1">
                     <label className="text-xs font-black text-red-600 uppercase tracking-widest flex items-center gap-2"><Coins size={14} /> تفاصيل الدفع للمحل ({totalBillCurrency || '؟'})</label>
                  </div>
                  <div className="space-y-4">
                    <div className="p-4 bg-white rounded-2xl border-2 border-neutral-100 space-y-4 shadow-inner">
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-neutral-400 uppercase tracking-wider">المبلغ المدفوع للمحل</label>
                        <div className="relative group">
                          <input 
                            type="number" 
                            step="any" 
                            value={paidToStore} 
                            onChange={e => {
                              const val = e.target.value === '' ? '' : parseFloat(e.target.value);
                              setPaidToStore(val);
                              setFormError('');
                            }} 
                            className={`w-full bg-neutral-50 border-2 rounded-xl px-4 py-3 text-2xl font-mono font-black text-neutral-900 focus:outline-none transition-all ${
                              paidToStore !== '' && totalBillCurrency && totalBillCurrency !== Currency.DA && (paidToStore - (good?.partialPaidAmounts?.[0]?.value || 0)) > (treasuryBalances[totalBillCurrency as keyof typeof treasuryBalances]?.total || 0) + 0.05
                                ? 'border-rose-300 bg-rose-50/30 focus:border-rose-500' 
                                : 'border-neutral-100 focus:border-red-600 focus:bg-white'
                            }`}
                            placeholder="0.00" 
                          />
                          <div className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-neutral-400">{totalBillCurrency}</div>
                        </div>
                        <AnimatePresence>
                          {paidToStore !== '' && totalBillCurrency && totalBillCurrency !== Currency.DA && (paidToStore - (good?.partialPaidAmounts?.[0]?.value || 0)) > (treasuryBalances[totalBillCurrency as keyof typeof treasuryBalances]?.total || 0) + 0.05 && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="flex items-center gap-2 mt-2 p-2 bg-rose-100 text-rose-700 rounded-lg text-[10px] font-black border border-rose-200"
                            >
                              <AlertCircle size={14} />
                              رصيد صندوق {totalBillCurrency} غير كافٍ! (المتوفر: {(treasuryBalances[totalBillCurrency as keyof typeof treasuryBalances]?.total || 0).toLocaleString()} {totalBillCurrency})
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-amber-600 uppercase tracking-widest flex items-center gap-2"><Pocket size={14} /> حق الشوال (Bag Fees)</label>
                  </div>
                  <div className="p-4 bg-amber-50/10 rounded-2xl border border-amber-100/30 space-y-4">
                    <div className="flex gap-2">
                      <div className="flex-1 flex px-4 py-3 bg-white rounded-xl border border-neutral-100 shadow-sm">
                        <input 
                          type="number" 
                          step="any" 
                          value={bagFeeTRY} 
                          onChange={e => setBagFeeTRY(e.target.value === '' ? '' : parseFloat(e.target.value))} 
                          className="flex-1 bg-transparent font-mono font-black text-lg outline-none" 
                          placeholder="حق الشوال" 
                        />
                        <div className="font-black text-sm text-amber-600 flex items-center px-2">₺ TRY</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </motion.div>
        )}

        <div className="pt-6 relative">
          <AnimatePresence>
            {formError && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="absolute -top-10 left-0 right-0 p-3 bg-red-600 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-xl shadow-red-100">
                <AlertCircle size={14} /> {formError}
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex flex-col sm:flex-row gap-3">
            {step === 1 ? (
              <>
                <button type="button" onClick={handleNextStep} className="flex-[2] bg-neutral-900 text-white font-black py-4 px-6 rounded-2xl hover:bg-black transition-all shadow-xl shadow-neutral-100 active:scale-[0.98] flex items-center justify-center gap-2 text-sm">التالي</button>
                <button type="button" onClick={handleCancel} className="flex-1 py-4 bg-white text-neutral-400 border-2 border-neutral-100 font-black rounded-2xl hover:bg-neutral-50 transition-all active:scale-[0.98] text-sm">إلغاء</button>
              </>
            ) : (
              <>
                <button 
                  type="button" 
                  onClick={handleSubmit} 
                  disabled={isSubmitting}
                  className={`flex-[2] bg-neutral-900 text-white font-black py-4 px-6 rounded-2xl hover:bg-black transition-all shadow-xl shadow-neutral-100 active:scale-[0.98] flex items-center justify-center gap-2 text-sm ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {isSubmitting ? (
                    <RefreshCcw className="animate-spin" size={20} />
                  ) : (
                    good ? 'تحديث السجل بالكامل' : 'تأكيد وحفظ البيانات'
                  )}
                </button>
                <button type="button" onClick={() => setStep(1)} disabled={isSubmitting} className="flex-[1] py-4 bg-white text-neutral-400 border-2 border-neutral-100 font-black rounded-2xl hover:bg-neutral-50 transition-all active:scale-[0.98] text-sm disabled:opacity-50">رجوع</button>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
