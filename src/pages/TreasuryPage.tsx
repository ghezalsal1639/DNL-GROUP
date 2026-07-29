import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Trash2, 
  ArrowDownCircle, 
  ArrowUpCircle,
  Coins,
  ChevronLeft,
  X,
  Wallet,
  Edit2,
  TrendingUp,
  Package,
  ArrowRightLeft,
  AlertCircle
} from 'lucide-react';
import { Currency, TreasuryTransaction, TreasuryCategory, PassagerExchange, Transfer } from '../types';
import { formatCentimes } from '../financialUtils';
import { calculateCurrencyProfitsStatsAdvanced, calculateSaisieProfitsStats, calculateShippingProfitsStats } from '../profitsUtils';

interface TreasuryPageProps {
  transactions: TreasuryTransaction[];
  onAddTransaction: (data: Omit<TreasuryTransaction, 'id' | 'createdAt'>) => void;
  onDeleteTransaction: (id: string) => void;
  onEditTransaction?: (id: string, data: Partial<Omit<TreasuryTransaction, 'id' | 'createdAt' | 'relatedGoodId'>>) => void;
  currencyStyles: Record<Currency, string>;
  setView: (view: any) => void;
  title?: string;
  exchanges?: PassagerExchange[];
  transfers?: Transfer[];
  goods?: any[];
  passagers?: any[];
  customerBalances?: Record<string, { eur: number; usd: number }>;
  passagerShipments?: any[];
  dispatches?: any[];
  allTransactions?: TreasuryTransaction[];
}

