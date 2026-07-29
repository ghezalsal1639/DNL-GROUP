import { Currency, TreasuryTransaction, Transfer, PassagerExchange, Good, Passager, PassagerShipment, Customer, Dispatch, ShipmentStatus, TreasuryCategory } from './types';
import { calculateFIFOForCustomer } from './financialUtils';

export const normalizeToPerUnit = (rate: number, currency: Currency) => {
  return rate;
};

export const getCustomerRateInfoAt = (
  customerCode: string, currency: Currency, timestamp: number, transfers: Transfer[], transactions: TreasuryTransaction[]
): { rate: number, isConfirmed: boolean } | null => {
  const customerTransfers = [...transfers]
    .filter(t => t.customerCode === customerCode && t.currency === currency)
    .sort((a, b) => b.createdAt - a.createdAt); 

  if (customerTransfers.length > 0) {
    const relevantTransfer = customerTransfers.filter(t => t.createdAt <= timestamp)[0] || customerTransfers[0];
    if (relevantTransfer) {
      if (!relevantTransfer.exchangeRate || relevantTransfer.exchangeRate <= 0) return null;
      return { rate: normalizeToPerUnit(relevantTransfer.exchangeRate, currency), isConfirmed: (relevantTransfer.receivedDA || 0) >= (relevantTransfer.requiredDA || 0) };
    }
  }
  
  const relevantTxs = transactions
    .filter(t => t.customerCode === customerCode && t.currency === currency && t.category === 'حوالة زبون')
    .sort((a, b) => b.createdAt - a.createdAt);

  if (relevantTxs.length > 0) {
    const relevantTx = relevantTxs.filter(t => t.createdAt <= timestamp)[0] || relevantTxs[0];
    if (relevantTx) {
      if (!relevantTx.exchangeRate || relevantTx.exchangeRate <= 0) return null;
      return { rate: normalizeToPerUnit(relevantTx.exchangeRate, currency), isConfirmed: true };
    }
  }

  return null;
};

