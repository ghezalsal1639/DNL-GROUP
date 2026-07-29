const fs = require('fs');

const file = 'src/financialUtils.ts';
let content = fs.readFileSync(file, 'utf8');

const newFunctions = `
import { Currency, TreasuryTransaction, Transfer, PassagerExchange, Good, Passager, PassagerShipment, Customer } from './types';

export const normalizeToStandardRaw = (rate: number, currency: Currency) => {
  if (rate <= 0) return 0;
  if (currency === Currency.TRY) return rate; 
  if (rate > 1000) return rate / 10;
  return rate * 10;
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

export const calculateCurrencyProfits = (
  transactions: TreasuryTransaction[], transfers: Transfer[], exchanges: PassagerExchange[], goods: Good[]
) => {
  const rawEvents: any[] = [];
  const fifoQueues: Record<string, { id: string, date: number, rate: number, remaining: number }[]> = {};
  
  (exchanges || []).filter(ex => ex.type === 'buy' || !ex.type).forEach(ex => {
    rawEvents.push({ date: ex.createdAt, type: 'inflow', category: 'passager-buy', currency: ex.currency, amount: ex.amount, rate: normalizeToStandardRaw(ex.exchangeRate, ex.currency) });
  });

  (transactions || []).filter(t => t.category === 'حوالة زبون' && t.type === 'income' && t.currency !== Currency.DA).forEach(t => {
    rawEvents.push({ date: t.createdAt, type: 'inflow', category: 'customer-transfer', currency: t.currency, amount: t.amount, rate: normalizeToStandardRaw(t.exchangeRate || 0, t.currency) });
  });

  (transactions || []).filter(tx => tx.category === 'صرف عملة' && tx.type === 'income' && tx.currency !== Currency.DA).forEach(tx => {
    const matchingExpense = transactions.find(t => t.category === 'صرف عملة' && t.type === 'expense' && t.currency === Currency.DA && Math.abs(t.createdAt - tx.createdAt) < 60000);
    let standardRate = 0;
    if (matchingExpense && tx.amount > 0) {
      standardRate = (matchingExpense.amount / tx.amount) * 100;
    }
    rawEvents.push({ date: tx.createdAt, type: 'inflow', category: 'direct-exchange-inflow', currency: tx.currency, amount: tx.amount, rate: standardRate });
  });

  // Outflows
  (exchanges || []).filter(ex => ex.type === 'sell').forEach(ex => {
    rawEvents.push({ date: ex.createdAt, type: 'outflow', category: 'passager-sell', currency: ex.currency, amount: ex.amount, customerRate: normalizeToStandardRaw(ex.exchangeRate, ex.currency), isConfirmed: (ex.paidDA || 0) >= (ex.totalDA || 0), payload: { ex } });
  });

  (goods || []).forEach(good => {
    const targetCurrency = good.deductionCurrency || (good.paidAmounts?.[0]?.currency as Currency) || Currency.EUR;
    const rateInfo = getCustomerRateInfoAt(good.customerCode, targetCurrency, good.createdAt, transfers, transactions);
    const amount = good.totalStoreAmount || 0;
    rawEvents.push({ date: good.createdAt, type: 'outflow', category: 'good-pay', currency: targetCurrency, amount, customerRate: rateInfo ? rateInfo.rate : null, isConfirmed: rateInfo ? rateInfo.isConfirmed : false, payload: { good } });
  });

  (transactions || []).filter(tx => tx.type === 'expense' && tx.currency !== Currency.DA && tx.customerCode && tx.category !== 'خصم رصيد (مشتريات)' && tx.category !== 'دفع تاجر' && tx.category !== 'رصيد حوالة').forEach(tx => {
    const rateInfo = tx.exchangeRate ? { rate: tx.exchangeRate, isConfirmed: true } : getCustomerRateInfoAt(tx.customerCode!, tx.currency, tx.createdAt, transfers, transactions);
    rawEvents.push({ date: tx.createdAt, type: 'outflow', category: 'customer-deduct', currency: tx.currency, amount: tx.amount, customerRate: rateInfo ? rateInfo.rate : null, isConfirmed: rateInfo ? rateInfo.isConfirmed : false, payload: { tx } });
  });

  (transactions || []).filter(tx => tx.category === 'صرف عملة' && tx.type === 'expense' && tx.currency !== Currency.DA).forEach(tx => {
    const matchingIncome = transactions.find(t => t.category === 'صرف عملة' && t.type === 'income' && t.currency === Currency.DA && Math.abs(t.createdAt - tx.createdAt) < 60000);
    if (matchingIncome) {
      rawEvents.push({ date: tx.createdAt, type: 'outflow', category: 'direct-exchange', currency: tx.currency, amount: tx.amount, payload: { matchingIncome }, isConfirmed: true });
    }
  });

  rawEvents.sort((a, b) => a.date - b.date);

  let confirmed = 0;
  let expected = 0;

  rawEvents.forEach(event => {
    const curr = event.currency;
    if (!fifoQueues[curr]) fifoQueues[curr] = [];
    
    if (event.type === 'inflow') {
      fifoQueues[curr].push({ id: event.id, date: event.date, rate: event.rate, remaining: event.amount });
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
      
      const fallbackRate = curr === Currency.EUR ? 22000 : curr === Currency.USD ? 21000 : curr === Currency.TRY ? 630 : 100;
      if (remainingToConsume > 0) {
        consumedCostDA += remainingToConsume * (fallbackRate / 100);
      }
      
      const standardCostRate = event.amount > 0 ? (consumedCostDA / event.amount) * 100 : 0;
      let profit = 0;
      
      if (event.category === 'passager-sell') {
        profit = event.payload.ex.totalDA - consumedCostDA;
      } else if (event.category === 'good-pay' || event.category === 'customer-deduct') {
        if (event.customerRate !== null && event.customerRate !== undefined) {
          profit = ((event.customerRate / 100) - (standardCostRate / 100)) * event.amount;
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

export const calculateSaisieProfits = (
  passagerShipments: PassagerShipment[], goods: Good[], treasuryTransactions: TreasuryTransaction[]
) => {
  let expected = 0;
  let confirmed = 0;

  (passagerShipments || []).forEach(shipment => {
    shipment.items.forEach(item => {
      if (item.resolutions) {
        item.resolutions.forEach(res => {
          if (res.type === 'saisied') {
            const passTotal = res.totalAmount || 0;
            const custPrice = res.customerPricePerPiece || 0;
            const custTotal = res.customerTotalAmount || (res.quantity * custPrice);
            const profit = passTotal - custTotal;
            
            // Expected vs Confirmed
            const paidByPassager = (treasuryTransactions || []).filter(tx => tx.shipmentId === shipment.id && tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0);
            const isPassagerPaid = paidByPassager >= passTotal;
            
            if (isPassagerPaid) {
               confirmed += profit;
            } else {
               expected += profit;
            }
          }
        });
      }
    });
  });

  return { confirmed, expected, total: confirmed + expected };
};

`;

content = content + newFunctions;
fs.writeFileSync(file, content);
console.log("Added calculation functions to financialUtils");
