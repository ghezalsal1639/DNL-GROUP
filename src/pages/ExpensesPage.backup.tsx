import React, { useState, useMemo } from 'react';
import { 
  ChevronLeft, 
  Receipt, 
  Plus, 
  Trash2, 
  Search, 
  Filter, 
  TrendingUp, 
  TrendingDown, 
  Coins, 
  Building, 
  Calendar,
  AlertCircle,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Currency, PassagerShipment, Dispatch, Good, Transfer, TreasuryTransaction, PassagerExchange } from '../types';
import { calculateFIFOForCustomer } from '../financialUtils';

interface ExpensesPageProps {
  onBack: () => void;
  expenses: { id: string; description: string; amount: number; currency: Currency; office: 'turkey' | 'algeria'; date: number; costDA?: number }[];
  onAddExpense: (description: string, amount: number, currency: Currency, office: 'turkey' | 'algeria', costDA?: number) => void;
  onDeleteExpense: (id: string) => void;
  shipments: PassagerShipment[];
  dispatches: Dispatch[];
  goods: Good[];
  transfers: Transfer[];
  passagers: any[];
  exchanges: PassagerExchange[];
  treasuryTransactions: TreasuryTransaction[];
}

export default function ExpensesPage({
  onBack,
  expenses,
  onAddExpense,
  onDeleteExpense,
  shipments,
  dispatches,
  goods,
  transfers,
  passagers,
  exchanges,
  treasuryTransactions
}: ExpensesPageProps) {
  
  // Form State
  const [description, setDescription] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [currency, setCurrency] = useState<Currency>(Currency.DA);
  const [office, setOffice] = useState<'turkey' | 'algeria'>('turkey');
  const [errorMessage, setErrorMessage] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Filtering State
  const [searchTerm, setSearchTerm] = useState('');
  const [officeFilter, setOfficeFilter] = useState<'all' | 'turkey' | 'algeria'>('all');
  const [currencyFilter, setCurrencyFilter] = useState<'all' | Currency>('all');

  // Multi-currency rates in DA for dashboard visualization
  const getExchangeRateInDA = (curr: Currency): number => {
    if (curr === Currency.EUR) return 220;
    if (curr === Currency.USD) return 210;
    if (curr === Currency.TRY) return 6.3;
    return 1;
  };

  // --- 1. Compute Shipping Profit ---
  const shippingProfitTotal = useMemo(() => {
    const normalize = (name: string) => name?.trim().toLowerCase() || '';

    // Precalculate FIFO costs for all dispatches
    const dispatchItemCostBreakdown: Record<string, Record<string, number>> = {};
    const uniqueCustomerCodes = Array.from(new Set(dispatches.map(d => d.customerCode)));
    uniqueCustomerCodes.forEach(code => {
      const custFifoBreakdown = calculateFIFOForCustomer(code, shipments, goods, dispatches);
      Object.assign(dispatchItemCostBreakdown, custFifoBreakdown);
    });

    let totalRevenue = 0;
    let totalCost = 0;

    dispatches.forEach(d => {
      const itemCosts = dispatchItemCostBreakdown[d.id] || {};

      if (d.calculationGroups && d.calculationGroups.length > 0) {
        d.calculationGroups.forEach(group => {
          const groupMetric = parseFloat(group.val1) || 0;
          const groupPrice = parseFloat(group.val2) || 0;
          const groupTotalRevenue = groupMetric * groupPrice;
          
          const groupItemsTotalQty = group.items.reduce((sum, i) => sum + i.quantity, 0);

          group.items.forEach(item => {
            const itemRevenue = (item.quantity / (groupItemsTotalQty || 1)) * groupTotalRevenue;
            const normContent = normalize(item.contentName);
            const totalQtyForContentInDispatch = d.calculationGroups?.reduce((sum, g) => 
              sum + g.items.filter(i => normalize(i.contentName) === normContent).reduce((s, i) => s + i.quantity, 0)
            , 0) || 1;

            const portion = item.quantity / totalQtyForContentInDispatch;
            const itemTotalCost = (itemCosts[normContent] || 0) * portion;

            totalRevenue += itemRevenue;
            totalCost += itemTotalCost;
          });
        });
      } else {
        const revenueExcludingCarton = (d.totalAmount || 0) - (d.cartonFee || 0);
        const totalQty = d.items.reduce((sum, i) => sum + i.quantity, 0);

        d.items.forEach(item => {
          const itemRevenue = (item.quantity / (totalQty || 1)) * revenueExcludingCarton;
          const normContent = normalize(item.contentName);
          const totalQtyForContentInDispatch = d.items.filter(i => normalize(i.contentName) === normContent).reduce((s, i) => s + i.quantity, 0) || 1;
          const portion = item.quantity / totalQtyForContentInDispatch;
          const itemTotalCost = (itemCosts[normContent] || 0) * portion;

          totalRevenue += itemRevenue;
          totalCost += itemTotalCost;
        });
      }
    });

    return totalRevenue - totalCost;
  }, [shipments, dispatches, goods]);

  // --- 2. Compute Saisie Profit ---
  const saisieProfitTotal = useMemo(() => {
    let total = 0;
    (shipments || []).forEach(shipment => {
      shipment.items.forEach(item => {
        if (item.resolutions) {
          item.resolutions.forEach(res => {
            if (res.type === 'saisied') {
              const passTotal = res.totalAmount || 0;
              const custPrice = res.customerPricePerPiece || 0;
              const custTotal = res.customerTotalAmount || (res.quantity * custPrice);
              total += (passTotal - custTotal);
            }
          });
        }
      });
    });
    return total;
  }, [shipments]);

  // --- 3. Compute Currency Exchange Profit & Expenses DA Cost ---
  const { currencyExchangeProfitTotal, exactExpensesDA, finalFifoQueues } = useMemo(() => {
    const normalizeToStandardRaw = (rate: number | undefined | null, curr: Currency): number | null => {
      if (rate === null || rate === undefined) return null;
      if (rate === 0) return null;
      if (curr === Currency.TRY) return rate;
      if (rate > 10000) return rate / 10;
      if (rate > 100) return rate;
      return rate * 10;
    };

    const getCustomerRateAt = (customerCode: string, curr: Currency, timestamp: number): number | null => {
      const customerTransfers = [...transfers]
        .filter(t => t.customerCode === customerCode && t.currency === curr)
        .sort((a, b) => b.createdAt - a.createdAt);
      if (customerTransfers.length > 0) {
        const relevantTransfer = customerTransfers.filter(t => t.createdAt <= timestamp)[0] || customerTransfers[0];
        if (relevantTransfer && relevantTransfer.exchangeRate && relevantTransfer.exchangeRate > 0) {
          return relevantTransfer.exchangeRate;
        }
      }
      const relevantTxs = treasuryTransactions
        .filter(t => t.customerCode === customerCode && t.currency === curr && t.category === 'حوالة زبون')
        .sort((a, b) => b.createdAt - a.createdAt);
      if (relevantTxs.length > 0) {
        const relevantTx = relevantTxs.filter(t => t.createdAt <= timestamp)[0] || relevantTxs[0];
        if (relevantTx && relevantTx.exchangeRate && relevantTx.exchangeRate > 0) {
          return relevantTx.exchangeRate;
        }
      }
      return null;
    };

    const getCustomerRateForGood = (g: Good): number | null => {
      const targetCurrency = g.deductionCurrency || (g.paidAmounts?.[0]?.currency as Currency) || Currency.EUR;
      return getCustomerRateAt(g.customerCode, targetCurrency, g.createdAt);
    };

    const rawEvents: any[] = [];

    // A. Passager Buys
    (exchanges || []).filter(ex => ex.type === 'buy' || !ex.type).forEach(ex => {
      rawEvents.push({
        id: `passager-buy-${ex.id}`,
        date: ex.createdAt,
        type: 'inflow',
        category: 'passager-buy',
        currency: ex.currency,
        amount: ex.amount,
        rate: normalizeToStandardRaw(ex.exchangeRate, ex.currency),
      });
    });

    // B. Treasury Incomes
    (treasuryTransactions || []).filter(t => 
      t.currency !== Currency.DA && 
      t.type === 'income' && 
      !t.isAutomatic && !t.relatedGoodId && !t.transferId &&
      t.category !== 'رصيد حوالة' && t.category !== 'خصم رصيد (مشتريات)' &&
      t.category !== 'حوالة زبون'
    ).forEach(t => {
      rawEvents.push({
        id: `treasury-in-${t.id}`,
        date: t.createdAt,
        type: 'inflow',
        category: 'treasury-in',
        currency: t.currency,
        amount: t.amount,
        rate: t.exchangeRate ? normalizeToStandardRaw(t.exchangeRate, t.currency as Currency) : null
      });
    });

    // C. Good Refunds & Bag Fees
    (goods || []).forEach(good => {
      if (good.returnAmounts && good.returnAmounts.length > 0) {
        good.returnAmounts.forEach((r, idx) => {
          if (r.value > 0) {
            const rawCustomerRate = getCustomerRateForGood(good);
            rawEvents.push({
              id: `good-refund-${good.id}-${idx}`,
              date: good.createdAt,
              type: 'good-refund-inflow',
              category: 'good-refund',
              currency: r.currency,
              amount: r.value,
              customerRate: normalizeToStandardRaw(rawCustomerRate, r.currency as Currency),
              payload: { refundRate: r.exchangeRate || 1 }
            });
          }
        });
      }
      const bagFees = (good.partialBagFeeAmounts && good.partialBagFeeAmounts.length > 0) ? good.partialBagFeeAmounts : (good.isBagFeeDebt ? [] : good.bagFees);
      (bagFees || []).forEach((b: any, idx: number) => {
        if (b.value > 0) {
          rawEvents.push({
            id: `good-bag-${good.id}-${idx}`,
            date: good.createdAt,
            type: 'inflow',
            category: 'good-bag',
            currency: b.currency,
            amount: b.value,
            rate: b.exchangeRate ? normalizeToStandardRaw(b.exchangeRate, b.currency as Currency) : null
          });
        }
      });
    });

    // D. Goods Outflows
    (goods || []).forEach(good => {
      const billCurrency = good.paidAmounts?.[0]?.currency || Currency.EUR;
      const payments = (good.partialPaidAmounts && good.partialPaidAmounts.length > 0) ? good.partialPaidAmounts : good.paidAmounts;
      (payments || []).forEach((p: any, idx: number) => {
        if (p.value > 0) {
          const rawCustomerRate = getCustomerRateForGood(good);
          if (p.currency === billCurrency) {
            rawEvents.push({
              id: `good-pay-${good.id}-${idx}`,
              date: good.createdAt,
              type: 'outflow',
              category: 'good-pay',
              currency: p.currency,
              amount: p.value,
              customerRate: normalizeToStandardRaw(rawCustomerRate, p.currency as Currency),
              payload: {}
            });
          } else {
            rawEvents.push({
              id: `good-pay-cross-${good.id}-${idx}`,
              date: good.createdAt,
              type: 'outflow',
              category: 'good-pay-cross',
              currency: p.currency,
              amount: p.value,
              customerRate: normalizeToStandardRaw(rawCustomerRate, p.currency as Currency),
              payload: { storeRate: p.exchangeRate || 1 }
            });
          }
        }
      });
    });

    // E. Passager Sells
    (exchanges || []).filter(ex => ex.type === 'sell').forEach(ex => {
      rawEvents.push({
        id: `passager-sell-${ex.id}`,
        date: ex.createdAt,
        type: 'outflow',
        category: 'passager-sell',
        currency: ex.currency,
        amount: ex.amount,
        customerRate: normalizeToStandardRaw(ex.exchangeRate, ex.currency),
        payload: { ex }
      });
    });

    // F. Customer Deductions
    (treasuryTransactions || []).filter(t => 
      t.currency !== Currency.DA && 
      t.type === 'expense' && 
      t.category === 'خصم رصيد (مشتريات)'
    ).forEach(t => {
      const rawCustomerRate = t.exchangeRate || (t.customerCode ? getCustomerRateAt(t.customerCode, t.currency as Currency, t.createdAt) : null);
      rawEvents.push({
        id: `customer-deduct-${t.id}`,
        date: t.createdAt,
        type: 'outflow',
        category: 'customer-deduct',
        currency: t.currency,
        amount: t.amount,
        customerRate: normalizeToStandardRaw(rawCustomerRate, t.currency as Currency),
        payload: { tx: t }
      });
    });

    // G. Expenses Outflows (Turkey expenses are taken from the FIFO queue)
    expenses.forEach(exp => {
      if (exp.office === 'turkey') {
        rawEvents.push({
          id: `expense-${exp.id}`,
          date: exp.date,
          type: 'outflow',
          category: 'turkey-expense',
          currency: exp.currency,
          amount: exp.amount,
          payload: { exp }
        });
      }
    });

    rawEvents.sort((a, b) => a.date - b.date);

    const fifoQueues: Record<string, Array<{ id: string; date: number; rate: number; remaining: number }>> = {
      [Currency.EUR]: [], [Currency.USD]: [], [Currency.TRY]: []
    };

    let totalProfit = 0;
    let totalTurkeyExpenseDA = 0;

    rawEvents.forEach(event => {
      const curr = event.currency as string;
      if (!fifoQueues[curr]) fifoQueues[curr] = [];

      if (event.type === 'inflow') {
        fifoQueues[curr].push({
          id: event.id,
          date: event.date,
          rate: event.rate || (curr === Currency.EUR ? 22000 : curr === Currency.USD ? 21000 : curr === Currency.TRY ? 630 : 100),
          remaining: event.amount
        });
      } else if (event.type === 'good-refund-inflow') {
        const queue = fifoQueues[curr] || [];
        const totalRemaining = queue.reduce((sum, lot) => sum + lot.remaining, 0);
        let standardCostRate = 0;
        if (totalRemaining > 0) {
          const totalDA = queue.reduce((sum, lot) => sum + (lot.remaining * lot.rate) / 100, 0);
          standardCostRate = (totalDA / totalRemaining) * 100;
        } else {
          standardCostRate = curr === Currency.EUR ? 22000 : curr === Currency.USD ? 21000 : curr === Currency.TRY ? 630 : 100;
        }
        fifoQueues[curr].push({
          id: event.id,
          date: event.date,
          rate: standardCostRate,
          remaining: event.amount
        });

        const { refundRate } = event.payload;
        const valInBillCurr = event.amount / refundRate;
        if (event.customerRate !== null && event.customerRate !== undefined) {
          const customerValueDA = valInBillCurr * (event.customerRate / 100);
          const ourValueDA = event.amount * (standardCostRate / 100);
          totalProfit += (ourValueDA - customerValueDA);
        }
      } else if (event.type === 'outflow') {
        let remainingToConsume = event.amount;
        let consumedCostDA = 0;
        const queue = fifoQueues[curr] || [];

        while (remainingToConsume > 0 && queue.length > 0) {
          const lot = queue[0];
          const toTake = Math.min(remainingToConsume, lot.remaining);
          consumedCostDA += toTake * (lot.rate / 100);
          lot.remaining -= toTake;
          remainingToConsume -= toTake;
          if (lot.remaining <= 0) queue.shift();
        }

        if (remainingToConsume > 0) {
          const fallbackRate = curr === Currency.EUR ? 22000 : curr === Currency.USD ? 21000 : curr === Currency.TRY ? 630 : 100;
          consumedCostDA += remainingToConsume * (fallbackRate / 100);
        }

        const standardCostRate = (consumedCostDA / event.amount) * 100;

        if (event.category === 'turkey-expense') {
          totalTurkeyExpenseDA += consumedCostDA;
        } else if (event.category === 'passager-sell') {
          const { ex } = event.payload;
          totalProfit += (ex.totalDA - consumedCostDA);
        } else if (event.category === 'good-pay') {
          if (event.customerRate !== null && event.customerRate !== undefined) {
            const profitPerUnit = (event.customerRate / 100) - (standardCostRate / 100);
            totalProfit += event.amount * profitPerUnit;
          }
        } else if (event.category === 'good-pay-cross') {
          const { storeRate } = event.payload;
          if (event.customerRate !== null && event.customerRate !== undefined) {
            const valInBillCurr = event.amount / storeRate;
            const customerValueDA = valInBillCurr * (event.customerRate / 100);
            totalProfit += (customerValueDA - consumedCostDA);
          }
        } else if (event.category === 'customer-deduct') {
          if (event.customerRate !== null && event.customerRate !== undefined) {
            totalProfit += ((event.customerRate / 100) - (standardCostRate / 100)) * event.amount;
          }
        }
      }
    });

    let totalAlgeriaExpenseDA = 0;
    expenses.forEach(exp => {
      if (exp.office === 'algeria') {
        totalAlgeriaExpenseDA += exp.amount;
      }
    });

    return {
      currencyExchangeProfitTotal: totalProfit,
      exactExpensesDA: totalTurkeyExpenseDA + totalAlgeriaExpenseDA,
      finalFifoQueues: fifoQueues
    };
  }, [goods, transfers, exchanges, treasuryTransactions, expenses]);

  // Total Business Activity Profits (DA)
  const totalProfitsDA = useMemo(() => {
    return shippingProfitTotal + saisieProfitTotal + currencyExchangeProfitTotal;
  }, [shippingProfitTotal, saisieProfitTotal, currencyExchangeProfitTotal]);

  // --- 4. Compute Total Expenses in DA ---
  const totalExpensesDA = useMemo(() => {
    return exactExpensesDA;
  }, [exactExpensesDA]);

  // --- 5. Net Profit (Profits - Expenses) ---
  const netProfitDA = useMemo(() => {
    return totalProfitsDA - totalExpensesDA;
  }, [totalProfitsDA, totalExpensesDA]);

  // Filtered Expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter(exp => {
      const matchSearch = exp.description.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          exp.amount.toString().includes(searchTerm);
      const matchOffice = officeFilter === 'all' || exp.office === officeFilter;
      const matchCurrency = currencyFilter === 'all' || exp.currency === currencyFilter;
      return matchSearch && matchOffice && matchCurrency;
    });
  }, [expenses, searchTerm, officeFilter, currencyFilter]);

  // Calculate real cost of an amount in a currency using current FIFO queues
  const calculateFifoCostDA = (amount: number, curr: Currency): number => {
    if (curr === Currency.DA) return amount;
    
    let remainingToConsume = amount;
    let consumedCostDA = 0;
    const queue = JSON.parse(JSON.stringify(finalFifoQueues[curr] || []));
    
    while (remainingToConsume > 0 && queue.length > 0) {
      const lot = queue[0];
      const toTake = Math.min(remainingToConsume, lot.remaining);
      consumedCostDA += toTake * (lot.rate / 100);
      lot.remaining -= toTake;
      remainingToConsume -= toTake;
      if (lot.remaining <= 0) queue.shift();
    }
    
    if (remainingToConsume > 0) {
      const fallbackRate = curr === Currency.EUR ? 22000 : curr === Currency.USD ? 21000 : curr === Currency.TRY ? 630 : 100;
      consumedCostDA += remainingToConsume * (fallbackRate / 100);
    }
    
    return consumedCostDA;
  };

  // Submit Handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const parsedAmount = parseFloat(amountInput);
    if (!description.trim()) {
      setErrorMessage('يرجى إدخال بيان أو وصف للمصروف.');
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage('يرجى إدخال مبلغ صحيح أكبر من الصفر.');
      return;
    }

    const costDA = office === 'turkey' && currency !== Currency.DA ? calculateFifoCostDA(parsedAmount, currency) : undefined;
    onAddExpense(description.trim(), parsedAmount, currency, office, costDA);
    
    // Reset Form
    setDescription('');
    setAmountInput('');
    setErrorMessage('');
    setIsModalOpen(false);
  };

  const formatDA = (val: number) => {
    return val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' دج';
  };

  return (
    <div className="min-h-screen bg-neutral-50/50 px-4 sm:px-6 lg:px-8 py-10" dir="rtl">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <header className="flex flex-col sm:flex-row items-center justify-between gap-6 border-b border-neutral-100 pb-6">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <button 
              onClick={onBack}
              className="w-12 h-12 bg-white border border-neutral-150 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-neutral-900 hover:border-neutral-300 transition-all shadow-sm shrink-0 active:scale-95"
              title="رجوع للمحاسبة"
            >
              <ChevronLeft size={24} className="rotate-180" />
            </button>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-rose-600 rounded-2xl flex items-center justify-center shadow-xl shadow-rose-100 shrink-0">
                <Receipt size={26} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-neutral-900 tracking-tight">مصاريف النشاط التجاري</h1>
                <p className="text-xs font-bold text-neutral-400 mt-0.5">تسجيل ومتابعة كافة مصاريف مكاتب تركيا والجزائر وحساب الفوائد الصافية تلقائياً</p>
              </div>
            </div>
          </div>
        </header>

        {/* Dynamic Profit & Expense Overview Cards (Fulfilling: "وتظهر فوق الجدول مجموع الفوائد كامل. لانه المصاريف تنقص من الفايدة") */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* 1. Total Profits before expenses */}
          <div className="bg-white border border-neutral-150 rounded-3xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between h-32">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">إجمالي الفوائد قبل المصاريف</span>
                <h3 className="text-xl font-black text-neutral-800 mt-1">{formatDA(totalProfitsDA)}</h3>
              </div>
              <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
                <TrendingUp size={20} />
              </div>
            </div>
            <div className="text-[10px] text-neutral-400 font-medium">مجموع أرباح الشحن، الصرف والتعويضات</div>
          </div>

          {/* 2. Total Expenses incurred */}
          <div className="bg-white border border-neutral-150 rounded-3xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between h-32">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">إجمالي المصاريف المسجلة</span>
                <h3 className="text-xl font-black text-rose-600 mt-1">{formatDA(totalExpensesDA)}</h3>
              </div>
              <div className="w-10 h-10 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600">
                <TrendingDown size={20} />
              </div>
            </div>
            <div className="text-[10px] text-neutral-400 font-medium">مجموع مصاريف تركيا والجزائر مقومة بالدينار</div>
          </div>

          {/* 3. Net Profit after expenses */}
          <div className="bg-neutral-900 rounded-3xl p-5 shadow-lg relative overflow-hidden flex flex-col justify-between h-32">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">صافي الفوائد الفعلي (الربح الصافي)</span>
                <h3 className="text-xl font-black text-emerald-400 mt-1">{formatDA(netProfitDA)}</h3>
              </div>
              <div className="w-10 h-10 bg-neutral-800 rounded-xl flex items-center justify-center text-emerald-400">
                <Coins size={20} />
              </div>
            </div>
            <div className="text-[10px] text-neutral-500 font-medium">الربح المتبقي الفعلي بعد تصفية كافة المصاريف</div>
          </div>
        </section>

        <div className="flex flex-col gap-8">
          
          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button 
              onClick={() => { setOffice('algeria'); setCurrency(Currency.DA); setIsModalOpen(true); }}
              className="bg-cyan-50 border border-cyan-100 hover:bg-cyan-100/50 hover:border-cyan-200 transition-all rounded-[2rem] p-6 shadow-sm flex items-center justify-between group active:scale-[0.98]"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-cyan-600 rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-200 shrink-0 group-hover:scale-110 transition-transform">
                  <Plus size={24} className="text-white" />
                </div>
                <div className="text-right">
                  <h3 className="text-base font-black text-cyan-950">إضافة مصروف الجزائر</h3>
                  <p className="text-[11px] font-bold text-cyan-700/80 mt-0.5">تسجيل مصروف جديد بالدينار (DA)</p>
                </div>
              </div>
              <ChevronLeft size={20} className="text-cyan-300 opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
            </button>

            <button 
              onClick={() => { setOffice('turkey'); setCurrency(Currency.TRY); setIsModalOpen(true); }}
              className="bg-amber-50 border border-amber-100 hover:bg-amber-100/50 hover:border-amber-200 transition-all rounded-[2rem] p-6 shadow-sm flex items-center justify-between group active:scale-[0.98]"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-amber-600 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-200 shrink-0 group-hover:scale-110 transition-transform">
                  <Plus size={24} className="text-white" />
                </div>
                <div className="text-right">
                  <h3 className="text-base font-black text-amber-950">إضافة مصروف تركيا</h3>
                  <p className="text-[11px] font-bold text-amber-700/80 mt-0.5">خصم التكلفة تلقائياً من أرصدة الصندوق</p>
                </div>
              </div>
              <ChevronLeft size={20} className="text-amber-300 opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
            </button>
          </div>

          {/* Expenses Log & History Panel */}
          <div className="bg-white border border-neutral-150 rounded-[2rem] p-6 shadow-sm space-y-6 flex flex-col justify-between">
            <div className="space-y-4">
              {/* Table Toolbar & Filters */}
              <div className="flex flex-col sm:flex-row items-center gap-3 justify-between">
                {/* Search Bar */}
                <div className="relative w-full sm:max-w-xs">
                  <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="ابحث عن بيان المصروف أو القيمة..."
                    className="w-full h-10 bg-neutral-50 border border-neutral-150 rounded-xl pr-10 pl-4 text-xs font-bold text-neutral-800 placeholder-neutral-300 focus:outline-none focus:border-rose-500 transition-all text-right"
                  />
                </div>

                {/* Filter Controls */}
                <div className="flex flex-wrap gap-2 w-full sm:w-auto justify-end">
                  {/* Office Filter */}
                  <div className="flex bg-neutral-100 p-0.5 rounded-lg text-[10px] font-bold">
                    <button
                      onClick={() => setOfficeFilter('all')}
                      className={`px-3 py-1.5 rounded-md transition-all ${officeFilter === 'all' ? 'bg-white text-neutral-800 shadow-sm' : 'text-neutral-400 hover:text-neutral-600'}`}
                    >
                      الكل
                    </button>
                    <button
                      onClick={() => setOfficeFilter('turkey')}
                      className={`px-3 py-1.5 rounded-md transition-all ${officeFilter === 'turkey' ? 'bg-rose-500 text-white shadow-sm' : 'text-neutral-400 hover:text-neutral-600'}`}
                    >
                      تركيا
                    </button>
                    <button
                      onClick={() => setOfficeFilter('algeria')}
                      className={`px-3 py-1.5 rounded-md transition-all ${officeFilter === 'algeria' ? 'bg-rose-500 text-white shadow-sm' : 'text-neutral-400 hover:text-neutral-600'}`}
                    >
                      الجزائر
                    </button>
                  </div>

                  {/* Currency Filter */}
                  <select
                    value={currencyFilter}
                    onChange={(e) => setCurrencyFilter(e.target.value as any)}
                    className="h-8 bg-neutral-100 border-none rounded-lg text-[10px] font-bold text-neutral-600 px-2 focus:outline-none"
                  >
                    <option value="all">كل العملات</option>
                    <option value={Currency.DA}>DA</option>
                    <option value={Currency.EUR}>EUR</option>
                    <option value={Currency.USD}>USD</option>
                    <option value={Currency.TRY}>TRY</option>
                  </select>
                </div>
              </div>

              {/* Data Table */}
              <div className="border border-neutral-150 rounded-2xl overflow-hidden bg-white shadow-sm">
                <table className="w-full text-right border-collapse text-xs table-fixed">
                  <thead>
                    <tr className="bg-neutral-50 border-b border-neutral-150 text-neutral-400 font-bold text-[10px] uppercase tracking-wider">
                      <th className="px-4 py-3 w-[15%]">التاريخ</th>
                      <th className="px-4 py-3 w-[45%]">البيان / الوصف</th>
                      <th className="px-4 py-3 w-[15%] text-center">المكتب</th>
                      <th className="px-4 py-3 w-[15%] text-left">المبلغ</th>
                      <th className="px-4 py-3 w-[10%] text-center">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    <AnimatePresence mode="popLayout">
                      {filteredExpenses.length > 0 ? (
                        filteredExpenses.map((exp) => (
                          <motion.tr 
                            key={exp.id} 
                            layout
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0, x: -20 }}
                            className="hover:bg-neutral-50/50 transition-colors"
                          >
                            <td className="px-4 py-3 font-mono text-neutral-500 whitespace-nowrap">
                              {new Date(exp.date).toLocaleDateString('ar-DZ', { day: '2-digit', month: '2-digit' })}
                            </td>
                            <td className="px-4 py-3 font-bold text-neutral-800 break-words">
                              {exp.description}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black ${exp.office === 'turkey' ? 'bg-amber-50 text-amber-700 border border-amber-100' : 'bg-cyan-50 text-cyan-700 border border-cyan-100'}`}>
                                <Building size={10} />
                                {exp.office === 'turkey' ? 'تركيا' : 'الجزائر'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-left font-mono font-black text-neutral-900">
                              {exp.amount.toLocaleString('en-US')} {exp.currency}
                              {exp.currency !== Currency.DA && (
                                <span className="block text-[9px] text-neutral-400 font-bold">
                                  {exp.costDA ? `تكلفة: ${formatDA(exp.costDA)}` : `≈ ${formatDA(exp.amount * getExchangeRateInDA(exp.currency))}`}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <button
                                onClick={() => onDeleteExpense(exp.id)}
                                className="w-8 h-8 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg flex items-center justify-center transition-all mx-auto active:scale-95"
                                title="حذف المصروف"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </motion.tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="text-center py-8 text-neutral-400 italic">
                            لا توجد مصاريف مطابقة لخيارات البحث أو التصفية الحالية.
                          </td>
                        </tr>
                      )}
                    </AnimatePresence>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer Pagination / Stats */}
            <div className="flex flex-col sm:flex-row items-center justify-between text-[11px] font-bold text-neutral-400 pt-4 border-t border-neutral-100 gap-2">
              <span>يتم عرض {filteredExpenses.length} من أصل {expenses.length} مصاريف مسجلة</span>
              <span>تقويم العملات الأجنبية: يورو = 220 دج | دولار = 210 دج | ليرة = 6.3 دج</span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-sm"
            dir="rtl"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-neutral-100"
            >
              <div className="flex items-center justify-between p-5 border-b border-neutral-100 bg-neutral-50/50">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-md ${office === 'turkey' ? 'bg-amber-600 shadow-amber-200' : 'bg-cyan-600 shadow-cyan-200'}`}>
                    <Receipt size={20} className="text-white" />
                  </div>
                  <div>
                    <h2 className={`text-base font-black tracking-tight ${office === 'turkey' ? 'text-amber-950' : 'text-cyan-950'}`}>
                      {office === 'turkey' ? 'إضافة مصروف تركيا' : 'إضافة مصروف الجزائر'}
                    </h2>
                    <p className="text-[10px] font-bold text-neutral-400 mt-0.5">
                      {office === 'turkey' ? 'يتم خصم التكلفة تلقائياً من أرصدة صندوق تركيا المتوفرة.' : 'تسجيل مصروف محلي بالدينار.'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-8 h-8 flex items-center justify-center bg-white rounded-xl text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-all border border-neutral-150"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6">
                {errorMessage && (
                  <div className="mb-4 bg-red-50 text-red-600 text-xs p-3 rounded-xl flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span className="font-bold">{errorMessage}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Description */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-neutral-500">بيان / وصف المصروف</label>
                    <input 
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="مثال: كراء المستودع، مصاريف نقل..."
                      className="w-full h-11 bg-neutral-50 border border-neutral-150 rounded-xl px-4 text-xs font-bold text-neutral-800 placeholder-neutral-300 focus:outline-none focus:border-rose-500 transition-all text-right"
                      autoFocus
                    />
                  </div>

                  {/* Amount and Currency */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-neutral-500">المبلغ</label>
                      <input 
                        type="number"
                        step="any"
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value)}
                        placeholder="0.00"
                        className="w-full h-11 bg-neutral-50 border border-neutral-150 rounded-xl px-4 text-xs font-mono font-bold text-neutral-800 placeholder-neutral-300 focus:outline-none focus:border-rose-500 transition-all text-left"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-neutral-500">العملة</label>
                      {office === 'algeria' ? (
                        <div className="w-full h-11 bg-neutral-100 border border-neutral-200 rounded-xl px-4 text-xs font-bold text-neutral-500 flex items-center">
                          DA (دينار جزائري)
                        </div>
                      ) : (
                        <select
                          value={currency}
                          onChange={(e) => setCurrency(e.target.value as Currency)}
                          className="w-full h-11 bg-neutral-50 border border-neutral-150 rounded-xl px-3 text-xs font-bold text-neutral-800 focus:outline-none focus:border-amber-500 transition-all"
                        >
                          <option value={Currency.TRY}>TRY (ليرة تركية)</option>
                          <option value={Currency.USD}>USD (دولار)</option>
                          <option value={Currency.EUR}>EUR (يورو)</option>
                        </select>
                      )}
                    </div>
                  </div>

                  {office === 'turkey' && (
                    <div className="bg-amber-50/50 border border-amber-100 rounded-xl p-3 flex flex-col gap-2 mt-4">
                      <div className="flex items-start gap-2">
                        <TrendingDown size={14} className="text-amber-600 shrink-0 mt-0.5" />
                        <p className="text-[10px] text-amber-800 leading-tight">
                          سيتم خصم المبلغ من صندوق تركيا وحساب التكلفة بالدينار بطريقة <strong>(FIFO)</strong> ليتم إنقاصها من صندوق الجزائر (الفوائد).
                        </p>
                      </div>
                      {currency !== Currency.DA && parseFloat(amountInput) > 0 && (
                        <div className="mt-1 p-2 bg-white rounded-lg border border-amber-100 flex items-center justify-between">
                          <span className="text-[10px] font-bold text-neutral-500">التكلفة بالدينار:</span>
                          <span className="text-xs font-black text-rose-600" dir="ltr">
                            {formatDA(calculateFifoCostDA(parseFloat(amountInput), currency))}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    className={`w-full h-11 mt-6 text-white font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-all ${office === 'turkey' ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-200' : 'bg-cyan-600 hover:bg-cyan-700 shadow-cyan-200'}`}
                  >
                    <Plus size={16} />
                    تأكيد وإضافة المصروف
                  </button>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