export const calculateCurrencyProfitsStats = (
  transactions: TreasuryTransaction[], transfers: Transfer[], exchanges: PassagerExchange[], goods: Good[]
) => {
  const rawEvents: any[] = [];
  const fifoQueues: Record<string, { id: string, date: number, rate: number, remaining: number }[]> = {};
  
  (exchanges || []).filter(ex => ex.type === 'buy' || !ex.type).forEach(ex => {
    rawEvents.push({ date: ex.createdAt, type: 'inflow', category: 'passager-buy', currency: ex.currency, amount: ex.amount, rate: normalizeToPerUnit(ex.exchangeRate, ex.currency) });
  });

  (transactions || []).filter(t => t.category === 'حوالة زبون' && t.type === 'income' && t.currency !== Currency.DA).forEach(t => {
    rawEvents.push({ date: t.createdAt, type: 'inflow', category: 'customer-transfer', currency: t.currency, amount: t.amount, rate: normalizeToPerUnit(t.exchangeRate || 0, t.currency) });
  });

  (transactions || []).filter(tx => tx.category === 'صرف عملة' && tx.type === 'income' && tx.currency !== Currency.DA).forEach(tx => {
    const matchingExpense = transactions.find(t => t.category === 'صرف عملة' && t.type === 'expense' && t.currency === Currency.DA && Math.abs(t.createdAt - tx.createdAt) < 60000);
    let standardRate = 0;
    if (matchingExpense && tx.amount > 0) {
      standardRate = (matchingExpense.amount * 100) / tx.amount;
    }
    rawEvents.push({ date: tx.createdAt, type: 'inflow', category: 'direct-exchange-inflow', currency: tx.currency, amount: tx.amount, rate: standardRate });
  });

  (exchanges || []).filter(ex => ex.type === 'sell').forEach(ex => {
    rawEvents.push({ date: ex.createdAt, type: 'outflow', category: 'passager-sell', currency: ex.currency, amount: ex.amount, customerRate: normalizeToPerUnit(ex.exchangeRate, ex.currency), isConfirmed: (ex.paidDA || 0) >= (ex.totalDA || 0), payload: { ex } });
  });

  (goods || []).forEach(good => {
    (good.paidAmounts || []).forEach((p, idx) => {
      const isCross = p.currency !== (good.deductionCurrency || Currency.EUR);
      const targetCurrency = isCross ? (good.deductionCurrency || Currency.EUR) : p.currency;
      const rateInfo = getCustomerRateInfoAt(good.customerCode, targetCurrency, good.createdAt, transfers, transactions);
      rawEvents.push({ 
        date: good.createdAt, 
        type: 'outflow', 
        category: isCross ? 'good-pay-cross' : 'good-pay', 
        currency: p.currency, 
        amount: p.value, 
        customerRate: rateInfo ? rateInfo.rate : null, 
        isConfirmed: rateInfo ? rateInfo.isConfirmed : false, 
        payload: { good, storeRate: p.exchangeRate || 1, billCurrency: targetCurrency } 
      });
    });
  });

  (transactions || []).filter(tx => tx.type === 'expense' && tx.currency !== Currency.DA && tx.category !== 'مصاريف' && tx.category !== 'صرف عملة' && tx.category !== 'خصم رصيد (مشتريات)').forEach(tx => {
    const rateInfo = tx.exchangeRate ? { rate: normalizeToPerUnit(tx.exchangeRate, tx.currency), isConfirmed: true } : (tx.customerCode ? getCustomerRateInfoAt(tx.customerCode, tx.currency, tx.createdAt, transfers, transactions) : null);
    rawEvents.push({ date: tx.createdAt, type: 'outflow', category: 'customer-deduct', currency: tx.currency, amount: tx.amount, customerRate: rateInfo ? rateInfo.rate : null, isConfirmed: rateInfo ? rateInfo.isConfirmed : false, payload: { tx } });
  });

  (transactions || []).filter(tx => tx.category === 'صرف عملة' && tx.type === 'expense' && tx.currency !== Currency.DA).forEach(tx => {
    const matchingIncome = transactions.find(t => t.category === 'صرف عملة' && t.type === 'income' && t.currency === Currency.DA && Math.abs(t.createdAt - tx.createdAt) < 60000);
    if (matchingIncome) {
      rawEvents.push({ date: tx.createdAt, type: 'outflow', category: 'direct-exchange', currency: tx.currency, amount: tx.amount, payload: { matchingIncome }, isConfirmed: true });
    }
  });


  (transactions || []).filter(tx => (tx.category === 'مصاريف' || tx.category === 'مصروف تركيا') && tx.currency !== Currency.DA && tx.currency !== Currency.TRY && tx.type === 'expense').forEach(tx => {
    rawEvents.push({ date: tx.createdAt, type: 'outflow', category: 'turkey-expense', currency: tx.currency, amount: tx.amount, customerRate: null, isConfirmed: true, payload: { tx } });
  });

  rawEvents.sort((a, b) => a.date - b.date);

  let confirmed = 0;
  let expected = 0;

  rawEvents.forEach(event => {
    const curr = event.currency;
    if (!fifoQueues[curr]) fifoQueues[curr] = [];
    
    if (event.type === 'inflow') {
      fifoQueues[curr].push({ id: event.id || Math.random().toString(), date: event.date, rate: event.rate, remaining: event.amount });
    } else if (event.type === 'outflow') {
      let remainingToConsume = event.amount;
      let consumedCostDA = 0;
      const queue = fifoQueues[curr] || [];
      while (remainingToConsume > 0 && queue.length > 0) {
        const lot = queue[0];
        const toTake = Math.min(remainingToConsume, lot.remaining);
        consumedCostDA += (toTake * lot.rate) / 100;
        lot.remaining -= toTake;
        remainingToConsume -= toTake;
        if (lot.remaining <= 0) queue.shift();
      }
      
      const fallbackRate = curr === Currency.EUR ? 24500 : curr === Currency.USD ? 22500 : curr === Currency.TRY ? 700 : 100;
      if (remainingToConsume > 0) {
        consumedCostDA += (remainingToConsume * fallbackRate) / 100;
      }
      
      const standardCostRate = event.amount > 0 ? (consumedCostDA * 100 / event.amount) : 0;
      let profit = 0;
      

      if (event.category === 'turkey-expense') {
        profit = 0;
      } else if (event.category === 'passager-sell') {

        profit = event.payload.ex.totalDA - consumedCostDA;
      } else if (event.category === 'good-pay' || event.category === 'customer-deduct') {
        if (event.customerRate !== null && event.customerRate !== undefined) {
          profit = ((event.amount * event.customerRate) / 100) - consumedCostDA;
        }
      } else if (event.category === 'good-pay-cross') {
         if (event.customerRate !== null && event.customerRate !== undefined) {
           const valInBillCurr = event.amount / (event.payload.storeRate || 1);
           const customerValueDA = (valInBillCurr * event.customerRate) / 100;
           profit = customerValueDA - consumedCostDA;
         }
      } else if (event.category === 'direct-exchange') {
        profit = event.payload.matchingIncome.amount - consumedCostDA;
      }

      if (event.isConfirmed) {
        confirmed += profit;
      } else {
        expected += profit;
      }
    }
  });

  return { confirmed, expected, total: confirmed + expected };
};

