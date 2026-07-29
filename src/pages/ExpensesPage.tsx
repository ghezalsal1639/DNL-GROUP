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
  Wallet,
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
  algeriaBalance: number;
  treasuryBalances?: Record<string, { total: number; confirmed: number; expected: number }>;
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
  treasuryTransactions,
  treasuryBalances
}: ExpensesPageProps) {
  
  // Form State
  const [description, setDescription] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [currency, setCurrency] = useState<Currency>(Currency.EUR);
  const [office, setOffice] = useState<'turkey' | 'algeria'>('turkey');
  const [errorMessage, setErrorMessage] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // --- NEW: Calculate Algeria Treasury Balance ---
  const algeriaBalance = useMemo(() => {
    return (treasuryTransactions || [])
      .filter(t => t.office === 'algeria')
      .reduce((acc, t) => {
        const amt = t.amount || 0;
        return t.type === 'income' ? acc + amt : acc - amt;
      }, 0);
  }, [treasuryTransactions]);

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

        if (event.category === 'turkey-expense' && event.currency !== Currency.TRY) {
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

    // --- Validation 1: Turkey Balance ---
    if (office === 'turkey' && currency !== Currency.DA && treasuryBalances) {
      const available = treasuryBalances[currency]?.total || 0;
      if (parsedAmount > available + 0.001) {
        setErrorMessage(`رصيد صندوق ${currency} في تركيا غير كافٍ. المتوفر: ${available.toLocaleString()} ${currency}`);
        return;
      }
    }

    // --- Validation 2: Algeria Balance ---
    if (office === 'algeria') {
      if (parsedAmount > algeriaBalance + 0.001) {
        setErrorMessage(`رصيد صندوق الجزائر غير كافٍ. المتوفر: ${algeriaBalance.toLocaleString()} دج`);
        return;
      }
    }

    const costDA = office === 'turkey' && currency !== Currency.DA && currency !== Currency.TRY ? calculateFifoCostDA(parsedAmount, currency) : undefined;

    onAddExpense(description.trim(), parsedAmount, currency, office, costDA);
    
    // Reset Form
    setDescription('');
    setAmountInput('');
    setErrorMessage('');
    setIsModalOpen(false);
  };

  const formatDA = (val: number, includeSymbol = true) => {
    const isNegative = val < 0;
    const formatted = Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    const numberPart = `${isNegative ? '-' : ''}${formatted}`;
    return includeSymbol ? `دج ${numberPart}` : numberPart;
  };

  const getCurrencyColor = (curr: Currency) => {
    if (curr === Currency.EUR) return 'text-blue-600';
    if (curr === Currency.USD) return 'text-emerald-600';
    if (curr === Currency.TRY) return 'text-[#e77ab4]'; // Pinkish color for 200 TRY bill
    return 'text-neutral-900';
  };

  const isExceeding = useMemo(() => {
    const val = parseFloat(amountInput) || 0;
    if (office === 'turkey' && currency !== Currency.DA && treasuryBalances) {
      const available = treasuryBalances[currency]?.total || 0;
      return val > available + 0.01;
    }
    if (office === 'algeria') {
      return val > algeriaBalance + 0.01;
    }
    return false;
  }, [amountInput, office, currency, treasuryBalances, algeriaBalance]);

  const modalTheme = useMemo(() => {
    if (office === 'algeria') {
      return {
        bg: 'bg-cyan-50/50',
        text: 'text-cyan-700',
        border: 'border-cyan-200',
        iconBg: 'bg-cyan-100',
        accent: 'cyan',
        button: 'from-cyan-600 to-cyan-800 shadow-cyan-900/20'
      };
    }
    if (currency === Currency.EUR) {
      return {
        bg: 'bg-blue-50/50',
        text: 'text-blue-700',
        border: 'border-blue-200',
        iconBg: 'bg-blue-100',
        accent: 'blue',
        button: 'from-blue-600 to-blue-800 shadow-blue-900/20'
      };
    }
    if (currency === Currency.USD) {
      return {
        bg: 'bg-emerald-50/50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        iconBg: 'bg-emerald-100',
        accent: 'emerald',
        button: 'from-emerald-600 to-emerald-800 shadow-emerald-900/20'
      };
    }
    if (currency === Currency.TRY) {
      return {
        bg: 'bg-[#fdf2f8]/50',
        text: 'text-[#e77ab4]',
        border: 'border-[#fbcfe8]',
        iconBg: 'bg-[#fce7f3]',
        accent: 'pink',
        button: 'from-[#e77ab4] to-[#c25a8f] shadow-pink-900/20'
      };
    }
    return {
      bg: 'bg-neutral-50/50',
      text: 'text-neutral-700',
      border: 'border-neutral-200',
      iconBg: 'bg-neutral-100',
      accent: 'neutral',
      button: 'from-neutral-700 to-neutral-900 shadow-neutral-900/20'
    };
  }, [office, currency]);

  const CrystalButton = ({ onClick, children, className, variant = 'neutral' }: any) => {
    const variants = {
      neutral: "from-neutral-800 to-neutral-950 border-neutral-700 shadow-neutral-900/40",
      cyan: "from-cyan-500 to-cyan-700 border-cyan-400 shadow-cyan-600/40",
      amber: "from-amber-400 to-amber-600 border-amber-300 shadow-amber-500/40",
      blue: "from-blue-500 to-blue-700 border-blue-400 shadow-blue-600/40",
      emerald: "from-emerald-500 to-emerald-700 border-emerald-400 shadow-emerald-600/40",
      pink: "from-[#f472b6] to-[#db2777] border-[#f9a8d4] shadow-[#f472b6]/40"
    };
    const activeColor = variants[variant as keyof typeof variants] || variants.neutral;

    return (
      <button 
        onClick={onClick} 
        className={`relative px-10 py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-white bg-gradient-to-br ${activeColor} border-t border-l shadow-lg hover:shadow-xl hover:translate-y-[-1px] transition-all active:scale-95 group overflow-hidden ${className}`}
      >
        <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        <div className="absolute top-0 left-0 right-0 h-[1px] bg-white/30" />
        <div className="relative flex items-center justify-center gap-2">
          {children}
        </div>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-white" dir="rtl">
      {/* Header Area */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-neutral-100 px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="w-10 h-10 flex items-center justify-center bg-neutral-50 hover:bg-neutral-100 text-neutral-600 rounded-full transition-colors shrink-0"
          >
            <ChevronLeft size={20} className="rotate-180" />
          </button>
          <div>
            <h1 className="text-xl font-black text-neutral-900 tracking-tight">مصاريف النشاط التجاري</h1>
            <p className="text-[11px] font-bold text-neutral-400 mt-0.5">تسجيل ومتابعة كافة المصاريف والأرباح الصافية</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <CrystalButton 
            onClick={() => { setOffice('algeria'); setCurrency(Currency.DA); setIsModalOpen(true); }}
            variant="cyan"
          >
            <Plus size={14} />
            <span>مصروف الجزائر</span>
          </CrystalButton>
          <CrystalButton 
            onClick={() => { setOffice('turkey'); setCurrency(Currency.EUR); setIsModalOpen(true); }}
            variant="amber"
          >
            <Plus size={14} />
            <span>مصروف تركيا</span>
          </CrystalButton>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        
        {/* Unified Business Overview Card */}
        <section>
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-neutral-900 rounded-[2rem] p-5 shadow-2xl shadow-neutral-900/40 relative overflow-hidden group border border-neutral-800"
          >
            {/* Background Accent */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full -mr-32 -mt-32 blur-3xl group-hover:scale-110 transition-transform duration-1000" />
            
            <div className="relative z-10 flex flex-col gap-4">
              {/* Top Section: Net Profit */}
              <div className="flex flex-col items-center justify-center text-center pb-4 border-b border-white/5">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[9px] font-black text-neutral-400 uppercase tracking-[0.2em]">الربح الصافي النهائي</span>
                </div>
                <h3 className="text-3xl font-black text-white tracking-tighter" dir="ltr">
                  {formatDA(netProfitDA, false)}
                </h3>
              </div>

              {/* Bottom Section: Side-by-side Profits and Expenses */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col items-center justify-center text-center border-l border-white/5">
                  <span className="text-[8px] font-bold text-neutral-500 uppercase tracking-widest mb-1">إجمالي الفوائد</span>
                  <div className="flex items-center gap-2">
                    <TrendingUp size={12} className="text-emerald-400" />
                    <span className="text-base font-black text-white" dir="ltr">{formatDA(totalProfitsDA, false)}</span>
                  </div>
                </div>
                <div className="flex flex-col items-center justify-center text-center">
                  <span className="text-[8px] font-bold text-neutral-500 uppercase tracking-widest mb-1">إجمالي المصاريف</span>
                  <div className="flex items-center gap-2">
                    <TrendingDown size={12} className="text-rose-400" />
                    <span className="text-base font-black text-rose-400" dir="ltr">{formatDA(totalExpensesDA, false)}</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Filters and List */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input 
                type="text" 
                placeholder="ابحث عن مصروف..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-4 pr-10 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-medium focus:outline-none focus:border-neutral-400 transition-colors"
              />
            </div>
            <div className="flex items-center gap-1.5 bg-neutral-50 p-1 rounded-xl border border-neutral-200 w-full sm:w-auto overflow-x-auto">
              <button
                onClick={() => setOfficeFilter('all')}
                className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${officeFilter === 'all' ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500 hover:text-neutral-700'}`}
              >
                الكل
              </button>
              <button
                onClick={() => setOfficeFilter('algeria')}
                className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${officeFilter === 'algeria' ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500 hover:text-neutral-700'}`}
              >
                الجزائر
              </button>
              <button
                onClick={() => setOfficeFilter('turkey')}
                className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${officeFilter === 'turkey' ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500 hover:text-neutral-700'}`}
              >
                تركيا
              </button>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-neutral-50/50 border-b border-neutral-200">
                    <th className="px-5 py-4 text-[10px] font-black text-neutral-400 uppercase tracking-widest w-20 text-center">المكتب</th>
                    <th className="px-5 py-4 text-[10px] font-black text-neutral-400 uppercase tracking-widest w-28">التاريخ</th>
                    <th className="px-5 py-4 text-[10px] font-black text-neutral-400 uppercase tracking-widest">الوصف</th>
                    <th className="px-5 py-4 text-[10px] font-black text-neutral-400 uppercase tracking-widest w-32 text-left">المبلغ</th>
                    <th className="px-5 py-4 text-[10px] font-black text-neutral-400 uppercase tracking-widest w-32 text-left">سعر الصرف</th>
                    <th className="px-5 py-4 text-[10px] font-black text-neutral-400 uppercase tracking-widest w-40 text-left">التكلفة (DA)</th>
                    <th className="px-5 py-4 w-16"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  <AnimatePresence mode="popLayout">
                    {filteredExpenses.length > 0 ? (
                      filteredExpenses.map((exp, idx) => (
                        <motion.tr 
                          key={exp.id} 
                          layout
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className={`transition-colors group ${idx % 2 === 0 ? 'bg-white' : 'bg-neutral-50/50'} hover:bg-neutral-100`}
                        >
                          <td className="px-5 py-4 text-center border-b border-neutral-50">
                            <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${exp.office === 'turkey' ? 'bg-amber-50 text-amber-600' : 'bg-cyan-50 text-cyan-600'}`} title={exp.office === 'turkey' ? 'تركيا' : 'الجزائر'}>
                              <Building size={14} />
                            </span>
                          </td>
                          <td className="px-5 py-4 font-mono text-xs text-neutral-500 border-b border-neutral-50">
                            {new Date(exp.date).toLocaleDateString('en-GB')}
                          </td>
                          <td className="px-5 py-4 font-bold text-sm text-neutral-800 max-w-[150px] truncate border-b border-neutral-50">
                            {exp.description}
                          </td>
                          <td className="px-5 py-4 text-left border-b border-neutral-50">
                            <div className={`font-mono font-black text-sm ${getCurrencyColor(exp.currency)}`} dir="ltr">
                              {exp.amount.toLocaleString('en-US')} {exp.currency}
                            </div>
                          </td>
                          <td className="px-5 py-4 text-left border-b border-neutral-50">
                            {exp.currency !== Currency.DA && exp.costDA ? (
                              <div className="font-mono font-bold text-xs text-neutral-500" dir="ltr">
                                {Math.round((exp.costDA / exp.amount) * 100)}
                              </div>
                            ) : (
                              <span className="text-neutral-300">-</span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-left border-b border-neutral-50">
                            <div className="font-mono font-black text-sm text-neutral-900" dir="ltr">
                              {exp.currency === Currency.DA ? formatDA(exp.amount, false) : (exp.costDA ? formatDA(exp.costDA, false) : (exp.currency === Currency.TRY ? '-' : formatDA(exp.amount * getExchangeRateInDA(exp.currency), false)))}
                            </div>
                          </td>
                          <td className="px-5 py-4 text-center border-b border-neutral-50">
                            <button
                              onClick={() => onDeleteExpense(exp.id)}
                              className="w-8 h-8 rounded-full text-neutral-300 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-all mx-auto sm:opacity-0 group-hover:opacity-100"
                              title="حذف"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </motion.tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="text-center py-12">
                          <Receipt size={32} className="mx-auto text-neutral-200 mb-3" />
                          <p className="text-sm font-bold text-neutral-400">لا توجد مصاريف مطابقة.</p>
                        </td>
                      </tr>
                    )}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
              onClick={() => setIsModalOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className={`relative bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden border-4 ${modalTheme.border} transition-colors duration-500`}
              dir="rtl"
            >
              <div className={`px-6 py-5 border-b ${modalTheme.border} flex items-center justify-between ${modalTheme.bg} transition-colors duration-500`}>
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner ${modalTheme.iconBg} ${modalTheme.text} transition-colors duration-500`}>
                    <Receipt size={20} />
                  </div>
                  <div>
                    <h2 className={`text-lg font-black tracking-tight ${modalTheme.text} transition-colors duration-500`}>
                      {office === 'turkey' ? 'إضافة مصروف تركيا' : 'إضافة مصروف الجزائر'}
                    </h2>
                    <p className="text-[10px] font-bold text-neutral-400">يرجى تعبئة كافة الحقول المطلوبة</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-10 h-10 flex items-center justify-center bg-white/50 backdrop-blur-sm rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-white transition-all shadow-sm border border-neutral-100"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6">
                {/* Balance Display */}
                <div className={`mb-6 p-5 rounded-3xl flex items-center justify-between border-2 ${modalTheme.border} ${modalTheme.bg} shadow-sm transition-all duration-500`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${modalTheme.iconBg}`}>
                      <Wallet size={16} className={modalTheme.text} />
                    </div>
                    <span className={`text-[10px] font-black uppercase tracking-widest ${modalTheme.text}`}>المتوفر حالياً</span>
                  </div>
                  <div className={`font-mono font-black text-xl ${modalTheme.text}`} dir="ltr">
                    {office === 'turkey' 
                      ? `${(treasuryBalances?.[currency]?.total || 0).toLocaleString()} ${currency}`
                      : `${algeriaBalance.toLocaleString()} DA`
                    }
                  </div>
                </div>

                {errorMessage && (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="mb-6 p-4 bg-rose-50 text-rose-600 text-xs font-bold rounded-2xl flex items-center gap-3 border border-rose-100 shadow-sm"
                  >
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{errorMessage}</span>
                  </motion.div>
                )}
                
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <label className={`text-[10px] font-black uppercase tracking-widest px-1 ${modalTheme.text} opacity-60`}>وصف المصروف</label>
                    <input 
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="مثال: كراء المستودع، مصاريف نقل..."
                      className={`w-full px-5 py-4 bg-neutral-50/50 border-2 border-neutral-100 rounded-2xl text-sm font-bold focus:outline-none focus:border-${modalTheme.accent}-300 focus:bg-white transition-all`}
                      autoFocus
                    />
                  </div>

                  <div className={office === 'turkey' ? 'grid grid-cols-2 gap-4' : 'w-full'}>
                    <div className="space-y-2">
                      <label className={`text-[10px] font-black uppercase tracking-widest px-1 ${modalTheme.text} opacity-60`}>المبلغ</label>
                      <div className="relative">
                        <input 
                          type="text"
                          value={amountInput.includes('.') ? amountInput : (amountInput ? parseFloat(amountInput).toLocaleString('en-US') : '')}
                          onChange={(e) => {
                            const val = e.target.value.replace(/,/g, '');
                            if (/^\d*\.?\d{0,3}$/.test(val)) setAmountInput(val);
                          }}
                          placeholder="0.000"
                          className={`w-full px-5 py-4 bg-neutral-50/50 border-2 rounded-2xl text-sm font-mono font-black focus:outline-none transition-all ${
                            isExceeding 
                              ? 'border-rose-300 bg-rose-50 text-rose-700 animate-shake' 
                              : (office === 'turkey' && (treasuryBalances?.[currency]?.total || 0) <= 0) || (office === 'algeria' && algeriaBalance <= 0)
                                ? 'border-amber-200 bg-amber-50 text-amber-700'
                                : `border-neutral-100 focus:border-${modalTheme.accent}-300 focus:bg-white`
                          }`}
                          dir="ltr"
                        />
                        {isExceeding && (
                          <div className="absolute -bottom-5 right-0 text-[9px] font-black text-rose-500 animate-pulse uppercase">تجاوز الرصيد!</div>
                        )}
                        {((office === 'turkey' && (treasuryBalances?.[currency]?.total || 0) <= 0) || (office === 'algeria' && algeriaBalance <= 0)) && !isExceeding && (
                          <div className="absolute -bottom-5 right-0 text-[9px] font-black text-amber-600 uppercase">الرصيد فارغ!</div>
                        )}
                      </div>
                    </div>
                    {office === 'turkey' && (
                      <div className="space-y-2">
                        <label className={`text-[10px] font-black uppercase tracking-widest px-1 ${modalTheme.text} opacity-60`}>العملة</label>
                        <select
                          value={currency}
                          onChange={(e) => setCurrency(e.target.value as Currency)}
                          className={`w-full px-5 py-4 bg-neutral-50/50 border-2 border-neutral-100 rounded-2xl text-sm font-black focus:outline-none focus:border-${modalTheme.accent}-300 focus:bg-white transition-all appearance-none cursor-pointer`}
                        >
                          <option value={Currency.TRY}>TRY (ليرة تركية)</option>
                          <option value={Currency.USD}>USD (دولار)</option>
                          <option value={Currency.EUR}>EUR (يورو)</option>
                        </select>
                      </div>
                    )}
                  </div>

                  <CrystalButton 
                    type="submit"
                    disabled={isExceeding}
                    variant={isExceeding ? 'neutral' : modalTheme.accent}
                    className="w-full py-4 rounded-2xl text-[11px] mt-4"
                  >
                    <Plus size={18} />
                    <span>تأكيد الإضافة الآن</span>
                  </CrystalButton>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
