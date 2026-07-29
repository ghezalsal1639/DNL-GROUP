import React, { useState, useMemo } from 'react';
import { 
  ArrowLeftRight, 
  ChevronLeft, 
  Plus, 
  Minus,
  Search, 
  Users, 
  History, 
  TrendingUp,
  Wallet,
  Coins,
  Check,
  Calendar,
  DollarSign,
  AlertCircle,
  Banknote,
  Edit2,
  Trash2,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Passager, PassagerExchange, Currency, TreasuryTransaction } from '../types';

interface PassagerExchangesPageProps {
  passagers: Passager[];
  exchanges: PassagerExchange[];
  treasuryTransactions: TreasuryTransaction[];
  onAddExchange: (exchange: Omit<PassagerExchange, 'id' | 'createdAt'>) => void;
  onUpdateExchange: (id: string, exchange: Omit<PassagerExchange, 'id' | 'createdAt' | 'paidDA'>) => void;
  onDeleteExchange: (id: string) => void;
  onPayExchange: (exchangeId: string, amountDA: number) => void;
  onAddPassager: () => void;
  setView: (view: any) => void;
  treasuryBalances: Record<string, { total: number; confirmed: number; expected: number }>;
}

export default function PassagerExchangesPage({ 
  passagers, 
  exchanges, 
  treasuryTransactions,
  onAddExchange, 
  onUpdateExchange, 
  onDeleteExchange, 
  onPayExchange, 
  onAddPassager,
  setView,
  treasuryBalances
}: PassagerExchangesPageProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExchange, setEditingExchange] = useState<PassagerExchange | null>(null);
  const [deletingExchangeId, setDeletingExchangeId] = useState<string | null>(null);
  const [expandedExchangeId, setExpandedExchangeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Payment State
  const [activeExchangeForPayment, setActiveExchangeForPayment] = useState<PassagerExchange | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');

  // Form State
  const [exchangeType, setExchangeType] = useState<'buy' | 'sell'>('buy');
  const [selectedPassagerId, setSelectedPassagerId] = useState('');
  const [currency, setCurrency] = useState<'EUR' | 'USD' | ''>('');
  const [amount, setAmount] = useState('');
  const [exchangeRate, setExchangeRate] = useState('');
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);
  const [prevPassagersCount, setPrevPassagersCount] = useState(passagers.length);

  // Auto-select newly added passager if count increases
  React.useEffect(() => {
    if (passagers.length > prevPassagersCount) {
      // New passager added, it's at index 0 in the list
      if (!editingExchange && passagers.length > 0) {
        setSelectedPassagerId(passagers[0].id);
      }
    }
    setPrevPassagersCount(passagers.length);
  }, [passagers, prevPassagersCount, editingExchange]);

  const filteredPassagers = useMemo(() => {
    return passagers.filter(p => 
      String(p.fullName || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
      String(p.phone || '').includes(searchQuery)
    );
  }, [passagers, searchQuery]);

  // Calculation for internal DA (Dinar)
  const calculatedDA = useMemo(() => {
    if (!currency) return 0;
    const amt = parseFloat(amount) || 0;
    const rate = parseFloat(exchangeRate) || 0;
    // Calculate total DA based on the format (e.g. 1000 EUR at 2860 rate = 28,600.000 DA)
    return (amt * rate) / 100;
  }, [amount, exchangeRate, currency]);

  const availableBalance = useMemo(() => {
    if (!currency) return 0;
    return treasuryBalances[currency]?.total || 0;
  }, [currency, treasuryBalances]);

  const isInsufficientBalance = useMemo(() => {
    if (exchangeType !== 'sell' || !currency || !amount) return false;
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount)) return false;
    const originalAmount = editingExchange && editingExchange.type === 'sell' ? editingExchange.amount : 0;
    const diff = numAmount - originalAmount;
    return diff > availableBalance + 0.05;
  }, [exchangeType, currency, amount, availableBalance, editingExchange]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);

    if (!selectedPassagerId || !amount || !exchangeRate || !currency) {
      return;
    }

    const cleanRate = exchangeRate.trim();
    if (!/^\d{4}$/.test(cleanRate)) {
      alert('يجب أن يتكون سعر الصرف من 4 أرقام بالضبط (مثال: 2450)');
      return;
    }

    const numAmount = parseFloat(amount);
    
    // Treasury balance check for "Sell" type (expense from treasury)
    if (exchangeType === 'sell' && currency !== 'DA') {
      const available = (treasuryBalances[currency]?.total || 0);
      const originalAmount = editingExchange && editingExchange.type === 'sell' ? editingExchange.amount : 0;
      const diff = numAmount - originalAmount;
      if (diff > available + 0.05) {
        alert(`رصيد صندوق ${currency} غير كافٍ. المتوفر: ${available.toLocaleString()} ${currency}`);
        return;
      }
    }

    if (editingExchange) {
      onUpdateExchange(editingExchange.id, {
        passagerId: selectedPassagerId,
        currency: currency as Currency.EUR | Currency.USD,
        amount: parseFloat(amount),
        exchangeRate: parseFloat(exchangeRate),
        totalDA: calculatedDA,
        type: exchangeType
      });
    } else {
      onAddExchange({
        passagerId: selectedPassagerId,
        currency: currency as Currency.EUR | Currency.USD,
        amount: parseFloat(amount),
        exchangeRate: parseFloat(exchangeRate),
        totalDA: calculatedDA,
        paidDA: 0,
        type: exchangeType
      });
    }

    // Reset Form
    setIsModalOpen(false);
    setEditingExchange(null);
    setSelectedPassagerId('');
    setAmount('');
    setExchangeRate('');
    setNote('');
    setCurrency('');
    setTouched(false);
  };

  const handleEditClick = (ex: PassagerExchange) => {
    setEditingExchange(ex);
    setExchangeType(ex.type || 'buy');
    setSelectedPassagerId(ex.passagerId);
    setCurrency(ex.currency as 'EUR' | 'USD');
    setAmount(ex.amount.toString());
    setExchangeRate(ex.exchangeRate.toString());
    setNote(ex.note || '');
    setTouched(false);
    setIsModalOpen(true);
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeExchangeForPayment || !paymentAmount) return;
    
    const inputVal = parseFloat(paymentAmount);
    if (isNaN(inputVal) || inputVal <= 0) return;

    const debt = activeExchangeForPayment.totalDA - activeExchangeForPayment.paidDA;
    
    if (inputVal > debt + 0.1) {
      alert(`المبلغ المدفوع (${inputVal.toLocaleString()}) أكبر من الدين المتبقي (${debt.toLocaleString()})`);
      return;
    }
    
    onPayExchange(activeExchangeForPayment.id, inputVal);
    setActiveExchangeForPayment(null);
    setPaymentAmount('');
  };

  const exchangeStats = useMemo(() => {
    const eurBuy = exchanges.filter(ex => ex.currency === 'EUR' && (ex.type === 'buy' || !ex.type)).reduce((sum, ex) => sum + ex.amount, 0);
    const eurSell = exchanges.filter(ex => ex.currency === 'EUR' && ex.type === 'sell').reduce((sum, ex) => sum + ex.amount, 0);
    const usdBuy = exchanges.filter(ex => ex.currency === 'USD' && (ex.type === 'buy' || !ex.type)).reduce((sum, ex) => sum + ex.amount, 0);
    const usdSell = exchanges.filter(ex => ex.currency === 'USD' && ex.type === 'sell').reduce((sum, ex) => sum + ex.amount, 0);
    
    const buyDA = exchanges.filter(ex => ex.type === 'buy' || !ex.type).reduce((sum, ex) => sum + ex.totalDA, 0);
    const buyPaidDA = exchanges.filter(ex => ex.type === 'buy' || !ex.type).reduce((sum, ex) => sum + ex.paidDA, 0);
    
    const sellDA = exchanges.filter(ex => ex.type === 'sell').reduce((sum, ex) => sum + ex.totalDA, 0);
    const sellPaidDA = exchanges.filter(ex => ex.type === 'sell').reduce((sum, ex) => sum + ex.paidDA, 0);

    const weOweThem = buyDA - buyPaidDA;
    const theyOweUs = sellDA - sellPaidDA;
    
    return { 
      eur: eurBuy - eurSell, 
      usd: usdBuy - usdSell, 
      totalDebt: weOweThem - theyOweUs,
      weOweThem,
      theyOweUs
    };
  }, [exchanges]);

  // Utility to display in centimes with thousands separators
  const toCentimes = (da: number) => (da || 0).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: true });

  return (
    <div className="min-h-screen bg-neutral-50 pb-20 font-sans" dir="rtl">
      {/* Header */}
      <div className="bg-white border-b border-neutral-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setView('home')}
              className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-neutral-100 transition-colors text-neutral-500"
            >
              <ChevronLeft size={20} className="rotate-180" />
            </button>
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-sm">
              <ArrowLeftRight size={20} />
            </div>
            <div>
              <h1 className="text-lg font-black text-neutral-900 leading-none">حوالات الباساجي</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={() => {
                setEditingExchange(null);
                setExchangeType('sell');
                setSelectedPassagerId('');
                setAmount('');
                setExchangeRate('');
                setNote('');
                setCurrency('');
                setTouched(false);
                setIsModalOpen(true);
              }}
              className="bg-rose-600 text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 hover:bg-rose-700 transition-all shadow-md shadow-rose-100 active:scale-95 border border-rose-500"
            >
              <Minus size={16} strokeWidth={3} />
              <span>بيع</span>
            </button>
            <button 
              onClick={() => {
                setEditingExchange(null);
                setExchangeType('buy');
                setSelectedPassagerId('');
                setAmount('');
                setExchangeRate('');
                setNote('');
                setCurrency('');
                setTouched(false);
                setIsModalOpen(true);
              }}
              className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 hover:bg-emerald-700 transition-all shadow-md shadow-emerald-100 active:scale-95 border border-emerald-500"
            >
              <Plus size={16} strokeWidth={3} />
              <span>شراء</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
          {/* كم يسالونا */}
          <div className="bg-emerald-50/50 p-5 rounded-2xl border border-emerald-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0 shadow-sm">
              <Wallet size={24} />
            </div>
            <div>
              <p className="text-xs font-black text-emerald-600/70 uppercase tracking-widest mb-1">كم يسالونا (مستحق للمسافرين)</p>
              <p className="text-xl font-black text-emerald-700 font-mono tracking-tight">{toCentimes(exchangeStats.weOweThem)}</p>
            </div>
          </div>

          {/* كم نسالو */}
          <div className="bg-rose-50/50 p-5 rounded-2xl border border-rose-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
            <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center shrink-0 shadow-sm">
              <TrendingUp size={24} />
            </div>
            <div>
              <p className="text-xs font-black text-rose-600/70 uppercase tracking-widest mb-1">كم نسالو (مطلوب من الأشخاص)</p>
              <p className="text-xl font-black text-rose-700 font-mono tracking-tight">{toCentimes(exchangeStats.theyOweUs)}</p>
            </div>
          </div>
        </div>

        {/* Transactions History */}
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <History size={18} className="text-neutral-400" />
              <h3 className="text-sm font-black text-neutral-800">سجل عمليات البيع والشراء</h3>
            </div>
            <div className="text-[10px] font-bold text-neutral-400 bg-neutral-100 px-2 py-1 rounded-lg">
              {exchanges.length} عملية
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {exchanges.map((ex) => {
              const passager = passagers.find(p => p.id === ex.passagerId);
              const date = new Date(ex.createdAt);
              const isBuy = ex.type === 'buy' || !ex.type;
              const remaining = ex.totalDA - ex.paidDA;
              const isPaid = remaining <= 0.1;
              const isExpanded = expandedExchangeId === ex.id;
              const payments = treasuryTransactions.filter(tx => tx.exchangeId === ex.id);

              return (
                <motion.div 
                  key={ex.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`rounded-[2.2rem] border-2 transition-all duration-500 overflow-hidden backdrop-blur-md ${
                    isBuy 
                      ? isExpanded
                        ? 'bg-gradient-to-br from-emerald-50/95 to-white/95 border-emerald-400 shadow-[inset_0_1.5px_0px_rgba(255,255,255,0.9),_0_20px_40px_-10px_rgba(16,185,129,0.3),_8px_8px_0px_rgba(16,185,129,0.25)] scale-[1.01]'
                        : 'bg-gradient-to-br from-emerald-50/80 via-emerald-50/40 to-white/95 border-emerald-200/90 shadow-[inset_0_1.5px_0px_rgba(255,255,255,0.9),_0_12px_24px_-8px_rgba(16,185,129,0.18),_4px_4px_0px_rgba(16,185,129,0.15)] hover:-translate-y-1 hover:shadow-[inset_0_1.5px_0px_rgba(255,255,255,0.9),_0_16px_32px_-8px_rgba(16,185,129,0.25),_6px_6px_0px_rgba(16,185,129,0.2)]'
                      : isExpanded
                        ? 'bg-gradient-to-br from-rose-50/95 to-white/95 border-rose-400 shadow-[inset_0_1.5px_0px_rgba(255,255,255,0.9),_0_20px_40px_-10px_rgba(244,63,94,0.3),_8px_8px_0px_rgba(244,63,94,0.25)] scale-[1.01]'
                        : 'bg-gradient-to-br from-rose-50/80 via-rose-50/40 to-white/95 border-rose-200/90 shadow-[inset_0_1.5px_0px_rgba(255,255,255,0.9),_0_12px_24px_-8px_rgba(244,63,94,0.18),_4px_4px_0px_rgba(244,63,94,0.15)] hover:-translate-y-1 hover:shadow-[inset_0_1.5px_0px_rgba(255,255,255,0.9),_0_16px_32px_-8px_rgba(244,63,94,0.25),_6px_6px_0px_rgba(244,63,94,0.2)]'
                  }`}
                >
                  {/* Card Main Body */}
                  <div 
                    onClick={() => setExpandedExchangeId(isExpanded ? null : ex.id)}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-5 cursor-pointer relative"
                  >
                    {/* Section 1: Passenger & Currency Amount */}
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-500 ${
                        isPaid ? 'bg-emerald-50 text-emerald-600' : (isBuy ? 'bg-indigo-50 text-indigo-600' : 'bg-rose-50 text-rose-600')
                      } ${isExpanded ? 'scale-110 shadow-inner' : ''}`}>
                        {ex.currency === 'EUR' ? <span className="text-xl font-black">€</span> : <DollarSign size={28} />}
                      </div>
                      
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="text-[15px] font-black text-neutral-900 truncate leading-none">
                            {passager?.fullName || ex.passagerId || 'غير معروف'}
                          </h4>
                          {isPaid ? (
                            <span className="bg-emerald-500/10 text-emerald-600 text-[9px] font-black px-2 py-0.5 rounded-full border border-emerald-100 uppercase tracking-tighter">خالص</span>
                          ) : (
                            <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border uppercase tracking-tighter ${
                              isBuy ? 'bg-amber-500/10 text-amber-600 border-amber-100' : 'bg-rose-500/10 text-rose-600 border-rose-100'
                            }`}>
                              {isBuy ? 'قيد التسديد' : 'قيد الاستلام'}
                            </span>
                          )}
                          <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border uppercase tracking-tighter flex items-center gap-1.5 transition-all duration-300 ${
                            isBuy 
                              ? 'bg-emerald-500/15 text-emerald-700 border-emerald-300 shadow-[0_2px_10px_rgba(16,185,129,0.18),_inset_0_1px_1px_rgba(255,255,255,0.8)] backdrop-blur-xs' 
                              : 'bg-rose-500/15 text-rose-700 border-rose-300 shadow-[0_2px_10px_rgba(244,63,94,0.18),_inset_0_1px_1px_rgba(255,255,255,0.8)] backdrop-blur-xs'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isBuy ? 'bg-emerald-500 shadow-[0_0_6px_#10b981]' : 'bg-rose-500 shadow-[0_0_6px_#f43f5e]'}`}></span>
                            {isBuy ? 'شراء من مسافر' : 'بيع لشخص'}
                          </span>
                        </div>
                        
                        <div className="flex items-end gap-3">
                          <div className={`text-2xl font-black font-mono tracking-tighter leading-none ${ex.currency === 'EUR' ? 'text-blue-600' : 'text-emerald-600'}`}>
                            {ex.amount.toLocaleString('en-US', { useGrouping: false })} {ex.currency === 'EUR' ? '€' : '$'}
                          </div>
                          <div className="flex flex-col">
                             <span className="text-[10px] font-bold text-neutral-400 uppercase leading-none mb-1">سعر الصرف</span>
                             <span className="text-xs font-black text-neutral-700 font-mono bg-neutral-100 px-2 py-0.5 rounded-md leading-none">{ex.exchangeRate.toLocaleString('en-US', { useGrouping: false })}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Financial Stats Grid */}
                    <div className="grid grid-cols-3 gap-3 sm:gap-6 px-4 lg:px-8 lg:border-x lg:border-black/5 overflow-hidden">
                      <div className="flex flex-col items-center sm:items-end">
                        <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-1.5 whitespace-nowrap">الإجمالي</p>
                        <p className="text-[15px] font-black text-neutral-900 font-mono tracking-tighter leading-none">
                          {toCentimes(ex.totalDA)}
                        </p>
                      </div>
                      
                      <div className="flex flex-col items-center sm:items-end">
                        <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-1.5 whitespace-nowrap">المدفوع</p>
                        <p className="text-[15px] font-black text-emerald-600 font-mono tracking-tighter leading-none">
                          {toCentimes(ex.paidDA)}
                        </p>
                      </div>

                      <div className="flex flex-col items-center sm:items-end">
                        <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest mb-1.5 whitespace-nowrap">الباقي</p>
                        <p className={`text-[15px] font-black font-mono tracking-tighter leading-none ${remaining <= 0.1 ? 'text-emerald-500' : 'text-rose-600'}`}>
                          {remaining <= 0.1 ? '0.000' : toCentimes(remaining)}
                        </p>
                      </div>
                    </div>

                    {/* Section 3: Actions & Date */}
                    <div className="flex flex-row lg:flex-col items-center justify-between lg:justify-center gap-3 lg:min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditClick(ex);
                          }}
                          className="w-10 h-10 rounded-2xl flex items-center justify-center bg-neutral-50 text-neutral-400 hover:text-blue-600 hover:bg-blue-50 transition-all border border-neutral-100"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingExchangeId(ex.id);
                          }}
                          className="w-10 h-10 rounded-2xl flex items-center justify-center bg-neutral-50 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-all border border-neutral-100"
                        >
                          <Trash2 size={16} />
                        </button>
                        {!isPaid && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveExchangeForPayment(ex);
                            }}
                            className="w-10 h-10 rounded-2xl flex items-center justify-center bg-indigo-600 text-white hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 active:scale-95"
                          >
                            <Banknote size={20} />
                          </button>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-1.5 text-[9px] font-black text-neutral-400 bg-neutral-50 px-2 py-1 rounded-lg">
                        <span>{date.getFullYear()}-{String(date.getMonth() + 1).padStart(2, '0')}-{String(date.getDate()).padStart(2, '0')}</span>
                        <span className="opacity-30">|</span>
                        <span className="font-mono">{date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Section: Payment Details */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className={`border-t backdrop-blur-md ${isBuy ? 'border-emerald-100 bg-emerald-500/5' : 'border-rose-100 bg-rose-500/5'}`}
                      >
                        <div className="p-6">
                          <div className="flex items-center justify-between mb-4">
                            <h5 className="text-xs font-black text-neutral-800 flex items-center gap-2">
                              <History size={14} className="text-indigo-500" />
                              {isBuy ? 'تفاصيل الدفعات المسلمة' : 'تفاصيل المبالغ المستلمة'}
                            </h5>
                            <div className={`px-3 py-1 rounded-full text-[10px] font-black border ${
                              isBuy ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-blue-50 text-blue-700 border-blue-100'
                            }`}>
                              {isBuy ? `تم دفع ${toCentimes(ex.paidDA)} دج` : `تم استلام ${toCentimes(ex.paidDA)} دج`}
                            </div>
                          </div>

                          {payments.length > 0 ? (
                            <div className="space-y-2">
                              {payments.map((p, idx) => {
                                const pDate = new Date(p.createdAt);
                                return (
                                  <div key={p.id} className="bg-white border border-neutral-100 p-3 rounded-2xl flex items-center justify-between shadow-sm">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-xl bg-neutral-50 flex items-center justify-center text-[10px] font-black text-neutral-400">
                                        {idx + 1}
                                      </div>
                                      <div>
                                        <p className="text-[11px] font-black text-neutral-800">{isBuy ? 'دفعة مسلمة (دينار)' : 'مبلغ مستلم (دينار)'}</p>
                                        <div className="flex items-center gap-2 mt-0.5">
                                          <span className="text-[9px] font-bold text-neutral-400 font-mono">
                                            {pDate.getFullYear()}-{String(pDate.getMonth() + 1).padStart(2, '0')}-{String(pDate.getDate()).padStart(2, '0')}
                                          </span>
                                          <span className="text-neutral-200 text-[8px]">|</span>
                                          <span className="text-[9px] font-bold text-neutral-400 font-mono">
                                            {pDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                    <div className="text-sm font-black text-emerald-600 font-mono tabular-nums">
                                      +{toCentimes(p.amount)}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="text-center py-10 bg-white/50 border border-dashed border-neutral-200 rounded-3xl">
                              <p className="text-[11px] font-bold text-neutral-400 italic">لم يتم تسجيل أي دفعات لهذه الحوالة بعد.</p>
                            </div>
                          )}

                          {!isPaid && (
                            <div className="mt-6 flex justify-center">
                              <button
                                onClick={() => setActiveExchangeForPayment(ex)}
                                className={`flex items-center gap-2 bg-white border-2 px-6 py-2.5 rounded-2xl text-[11px] font-black transition-all active:scale-95 ${
                                  isBuy ? 'border-indigo-600 text-indigo-600 hover:bg-indigo-50' : 'border-emerald-600 text-emerald-600 hover:bg-emerald-50'
                                }`}
                              >
                                <Plus size={14} />
                                {isBuy ? 'تسجيل دفعة جديدة' : 'تسجيل استلام جديد'}
                              </button>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
            
            {exchanges.length === 0 && (
              <div className="bg-white rounded-[2.5rem] p-20 text-center border border-neutral-100 shadow-xl">
                <div className="w-20 h-20 bg-indigo-50 text-indigo-200 rounded-full flex items-center justify-center mx-auto mb-6">
                  <ArrowLeftRight size={40} />
                </div>
                <p className="text-neutral-400 font-bold text-xl">لا توجد حوالات مسجلة</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add/Edit Exchange Modal - Professional & Mobile-Friendly */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden">
            {/* Background Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="fixed inset-0 bg-neutral-900/80 backdrop-blur-md"
            />
            
            {/* Scrollable Container */}
            <div className="relative flex-1 overflow-y-auto px-4 py-8 flex items-center justify-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl relative z-10 overflow-hidden my-auto"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header with Visual Theme */}
                <div className={`relative h-16 flex items-center p-4 transition-colors duration-500 ${
                  currency === 'EUR' ? 'bg-blue-600' : currency === 'USD' ? 'bg-emerald-600' : 'bg-neutral-800'
                }`}>
                  <button 
                    type="button"
                    onClick={() => {
                      setIsModalOpen(false);
                      setEditingExchange(null);
                    }}
                    className="absolute top-3 left-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm flex items-center justify-center text-white transition-all border border-white/10 z-50 shadow-sm"
                  >
                    <X size={18} />
                  </button>

                  <div className="flex items-center gap-2.5 text-white">
                    <div className="w-9 h-9 bg-white/20 backdrop-blur-md rounded-lg flex items-center justify-center text-white border border-white/30 shadow-lg">
                      {editingExchange ? <Edit2 size={16} /> : <Coins size={16} />}
                    </div>
                    <div>
                      <h2 className="text-base font-black leading-tight">{editingExchange ? 'تعديل البيانات' : (exchangeType === 'buy' ? 'شراء عملة صعبة' : 'بيع عملة صعبة')}</h2>
                      <p className="text-[9px] font-bold opacity-80 uppercase tracking-widest">المعاملات المالية للبساجي</p>
                    </div>
                  </div>

                  {/* Decorative Pattern */}
                  <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
                  <div className="absolute -top-8 -right-8 w-32 h-32 bg-black/10 rounded-full blur-2xl" />
                </div>

                <form onSubmit={handleSubmit} className="p-4 space-y-4">
                  <div className="space-y-3">
                    {/* Step 1: Passenger Selection or Custom Name Input */}
                    <div className="space-y-1">
                      {exchangeType === 'buy' ? (
                        <>
                          <label className="flex items-center gap-2 text-[9px] font-black text-neutral-400 uppercase tracking-widest mr-1">
                            <Users size={12} className="text-indigo-500" />
                            اختيار المسافر
                          </label>
                          <div className="flex items-center gap-2">
                            <div className="relative group flex-1">
                              <select
                                value={selectedPassagerId}
                                onChange={(e) => setSelectedPassagerId(e.target.value)}
                                className={`w-full bg-neutral-50 border-2 rounded-xl px-3.5 py-2.5 text-xs font-black transition-all appearance-none cursor-pointer focus:outline-none ${
                                  touched && !selectedPassagerId 
                                    ? 'border-rose-200 bg-rose-50 text-rose-600 ring-4 ring-rose-500/10' 
                                    : 'border-neutral-100 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/5 text-neutral-800'
                                }`}
                              >
                                <option value="">-- اضغط للاختيار --</option>
                                {passagers.map(p => (
                                  <option key={p.id} value={p.id}>{p.fullName}</option>
                                ))}
                              </select>
                              <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-300 group-focus-within:text-indigo-500 transition-colors">
                                <ChevronLeft size={16} className="-rotate-90" />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={onAddPassager}
                              className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center hover:bg-indigo-100 transition-all border border-indigo-100 shadow-sm shrink-0 active:scale-90"
                              title="إضافة مسافر جديد"
                            >
                              <Plus size={20} />
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <label className="flex items-center gap-2 text-[9px] font-black text-neutral-400 uppercase tracking-widest mr-1">
                            <Users size={12} className="text-emerald-500" />
                            اسم الشخص المشتري (ليس مسافر)
                          </label>
                          <div className="relative group">
                            <input
                              type="text"
                              value={selectedPassagerId}
                              onChange={(e) => setSelectedPassagerId(e.target.value)}
                              placeholder="أدخل اسم الشخص المشتري للعملة..."
                              className={`w-full bg-neutral-50 border-2 rounded-xl px-3.5 py-2.5 text-xs font-black transition-all focus:outline-none ${
                                touched && !selectedPassagerId 
                                  ? 'border-rose-200 bg-rose-50 text-rose-600 ring-4 ring-rose-500/10' 
                                  : 'border-neutral-100 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/5 text-neutral-800'
                              }`}
                            />
                          </div>
                        </>
                      )}
                    </div>

                    {/* Step 2: Currency Selection */}
                    <div className="space-y-1">
                      <label className="flex items-center gap-2 text-[9px] font-black text-neutral-400 uppercase tracking-widest mr-1">
                        <Coins size={12} className="text-amber-500" />
                        {exchangeType === 'buy' ? 'العملة المراد شراؤها' : 'العملة المراد بيعها'}
                      </label>
                      <div className="grid grid-cols-2 gap-2 p-1 bg-neutral-100 rounded-xl border border-neutral-200 shadow-inner">
                        <button
                          type="button"
                          onClick={() => setCurrency('EUR')}
                          className={`relative py-2 rounded-lg font-black text-[10px] transition-all flex items-center justify-center gap-1.5 overflow-hidden ${
                            currency === 'EUR' 
                              ? 'bg-white text-blue-600 shadow-md ring-1 ring-neutral-200' 
                              : 'text-neutral-400 hover:text-neutral-600'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${currency === 'EUR' ? 'bg-blue-600' : 'bg-neutral-300'}`} />
                          EURO (€)
                        </button>
                        <button
                          type="button"
                          onClick={() => setCurrency('USD')}
                          className={`relative py-2 rounded-lg font-black text-[10px] transition-all flex items-center justify-center gap-1.5 overflow-hidden ${
                            currency === 'USD' 
                              ? 'bg-white text-emerald-600 shadow-md ring-1 ring-neutral-200' 
                              : 'text-neutral-400 hover:text-neutral-600'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${currency === 'USD' ? 'bg-emerald-600' : 'bg-neutral-300'}`} />
                          USD ($)
                        </button>
                      </div>
                    </div>

                    {/* Step 3: Amounts Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Amount Input */}
                      <div className="space-y-1">
                        <label className="flex items-center justify-between gap-2 text-[9px] font-black text-neutral-400 uppercase tracking-widest mr-1">
                          <span className="flex items-center gap-1.5">
                            <Banknote size={12} className="text-neutral-400" />
                            المبلغ ({currency || '؟'})
                          </span>
                          {currency && (
                            <span className="text-neutral-500 font-mono tracking-tight text-[10px]">
                              المتوفر: {toCentimes(availableBalance)} {currency}
                            </span>
                          )}
                        </label>
                        <div className="relative group">
                          <input
                            type="number"
                            step="any"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder="0.00"
                            className={`w-full bg-neutral-50 border-2 rounded-xl px-3 py-2.5 text-sm font-mono font-black text-center transition-all focus:outline-none ${
                              touched && !amount
                                ? 'border-rose-200 bg-rose-50 text-rose-600 ring-4 ring-rose-500/10'
                                : 'border-neutral-100 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/5 text-neutral-800'
                            }`}
                          />
                          {currency && (
                            <div className={`absolute left-3 top-1/2 -translate-y-1/2 font-black text-lg transition-all ${
                              currency === 'EUR' ? 'text-blue-500' : 'text-emerald-500'
                            }`}>
                              {currency === 'EUR' ? '€' : '$'}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Rate Input */}
                      <div className="space-y-1">
                        <label className="flex items-center gap-2 text-[9px] font-black text-neutral-400 uppercase tracking-widest mr-1">
                          <TrendingUp size={12} className="text-neutral-400" />
                          سعر الصرف
                        </label>
                        <div className="relative group">
                          <input
                            type="number"
                            step="any"
                            value={exchangeRate}
                            onChange={(e) => setExchangeRate(e.target.value)}
                            placeholder="2840"
                            className={`w-full bg-neutral-50 border-2 rounded-xl px-3 py-2.5 text-sm font-mono font-black text-center transition-all focus:outline-none ${
                              touched && !exchangeRate
                                ? 'border-rose-200 bg-rose-50 text-rose-600 ring-4 ring-rose-500/10'
                                : 'border-neutral-100 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/5 text-neutral-800'
                            }`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Step 4: Auto-Calculating Result Card */}
                    <div className={`p-3.5 rounded-2xl border-2 transition-all duration-500 flex flex-col items-center justify-center gap-0.5 shadow-sm ${
                      currency === 'EUR' 
                        ? 'bg-blue-50/50 border-blue-100' 
                        : currency === 'USD'
                        ? 'bg-emerald-50/50 border-emerald-100'
                        : 'bg-neutral-50 border-neutral-100'
                    }`}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className={`text-[8px] font-black uppercase tracking-[0.1em] ${
                          currency === 'EUR' ? 'text-blue-500' : currency === 'USD' ? 'text-emerald-500' : 'text-neutral-400'
                        }`}>
                          {exchangeType === 'buy' ? 'إجمالي المستحق (للمسافر)' : 'إجمالي المطلوب (من الزبون)'}
                        </span>
                      </div>
                      
                      <motion.div 
                        key={calculatedDA}
                        initial={{ scale: 0.95, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className={`text-xl font-mono font-black tracking-tighter ${
                          currency === 'EUR' ? 'text-blue-700' : currency === 'USD' ? 'text-emerald-700' : 'text-neutral-400'
                        }`}
                      >
                        {toCentimes(calculatedDA)}
                      </motion.div>
                    </div>

                    {/* Insufficient Balance Warning */}
                    <AnimatePresence>
                      {isInsufficientBalance && (
                        <motion.div
                          initial={{ opacity: 0, height: 0, y: -5 }}
                          animate={{ opacity: 1, height: 'auto', y: 0 }}
                          exit={{ opacity: 0, height: 0, y: -5 }}
                          className="bg-rose-50 border border-rose-200 text-rose-700 p-3.5 rounded-2xl flex items-start gap-3 shadow-xs overflow-hidden"
                        >
                          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                          <div className="flex-1 space-y-1">
                            <p className="font-extrabold text-xs text-rose-800">تنبيه: رصيد الصندوق غير كافٍ!</p>
                            <p className="text-[10px] text-rose-600 font-bold leading-normal">
                              المبلغ المراد بيعه ({amount} {currency}) أكبر من المتوفر حالياً في صندوق {currency} (المتوفر: {toCentimes(availableBalance)} {currency}).
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Step 5: Optional Note */}
                    <div className="space-y-1">
                      <label className="flex items-center gap-2 text-[9px] font-black text-neutral-400 uppercase tracking-widest mr-1">
                        <Edit2 size={12} className="text-neutral-400" />
                        ملاحظة
                      </label>
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="تفاصيل إضافية..."
                        className="w-full bg-neutral-50 border-2 border-neutral-100 rounded-xl px-3 py-2 text-xs font-bold focus:border-indigo-500 focus:bg-white focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  {/* Footer Buttons */}
                  <div className="flex gap-3 pt-1">
                    <button
                      type="submit"
                      className={`flex-[2] py-3 rounded-xl font-black text-xs text-white transition-all shadow-lg active:scale-95 ${
                        currency === 'EUR' 
                          ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-200' 
                          : currency === 'USD'
                          ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200'
                          : 'bg-neutral-800 hover:bg-neutral-900 shadow-neutral-200'
                      }`}
                    >
                      {editingExchange ? 'حفظ التعديلات' : (exchangeType === 'buy' ? 'تأكيد الشراء' : 'تأكيد البيع')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="flex-1 py-3 rounded-xl font-black text-xs text-neutral-500 bg-neutral-100 hover:bg-neutral-200 transition-all active:scale-95"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Payment Modal */}
      <AnimatePresence>
        {activeExchangeForPayment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveExchangeForPayment(null)}
              className="absolute inset-0 bg-neutral-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-md rounded-[2rem] shadow-2xl relative z-10 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <form onSubmit={handlePaymentSubmit}>
                <div className="p-6 space-y-5">
                  <div className="text-center space-y-1">
                    <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
                      <Banknote size={24} />
                    </div>
                    <h2 className="text-lg font-black text-neutral-900">
                      {activeExchangeForPayment.type === 'buy' || !activeExchangeForPayment.type ? 'تسديد مبلغ للمسافر' : 'استلام مبلغ من الزبون'}
                    </h2>
                    <p className="text-xs text-neutral-400 font-bold">
                      {activeExchangeForPayment.type === 'buy' || !activeExchangeForPayment.type ? 'المسافر: ' : 'الطرف الآخر: '}
                      {passagers.find(p => p.id === activeExchangeForPayment.passagerId)?.fullName || activeExchangeForPayment.passagerId}
                    </p>
                  </div>

                  <div className="bg-neutral-50 rounded-2xl p-4 border border-neutral-100 space-y-2">
                    <div className="flex justify-between text-[10px] font-bold text-neutral-500">
                      <span>{activeExchangeForPayment.type === 'buy' || !activeExchangeForPayment.type ? 'إجمالي المبلغ المستحق:' : 'إجمالي المبلغ المطلوب:'}</span>
                      <span className="text-neutral-900">{toCentimes(activeExchangeForPayment.totalDA)}</span>
                    </div>
                    <div className="flex justify-between text-[10px] font-bold text-neutral-500">
                      <span>{activeExchangeForPayment.type === 'buy' || !activeExchangeForPayment.type ? 'المبلغ المدفوع سابقاً:' : 'المبلغ المستلم سابقاً:'}</span>
                      <span className="text-emerald-600">{toCentimes(activeExchangeForPayment.paidDA)}</span>
                    </div>
                    <div className="h-px bg-neutral-200 my-2" />
                    <div className="flex justify-between text-xs font-black">
                      <span>المتبقي:</span>
                      <span className="text-rose-600">{toCentimes(activeExchangeForPayment.totalDA - activeExchangeForPayment.paidDA)}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-neutral-400 uppercase mr-1">
                      {activeExchangeForPayment.type === 'buy' || !activeExchangeForPayment.type ? 'المبلغ المراد دفعه الآن' : 'المبلغ المراد استلامه الآن'}
                    </label>
                    <div className="flex items-center bg-neutral-50 border border-emerald-150 rounded-xl focus-within:ring-4 focus-within:ring-emerald-500/10 focus-within:border-emerald-600 transition-all px-4 py-3" dir="ltr">
                      <input
                        type="text"
                        value={paymentAmount ? Number(paymentAmount).toLocaleString('en-US') : ''}
                        onChange={(e) => {
                          const val = e.target.value.replace(/,/g, '');
                          if (/^\d*$/.test(val)) {
                            const num = parseFloat(val);
                            const debt = activeExchangeForPayment.totalDA - activeExchangeForPayment.paidDA;
                            if (num > debt) {
                              setPaymentAmount(Math.floor(debt).toString());
                            } else {
                              setPaymentAmount(val);
                            }
                          }
                        }}
                        placeholder="0"
                        className="bg-transparent text-sm font-mono font-black focus:outline-none text-right w-full"
                        autoFocus
                        required
                      />
                      <span className="text-emerald-600 font-mono font-black text-sm">,000</span>
                      <span className="text-neutral-400 text-[10px] font-bold ml-2">DA</span>
                    </div>
                  </div>
                </div>

                <div className="bg-neutral-50 p-4 flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 bg-emerald-600 text-white font-black py-4 rounded-2xl hover:bg-emerald-700 transition-all shadow-md shadow-emerald-100 active:scale-95 text-xs"
                  >
                    {activeExchangeForPayment.type === 'buy' || !activeExchangeForPayment.type ? 'تأكيد الدفع من صندوق الجزائر' : 'تأكيد الاستلام في صندوق الجزائر'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveExchangeForPayment(null)}
                    className="px-6 bg-white text-neutral-500 font-black py-4 rounded-2xl border border-neutral-200 text-xs"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deletingExchangeId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeletingExchangeId(null)}
              className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl relative z-10 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Trash2 size={32} />
                </div>
                <h3 className="text-xl font-black text-neutral-900 mb-2">تأكيد الحذف</h3>
                <p className="text-sm text-neutral-500 font-bold mb-6">هل أنت متأكد من حذف هذه العملية؟ لا يمكن التراجع عن هذا الإجراء.</p>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      onDeleteExchange(deletingExchangeId);
                      setDeletingExchangeId(null);
                    }}
                    className="flex-1 bg-rose-600 text-white font-black py-4 rounded-xl hover:bg-rose-700 transition-all active:scale-95"
                  >
                    حذف العملية
                  </button>
                  <button
                    onClick={() => setDeletingExchangeId(null)}
                    className="flex-1 bg-neutral-100 text-neutral-500 font-black py-4 rounded-xl hover:bg-neutral-200 transition-all"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