export const calculateSaisieProfitsStats = (
  passagerShipments: PassagerShipment[], goods: Good[], treasuryTransactions: TreasuryTransaction[]
) => {
  let expected = 0;
  let confirmed = 0;
  
  const pBalances: Record<string, number> = {};
  const cBalances: Record<string, number> = {};

  (treasuryTransactions || []).forEach(tx => {
      if (tx.category === 'تسديد دين سيزي مسافر') {
          const id = tx.passagerId || 'unknown';
          pBalances[id] = (pBalances[id] || 0) + tx.amount;
      }
      if (tx.category === 'تعويض سيزي (دفع)') {
          const id = tx.customerCode || 'unknown';
          cBalances[id] = (cBalances[id] || 0) + tx.amount;
      }
  });

  // Sort rows properly so oldest saisie rows get paid first
  const allRows: any[] = [];

  (passagerShipments || []).forEach(shipment => {
    shipment.items.forEach(item => {
      if (item.resolutions) {
        item.resolutions.forEach(res => {
          if (res.type === 'saisied') {
            const passTotal = res.totalAmount || 0;
            const custPrice = res.customerPricePerPiece || 0;
            const custTotal = res.customerTotalAmount || (res.quantity * custPrice);
            const profit = passTotal - custTotal;
            
            const good = goods.find(g => g.id === item.warehouseGoodId);
            const cId = good?.customerCode || 'unknown';
            const pId = shipment.passagerId;

            allRows.push({
               pId, cId, passTotal, custTotal, profit, date: res.resolvedAt || 0
            });
          }
        });
      }
    });
  });

  allRows.sort((a, b) => a.date - b.date);

  allRows.forEach(row => {
     const pAvailable = pBalances[row.pId] || 0;
     const pPaid = Math.min(pAvailable, row.passTotal);
     pBalances[row.pId] = pAvailable - pPaid;

     const cAvailable = cBalances[row.cId] || 0;
     const cPaid = Math.min(cAvailable, row.custTotal);
     cBalances[row.cId] = cAvailable - cPaid;

     const realProfit = pPaid - cPaid;
            
     confirmed += realProfit;
     expected += (row.profit - realProfit);
  });

  return { confirmed, expected, total: confirmed + expected };
};