export default function TreasuryPage({
  transactions,
  onAddTransaction,
  onDeleteTransaction,
  onEditTransaction,
  currencyStyles,
  setView,
  title = "صندوق تركيا",
  exchanges = [],
  transfers = [],
  goods = [],
  passagers = [],
  customerBalances = {},
  passagerShipments = [],
  dispatches = [],
  allTransactions = []
}: TreasuryPageProps) {
  const isAlgeria = title === "صندوق الجزائر";
  const allowedCurrencies: Currency[] = isAlgeria ? [Currency.DA] : [Currency.USD, Currency.EUR, Currency.TRY];
  const currencyLabels: Record<Currency, string> = {
    [Currency.DA]: 'دج',
    [Currency.USD]: '$',
    [Currency.EUR]: '€',
    [Currency.TRY]: '₺'
  };
  
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  
  // States for currency exchange modal
  const [isExchangeOpen, setIsExchangeOpen] = useState(false);
  const [exchangeFromCurrency, setExchangeFromCurrency] = useState<Currency>(Currency.EUR);
  const [exchangeToCurrency, setExchangeToCurrency] = useState<Currency>(Currency.USD);
  const [exchangeFromAmount, setExchangeFromAmount] = useState<number>(0);
  const [exchangeToAmount, setExchangeToAmount] = useState<number>(0);
  const [exchangeRateBetween, setExchangeRateBetween] = useState<number>(0);
  const [selectedDetailsCurrency, setSelectedDetailsCurrency] = useState<Currency | null>(null);

  const getPassagerName = (id: string) => {
    const passager = (passagers || []).find(p => p.id === id);
    return passager ? passager.fullName : id || 'غير معروف';
  };

  const getPassagerIdFromShipment = (shipmentId?: string) => {
    if (!shipmentId) return undefined;
    const shipment = (passagerShipments || []).find(s => s.id === shipmentId);
    return shipment ? shipment.passagerId : undefined;
  };

  const getCleanedNote = (tx: TreasuryTransaction) => {
    let note = tx.note || '';
    if (!isAlgeria) return note;

    const category = tx.category || '';
    const customerCode = tx.customerCode || '';
    const passengerName = tx.passagerId ? getPassagerName(tx.passagerId) : (tx.shipmentId ? getPassagerName(getPassagerIdFromShipment(tx.shipmentId)) : '');

    if (category === 'حوالة زبون') {
      if (customerCode) {
        note = note.replace(new RegExp(`للزبون\\s*${customerCode}`, 'g'), '');
        note = note.replace(new RegExp(`الزبون\\s*${customerCode}`, 'g'), '');
        note = note.replace(new RegExp(customerCode, 'g'), '');
      }
      note = note.replace(/استلام دفعة حوالة/g, '');
    }

    if (category === 'دفع للمسافر') {
      note = note.replace('تسديد للمسافر', '');
      note = note.replace('للمسافر', '');
      if (passengerName) {
        note = note.replace(passengerName, '');
      }
      note = note.replace('مسافر', '');
    }

    if (category === 'مصاريف شحن') {
      note = note.replace('مصاريف شحن', '');
      if (passengerName) {
        note = note.replace(passengerName, '');
      }
      note = note.replace('غير معروف', '');
    }

    if (category === 'مصاريف شحن (نواقص)') {
      note = note.replace('مصاريف شحن (نواقص)', '');
      note = note.replace('جلب نواقص', '');
      if (passengerName) {
        note = note.replace(passengerName, '');
      }
      note = note.replace('غير معروف', '');
    }

    if (category === 'تسليم بضاعة') {
      if (customerCode && note.trim() === customerCode) {
        return '';
      }
      if (customerCode) {
        note = note.replace(new RegExp(`للزبون\\s*${customerCode}`, 'g'), '');
        note = note.replace(new RegExp(customerCode, 'g'), '');
      }
    }

    if (category === 'تسليم حوالة' || category === 'استلام مبلغ بيع عملة') {
      if (passengerName) {
        note = note.replace(passengerName, '');
      }
    }

    if (category === 'تسديد دين سيزي مسافر') {
      note = note.replace('تسديد دين سيزي من المسافر:', '');
      note = note.replace('استلام تسديد دين سيزي من المسافر:', '');
      if (passengerName) {
        note = note.replace(passengerName, '');
      }
    }

    // General string cleanup of trailing/leading punctuation/spaces
    note = note.trim()
      .replace(/^[-:：\s•·ـ\(\)]+/g, '')
      .replace(/[-:：\s•·ـ\(\)]+$/g, '')
      .trim();

    if (note.startsWith('(') && note.endsWith(')')) {
      note = note.slice(1, -1).trim();
    }

    return note;
  };

  const getFifoRemainingBatches = (targetCurrency: Currency) => {
    const getCostOfCurrencyAt = (curr: Currency, timestamp: number): number => {
      const relevantExchanges = (exchanges || []).filter(
        ex => ex.currency === curr && 
              (ex.type === 'buy' || !ex.type) && 
              ex.createdAt < timestamp
      );

      if (relevantExchanges.length > 0) {
        const totalAmount = relevantExchanges.reduce((sum, ex) => sum + ex.amount, 0);
        const totalDA = relevantExchanges.reduce((sum, ex) => sum + (ex.amount * ex.exchangeRate) / 100, 0);
        return totalAmount > 0 ? (totalDA / totalAmount) * 100 : (curr === Currency.EUR ? 22000 : curr === Currency.USD ? 21000 : 630);
      }

      if (curr === Currency.EUR) return 22000;
      if (curr === Currency.USD) return 21000;
      if (curr === Currency.TRY) return 630;
      return 100;
    };

    const getSaleRateOfCurrencyAt = (curr: Currency, timestamp: number): number => {
      const relevantTransfers = (transfers || []).filter(
        t => t.currency === curr && t.createdAt < timestamp
      );

      if (relevantTransfers.length > 0) {
        const totalAmount = relevantTransfers.reduce((sum, t) => sum + t.targetAmount, 0);
        const totalDA = relevantTransfers.reduce((sum, t) => sum + t.requiredDA, 0);
        return totalAmount > 0 ? (totalDA / totalAmount) * 100 : (curr === Currency.EUR ? 22500 : curr === Currency.USD ? 21500 : 650);
      }

      if (curr === Currency.EUR) return 22500;
      if (curr === Currency.USD) return 21500;
      if (curr === Currency.TRY) return 650;
      return 100;
    };


    const passagerBuys = (exchanges || [])
      .filter(ex => ex.type === 'buy' || !ex.type)
      .map(ex => ({
        id: ex.id,
        source: `شراء من مسافر: ${getPassagerName(ex.passagerId)}`,
        amount: ex.amount,
        exchangeRate: ex.exchangeRate,
        createdAt: ex.createdAt,
        currency: ex.currency,
        note: ex.note || ''
      }));

    const goodsRefunds: any[] = [];
    (goods || []).forEach(good => {
      if (good.returnAmounts && good.returnAmounts.length > 0) {
        good.returnAmounts.forEach((r: any, idx: number) => {
          if (r.value > 0) {
            const billCurrency = (good.deductionCurrency || good.paidAmounts?.[0]?.currency || Currency.EUR) as Currency;
            const costOfBillCurrency = getCostOfCurrencyAt(billCurrency, good.createdAt);
            
            // If returning TRY, and bill was EUR, rate is EUR/TRY rate
            // If billCurrency was TRY, rate is 1
            let calculatedRateInDA = costOfBillCurrency;
            if (r.currency === Currency.TRY && billCurrency !== Currency.TRY) {
              const returnRate = r.exchangeRate || 34.5; // Default if not set
              calculatedRateInDA = costOfBillCurrency / returnRate;
            } else if (r.currency !== billCurrency) {
              // Other cross currency return
              const crossRate = r.exchangeRate || 1;
              calculatedRateInDA = costOfBillCurrency / crossRate;
            }

            goodsRefunds.push({
              id: `good-return-${good.id}-${idx}`,
              source: `مسترجع محل: ${good.storeName} (${good.customerCode})`,
              amount: r.value,
              exchangeRate: calculatedRateInDA,
              originalRate: r.exchangeRate,
              billCurrency: billCurrency,
              createdAt: good.createdAt,
              currency: r.currency,
              note: `مسترجع تلقائي بقيمة ${r.value.toLocaleString()} ${r.currency}`
            });
          }
        });
      }
    });

    const manualInflows: any[] = [];
    transactions.forEach(tx => {
      const isTurkeyManual = (!tx.office || tx.office === 'turkey') && !tx.isAutomatic && !tx.relatedGoodId && !tx.transferId && tx.category !== 'رصيد حوالة' && tx.category !== 'خصم رصيد (مشتريات)' && tx.category !== 'حوالة زبون';
      if (isTurkeyManual && tx.type === 'income' && (tx.currency === 'EUR' || tx.currency === 'USD' || tx.currency === 'TRY')) {
        const rate = tx.exchangeRate || getCostOfCurrencyAt(tx.currency as Currency, tx.createdAt);
        manualInflows.push({
          id: tx.id,
          source: `إيداع صندوق تركيا: ${tx.note || tx.category || 'إيداع'}`,
          amount: tx.amount,
          exchangeRate: rate,
          createdAt: tx.createdAt,
          currency: tx.currency,
          note: tx.note || ''
        });
      }
    });

    const allInflows = [...passagerBuys, ...goodsRefunds, ...manualInflows]
      .sort((a, b) => a.createdAt - b.createdAt);

    const passagerSells = (exchanges || [])
      .filter(ex => ex.type === 'sell')
      .map(ex => ({
        id: ex.id,
        source: `بيع لمسافر: ${getPassagerName(ex.passagerId)}`,
        amount: ex.amount,
        exchangeRate: ex.exchangeRate,
        createdAt: ex.createdAt,
        currency: ex.currency,
        note: ex.note || ''
      }));

    const goodsOutflows: any[] = [];
    (goods || []).forEach(good => {
      const billCurrency = good.paidAmounts?.[0]?.currency || Currency.EUR;
      const payments = (good.partialPaidAmounts && good.partialPaidAmounts.length > 0) ? good.partialPaidAmounts : good.paidAmounts;
      
      (payments || []).forEach((p: any, idx: number) => {
        if (p.value > 0) {
          const saleRateOfBillCurrency = getSaleRateOfCurrencyAt(billCurrency as Currency, good.createdAt);
          const paymentRate = p.exchangeRate || 1;
          const calculatedSaleRateInDA = p.currency === billCurrency ? saleRateOfBillCurrency : (saleRateOfBillCurrency / paymentRate);

          goodsOutflows.push({
            id: `good-payment-outflow-${good.id}-${idx}`,
            source: `دفع للمحل (${p.currency}): ${good.storeName} (${good.customerCode})`,
            amount: p.value,
            exchangeRate: calculatedSaleRateInDA,
            originalRate: paymentRate,
            billCurrency: billCurrency,
            createdAt: good.createdAt,
            currency: p.currency,
            note: p.currency === billCurrency ? `دفع بالفاتورة` : `دفع بالفاتورة لعملة مختلفة`
          });
        }
      });
    });

    const manualOutflows: any[] = [];
    transactions.forEach(tx => {
      const isTurkeyManual = (!tx.office || tx.office === 'turkey') && !tx.isAutomatic && !tx.relatedGoodId && !tx.transferId && tx.category !== 'رصيد حوالة' && tx.category !== 'خصم رصيد (مشتريات)' && tx.category !== 'حوالة زبون';
      if (isTurkeyManual && tx.type === 'expense' && (tx.currency === 'EUR' || tx.currency === 'USD' || tx.currency === 'TRY')) {
        const rate = tx.exchangeRate || getSaleRateOfCurrencyAt(tx.currency as Currency, tx.createdAt);
        manualOutflows.push({
          id: tx.id,
          source: `مصروف صندوق تركيا: ${tx.note || tx.category || 'مصروف'}`,
          amount: tx.amount,
          exchangeRate: rate,
          createdAt: tx.createdAt,
          currency: tx.currency,
          note: tx.note || ''
        });
      }
    });

    const allOutflows = [...passagerSells, ...goodsOutflows, ...manualOutflows]
      .sort((a, b) => a.createdAt - b.createdAt);

    const batches = allInflows
      .filter(ex => ex.currency === targetCurrency)
      .map(b => ({
        id: b.id,
        source: b.source,
        originalAmount: b.amount,
        remainingAmount: b.amount,
        exchangeRate: b.exchangeRate,
        createdAt: b.createdAt,
        note: b.note || '',
        currency: targetCurrency
      }));

    const targetOutflows = allOutflows.filter(o => o.currency === targetCurrency);

    targetOutflows.forEach(sell => {
      let amountToConsume = sell.amount;
      for (const batch of batches) {
        if (amountToConsume <= 0) break;
        if (batch.remainingAmount > 0) {
          const take = Math.min(amountToConsume, batch.remainingAmount);
          batch.remainingAmount -= take;
          amountToConsume -= take;
        }
      }
    });

    return batches.filter(b => b.remainingAmount > 0.001);
  };

  // Sync exchange rate on currencies change
  useEffect(() => {
    if (exchangeFromCurrency && exchangeToCurrency && exchangeFromCurrency !== exchangeToCurrency) {
      const fromRate = getCostOfCurrency(exchangeFromCurrency);
      const toRate = getCostOfCurrency(exchangeToCurrency);
      const approxRate = fromRate / toRate;
      setExchangeRateBetween(parseFloat(approxRate.toFixed(4)));
      if (exchangeFromAmount > 0) {
        setExchangeToAmount(parseFloat((exchangeFromAmount * approxRate).toFixed(2)));
      }
    }
  }, [exchangeFromCurrency, exchangeToCurrency, exchanges]);

  const handleFromAmountChange = (val: number) => {
    setExchangeFromAmount(val);
    if (val > 0) {
      if (exchangeRateBetween > 0) {
        setExchangeToAmount(parseFloat((val * exchangeRateBetween).toFixed(2)));
      } else if (exchangeToAmount > 0) {
        setExchangeRateBetween(parseFloat((exchangeToAmount / val).toFixed(4)));
      }
    } else {
      setExchangeToAmount(0);
    }
  };

  const handleToAmountChange = (val: number) => {
    setExchangeToAmount(val);
    if (exchangeFromAmount > 0 && val > 0) {
      setExchangeRateBetween(parseFloat((val / exchangeFromAmount).toFixed(4)));
    }
  };

  const handleRateBetweenChange = (val: number) => {
    setExchangeRateBetween(val);
    if (exchangeFromAmount > 0 && val > 0) {
      setExchangeToAmount(parseFloat((exchangeFromAmount * val).toFixed(2)));
    }
  };

  const getCurrencyCardStyle = (currency: Currency) => {
    switch (currency) {
      case Currency.EUR:
        return 'bg-blue-50/90 border-blue-200 text-blue-900';
      case Currency.USD:
        return 'bg-emerald-50/90 border-emerald-200 text-emerald-900';
      case Currency.TRY:
        return 'bg-rose-50/90 border-rose-200 text-rose-900';
      default:
        return 'bg-neutral-50 border-neutral-100 text-neutral-900';
    }
  };

  const getCostOfCurrency = (currency: Currency): number => {
    const relevantExchanges = (exchanges || []).filter(
      ex => ex.currency === currency && 
            (ex.type === 'buy' || !ex.type)
    );

    if (relevantExchanges.length > 0) {
      const totalAmount = relevantExchanges.reduce((sum, ex) => sum + ex.amount, 0);
      const totalDA = relevantExchanges.reduce((sum, ex) => sum + ex.totalDA, 0);
      return totalAmount > 0 ? (totalDA / totalAmount) * 100 : (currency === Currency.EUR ? 22000 : currency === Currency.USD ? 21000 : 630);
    }

    if (currency === Currency.EUR) return 22000;
    if (currency === Currency.USD) return 21000;
    if (currency === Currency.TRY) return 630;
    return 100;
  };

  const getSaleRateOfCurrency = (currency: Currency): number => {
    const relevantTransfers = (transfers || []).filter(
      t => t.currency === currency
    );

    if (relevantTransfers.length > 0) {
      const totalAmount = relevantTransfers.reduce((sum, t) => sum + t.targetAmount, 0);
      const totalDA = relevantTransfers.reduce((sum, t) => sum + t.requiredDA, 0);
      return totalAmount > 0 ? (totalDA / totalAmount) * 100 : (currency === Currency.EUR ? 22500 : currency === Currency.USD ? 21500 : 650);
    }

    if (currency === Currency.EUR) return 22500;
    if (currency === Currency.USD) return 21500;
    if (currency === Currency.TRY) return 650;
    return 100;
  };
  
  const defaultCurrency = isAlgeria ? Currency.DA : Currency.EUR;
  
  const [formData, setFormData] = useState<Omit<TreasuryTransaction, 'id' | 'createdAt'>>({
    amount: 0,
    currency: defaultCurrency,
    type: 'expense',
    category: TreasuryCategory.Expense,
    note: '',
    exchangeRate: undefined
  });

  // Calculate totals and balances
  const balances = allowedCurrencies.reduce((acc, curr) => {
    acc[curr] = { total: 0, income: 0, expense: 0 };
    return acc;
  }, {} as Record<Currency, { total: number, income: number, expense: number }>);

  let totalProfit = 0;
  let totalCartonFee = 0;
  let totalNet = 0;
  let totalCurrencyProfit = 0;
  let totalSaisieProfit = 0;

  transactions.forEach(t => {
    const processEntry = (amount: number, currency: Currency, entryType?: 'income' | 'expense') => {
      const type = entryType || t.type;
      if (allowedCurrencies.includes(currency)) {
        if (type === 'income') {
          balances[currency].total += amount;
          balances[currency].income += amount;
        } else {
          balances[currency].total -= amount;
          balances[currency].expense += amount;
        }
      }
    };

    if (isAlgeria) {
      // In Algeria, t.amount holds the DA value even if t.amounts contains foreign currency details
      if (t.currency === Currency.DA) {
        processEntry(t.amount, t.currency, t.type);
      }
    } else {
      if (t.amounts && t.amounts.length > 0) {
        t.amounts.forEach(a => processEntry(a.value, a.currency, a.type));
      } else {
        processEntry(t.amount, t.currency);
      }
    }

    if (isAlgeria && t.type === 'income') {
      totalProfit += (t.profit || 0);
      totalCartonFee += (t.cartonFee || 0);
      totalNet += (t.currency === Currency.DA ? t.amount : 0);
      
      
    }
  });


  let currencyProfitsCalc = { confirmed: 0, expected: 0, total: 0 };
  let saisieProfitsCalc = { confirmed: 0, expected: 0, total: 0 };
  let shippingProfitsCalc = { totalProfit: 0, confirmedProfit: 0, pendingProfit: 0 };
  
  if (isAlgeria) {
    const globalCurr = calculateCurrencyProfitsStatsAdvanced(goods || [], transfers || [], exchanges || [], allTransactions || [], passagers || []);
    const globalSaisie = calculateSaisieProfitsStats(passagerShipments || [], goods || [], allTransactions || []);
    const globalShipping = calculateShippingProfitsStats(passagerShipments || [], dispatches || [], goods || []);
    currencyProfitsCalc = { confirmed: globalCurr.confirmed, expected: globalCurr.expected, total: globalCurr.total };
    saisieProfitsCalc = { confirmed: globalSaisie.confirmed, expected: globalSaisie.expected, total: globalSaisie.total };
    shippingProfitsCalc = { 
      totalProfit: globalShipping.totalProfit, 
      confirmedProfit: globalShipping.confirmedProfit, 
      pendingProfit: globalShipping.pendingProfit 
    };
    totalCartonFee = (dispatches || []).reduce((sum, d) => sum + (d.cartonFee || 0), 0);
  }
  totalProfit = shippingProfitsCalc.totalProfit;

  // Overwrite Turkey balances totals with actual FIFO remaining cash inventory (except for TRY, as requested)
  if (!isAlgeria) {
    allowedCurrencies.forEach(curr => {
      if (curr !== Currency.TRY) {
        const batches = getFifoRemainingBatches(curr);
        const totalRemaining = batches.reduce((acc, b) => acc + b.remainingAmount, 0);
        balances[curr].total = totalRemaining;
      }
    });
  }

  const totalCollected = totalNet + totalProfit + totalCartonFee;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.amount <= 0) return;

    // Validate 4-digit exchange rate if entered, and enforce mandatory if required
    const isForeignCurrency = formData.currency !== Currency.DA;
    const isIncomeWithExchangeRate = !isAlgeria && formData.type === 'income' && isForeignCurrency;
    
    if (formData.category === TreasuryCategory.Capital && isForeignCurrency) {
      if (!formData.exchangeRate) {
        alert('الرجاء إدخال سعر الصرف (إجباري)');
        return;
      }
    }
    
    if (isIncomeWithExchangeRate && !formData.exchangeRate) {
      alert('الرجاء إدخال سعر الصرف (إجباري)');
      return;
    }

    if (formData.exchangeRate !== undefined && formData.exchangeRate > 0) {
      const rateStr = formData.exchangeRate.toString().trim();
      if (!/^\d{4}$/.test(rateStr)) {
        alert('يجب أن يتكون سعر الصرف من 4 أرقام بالضبط (مثال: 2450)');
        return;
      }
    }

    // Validation for Turkey Office: Prevent spending more than available
    if (formData.type === 'expense' && formData.currency !== Currency.DA) {
      const available = balances[formData.currency as keyof typeof balances]?.total || 0;
      const originalTransaction = editingId ? (transactions.find(t => t.id === editingId)) : null;
      const originalAmount = originalTransaction && originalTransaction.type === 'expense' ? originalTransaction.amount : 0;
      const diff = formData.amount - originalAmount;
      if (diff > available + 0.05) {
        alert(`رصيد صندوق ${formData.currency} غير كافٍ. المتوفر: ${available.toLocaleString()} ${formData.currency}`);
        return;
      }
    }
    
    if (editingId && onEditTransaction) {
      onEditTransaction(editingId, formData);
    } else {
      onAddTransaction(formData);
    }
    
    setIsFormOpen(false);
    setEditingId(null);
    setFormData({
      amount: 0,
      currency: defaultCurrency,
      type: 'expense',
      category: TreasuryCategory.Expense,
      note: '',
      exchangeRate: undefined
    });
  };

  const handleEditClick = (tx: TreasuryTransaction) => {
    setEditingId(tx.id);
    setFormData({
      amount: tx.amount,
      currency: tx.currency,
      type: tx.type,
      category: tx.category,
      note: tx.note,
      exchangeRate: tx.exchangeRate
    });
    setIsFormOpen(true);
  };

  const handleExchangeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (exchangeFromAmount <= 0 || exchangeToAmount <= 0) return;
    if (exchangeFromCurrency === exchangeToCurrency) return;

    const fromBalance = balances[exchangeFromCurrency]?.total || 0;
    if (exchangeFromAmount > fromBalance) return;

    const rateFrom = getCostOfCurrency(exchangeFromCurrency);
    const isDA_From = exchangeFromCurrency === Currency.DA;
    const totalDA = isDA_From ? exchangeFromAmount : (exchangeFromAmount * rateFrom) / 100;

    const isDA_To = exchangeToCurrency === Currency.DA;
    const rateTo = isDA_To ? 1 : (totalDA / exchangeToAmount) * 100;

    // Create connected transactions as an array
    const expenseTx: Omit<TreasuryTransaction, 'id' | 'createdAt'> = {
      amount: exchangeFromAmount,
      currency: exchangeFromCurrency,
      type: 'expense',
      category: TreasuryCategory.CurrencyExchange,
      note: `تبديل عملة: تحويل ${exchangeFromAmount} ${exchangeFromCurrency} إلى ${exchangeToAmount} ${exchangeToCurrency} (سعر: ${exchangeRateBetween})`,
      exchangeRate: rateFrom,
    };

    let computedCurrencyProfit = 0;
    if (isDA_To) {
      const costInDA = exchangeFromAmount * (rateFrom / 100);
      computedCurrencyProfit = exchangeToAmount - costInDA;
    }

    const incomeTx: Omit<TreasuryTransaction, 'id' | 'createdAt'> = {
      amount: exchangeToAmount,
      currency: exchangeToCurrency,
      type: 'income',
      category: TreasuryCategory.CurrencyExchange,
      note: `تبديل عملة: تحصيل من تحويل ${exchangeFromAmount} ${exchangeFromCurrency}`,
      exchangeRate: rateTo,
      currencyProfit: computedCurrencyProfit > 0 ? computedCurrencyProfit : undefined
    };

    onAddTransaction([expenseTx, incomeTx] as any);
    setIsExchangeOpen(false);
  };

  const confirmDelete = () => {
    if (deletingId) {
      onDeleteTransaction(deletingId);
      setDeletingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-10" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-4">
        <header className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setView('home')}
              className="w-10 h-10 bg-white border border-neutral-100 rounded-xl flex items-center justify-center text-neutral-400 hover:text-emerald-600 hover:border-emerald-100 transition-all shadow-sm"
            >
              <ChevronLeft size={20} className="rotate-180" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-100">
                <Wallet size={20} className="text-white" />
              </div>
              <div>
                <h1 className="text-xl font-black text-neutral-900 tracking-tight">{title}</h1>
                <p className="text-neutral-400 font-bold text-[11px]">إدارة الحركات المالية للصندوق</p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
          </div>
        </header>

        {/* Balances */}
        {isAlgeria ? (
          <div className="flex flex-col gap-3 mb-4">
            <div className="bg-neutral-900 rounded-xl border-2 border-neutral-800 p-3 shadow-xl text-white">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="text-[9px] font-black uppercase tracking-widest text-emerald-400 leading-none">المبلغ الكلي</div>
                <Coins size={14} className="text-emerald-400" />
              </div>
              <div className="text-2xl font-black font-mono tracking-tight text-white leading-none" dir="ltr">
                {formatCentimes(balances[Currency.DA].total)}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white rounded-xl border border-emerald-100 p-3 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-[9px] font-black uppercase tracking-widest text-emerald-600 leading-none">إجمالي الفائدة</div>
                  <TrendingUp size={14} className="text-emerald-600" />
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-[9px] font-bold text-neutral-400 mb-0.5">مؤكدة</div>
                    <div className="text-sm font-black font-mono tracking-tight text-emerald-600 leading-none" dir="ltr">
                      {formatCentimes(shippingProfitsCalc.confirmedProfit)}
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="text-[9px] font-bold text-neutral-400 mb-0.5">متوقعة</div>
                    <div className="text-xs font-black font-mono tracking-tight text-amber-500 leading-none" dir="ltr">
                      {formatCentimes(shippingProfitsCalc.pendingProfit)}
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl border border-indigo-100 p-3 shadow-sm">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="text-[9px] font-black uppercase tracking-widest text-indigo-600 leading-none">إجمالي حق الكرطون</div>
                  <Package size={14} className="text-indigo-600" />
                </div>
                <div className="text-xl font-black font-mono tracking-tight text-indigo-600 leading-none" dir="ltr">
                  {formatCentimes(totalCartonFee)}
                </div>
              </div>
              <div className="bg-white rounded-xl border border-blue-100 p-3 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-[9px] font-black uppercase tracking-widest text-blue-600 leading-none">أرباح العملة</div>
                  <TrendingUp size={14} className="text-blue-600" />
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-[9px] font-bold text-neutral-400 mb-0.5">مؤكدة</div>
                    <div className="text-sm font-black font-mono tracking-tight text-blue-600 leading-none" dir="ltr">
                      {formatCentimes(currencyProfitsCalc.confirmed)}
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="text-[9px] font-bold text-neutral-400 mb-0.5">متوقعة</div>
                    <div className="text-xs font-black font-mono tracking-tight text-amber-500 leading-none" dir="ltr">
                      {formatCentimes(currencyProfitsCalc.expected)}
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl border border-amber-100 p-3 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-[9px] font-black uppercase tracking-widest text-amber-600 leading-none">أرباح السيزي</div>
                  <TrendingUp size={14} className="text-amber-600" />
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-[9px] font-bold text-neutral-400 mb-0.5">مؤكدة</div>
                    <div className="text-sm font-black font-mono tracking-tight text-amber-600 leading-none" dir="ltr">
                      {formatCentimes(saisieProfitsCalc.confirmed)}
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="text-[9px] font-bold text-neutral-400 mb-0.5">متوقعة</div>
                    <div className="text-xs font-black font-mono tracking-tight text-rose-400 leading-none" dir="ltr">
                      {formatCentimes(saisieProfitsCalc.expected)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3 mb-4">
            {Object.entries(balances).map(([curr, stats]) => {
              const bgColors: Record<string, string> = {
                [Currency.EUR]: 'bg-blue-600',
                [Currency.USD]: 'bg-emerald-600',
                [Currency.TRY]: 'bg-rose-600'
              };
              const symbols: Record<string, string> = {
                [Currency.EUR]: '€',
                [Currency.USD]: '$',
                [Currency.TRY]: '₺'
              };
              const symbol = symbols[curr] || '';

              const customerCredit = Object.values(customerBalances || {}).reduce((sum, bal) => {
                if (curr === Currency.EUR) return sum + Math.max(0, bal.eur || 0);
                if (curr === Currency.USD) return sum + Math.max(0, bal.usd || 0);
                return sum;
              }, 0);

              return (
                <div key={curr} className="relative group perspective-1000">
                  <div 
                    onClick={() => setSelectedDetailsCurrency(curr as Currency)}
                    className={`relative overflow-hidden ${bgColors[curr as Currency] || 'bg-neutral-800'} rounded-2xl p-2.5 shadow-[0_10px_25px_rgba(0,0,0,0.15)] h-24 flex flex-col justify-center transition-all duration-500 hover:-translate-y-1 hover:shadow-2xl group-hover:rotate-x-6 border-t border-white/20 cursor-pointer hover:brightness-110 active:scale-[0.98]`}
                  >
                    {/* Crystal / Glass Shine */}
                    <div className="absolute inset-0 bg-gradient-to-br from-white/30 via-transparent to-black/10 pointer-events-none" />
                    
                    {/* Floating 3D Symbol - Transparent/Ghosted */}
                    <div className={`absolute -bottom-3 -left-1 text-6xl font-black text-white/10 select-none transform rotate-12 transition-all duration-700 group-hover:scale-110 group-hover:rotate-0`}>
                      {symbol}
                    </div>
                    
                    <div className="relative z-10 flex flex-col items-center">
                      <div className="flex items-center gap-1.5" dir="ltr">
                        <span className="text-lg font-black text-white/90">{symbol}</span>
                        {stats.total < 0 && (
                          <span className="text-lg font-black text-white">-</span>
                        )}
                        <span className="text-xl font-black font-mono tracking-tighter text-white drop-shadow-lg">
                          {Math.abs(stats.total).toLocaleString('en-US', { 
                            useGrouping: false,
                            minimumFractionDigits: 0, 
                            maximumFractionDigits: 0 
                          })}
                        </span>
                      </div>
                      
                      {customerCredit > 0 ? (
                        <div className="mt-1.5 flex items-center gap-1 bg-white/15 px-2 py-0.5 rounded-full backdrop-blur-sm border border-white/10 text-[9px] font-black text-white/95 shadow-inner">
                          <span>الزبائن:</span>
                          <span className="font-mono" dir="ltr">
                            {symbol}
                            {customerCredit.toLocaleString('en-US', {
                              minimumFractionDigits: 0,
                              maximumFractionDigits: 0
                            })}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[8px] font-bold text-white/60 mt-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">🔎 تفاصيل الدفعات والتكلفة</span>
                      )}
                    </div>

                    {/* 3D Bevel/Highlight */}
                    <div className="absolute inset-0 rounded-2xl border border-white/10 pointer-events-none" />
                    <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white/20 to-transparent pointer-events-none" />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Transactions List */}
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-neutral-100 bg-neutral-50/50 flex items-center justify-between">
            <h2 className="text-sm font-black text-neutral-900">سجل الحركات المالية</h2>
          </div>
          
          {transactions.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-100">
                    <th className="w-10 px-3 py-2 text-[10px] font-black text-neutral-400 uppercase tracking-widest text-center">النوع</th>
                    <th className="w-32 px-3 py-2 text-[10px] font-black text-neutral-400 uppercase tracking-widest text-left border-r border-neutral-100/50">المبلغ</th>
                    <th className="w-20 px-3 py-2 text-[10px] font-black text-neutral-400 uppercase tracking-widest border-r border-neutral-100/50 text-center">التصنيف</th>
                    {isAlgeria && (
                      <>
                        <th className="w-24 px-3 py-2 text-[10px] font-black text-neutral-400 uppercase tracking-widest border-r border-neutral-100/50 text-right">الزبون/المسافر</th>
                        <th className="px-3 py-2 text-[10px] font-black text-neutral-400 uppercase tracking-widest border-r border-neutral-100/50 text-right">اسم وصف</th>
                      </>
                    )}
                    {!isAlgeria && (
                      <th className="w-32 px-3 py-2 text-[10px] font-black text-neutral-400 uppercase tracking-widest border-r border-neutral-100/50 text-right">البيان</th>
                    )}
                    {isAlgeria && (
                      <>
                        <th className="px-3 py-2 text-[10px] font-black text-neutral-400 uppercase tracking-widest border-r border-neutral-100/50">الفائدة</th>
                        <th className="px-3 py-2 text-[10px] font-black text-neutral-400 uppercase tracking-widest border-r border-neutral-100/50">الكرطون</th>
                        <th className="px-3 py-2 text-[10px] font-black text-neutral-400 uppercase tracking-widest border-r border-neutral-100/50">أرباح السيزي</th>
                      </>
                    )}
                    <th className="w-24 px-3 py-2 text-[10px] font-black text-neutral-400 uppercase tracking-widest text-center border-r border-neutral-100/50">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rose-100">
                  {[...transactions].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((tx, idx) => {
                    const rowBg = tx.type === 'income' ? 'bg-emerald-50/20 hover:bg-emerald-50/40' : 'bg-red-50/20 hover:bg-red-50/40';
                    const amountColor = tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600';
                    const txDate = new Date(tx.createdAt);
                    const dateStr = `${txDate.getFullYear()}-${String(txDate.getMonth() + 1).padStart(2, '0')}-${String(txDate.getDate()).padStart(2, '0')}`;
                    const timeStr = txDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

                    return (
                      <tr key={`${tx.id}-${idx}`} className={`${rowBg} transition-colors group border-b ${isAlgeria ? 'border-neutral-100' : 'border-rose-200'}`}>
                        <td className="px-3 py-1">
                          <div className={`w-6 h-6 rounded-lg flex items-center justify-center mx-auto ${
                            tx.type === 'income' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'
                          } shadow-sm group-hover:scale-110 transition-transform`}>
                            {tx.type === 'income' ? <ArrowDownCircle size={12} /> : <ArrowUpCircle size={12} />}
                          </div>
                        </td>
                        <td className={`px-3 py-1 text-left border-r border-neutral-100/20 ${tx.type === 'income' ? 'bg-emerald-50/20' : 'bg-rose-50/20'}`}>
                          <div className="font-mono flex flex-col items-end gap-1.5" dir="ltr">
                            {tx.amounts && tx.amounts.length > 0 && !isAlgeria ? (
                              tx.amounts.map((a, idx) => {
                                const isIncome = (a.type || tx.type) === 'income';
                                const bgColor = isIncome ? 'bg-emerald-600 shadow-emerald-900/20' : 'bg-rose-600 shadow-rose-900/20';
                                
                                let currencyBorder = 'border-white/20';
                                let currencyTextColor = 'text-white/70';
                                if (!isAlgeria) {
                                  if (a.currency === Currency.EUR) { currencyBorder = 'border-blue-400'; currencyTextColor = 'text-blue-100'; }
                                  if (a.currency === Currency.USD) { currencyBorder = 'border-emerald-400'; currencyTextColor = 'text-emerald-100'; }
                                  if (a.currency === Currency.TRY) { currencyBorder = 'border-pink-400'; currencyTextColor = 'text-pink-100'; }
                                }

                                return (
                                  <div key={idx} className={`px-3 py-1.5 rounded-xl shadow-lg font-black text-[11px] text-white flex items-center gap-2 border-r-4 ${bgColor} ${currencyBorder}`}>
                                    <span>
                                      {isIncome ? '+' : '-'} {a.value.toLocaleString('en-US', { useGrouping: true })}
                                    </span>
                                    <span className={`text-[9px] px-1 rounded-md bg-white/20 ${currencyTextColor}`}>
                                      {a.currency}
                                    </span>
                                  </div>
                                );
                              })
                            ) : (
                              <div className={`px-3 py-1.5 rounded-xl shadow-lg font-black text-[11px] text-white flex items-center gap-2 border-r-4 ${
                                tx.type === 'income' ? 'bg-emerald-600 shadow-emerald-900/20' : 'bg-rose-600 shadow-rose-900/20'
                              } ${
                                !isAlgeria ? (
                                  tx.currency === Currency.EUR ? 'border-blue-400' :
                                  tx.currency === Currency.USD ? 'border-emerald-400' :
                                  tx.currency === Currency.TRY ? 'border-pink-400' : 'border-white/20'
                                ) : 'border-white/20'
                              }`}>
                                <span dir="ltr">
                                  {tx.type === 'income' ? '+' : '-'} {tx.currency === Currency.DA ? formatCentimes(tx.amount, true) : tx.amount.toLocaleString('en-US', { useGrouping: true })}
                                </span>
                                {tx.currency !== Currency.DA && (
                                  <span className={`text-[9px] px-1 rounded-md bg-white/20 ${
                                    !isAlgeria ? (
                                      tx.currency === Currency.EUR ? 'text-blue-100' :
                                      tx.currency === Currency.USD ? 'text-emerald-100' :
                                      tx.currency === Currency.TRY ? 'text-pink-100' : ''
                                    ) : ''
                                  }`}>
                                    {tx.currency}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-1 text-center border-r border-neutral-100/20 whitespace-nowrap">
                          <span className={`text-[10px] font-black px-1.5 py-0 rounded-full ${
                            tx.type === 'income' ? 'bg-emerald-100/50 text-emerald-700' : 'bg-red-100/50 text-red-700'
                          }`}>
                            {tx.category}
                          </span>
                        </td>
                        {isAlgeria && (
                          <td className="px-3 py-1 whitespace-nowrap border-r border-neutral-100/20">
                            <div className="flex flex-col">
                              {tx.customerCode && (
                                <span className="text-[15px] font-black text-rose-600 font-mono tracking-tighter whitespace-nowrap">
                                  {tx.customerCode}
                                </span>
                              )}
                              {tx.passagerId ? (
                                <span className="text-[13px] font-black text-black whitespace-nowrap">
                                  {getPassagerName(tx.passagerId)}
                                </span>
                              ) : (tx.shipmentId && getPassagerIdFromShipment(tx.shipmentId)) ? (
                                <span className="text-[13px] font-black text-black whitespace-nowrap">
                                  {getPassagerName(getPassagerIdFromShipment(tx.shipmentId))}
                                </span>
                              ) : null}
                              {!tx.customerCode && !tx.passagerId && (!tx.shipmentId || !getPassagerIdFromShipment(tx.shipmentId)) && tx.storeName && (
                                <span className="text-[10px] font-bold text-neutral-600 italic whitespace-nowrap">
                                  {tx.storeName}
                                </span>
                              )}
                            </div>
                          </td>
                        )}
                        {isAlgeria && (
                          <td className="px-3 py-1 whitespace-nowrap border-r border-neutral-100/20">
                            <div className="flex flex-col gap-1">
                              {/* Display foreign amounts and rates for relevant categories (Remittances, Expenses, Exchanges, Profits) */}
                              {(tx.category.toString().includes('حوالة') || 
                                tx.category.toString().includes('عملة') || 
                                tx.category.toString().includes('تسديد') ||
                                tx.category.toString().includes('بيع') ||
                                tx.category.toString().includes('شراء') ||
                                tx.category.toString().includes('محل') ||
                                tx.category === 'مصروف تركيا' || 
                                tx.currencyProfit !== undefined) && (
                                <div className="flex flex-col gap-0.5 whitespace-nowrap">
                                  {tx.amounts && tx.amounts.length > 0 ? tx.amounts.filter(a => a.currency !== Currency.DA).map((a, i) => (
                                    <div key={i} className="flex flex-col leading-tight mb-1 whitespace-nowrap">
                                      <span className={`text-[13px] font-black whitespace-nowrap ${
                                        a.currency === 'EUR' ? 'text-blue-600' : 
                                        a.currency === 'USD' ? 'text-emerald-600' : 
                                        a.currency === 'TRY' ? 'text-rose-400' : 
                                        'text-neutral-700'
                                      }`}>
                                        {a.value.toLocaleString()} {a.currency === 'EUR' ? '€' : a.currency === 'USD' ? '$' : a.currency}
                                      </span>
                                      {a.exchangeRate && (
                                        <span className="text-[11px] font-black text-neutral-400 font-mono whitespace-nowrap">
                                          {a.exchangeRate}
                                        </span>
                                      )}
                                    </div>
                                  )) : (
                                    tx.exchangeRate && tx.amount > 0 && tx.currency === Currency.DA ? (
                                      <div className="flex flex-col leading-tight mb-1 whitespace-nowrap">
                                        <span className="text-[13px] font-black text-neutral-700 whitespace-nowrap">
                                          {((tx.amount * 100) / tx.exchangeRate).toLocaleString()} ?
                                        </span>
                                        <span className="text-[11px] font-black text-neutral-400 font-mono whitespace-nowrap">
                                          {tx.exchangeRate}
                                        </span>
                                      </div>
                                    ) : (
                                      tx.currency !== Currency.DA && (
                                        <div className="flex flex-col leading-tight mb-1 whitespace-nowrap">
                                          <span className={`text-[13px] font-black whitespace-nowrap ${
                                            tx.currency === 'EUR' ? 'text-blue-600' : 
                                            tx.currency === 'USD' ? 'text-emerald-600' : 
                                            'text-neutral-700'
                                          }`}>
                                            {tx.amount.toLocaleString()} {tx.currency === 'EUR' ? '€' : tx.currency === 'USD' ? '$' : tx.currency}
                                          </span>
                                          {tx.exchangeRate && (
                                            <span className="text-[11px] font-black text-neutral-400 font-mono whitespace-nowrap">
                                              {tx.exchangeRate}
                                            </span>
                                          )}
                                        </div>
                                      )
                                    )
                                  )}
                                </div>
                              )}
                              
                              {tx.note && (
                                <span className="text-[10px] font-bold text-neutral-400 leading-tight italic whitespace-nowrap">
                                  {tx.note}
                                </span>
                              )}
                            </div>
                          </td>
                        )}
                        {!isAlgeria && (
                          <td className="px-3 py-1 whitespace-nowrap border-r border-neutral-100/20">
                            <div className="flex flex-col">
                              {(tx.customerCode || tx.storeName) && (
                                <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
                                  {tx.customerCode && (
                                    <span className="text-[15px] font-black text-rose-600 font-mono tracking-tighter whitespace-nowrap">
                                      {tx.customerCode}
                                    </span>
                                  )}
                                  {tx.storeName && (
                                    <span className="text-[10px] font-bold text-neutral-600 italic whitespace-nowrap">
                                      {tx.storeName}
                                    </span>
                                  )}
                                </div>
                              )}
                              <div className="text-[11px] font-bold text-black leading-tight whitespace-nowrap">
                                {getCleanedNote(tx)}
                              </div>
                            </div>
                          </td>
                        )}
                        {isAlgeria && (
                          <>
                            <td className="px-3 py-1 border-r border-neutral-100/20 text-center whitespace-nowrap">
                              <span className="font-mono text-[10px] font-black text-emerald-600 whitespace-nowrap" dir="ltr">
                                {tx.profit ? formatCentimes(tx.profit, true) : '-'}
                              </span>
                            </td>
                            <td className="px-3 py-1 border-r border-neutral-100/20 text-center whitespace-nowrap">
                              <span className="font-mono text-[10px] font-black text-indigo-600 whitespace-nowrap" dir="ltr">
                                {tx.cartonFee ? formatCentimes(tx.cartonFee, true) : '-'}
                              </span>
                            </td>
                            <td className="px-3 py-1 border-r border-neutral-100/20 text-center whitespace-nowrap">
                              <span className="font-mono text-[10px] font-black text-amber-600 whitespace-nowrap" dir="ltr">
                                {tx.saisieProfit ? formatCentimes(tx.saisieProfit, true) : '-'}
                              </span>
                            </td>
                          </>
                        )}
                        <td className="px-3 py-1 text-center border-r border-neutral-100/20 whitespace-nowrap">
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] font-black text-neutral-800 font-mono">
                              {dateStr}
                            </span>
                            <span className="text-[9px] font-bold text-neutral-400 font-mono">
                              {timeStr}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-12 text-center flex flex-col items-center">
              <div className="w-20 h-20 bg-neutral-50 rounded-full flex items-center justify-center text-neutral-300 mb-4">
                <Wallet size={32} />
              </div>
              <h3 className="text-lg font-black text-neutral-900 mb-2">لا توجد حركات مالية</h3>
              <p className="text-neutral-400 font-bold max-w-sm">قم بإضافة حركة مالية جديدة للصندوق لعرضها هنا.</p>
            </div>
          )}
        </div>
      </div>

      {/* Form Modal */}
      <AnimatePresence>
        {isFormOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
              onClick={() => setIsFormOpen(false)}
            />
            
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-lg relative z-10 overflow-hidden"
              dir="rtl"
            >
              <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/50">
                <h3 className="font-black text-neutral-900 text-lg flex items-center gap-2">
                  <Wallet className="text-emerald-600" size={20} />
                  {editingId ? 'تعديل الحركة المالية' : 'تسجيل حركة للصندوق'}
                </h3>
                <button
                  onClick={() => setIsFormOpen(false)}
                  className="p-2 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-6">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, type: 'income', category: TreasuryCategory.Capital }))}
                    className={`py-4 rounded-2xl flex flex-col items-center justify-center gap-2 font-black transition-all border-2 ${
                      formData.type === 'income' 
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700' 
                        : 'bg-white border-neutral-100 text-neutral-400 hover:bg-neutral-50'
                    }`}
                  >
                    <ArrowDownCircle size={24} />
                    <span>إضافة رأس مال (+)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, type: 'expense', category: TreasuryCategory.Expense }))}
                    className={`py-4 rounded-2xl flex flex-col items-center justify-center gap-2 font-black transition-all border-2 ${
                      formData.type === 'expense' 
                        ? 'bg-red-50 border-red-200 text-red-700' 
                        : 'bg-white border-neutral-100 text-neutral-400 hover:bg-neutral-50'
                    }`}
                  >
                    <ArrowUpCircle size={24} />
                    <span>تسجيل مصاريف (-)</span>
                  </button>
                </div>

                <div className="space-y-4">
                  <div className={isAlgeria ? "grid grid-cols-1" : "grid grid-cols-2 gap-4"}>
                    <div>
                      <label className="text-[11px] font-black text-neutral-400 uppercase tracking-widest mb-1.5 block">
                        المبلغ
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={formData.amount === 0 ? '' : formData.amount}
                        onChange={e => setFormData(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                        className="w-full bg-neutral-50 border-2 border-neutral-100 text-neutral-900 rounded-xl px-4 py-3 font-black font-mono focus:outline-none focus:border-neutral-300 focus:bg-white transition-all text-left"
                        placeholder="0.00"
                        dir="ltr"
                      />
                    </div>
                    {!isAlgeria && (
                      <div>
                        <label className="text-[11px] font-black text-neutral-400 uppercase tracking-widest mb-1.5 block">
                          العملة
                        </label>
                        <select
                          value={formData.currency}
                          onChange={e => setFormData(prev => ({ ...prev, currency: e.target.value as Currency }))}
                          className="w-full bg-neutral-50 border-2 border-neutral-100 text-neutral-900 rounded-xl px-4 py-3 font-black focus:outline-none focus:border-neutral-300 focus:bg-white transition-all transition-colors"
                        >
                          {allowedCurrencies.map(curr => <option key={curr} value={curr}>{curr}</option>)}
                        </select>
                      </div>
                    )}
                  </div>

                  {!isAlgeria && formData.type === 'income' && (
                    <div>
                      <label className="text-[11px] font-black text-neutral-400 uppercase tracking-widest mb-1.5 block">
                        التكلفة / سعر الصرف بالدينار
                      </label>
                      <input
                        type="number"
                        step="1"
                        value={formData.exchangeRate || ''}
                        onChange={e => setFormData(prev => ({ ...prev, exchangeRate: parseFloat(e.target.value) || undefined }))}
                        className="w-full bg-neutral-50 border-2 border-neutral-100 text-neutral-900 rounded-xl px-4 py-3 font-black font-mono focus:outline-none focus:border-neutral-300 focus:bg-white transition-all text-left"
                        placeholder="مثال: 2450"
                        dir="ltr"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-[11px] font-black text-neutral-400 uppercase tracking-widest mb-1.5 block">
                      ملاحظات (اختياري)
                    </label>
                    <textarea
                      value={formData.note}
                      onChange={e => setFormData({ ...formData, note: e.target.value })}
                      className="w-full bg-neutral-50 border-2 border-neutral-100 text-neutral-900 rounded-xl px-4 py-3 font-bold focus:outline-none focus:border-neutral-300 focus:bg-white transition-all resize-none h-24"
                      placeholder="أضف تفاصيل إضافية..."
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-4 border-t border-neutral-100">
                  <button
                    type="submit"
                    className="flex-[2] bg-neutral-900 text-white font-black py-3.5 px-6 rounded-xl hover:bg-black transition-all shadow-xl shadow-neutral-100 active:scale-[0.98]"
                  >
                    {editingId ? 'حفظ التعديلات' : 'حفظ الحركة'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="flex-1 py-3.5 bg-white text-neutral-400 border-2 border-neutral-100 font-black rounded-xl hover:bg-neutral-50 transition-all active:scale-[0.98]"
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
        {deletingId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
              onClick={() => setDeletingId(null)}
            />
            
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-sm relative z-10 overflow-hidden"
              dir="rtl"
            >
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trash2 size={32} />
                </div>
                <h3 className="text-xl font-black text-neutral-900 mb-2">حذف الحركة المالية</h3>
                <p className="text-neutral-500 font-bold mb-6">هل أنت متأكد من أنك تريد حذف هذه الحركة من سجل الصندوق؟ لا يمكن التراجع عن هذا الإجراء.</p>
                <div className="flex gap-3">
                  <button
                    onClick={confirmDelete}
                    className="flex-1 bg-red-600 text-white font-black py-3 px-4 rounded-xl hover:bg-red-700 transition-all active:scale-[0.98]"
                  >
                    نعم، احذفها
                  </button>
                  <button
                    onClick={() => setDeletingId(null)}
                    className="flex-1 bg-neutral-100 text-neutral-600 font-black py-3 px-4 rounded-xl hover:bg-neutral-200 transition-all active:scale-[0.98]"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Currency Exchange Modal */}
      <AnimatePresence>
        {isExchangeOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
              onClick={() => setIsExchangeOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md relative z-10 overflow-hidden border border-neutral-100 animate-in fade-in duration-200"
              dir="rtl"
            >
              {/* Header */}
              <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-amber-100 text-amber-700 rounded-lg flex items-center justify-center animate-pulse">
                    <ArrowRightLeft size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-neutral-900">صرف عملات الصندوق</h3>
                    <p className="text-neutral-400 font-bold text-[9px]">التحويل بين عملات صندوق تركيا المتوفرة</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsExchangeOpen(false)}
                  className="w-7 h-7 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 flex items-center justify-center transition-all"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleExchangeSubmit} className="p-4 space-y-3">
                {exchangeFromCurrency === exchangeToCurrency && (
                  <div className="p-2.5 bg-red-50 text-red-600 rounded-lg text-[11px] font-bold flex items-center gap-1.5">
                    <AlertCircle size={14} />
                    <span>يجب اختيار عملتين مختلفتين لإجراء عملية الصرف.</span>
                  </div>
                )}

                {(() => {
                  const fromBalance = balances[exchangeFromCurrency]?.total || 0;
                  const isOverLimit = exchangeFromAmount > fromBalance;
                  return (
                    <>
                      {isOverLimit && (
                        <div className="p-2.5 bg-red-50 text-red-600 rounded-lg text-[11px] font-bold flex items-center gap-1.5 border border-red-100 animate-pulse">
                          <AlertCircle size={14} className="shrink-0" />
                          <span>المبلغ ({exchangeFromAmount.toLocaleString()} {exchangeFromCurrency}) يتجاوز الرصيد المتوفر في الصندوق ({fromBalance.toLocaleString()} {exchangeFromCurrency})!</span>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3">
                        {/* From Currency section */}
                        <div className={`p-3 rounded-xl border space-y-2 transition-all duration-300 ${getCurrencyCardStyle(exchangeFromCurrency)}`}>
                          <div className="flex justify-between items-center gap-1">
                            <span className="text-[9px] font-black uppercase tracking-wider block opacity-80">
                              العملة الأصلية
                            </span>
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-white/80 border border-black/5 text-neutral-800 shadow-xs">
                              {fromBalance.toLocaleString()} {exchangeFromCurrency}
                            </span>
                          </div>
                          
                          <div>
                            <label className="text-[10px] font-black mb-0.5 block opacity-70">
                              العملة
                            </label>
                            <select
                              value={exchangeFromCurrency}
                              onChange={e => setExchangeFromCurrency(e.target.value as Currency)}
                              className="w-full bg-white border-2 border-neutral-100 text-neutral-900 rounded-lg px-2 py-1.5 text-xs font-black focus:outline-none focus:border-amber-500 transition-all"
                            >
                              {allowedCurrencies.map(curr => (
                                <option key={curr} value={curr}>{curr}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="text-[10px] font-black mb-0.5 block opacity-70">
                              المبلغ المسحوب
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              required
                              value={exchangeFromAmount === 0 ? '' : exchangeFromAmount}
                              onChange={e => handleFromAmountChange(parseFloat(e.target.value) || 0)}
                              className="w-full bg-white border-2 border-neutral-100 text-neutral-900 rounded-lg px-2 py-1.5 text-xs font-black font-mono focus:outline-none focus:border-amber-500 text-left transition-all"
                              placeholder="0.00"
                              dir="ltr"
                            />
                          </div>
                        </div>

                        {/* To Currency section */}
                        <div className={`p-3 rounded-xl border space-y-2 transition-all duration-300 ${getCurrencyCardStyle(exchangeToCurrency)}`}>
                          <div className="flex justify-between items-center gap-1">
                            <span className="text-[9px] font-black uppercase tracking-wider block opacity-80">
                              العملة المستلمة
                            </span>
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-white/80 border border-black/5 text-neutral-800 shadow-xs">
                              {(balances[exchangeToCurrency]?.total || 0).toLocaleString()} {exchangeToCurrency}
                            </span>
                          </div>

                          <div>
                            <label className="text-[10px] font-black mb-0.5 block opacity-70">
                              العملة الجديدة
                            </label>
                            <select
                              value={exchangeToCurrency}
                              onChange={e => setExchangeToCurrency(e.target.value as Currency)}
                              className="w-full bg-white border-2 border-neutral-100 text-neutral-900 rounded-lg px-2 py-1.5 text-xs font-black focus:outline-none focus:border-emerald-500 transition-all"
                            >
                              {allowedCurrencies.map(curr => (
                                <option key={curr} value={curr}>{curr}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="text-[10px] font-black mb-0.5 block opacity-70">
                              المبلغ المستلم
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              required
                              value={exchangeToAmount === 0 ? '' : exchangeToAmount}
                              onChange={e => handleToAmountChange(parseFloat(e.target.value) || 0)}
                              className="w-full bg-white border-2 border-neutral-100 text-neutral-900 rounded-lg px-2 py-1.5 text-xs font-black font-mono focus:outline-none focus:border-emerald-500 text-left transition-all"
                              placeholder="0.00"
                              dir="ltr"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Exchange Rate Input Between the Two Currencies */}
                      <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-100 space-y-1">
                        <label className="text-[11px] font-black text-neutral-500 uppercase tracking-widest block">
                          سعر الصرف (1 {exchangeFromCurrency} = كم {exchangeToCurrency})
                        </label>
                        <input
                          type="number"
                          step="0.0001"
                          required
                          value={exchangeRateBetween === 0 ? '' : exchangeRateBetween}
                          onChange={e => handleRateBetweenChange(parseFloat(e.target.value) || 0)}
                          className="w-full bg-white border-2 border-neutral-100 text-neutral-900 rounded-lg px-3 py-1.5 font-black font-mono focus:outline-none focus:border-amber-500 text-left transition-all text-xs"
                          placeholder="مثلاً 1.10"
                          dir="ltr"
                        />
                      </div>

                      {/* Calculation Info Summary */}
                      {exchangeFromAmount > 0 && exchangeToAmount > 0 && (
                        <div className="bg-amber-50/50 rounded-xl p-3 border border-amber-100 text-[11px]">
                          <div className="flex justify-between items-center text-amber-950 font-black">
                            <span>معدل الصرف الفعلي:</span>
                            <span className="font-mono text-left" dir="ltr">
                              1 {exchangeFromCurrency} = {exchangeRateBetween.toFixed(4)} {exchangeToCurrency}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex gap-2.5 pt-3 border-t border-neutral-100">
                        <button
                          type="submit"
                          disabled={exchangeFromCurrency === exchangeToCurrency || isOverLimit || exchangeFromAmount <= 0}
                          className="flex-[2] bg-amber-600 text-white font-black py-2.5 px-4 rounded-xl hover:bg-amber-700 transition-all active:scale-[0.98] shadow-lg shadow-amber-100 disabled:opacity-50 disabled:pointer-events-none text-xs"
                        >
                          تأكيد تبديل العملات
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsExchangeOpen(false)}
                          className="flex-1 py-2.5 bg-white text-neutral-400 border-2 border-neutral-100 font-black rounded-xl hover:bg-neutral-50 transition-all text-xs"
                        >
                          إلغاء
                        </button>
                      </div>
                    </>
                  );
                })()}
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* FIFO Batches Details Modal */}
      <AnimatePresence>
        {selectedDetailsCurrency && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
              onClick={() => setSelectedDetailsCurrency(null)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md relative z-10 overflow-hidden border border-neutral-100"
              dir="rtl"
            >
              {/* Header */}
              <div className="px-5 py-4 bg-neutral-50 border-b border-neutral-100 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-bold text-lg">
                    {selectedDetailsCurrency === Currency.EUR ? '€' : selectedDetailsCurrency === Currency.USD ? '$' : '₺'}
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-neutral-900">تفصيل دفعات صندوق {selectedDetailsCurrency}</h3>
                    <p className="text-neutral-400 font-bold text-[10px]">متابعة الدفعات المتوفرة وتكلفة الشراء (FIFO)</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDetailsCurrency(null)}
                  className="w-8 h-8 rounded-xl text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 flex items-center justify-center transition-all"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Content */}
              <div className="p-5 space-y-4 max-h-[350px] overflow-y-auto">
                {/* Total Summary */}
                <div className="bg-neutral-900 text-white p-4 rounded-2xl flex flex-col items-center justify-center text-center shadow-lg shadow-neutral-100 border-b border-white/10">
                  <span className="text-[10px] font-black uppercase text-indigo-300 tracking-wider mb-1">المجموع الكلي المتبقي</span>
                  <div className="text-2xl font-black font-mono tracking-tight" dir="ltr">
                    {selectedDetailsCurrency === Currency.EUR ? '€' : selectedDetailsCurrency === Currency.USD ? '$' : '₺'}{' '}
                    {(() => {
                      const detailsBatches = getFifoRemainingBatches(selectedDetailsCurrency);
                      const totalRemaining = selectedDetailsCurrency === Currency.TRY 
                        ? (balances[Currency.TRY]?.total || 0)
                        : detailsBatches.reduce((acc, b) => acc + b.remainingAmount, 0);
                      return totalRemaining.toLocaleString('en-US', { useGrouping: false, minimumFractionDigits: 0, maximumFractionDigits: 2 });
                    })()}
                  </div>
                </div>

                {/* Batches List */}
                <div className="space-y-2.5">
                  <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest block">الدفعات النشطة بالترتيب (الأقدم أولاً)</span>
                  {(() => {
                    const batches = getFifoRemainingBatches(selectedDetailsCurrency);
                    if (batches.length === 0) {
                      return (
                        <div className="text-center py-8 text-neutral-400 font-bold text-xs space-y-2">
                          <AlertCircle size={24} className="mx-auto text-neutral-300" />
                          <p>لا توجد أي دفعات متبقية في الصندوق حالياً.</p>
                        </div>
                      );
                    }
                    return batches.map((batch, index) => {
                      const currencySymbol = selectedDetailsCurrency === Currency.EUR ? '€' : selectedDetailsCurrency === Currency.USD ? '$' : '₺';
                      const batchDate = new Date(batch.createdAt);
                      const dateString = `${batchDate.getFullYear()}-${String(batchDate.getMonth() + 1).padStart(2, '0')}-${String(batchDate.getDate()).padStart(2, '0')}`;
                      
                      return (
                        <motion.div 
                          key={batch.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.05 }}
                          className="bg-neutral-50 rounded-xl p-3 border border-neutral-100 flex items-center justify-between gap-3 hover:bg-neutral-100/50 transition-all"
                        >
                          <div className="text-lg font-black font-mono text-neutral-800" dir="ltr">
                            {batch.remainingAmount.toLocaleString('en-US', { useGrouping: false })} {currencySymbol}
                          </div>

                          <div className="text-right">
                            <div className="text-lg font-black font-mono text-indigo-600" dir="ltr">
                              {batch.exchangeRate.toLocaleString('en-US', { useGrouping: false })}
                            </div>
                            <span className="text-[8px] font-bold text-neutral-400 block -mt-1 uppercase tracking-tighter">سعر الصرف</span>
                          </div>
                        </motion.div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 bg-neutral-50 border-t border-neutral-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedDetailsCurrency(null)}
                  className="bg-neutral-900 text-white font-black py-2 px-5 rounded-xl hover:bg-black transition-all active:scale-[0.98] text-xs shadow-md"
                >
                  إغلاق النافذة
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
