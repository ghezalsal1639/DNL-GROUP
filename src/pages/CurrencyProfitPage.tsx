import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { 
  TrendingUp, 
  ArrowLeft, 
  ArrowRightLeft, 
  Coins,
  History,
  Info
} from 'lucide-react';
import { Currency, TreasuryTransaction, Transfer, PassagerExchange, Good, Passager, TreasuryCategory } from '../types';

interface CurrencyProfitPageProps {
  onBack: () => void;
  transactions: TreasuryTransaction[];
  transfers: Transfer[];
  exchanges: PassagerExchange[];
  goods: Good[];
  passagers?: Passager[];
}

export default function CurrencyProfitPage({ onBack, transactions, transfers, exchanges, goods, passagers }: CurrencyProfitPageProps) {
  
  const getPassagerName = (id: string): string => {
    const p = (passagers || []).find(x => x.id === id);
    return p ? p.fullName : id || 'غير معروف';
  };


  const getDisplayRate = (rate: number | null | undefined, currency: Currency) => {
    if (rate === null || rate === undefined) return null;
    if (currency === Currency.TRY) return Math.round(rate * 100);
    return Math.round(rate * 10);
  };

  const toCentimes = (da: number): string => {
    if (!da) return '0.000';
    return (da || 0).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: true });
  };

  const formatDate24h = (timestamp: number) => {
    const d = new Date(timestamp);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return {
      dateStr: `${yyyy}-${mm}-${dd}`,
      timeStr: `${hh}:${min}`
    };
  };

  const normalizeToStandardRaw = (rate: number | undefined | null, currency: Currency): number | null => {
    return rate;
  };

  const getCustomerRateInfoAt = (customerCode: string, currency: Currency, timestamp: number): { rate: number, isConfirmed: boolean } | null => {
    // 1. Find all transfers for this customer and currency
    const customerTransfers = [...transfers]
      .filter(t => t.customerCode === customerCode && t.currency === currency)
      .sort((a, b) => b.createdAt - a.createdAt); // newest first

    if (customerTransfers.length > 0) {
      // Find the most relevant transfer (closest before or equal to timestamp, or the first one overall)
      const relevantTransfer = customerTransfers.filter(t => t.createdAt <= timestamp)[0] || customerTransfers[0];
      if (relevantTransfer) {
        if (!relevantTransfer.exchangeRate || relevantTransfer.exchangeRate <= 0) {
          // This transfer is unpriced! Don't use fallback rate
          return null;
        }
        return { rate: relevantTransfer.exchangeRate, isConfirmed: (relevantTransfer.receivedDA || 0) >= (relevantTransfer.requiredDA || 0) };
      }
    }
    
    // 2. Check treasury transactions of category "حوالة زبون"
    const relevantTxs = transactions
      .filter(t => t.customerCode === customerCode && t.currency === currency && t.category === 'حوالة زبون')
      .sort((a, b) => b.createdAt - a.createdAt);

    if (relevantTxs.length > 0) {
      const relevantTx = relevantTxs.filter(t => t.createdAt <= timestamp)[0] || relevantTxs[0];
      if (relevantTx) {
        if (!relevantTx.exchangeRate || relevantTx.exchangeRate <= 0) {
          return null;
        }
        return { rate: relevantTx.exchangeRate, isConfirmed: true };
      }
    }

    // No transfer or transaction found for this customer. It's unpriced!
    return null;
  };

  const getCustomerRateInfoForGood = (good: Good): { rate: number, isConfirmed: boolean } | null => {
    const targetCurrency = good.deductionCurrency || (good.paidAmounts?.[0]?.currency as Currency) || Currency.EUR;
    return getCustomerRateInfoAt(good.customerCode, targetCurrency, good.createdAt);
  };

  const currencyProfits = useMemo(() => {
    const rawEvents: any[] = [];

    // A. Passager Buys (Inflow)
    (exchanges || []).filter(ex => ex.type === 'buy' || !ex.type).forEach(ex => {
      const standardRate = normalizeToStandardRaw(ex.exchangeRate, ex.currency);
      rawEvents.push({
        id: `passager-buy-${ex.id}`,
        date: ex.createdAt,
        type: 'inflow',
        category: 'passager-buy',
        currency: ex.currency,
        amount: ex.amount,
        rate: standardRate,
        details: `شراء عملة ${ex.currency} من المسافر ${getPassagerName(ex.passagerId)}`,
        payload: { passagerId: ex.passagerId }
      });
    });

    // B. Treasury Incomes (Inflow)
    (transactions || []).filter(t => 
      t.currency !== Currency.DA && 
      t.type === 'income' && 
      t.exchangeRate &&
      (!t.office || t.office === 'turkey')
    ).forEach(t => {
      const standardRate = normalizeToStandardRaw(t.exchangeRate || 0, t.currency);
      rawEvents.push({
        id: `manual-income-${t.id}`,
        date: t.createdAt,
        type: 'inflow',
        category: 'treasury-income',
        currency: t.currency,
        amount: t.amount,
        rate: standardRate,
        details: t.note ? `إيداع عملة ${t.currency} - ${t.note}` : `إيداع عملة ${t.currency} في الصندوق`,
        payload: { note: t.note, customerCode: t.customerCode }
      });
    });

    // C. Goods Payments (Outflow)
    (goods || []).forEach(good => {
      const rateInfo = getCustomerRateInfoForGood(good);
      const rawCustomerRate = rateInfo ? rateInfo.rate : null;
      const isConfirmed = rateInfo ? rateInfo.isConfirmed : false;
      const billCurrency = (good.deductionCurrency || good.paidAmounts?.[0]?.currency || Currency.EUR) as Currency;
      const standardCustomerRate = normalizeToStandardRaw(rawCustomerRate, billCurrency);
      
      const payments = (good.partialPaidAmounts && good.partialPaidAmounts.length > 0) ? good.partialPaidAmounts : good.paidAmounts;
      
      (payments || []).forEach((p, idx) => {
        if (p.value > 0 && p.currency !== Currency.DA) {
          const isCross = p.currency !== billCurrency;
          rawEvents.push({
            id: isCross ? `good-pay-cross-${good.id}-${idx}` : `good-pay-${good.id}-${idx}`,
            date: good.createdAt,
            type: 'outflow',
            category: isCross ? 'good-pay-cross' : 'good-pay',
            currency: p.currency,
            amount: p.value,
            customerRate: standardCustomerRate,
            isConfirmed,
            payload: {
              good,
              billCurrency,
              storeRate: p.exchangeRate || 1,
              idx
            }
          });
        }
      });
    });

    // D. Goods Refunds (Inflow as store refund)
    (goods || []).forEach(good => {
      const rateInfo = getCustomerRateInfoForGood(good);
      const rawCustomerRate = rateInfo ? rateInfo.rate : null;
      const isConfirmed = rateInfo ? rateInfo.isConfirmed : false;
      const billCurrency = (good.deductionCurrency || good.paidAmounts?.[0]?.currency || Currency.EUR) as Currency;
      const standardCustomerRate = normalizeToStandardRaw(rawCustomerRate, billCurrency);
      
      if (good.returnAmounts) {
        good.returnAmounts.forEach((r, idx) => {
          if (r.value > 0 && r.currency !== Currency.DA) {
            rawEvents.push({
              id: `good-refund-${good.id}-${idx}`,
              date: good.createdAt,
              type: 'good-refund-inflow',
              category: 'good-refund',
              currency: r.currency,
              amount: r.value,
              customerRate: standardCustomerRate,
              payload: {
                good,
                billCurrency,
                refundRate: r.exchangeRate || 1,
                idx
              }
            });
          }
        });
      }
    });

    // E. Passager Sales (Outflow)
    (exchanges || []).filter(ex => ex.type === 'sell').forEach(ex => {
      const standardSaleRate = normalizeToStandardRaw(ex.exchangeRate, ex.currency);
      rawEvents.push({
        id: `passager-sell-${ex.id}`,
        date: ex.createdAt,
        type: 'outflow',
        category: 'passager-sell',
        currency: ex.currency,
        amount: ex.amount,
        customerRate: standardSaleRate,
        isConfirmed: (ex.paidDA || 0) >= (ex.totalDA || 0),
        payload: {
          ex
        }
      });
    });

    // F. Customer Balance Withdrawals (Outflow)
    (transactions || []).filter(tx => 
      tx.customerCode && 
      tx.type === 'expense' && 
      tx.currency !== Currency.DA &&
      !tx.relatedGoodId &&
      tx.category !== 'خصم رصيد (مشتريات)' &&
      tx.category !== TreasuryCategory.MerchantPayment &&
      tx.category !== 'رصيد حوالة'
    ).forEach(tx => {
      const rateInfo = tx.exchangeRate ? { rate: tx.exchangeRate, isConfirmed: true } : (tx.customerCode ? getCustomerRateInfoAt(tx.customerCode, tx.currency, tx.createdAt) : null);
      const rawCustomerRate = rateInfo ? rateInfo.rate : null;
      const isConfirmed = rateInfo ? rateInfo.isConfirmed : false;
      const standardCustomerRate = normalizeToStandardRaw(rawCustomerRate, tx.currency);
      
      rawEvents.push({
        id: `customer-deduct-${tx.id}`,
        date: tx.createdAt,
        type: 'outflow',
        category: 'customer-deduct',
        currency: tx.currency,
        amount: tx.amount,
        customerRate: standardCustomerRate,
        payload: { tx },
        isConfirmed
      });
    });

    // G. Direct Currency Sales (Outflow)
    (transactions || []).filter(tx => 
      tx.category === TreasuryCategory.CurrencyExchange && 
      tx.type === 'expense' && 
      tx.currency !== Currency.DA
    ).forEach(tx => {
      const matchingIncome = transactions.find(t => 
        t.type === 'income' && 
        t.category === TreasuryCategory.CurrencyExchange &&
        Math.abs(t.createdAt - tx.createdAt) < 5000 &&
        t.id !== tx.id
      );
      
      if (matchingIncome && matchingIncome.currency === Currency.DA) {
        const saleRateSingle = matchingIncome.amount / tx.amount;
        const standardSaleRate = saleRateSingle * 100;
        
        rawEvents.push({
          id: `direct-exchange-${tx.id}`,
          date: tx.createdAt,
          type: 'outflow',
          category: 'direct-exchange',
          currency: tx.currency,
          amount: tx.amount,
          customerRate: standardSaleRate,
          isConfirmed: true,
          payload: {
            tx,
            matchingIncome
          }
        });
      }
    });

    // H. Turkey Expenses (Outflow)
    (transactions || []).filter(tx => 
      (tx.category === 'مصاريف' || tx.category === 'مصروف تركيا') && 
      tx.currency !== Currency.DA &&
      tx.currency !== Currency.TRY &&
      tx.type === 'expense'
    ).forEach(tx => {
      rawEvents.push({
        id: `expense-${tx.id}`,
        date: tx.createdAt,
        type: 'outflow',
        category: 'turkey-expense',
        currency: tx.currency,
        amount: tx.amount,
        customerRate: null,
        payload: { tx },
        isConfirmed: true
      });
    });

    // Sort chronologically (oldest first) to accurately simulate inventory flow
    rawEvents.sort((a, b) => a.date - b.date);

    const fifoQueues: Record<string, Array<{ id: string, date: number, rate: number, remaining: number }>> = {
      [Currency.EUR]: [],
      [Currency.USD]: [],
      [Currency.TRY]: []
    };

    const unresolvedOutflows: Record<string, Array<{ profitObj: any, event: any, remainingUnresolved: number, consumedCostDA: { value: number } }>> = {
      [Currency.EUR]: [],
      [Currency.USD]: [],
      [Currency.TRY]: []
    };

    const getFallbackRate = (curr: Currency) => {
      return curr === Currency.EUR ? 24500 : curr === Currency.USD ? 22500 : curr === Currency.TRY ? 700 : 100;
    };

    const computeOutflowProfit = (event: any, consumedCostDA: number, standardCostRate: number) => {
      let profit = 0;
      let details = '';
      let typeLabel = '';
      let displayCustomerRate = event.customerRate;
      let pCode: string | undefined = undefined;
      let pPassName: string | undefined = undefined;
      let pStoreRate: number | undefined = undefined;
      const curr = event.currency;

      if (event.category === 'passager-sell') {
        const { ex } = event.payload;
        profit = ex.totalDA - consumedCostDA;
        details = `بيع عملة ${curr} للشخص ${getPassagerName(ex.passagerId)}`;
        typeLabel = 'بيع لشخص';
        pPassName = getPassagerName(ex.passagerId);
        pStoreRate = event.customerRate;
      } else if (event.category === 'good-pay') {
        const { good } = event.payload;
        if (event.customerRate !== null && event.customerRate !== undefined) {
          const customerValueDA = (event.amount * event.customerRate) / 100;
          profit = customerValueDA - consumedCostDA;
        } else {
          profit = 0;
        }
        details = `شراء بضاعة من ${good.storeName} للزبون (${good.customerCode})`;
        typeLabel = 'مشتريات محل';
        pCode = good.customerCode;
        pStoreRate = event.customerRate;
      } else if (event.category === 'good-pay-cross') {
        const { good, storeRate, billCurrency } = event.payload;
        if (event.customerRate !== null && event.customerRate !== undefined) {
          const valInBillCurr = event.amount / storeRate;
          const customerValueDA = (valInBillCurr * event.customerRate) / 100;
          profit = customerValueDA - consumedCostDA;
          displayCustomerRate = event.customerRate / storeRate;
        } else {
          profit = 0;
          displayCustomerRate = null;
        }
        details = `شراء بضاعة من ${good.storeName} للزبون (${good.customerCode}) - دفع ${curr} لفاتورة ${billCurrency}`;
        typeLabel = 'مشتريات محل (عملة مختلفة)';
        pCode = good.customerCode;
        pStoreRate = displayCustomerRate;
      } else if (event.category === 'customer-deduct') {
        const { tx } = event.payload;
        if (event.customerRate !== null && event.customerRate !== undefined) {
          profit = ((event.amount * event.customerRate) / 100) - consumedCostDA;
        } else {
          profit = 0;
        }
        details = `صرف عملة ${curr} من رصيد الزبون (${tx.customerCode})${tx.note ? ` - ${tx.note}` : ''}`;
        typeLabel = 'صرف من رصيد زبون';
        pCode = tx.customerCode;
        pStoreRate = event.customerRate;
      } else if (event.category === 'direct-exchange') {
        const { matchingIncome } = event.payload;
        profit = matchingIncome.amount - consumedCostDA;
        details = `تبديل عملة الصندوق من ${curr} إلى DA`;
        typeLabel = 'بيع عملة مباشر';
      } else if (event.category === 'turkey-expense') {
        const { tx } = event.payload;
        profit = 0;
        details = `مصروف تركيا: ${tx.note}`;
        typeLabel = 'مصروف تركيا';
        displayCustomerRate = standardCostRate;
      }

      return {
        profit,
        details,
        typeLabel,
        displayCustomerRate,
        pCode,
        pPassName,
        pStoreRate
      };
    };

    const profits: any[] = [];

    rawEvents.forEach(event => {
      const curr = event.currency;
      
      if (event.type === 'inflow') {
        let inflowAmount = event.amount;
        const inflowRate = event.rate;

        // 1. Satisfy any prior unresolved outflows
        const unresQueue = unresolvedOutflows[curr] || [];
        while (inflowAmount > 0 && unresQueue.length > 0) {
          const pending = unresQueue[0];
          const toTake = Math.min(inflowAmount, pending.remainingUnresolved);
          pending.consumedCostDA.value += (toTake * inflowRate) / 100;
          pending.remainingUnresolved -= toTake;
          inflowAmount -= toTake;

          // Re-compute profit and cost rate for pending outflow
          const ev = pending.event;
          const fallback = getFallbackRate(curr);
          const totalConsumedDA = pending.consumedCostDA.value + (pending.remainingUnresolved > 0 ? (pending.remainingUnresolved * fallback) / 100 : 0);
          const standardCostRate = ev.amount > 0 ? (totalConsumedDA * 100 / ev.amount) : 0;
          const res = computeOutflowProfit(ev, totalConsumedDA, standardCostRate);

          pending.profitObj.profit = res.profit;
          pending.profitObj.costRate = standardCostRate;

          if (pending.remainingUnresolved <= 0) {
            unresQueue.shift();
          }
        }

        // 2. Remaining inflow goes to inventory queue
        let lot: any = null;
        if (inflowAmount > 0) {
          lot = {
            id: event.id,
            date: event.date,
            rate: inflowRate,
            remaining: inflowAmount
          };
          fifoQueues[curr].push(lot);
        }
        
        profits.push({
          id: event.id,
          date: event.date,
          type: event.category === 'passager-buy' ? 'شراء من مسافر' : 'إيداع عملة',
          details: event.details,
          amount: event.amount,
          currency: curr,
          customerRate: event.rate,
          costRate: event.rate,
          profit: 0,
          customerCode: event.payload?.customerCode,
          passagerName: event.category === 'passager-buy' ? getPassagerName(event.payload?.passagerId) : undefined,
          storeRate: event.category === 'passager-buy' ? event.rate : undefined,
          lot
        });
        
      } else if (event.type === 'good-refund-inflow') {
        const queue = fifoQueues[curr] || [];
        const totalRemaining = queue.reduce((sum, lot) => sum + lot.remaining, 0);
        let standardCostRate = 0;
        
        if (totalRemaining > 0) {
          const totalDA = queue.reduce((sum, lot) => sum + (lot.remaining * lot.rate) / 100, 0);
          standardCostRate = (totalDA * 100) / totalRemaining;
        } else {
          standardCostRate = getFallbackRate(curr);
        }
        
        let inflowAmount = event.amount;

        // 1. Satisfy any prior unresolved outflows
        const unresQueue = unresolvedOutflows[curr] || [];
        while (inflowAmount > 0 && unresQueue.length > 0) {
          const pending = unresQueue[0];
          const toTake = Math.min(inflowAmount, pending.remainingUnresolved);
          pending.consumedCostDA.value += (toTake * standardCostRate) / 100;
          pending.remainingUnresolved -= toTake;
          inflowAmount -= toTake;

          const ev = pending.event;
          const fallback = getFallbackRate(curr);
          const totalConsumedDA = pending.consumedCostDA.value + (pending.remainingUnresolved > 0 ? (pending.remainingUnresolved * fallback) / 100 : 0);
          const costRateVal = ev.amount > 0 ? (totalConsumedDA * 100 / ev.amount) : 0;
          const res = computeOutflowProfit(ev, totalConsumedDA, costRateVal);

          pending.profitObj.profit = res.profit;
          pending.profitObj.costRate = costRateVal;

          if (pending.remainingUnresolved <= 0) {
            unresQueue.shift();
          }
        }

        let lot: any = null;
        if (inflowAmount > 0) {
          lot = {
            id: event.id,
            date: event.date,
            rate: standardCostRate,
            remaining: inflowAmount
          };
          fifoQueues[curr].push(lot);
        }
        
        const { good, refundRate } = event.payload;
        const valInBillCurr = event.amount / refundRate;
        let profit = 0;
        let finalCustomerRate: number | null = null;
        if (event.customerRate !== null && event.customerRate !== undefined) {
          const customerValueDA = (valInBillCurr * event.customerRate) / 100;
          const ourValueDA = (event.amount * standardCostRate) / 100;
          profit = ourValueDA - customerValueDA;
          finalCustomerRate = event.customerRate / refundRate;
        }
        
        profits.push({
          id: event.id,
          date: event.date,
          type: 'مسترجع محل',
          details: `مسترجع بضاعة من ${good.storeName} للزبون (${good.customerCode})`,
          amount: event.amount,
          currency: curr,
          customerRate: finalCustomerRate,
          costRate: standardCostRate,
          profit: profit,
          customerCode: good.customerCode,
          storeRate: event.customerRate,
          lot
        });
        
      } else if (event.type === 'outflow') {
        let remainingToConsume = event.amount;
        const consumedCostDAObj = { value: 0 };
        const queue = fifoQueues[curr] || [];
        
        while (remainingToConsume > 0 && queue.length > 0) {
          const lot = queue[0];
          const toTake = Math.min(remainingToConsume, lot.remaining);
          consumedCostDAObj.value += (toTake * lot.rate) / 100;
          lot.remaining -= toTake;
          remainingToConsume -= toTake;
          if (lot.remaining <= 0) {
            queue.shift();
          }
        }
        
        const fallbackRate = getFallbackRate(curr);
        const unresolvedAmt = remainingToConsume;
        if (unresolvedAmt > 0) {
          consumedCostDAObj.value += (unresolvedAmt * fallbackRate) / 100;
        }
        
        const standardCostRate = event.amount > 0 ? (consumedCostDAObj.value * 100 / event.amount) : 0;
        const res = computeOutflowProfit(event, consumedCostDAObj.value, standardCostRate);
        const isConfirmed = event.isConfirmed !== undefined ? event.isConfirmed : false;

        const profitObj = {
          id: event.id,
          date: event.date,
          type: res.typeLabel,
          details: res.details,
          amount: event.amount,
          currency: curr,
          customerRate: res.displayCustomerRate,
          costRate: standardCostRate,
          profit: res.profit,
          customerCode: res.pCode,
          passagerName: res.pPassName,
          storeRate: res.pStoreRate,
          isConfirmed: isConfirmed
        };

        if (unresolvedAmt > 0) {
          unresolvedOutflows[curr].push({
            profitObj,
            event,
            remainingUnresolved: unresolvedAmt,
            consumedCostDA: { value: consumedCostDAObj.value - (unresolvedAmt * fallbackRate) / 100 }
          });
        }

        profits.push(profitObj);
      }
    });

    // Sort back to descending order for display (newest first)
    return profits.sort((a, b) => b.date - a.date);
  }, [goods, transfers, exchanges, transactions, passagers]);

  const stats = useMemo(() => {
    return currencyProfits.reduce((acc, curr) => {
      acc.total += curr.profit;
      
      if (curr.isConfirmed) {
        acc.confirmed += curr.profit;
        if (!acc.confirmedByCurrency[curr.currency]) acc.confirmedByCurrency[curr.currency] = 0;
        acc.confirmedByCurrency[curr.currency] += curr.profit;
      } else {
        acc.expected += curr.profit;
        if (!acc.expectedByCurrency[curr.currency]) acc.expectedByCurrency[curr.currency] = 0;
        acc.expectedByCurrency[curr.currency] += curr.profit;
      }

      if (!acc.byCurrency[curr.currency]) acc.byCurrency[curr.currency] = 0;
      acc.byCurrency[curr.currency] += curr.profit;
      return acc;
    }, { 
      total: 0, 
      confirmed: 0,
      expected: 0,
      byCurrency: {} as Record<string, number>,
      confirmedByCurrency: {} as Record<string, number>,
      expectedByCurrency: {} as Record<string, number>
    });
  }, [currencyProfits]);

  const eurProfit = stats.byCurrency[Currency.EUR] || 0;
  const usdProfit = stats.byCurrency[Currency.USD] || 0;
  const tryProfit = stats.byCurrency[Currency.TRY] || 0;

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-10" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button 
              onClick={onBack}
              className="p-2 hover:bg-neutral-100 rounded-full transition-colors"
            >
              <ArrowLeft size={24} className="text-neutral-600" />
            </button>
            <div>
              <h1 className="text-2xl font-black text-neutral-900 flex items-center gap-2">
                <TrendingUp className="text-emerald-600" />
                أرباح العملة
              </h1>
              <p className="text-neutral-500 font-bold">متابعة الفوارق المالية وأرباح صرف العملات</p>
            </div>
          </div>
        </header>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-neutral-800 to-neutral-950 text-white rounded-3xl p-6 shadow-md flex flex-col justify-between border border-neutral-700/50">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-neutral-300">أرباح العملة الإجمالية</span>
              <TrendingUp size={20} className="text-emerald-400" />
            </div>
            <div>
              <h3 className="text-3xl font-black font-mono tracking-tight" dir="ltr">
                {stats.total < 0 ? '-' : ''}{toCentimes(Math.abs(stats.total))}
              </h3>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 pt-4 border-t border-neutral-700/50">
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">مؤكدة (تم استلامها)</p>
                <p className="text-sm font-black text-emerald-400 font-mono" dir="ltr">
                  {stats.confirmed < 0 ? '-' : ''}{toCentimes(Math.abs(stats.confirmed))}
                </p>
               </div>
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">متوقعة (قيد الانتظار)</p>
                <p className="text-sm font-black text-amber-400 font-mono" dir="ltr">
                  {stats.expected < 0 ? '-' : ''}{toCentimes(Math.abs(stats.expected))}
                </p>
               </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-sm border border-neutral-200 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-neutral-600">أرباح اليورو (EUR)</span>
              <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-black">€</div>
            </div>
            <div>
              <h3 className="text-2xl font-black text-neutral-900 font-mono tracking-tight" dir="ltr">
                {eurProfit < 0 ? '-' : ''}{toCentimes(Math.abs(eurProfit))}
              </h3>
            </div>
             <div className="mt-4 grid grid-cols-2 gap-4 pt-4 border-t border-neutral-100">
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">مؤكدة</p>
                <p className="text-xs font-black text-emerald-600 font-mono" dir="ltr">
                  {toCentimes(stats.confirmedByCurrency[Currency.EUR] || 0)}
                </p>
               </div>
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">متوقعة</p>
                <p className="text-xs font-black text-amber-600 font-mono" dir="ltr">
                  {toCentimes(stats.expectedByCurrency[Currency.EUR] || 0)}
                </p>
               </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-sm border border-neutral-200 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-neutral-600">أرباح الدولار (USD)</span>
              <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center font-black">$</div>
            </div>
            <div>
              <h3 className="text-2xl font-black text-neutral-900 font-mono tracking-tight" dir="ltr">
                {usdProfit < 0 ? '-' : ''}{toCentimes(Math.abs(usdProfit))}
              </h3>
            </div>
             <div className="mt-4 grid grid-cols-2 gap-4 pt-4 border-t border-neutral-100">
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">مؤكدة</p>
                <p className="text-xs font-black text-emerald-600 font-mono" dir="ltr">
                  {toCentimes(stats.confirmedByCurrency[Currency.USD] || 0)}
                </p>
               </div>
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">متوقعة</p>
                <p className="text-xs font-black text-amber-600 font-mono" dir="ltr">
                  {toCentimes(stats.expectedByCurrency[Currency.USD] || 0)}
                </p>
               </div>
            </div>
          </div>
        </div>

        {/* Detailed Table */}
        <div className="bg-white rounded-3xl border border-neutral-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-neutral-50/50 border-b border-neutral-100">
                  <th className="px-6 py-4 text-[12px] font-black text-neutral-400 uppercase tracking-wider whitespace-nowrap text-right">النوع</th>
                  <th className="px-6 py-4 text-[12px] font-black text-neutral-400 uppercase tracking-wider whitespace-nowrap text-right">الزبون / المسافر (سعر الحوالة)</th>
                  <th className="px-6 py-4 text-[12px] font-black text-neutral-400 uppercase tracking-wider whitespace-nowrap text-right">التفاصيل</th>
                  <th className="px-6 py-4 text-[12px] font-black text-neutral-400 uppercase tracking-wider text-left whitespace-nowrap">المبلغ بالعملة</th>
                  <th className="px-6 py-4 text-[12px] font-black text-neutral-400 uppercase tracking-wider text-left whitespace-nowrap">سعر الصرف</th>
                  <th className="px-6 py-4 text-[12px] font-black text-neutral-400 uppercase tracking-wider text-left whitespace-nowrap">المبلغ بالدج</th>
                  <th className="px-6 py-4 text-[12px] font-black text-neutral-400 uppercase tracking-wider text-left whitespace-nowrap">الباقي</th>
                  <th className="px-6 py-4 text-[12px] font-black text-neutral-400 uppercase tracking-wider text-left whitespace-nowrap">الربح (DA)</th>
                  <th className="px-6 py-4 text-[12px] font-black text-neutral-400 uppercase tracking-wider text-left whitespace-nowrap">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {currencyProfits.map((p) => {
                  const isInflow = p.type.includes('شراء') || p.type.includes('إيداع') || p.type.includes('مسترجع');
                  return (
                    <motion.tr 
                      key={p.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className={`transition-colors group border-b border-neutral-100/50 ${
                        isInflow ? 'bg-emerald-50/30 hover:bg-emerald-50/50' : 'bg-rose-50/30 hover:bg-rose-50/50'
                      }`}
                    >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-3 py-1 rounded-full text-[11px] font-black ${
                        p.type.includes('مشتريات') ? 'bg-blue-50 text-blue-700' :
                        p.type.includes('شراء') ? 'bg-amber-50 text-amber-700' :
                        p.type.includes('صرف من رصيد') ? 'bg-purple-50 text-purple-700' :
                        p.type.includes('مسترجع') ? 'bg-rose-50 text-rose-700' :
                        'bg-emerald-50 text-emerald-700'
                      }`}>
                        {p.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {p.customerCode ? (
                        <div className="flex flex-col items-start gap-0.5">
                          <span className="font-mono font-black text-[11px] text-red-600 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded-md">
                            {p.customerCode}
                          </span>
                          {p.storeRate ? (
                            <span className="text-[10px] font-black text-neutral-400">
                              سعر الحوالة: <span className="font-mono font-bold text-neutral-600">{Math.round(p.storeRate)}</span>
                            </span>
                          ) : (
                            <span className="text-[9px] font-black text-amber-600 bg-amber-50 border border-amber-100 px-1 rounded">
                              سعر الحوالة: قيد الانتظار
                            </span>
                          )}
                        </div>
                      ) : p.passagerName ? (
                        <div className="flex flex-col items-start gap-0.5">
                          <span className="text-xs font-black text-neutral-700">
                            {p.passagerName}
                          </span>
                          {p.storeRate && (
                            <span className="text-[10px] font-black text-neutral-400">
                              سعر الصرف: <span className="font-mono font-bold text-neutral-600">{Math.round(p.storeRate)}</span>
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-neutral-300 font-bold text-xs">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-bold text-neutral-700">
                        {p.details}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-left font-mono whitespace-nowrap">
                      {p.currency === Currency.EUR ? (
                        <span className="text-[14px] font-black text-blue-600">
                          {p.amount.toLocaleString()} €
                        </span>
                      ) : p.currency === Currency.USD ? (
                        <span className="text-[14px] font-black text-emerald-600">
                          {p.amount.toLocaleString()} $
                        </span>
                      ) : (
                        <span className="text-[14px] font-black text-neutral-900">
                          {p.amount.toLocaleString()} ₺
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-left font-mono whitespace-nowrap">
                      {p.customerRate !== null && p.customerRate !== undefined ? (
                        <span className="text-[12px] font-bold text-neutral-900">
                          {p.customerRate}
                        </span>
                      ) : (
                        <span className="text-[11px] font-black text-amber-600 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded-md animate-pulse">
                          قيد الانتظار
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-left font-mono whitespace-nowrap">
                      {p.customerRate !== null && p.customerRate !== undefined ? (
                        <span className="text-[12px] font-bold text-neutral-900">
                          {toCentimes((p.amount * p.customerRate) / 100)}
                        </span>
                      ) : (
                        <span className="text-neutral-400 font-bold text-xs">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-left font-mono whitespace-nowrap">
                      {p.lot ? (
                         <div className="flex flex-col items-end">
                            <span className={`text-[13px] font-black ${p.lot.remaining > 0 ? 'text-emerald-700' : 'text-neutral-400'}`}>
                               {p.lot.remaining.toLocaleString()}
                            </span>
                            {p.lot.remaining < p.amount && p.lot.remaining > 0 && (
                              <span className="text-[9px] font-bold text-neutral-500">
                                من أصل {p.amount.toLocaleString()}
                              </span>
                            )}
                            {p.lot.remaining === 0 && (
                              <span className="text-[9px] font-black text-neutral-400 bg-neutral-100 px-1.5 py-0.5 rounded uppercase">منتهية</span>
                            )}
                         </div>
                      ) : (
                        <span className="text-neutral-300 font-bold text-xs">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-left whitespace-nowrap">
                      {p.customerRate !== null && p.customerRate !== undefined ? (
                        <div className="flex flex-col items-end gap-1">
                          <span className={`font-mono text-[13px] font-black ${p.profit > 0 ? 'text-emerald-600' : p.profit < 0 ? 'text-rose-600' : 'text-neutral-400'}`} dir="ltr">
                            {p.profit > 0 
                              ? `+${toCentimes(p.profit)}` 
                              : p.profit < 0 
                                ? `-${toCentimes(Math.abs(p.profit))}` 
                                : toCentimes(0)
                            }
                          </span>
                          {p.profit !== 0 && (
                            <span className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-sm ${p.isConfirmed ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                              {p.isConfirmed ? 'مؤكد' : 'متوقع'}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] font-black text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-md">
                          قيد الانتظار
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-left font-mono">
                      {(() => {
                        const { dateStr, timeStr } = formatDate24h(p.date);
                        return (
                           <div className="flex flex-col items-end">
                             <span className="text-[12px] font-black text-neutral-900">
                               {dateStr}
                             </span>
                             <span className="text-[10px] font-bold text-neutral-400">
                               {timeStr}
                             </span>
                           </div>
                        );
                      })()}
                    </td>
                  </motion.tr>
                );
              })}
                {currencyProfits.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-neutral-400 font-bold">
                      لا توجد عمليات مسجلة حتى الآن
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