export const calculateShippingProfitsStats = (
  shipments: PassagerShipment[], dispatches: Dispatch[], goods: Good[]
) => {
  const normalize = (name: string) => name?.trim().toLowerCase() || '';
  const customerContentCostMap: Record<string, { totalPieces: number; totalCostAllocation: number }> = {};

  (shipments || []).filter(s => s.status === ShipmentStatus.ARRIVED).forEach(s => {
    const arrivedItems = s.items.filter(item => item.isArrivalConfirmed && !item.isShortageLine);
    const broughtResolutions: Array<{ res: any; item: any }> = [];
    s.items.forEach(item => {
      if (item.resolutions) {
        item.resolutions.forEach(res => {
          if (res.type === 'brought') {
            broughtResolutions.push({ res, item });
          }
        });
      }
    });

    const shipmentTotalArrivedWeight = arrivedItems.reduce((sum, i) => sum + (i.weight || 0), 0) + 
      broughtResolutions.reduce((sum, r) => sum + (r.res.weightOrQty || 0), 0);
    const shipmentTotalArrivedPieces = arrivedItems.reduce((sum, i) => sum + (i.receivedQuantity ?? i.quantity), 0) + 
      broughtResolutions.reduce((sum, r) => sum + r.res.quantity, 0);
    const totalPaid = s.paidAmount || 0;

    arrivedItems.forEach(item => {
      const good = goods.find(g => g.id === item.warehouseGoodId);
      const customerCode = good?.customerCode || 'UNKNOWN';
      const key = `${normalize(customerCode)}:${normalize(item.contentName)}`;
      if (!customerContentCostMap[key]) {
        customerContentCostMap[key] = { totalPieces: 0, totalCostAllocation: 0 };
      }
      let itemCostAllocation = 0;
      const actualQty = item.receivedQuantity ?? item.quantity;
      if (item.pricePerUnit && item.pricePerUnit > 0) {
        if (item.unit === 'weight') {
          itemCostAllocation = (item.weight || 0) * item.pricePerUnit;
        } else {
          itemCostAllocation = actualQty * item.pricePerUnit;
        }
      } else if (totalPaid > 0) {
        if (shipmentTotalArrivedWeight > 0) {
          itemCostAllocation = ((item.weight || 0) / shipmentTotalArrivedWeight) * totalPaid;
        } else if (shipmentTotalArrivedPieces > 0) {
          itemCostAllocation = (actualQty / shipmentTotalArrivedPieces) * totalPaid;
        }
      }
      customerContentCostMap[key].totalPieces += actualQty;
      customerContentCostMap[key].totalCostAllocation += itemCostAllocation;
    });

    broughtResolutions.forEach(({ res, item }) => {
      const good = goods.find(g => g.id === item.warehouseGoodId);
      const customerCode = good?.customerCode || 'UNKNOWN';
      const key = `${normalize(customerCode)}:${normalize(item.contentName)}`;
      if (!customerContentCostMap[key]) {
        customerContentCostMap[key] = { totalPieces: 0, totalCostAllocation: 0 };
      }
      const resQty = res.quantity;
      const resCost = res.totalAmount || ((res.weightOrQty || res.quantity) * (res.unitPrice || 0));
      customerContentCostMap[key].totalPieces += resQty;
      customerContentCostMap[key].totalCostAllocation += resCost;
    });
  });

  const dispatchItemCostBreakdown: Record<string, Record<string, number>> = {};
  const uniqueCustomerCodes = Array.from(new Set((dispatches || []).map(d => d.customerCode)));
  uniqueCustomerCodes.forEach(code => {
    const custFifoBreakdown = calculateFIFOForCustomer(code, shipments, goods, dispatches);
    Object.assign(dispatchItemCostBreakdown, custFifoBreakdown);
  });

  let totalRevenue = 0;
  let totalCost = 0;
  let confirmedProfit = 0;
  let pendingProfit = 0;

  (dispatches || []).forEach(d => {
    const itemCosts = dispatchItemCostBreakdown[d.id] || {};

    let dispatchRevenue = 0;
    let dispatchCost = 0;

    if (d.calculationGroups && d.calculationGroups.length > 0) {
      d.calculationGroups.forEach((group: any) => {
        const groupMetric = parseFloat(group.val1) || 0;
        const groupPrice = parseFloat(group.val2) || 0;
        const groupTotalRevenue = groupMetric * groupPrice;
        
        const groupItemsTotalQty = group.items.reduce((sum: number, i: any) => sum + i.quantity, 0);

        group.items.forEach((item: any) => {
          const itemRevenue = (item.quantity / (groupItemsTotalQty || 1)) * groupTotalRevenue;
          
          const normContent = normalize(item.contentName);
          const totalQtyForContentInDispatch = d.calculationGroups?.reduce((sum: number, g: any) => 
            sum + g.items.filter((i: any) => normalize(i.contentName) === normContent).reduce((s: number, i: any) => s + i.quantity, 0)
          , 0) || 1;

          const portion = item.quantity / totalQtyForContentInDispatch;
          const finalItemCost = (itemCosts[normContent] || 0) * portion;

          dispatchRevenue += itemRevenue;
          dispatchCost += finalItemCost;
        });
      });
    } else {
      const revenueExcludingCarton = (d.totalAmount || 0) - (d.cartonFee || 0);
      const totalQty = (d.items || []).reduce((sum, item) => sum + item.quantity, 0) || 1;

      (d.items || []).forEach(item => {
        const itemRevenue = (item.quantity / totalQty) * revenueExcludingCarton;
        const normContent = normalize(item.contentName);
        const totalQtyForContentInDispatch = (d.items || []).filter(i => normalize(i.contentName) === normContent).reduce((s, i) => s + i.quantity, 0) || 1;
        const portion = item.quantity / totalQtyForContentInDispatch;
        const itemTotalCost = (itemCosts[normContent] || 0) * portion;

        dispatchRevenue += itemRevenue;
        dispatchCost += itemTotalCost;
      });
    }

    const dispatchProfit = dispatchRevenue - dispatchCost;
    totalRevenue += dispatchRevenue;
    totalCost += dispatchCost;

    const proportionPaid = (d.totalAmount || 0) > 0 
      ? Math.min(1, Math.max(0, (d.paidAmount || 0) / d.totalAmount)) 
      : (d.isPaid ? 1 : 0);

    const conf = dispatchProfit * proportionPaid;
    const pend = dispatchProfit - conf;

    confirmedProfit += conf;
    pendingProfit += pend;
  });

  return {
    totalProfit: totalRevenue - totalCost,
    confirmedProfit,
    pendingProfit,
    totalRevenue,
    totalCost
  };
};

export const calculateCurrencyProfitsStatsAdvanced = (
  goods: any[], 
  transfers: any[], 
  exchanges: any[], 
  transactions: any[],
  passagers: any[]
) => {
  const getPassagerName = (id: string) => {
    const p = passagers.find((x: any) => x.id === id);
    return p ? p.name : 'مجهول';
  };

  const normalizeToStandardRaw = (rate: number | null | undefined, currency: any) => {
    if (rate === null || rate === undefined) return null;
    return rate;
  };

  const getCustomerRateInfoAt = (customerCode: string, currency: any, timestamp: number): { rate: number, isConfirmed: boolean } | null => {
    const customerTransfers = [...transfers]
      .filter(t => t.customerCode === customerCode && t.currency === currency)
      .sort((a, b) => b.createdAt - a.createdAt);
    if (customerTransfers.length > 0) {
      const relevantTransfer = customerTransfers.filter(t => t.createdAt <= timestamp)[0] || customerTransfers[0];
      if (relevantTransfer) {
        if (!relevantTransfer.exchangeRate || relevantTransfer.exchangeRate <= 0) return null;
        return { rate: relevantTransfer.exchangeRate, isConfirmed: (relevantTransfer.receivedDA || 0) >= (relevantTransfer.requiredDA || 0) };
      }
    }
    const relevantTxs = transactions
      .filter(t => t.customerCode === customerCode && t.currency === currency && t.category === 'حوالة زبون')
      .sort((a, b) => b.createdAt - a.createdAt);
    if (relevantTxs.length > 0) {
      const relevantTx = relevantTxs.filter(t => t.createdAt <= timestamp)[0] || relevantTxs[0];
      if (relevantTx) {
        if (!relevantTx.exchangeRate || relevantTx.exchangeRate <= 0) return null;
        return { rate: relevantTx.exchangeRate, isConfirmed: true };
      }
    }
    return null;
  };

  const getCustomerRateInfoForGood = (good: any): { rate: number, isConfirmed: boolean } | null => {
    const targetCurrency = good.deductionCurrency || (good.paidAmounts?.[0]?.currency) || 'EUR';
    return getCustomerRateInfoAt(good.customerCode, targetCurrency, good.createdAt);
  };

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

  const stats = profits.reduce((acc: any, curr: any) => {
    acc.total += curr.profit;
    if (curr.isConfirmed) acc.confirmed += curr.profit;
    else acc.expected += curr.profit;
    return acc;
  }, { total: 0, confirmed: 0, expected: 0 });

  return { ...stats, details: profits };
};
