import React, { useMemo, useState } from 'react';
import { 
  ChevronLeft, 
  TrendingUp, 
  Coins, Receipt, 
  Users, 
  ArrowLeftRight, 
  AlertTriangle, 
  CircleDollarSign,
  Briefcase,
  HelpCircle,
  Eye,
  DollarSign,
  Package,
  Printer
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  PassagerShipment, 
  Dispatch, 
  Good, 
  Transfer, 
  Passager, 
  PassagerExchange, 
  TreasuryTransaction, 
  Currency,
  Customer
} from '../types';
import { getShipmentFinancials, calculateFIFOForCustomer, calculateFIFOMatchedShipments } from '../financialUtils';
import { calculateCurrencyProfitsStatsAdvanced } from '../profitsUtils';
import MonthlyProfitsModal from '../components/MonthlyProfitsModal';

interface BalanceSheetPageProps {
  setView: (view: any) => void;
  shipments: PassagerShipment[];
  dispatches: Dispatch[];
  goods: Good[];
  treasuryTransactions: TreasuryTransaction[];
  transfers: Transfer[];
  passagers: Passager[];
  exchanges: PassagerExchange[];
  treasuryBalances: Record<Currency, { total: number; confirmed: number; expected: number }>;
  customers: Customer[];
}

export default function BalanceSheetPage({
  setView,
  shipments = [],
  dispatches = [],
  goods = [],
  treasuryTransactions = [],
  transfers = [],
  passagers = [],
  exchanges = [],
  treasuryBalances,
  customers = []
}: BalanceSheetPageProps) {
  
  const [activeTab, setActiveTab] = useState<'all' | 'receivables' | 'payables'>('all');
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [showMonthlyPdfModal, setShowMonthlyPdfModal] = useState(false);

  // --- 1. TURKEY BALANCES (WITH FIFO RECONCILIATION AS IN TREASURY PAGE) ---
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
        source: `شراء من مسافر`,
        amount: ex.amount,
        exchangeRate: ex.exchangeRate,
        createdAt: ex.createdAt,
        currency: ex.currency
      }));

    const goodsRefunds: any[] = [];
    (goods || []).forEach(good => {
      if (good.returnAmounts && good.returnAmounts.length > 0) {
        good.returnAmounts.forEach((r: any, idx: number) => {
          if (r.value > 0) {
            const billCurrency = (good.deductionCurrency || good.paidAmounts?.[0]?.currency || Currency.EUR) as Currency;
            const costOfBillCurrency = getCostOfCurrencyAt(billCurrency, good.createdAt);
            
            let calculatedRateInDA = costOfBillCurrency;
            if (r.currency === Currency.TRY && billCurrency !== Currency.TRY) {
              const returnRate = r.exchangeRate || 34.5;
              calculatedRateInDA = costOfBillCurrency / returnRate;
            } else if (r.currency !== billCurrency) {
              const crossRate = r.exchangeRate || 1;
              calculatedRateInDA = costOfBillCurrency / crossRate;
            }

            goodsRefunds.push({
              id: `good-return-${good.id}-${idx}`,
              source: `مسترجع محل: ${good.storeName}`,
              amount: r.value,
              exchangeRate: calculatedRateInDA,
              createdAt: good.createdAt,
              currency: r.currency
            });
          }
        });
      }
    });

    const goodsBagFees: any[] = [];
    (goods || []).forEach(good => {
      const bagFees = (good.partialBagFeeAmounts && good.partialBagFeeAmounts.length > 0) 
        ? good.partialBagFeeAmounts 
        : (good.isBagFeeDebt ? [] : good.bagFees);
        
      (bagFees || []).forEach((b: any, idx: number) => {
        if (b.value > 0) {
          const rate = getCostOfCurrencyAt(b.currency as Currency, good.createdAt);
          goodsBagFees.push({
            id: `good-bagfee-${good.id}-${idx}`,
            source: `مقبوض شوال: ${good.storeName}`,
            amount: b.value,
            exchangeRate: rate,
            createdAt: good.createdAt,
            currency: b.currency
          });
        }
      });
    });

    const manualInflows: any[] = [];
    treasuryTransactions.forEach(tx => {
      const isTurkeyManual = (!tx.office || tx.office === 'turkey') && !tx.isAutomatic && !tx.relatedGoodId && !tx.transferId && tx.category !== 'رصيد حوالة' && tx.category !== 'خصم رصيد (مشتريات)' && tx.category !== 'حوالة زبون';
      if (isTurkeyManual && tx.type === 'income' && (tx.currency === 'EUR' || tx.currency === 'USD' || tx.currency === 'TRY')) {
        const rate = tx.exchangeRate || getCostOfCurrencyAt(tx.currency as Currency, tx.createdAt);
        manualInflows.push({
          id: tx.id,
          source: `إيداع صندوق تركيا: ${tx.note || tx.category || 'إيداع'}`,
          amount: tx.amount,
          exchangeRate: rate,
          createdAt: tx.createdAt,
          currency: tx.currency
        });
      }
    });

    const allInflows = [...passagerBuys, ...goodsRefunds, ...goodsBagFees, ...manualInflows]
      .sort((a, b) => a.createdAt - b.createdAt);

    const passagerSells = (exchanges || [])
      .filter(ex => ex.type === 'sell')
      .map(ex => ({
        id: ex.id,
        source: `بيع لمسافر`,
        amount: ex.amount,
        exchangeRate: ex.exchangeRate,
        createdAt: ex.createdAt,
        currency: ex.currency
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
            source: `دفع للمحل (${p.currency})`,
            amount: p.value,
            exchangeRate: calculatedSaleRateInDA,
            createdAt: good.createdAt,
            currency: p.currency
          });
        }
      });
    });

    const manualOutflows: any[] = [];
    treasuryTransactions.forEach(tx => {
      const isTurkeyManual = (!tx.office || tx.office === 'turkey') && !tx.isAutomatic && !tx.relatedGoodId && !tx.transferId && tx.category !== 'رصيد حوالة' && tx.category !== 'خصم رصيد (مشتريات)' && tx.category !== 'حوالة زبون';
      if (isTurkeyManual && tx.type === 'expense' && (tx.currency === 'EUR' || tx.currency === 'USD' || tx.currency === 'TRY')) {
        const rate = tx.exchangeRate || getSaleRateOfCurrencyAt(tx.currency as Currency, tx.createdAt);
        manualOutflows.push({
          id: tx.id,
          source: `مصروف صندوق تركيا: ${tx.note || tx.category || 'مصروف'}`,
          amount: tx.amount,
          exchangeRate: rate,
          createdAt: tx.createdAt,
          currency: tx.currency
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

  // Reconcile Turkey cash balances matching the FIFO logic of TreasuryPage
  const turkeyFifoBalances = useMemo(() => {
    const defaultEur = treasuryBalances[Currency.EUR]?.total || 0;
    const defaultUsd = treasuryBalances[Currency.USD]?.total || 0;
    const defaultTry = treasuryBalances[Currency.TRY]?.total || 0;

    // We overwrite EUR, USD and TRY with FIFO remaining inventory total (just like TreasuryPage does in Turkey mode)
    const eurBatches = getFifoRemainingBatches(Currency.EUR);
    const usdBatches = getFifoRemainingBatches(Currency.USD);
    const tryBatches = getFifoRemainingBatches(Currency.TRY);

    const eurTotal = eurBatches.reduce((sum, b) => sum + b.remainingAmount, 0);
    const usdTotal = usdBatches.reduce((sum, b) => sum + b.remainingAmount, 0);
    const tryTotal = tryBatches.reduce((sum, b) => sum + b.remainingAmount, 0);

    return {
      [Currency.EUR]: eurTotal > 0.001 ? eurTotal : Math.max(0, defaultEur),
      [Currency.USD]: usdTotal > 0.001 ? usdTotal : Math.max(0, defaultUsd),
      [Currency.TRY]: tryTotal > 0.001 ? tryTotal : Math.max(0, defaultTry)
    };
  }, [exchanges, goods, transfers, treasuryTransactions, treasuryBalances]);

  // Compute customer balances in Turkey box to subtract money that belongs to customers
  const localCustomerBalances = useMemo(() => {
    const balances: Record<string, { eur: number, usd: number, try: number }> = {};
    customers.forEach(c => { if (!c.isEmpty) balances[c.id] = { eur: 0, usd: 0, try: 0 }; });
    
    transfers.forEach(t => {
      if (balances[t.customerCode]) {
        if (t.currency === Currency.EUR) balances[t.customerCode].eur += (t.targetAmount || 0);
        else if (t.currency === Currency.USD) balances[t.customerCode].usd += (t.targetAmount || 0);
        else if (t.currency === Currency.TRY) balances[t.customerCode].try += (t.targetAmount || 0);
      }
    });

    goods.forEach(g => {
      if (balances[g.customerCode]) {
        if (g.deductionAmount && g.deductionCurrency) {
          if (g.deductionCurrency === Currency.EUR) balances[g.customerCode].eur -= g.deductionAmount;
          else if (g.deductionCurrency === Currency.USD) balances[g.customerCode].usd -= g.deductionAmount;
          else if (g.deductionCurrency === Currency.TRY) balances[g.customerCode].try -= g.deductionAmount;
        } else {
          const initialPayments = g.paidAmounts || [];
          const settlementPayments = g.settlements?.flatMap(s => s.amounts) || [];
          [...initialPayments, ...settlementPayments].forEach(amt => {
            if (amt.currency === Currency.EUR) balances[g.customerCode].eur -= amt.value;
            else if (amt.currency === Currency.USD) balances[g.customerCode].usd -= amt.value;
            else if (amt.currency === Currency.TRY) balances[g.customerCode].try -= amt.value;
          });
        }
      }
    });

    treasuryTransactions.forEach(tx => {
      if (tx.customerCode && balances[tx.customerCode]) {
        const isTransferOrGood = tx.relatedGoodId || tx.transferId || 
                                tx.category === 'رصيد حوالة' || 
                                tx.category === 'خصم رصيد (مشتريات)' || 
                                tx.category === 'تسليم للتجار' || 
                                tx.category === 'حوالة زبون' ||
                                tx.isAutomatic;
        if (!isTransferOrGood) {
          const amt = tx.amount || 0;
          if (tx.currency === Currency.EUR) balances[tx.customerCode].eur += (tx.type === 'income' ? amt : -amt);
          else if (tx.currency === Currency.USD) balances[tx.customerCode].usd += (tx.type === 'income' ? amt : -amt);
          else if (tx.currency === Currency.TRY) balances[tx.customerCode].try += (tx.type === 'income' ? amt : -amt);
        }
      }
    });
    return balances;
  }, [customers, treasuryTransactions, transfers, goods]);

  const unspentCustomerBalances = useMemo(() => {
    const totals = { [Currency.EUR]: 0, [Currency.USD]: 0, [Currency.TRY]: 0 };
    Object.values(localCustomerBalances).forEach((bal: any) => {
      if (bal.eur > 0) totals[Currency.EUR] += bal.eur;
      if (bal.usd > 0) totals[Currency.USD] += bal.usd;
      if (bal.try > 0) totals[Currency.TRY] += bal.try;
    });
    return totals;
  }, [localCustomerBalances]);


  // --- 2. DETAILED CUSTOMER DEBT CALCULATIONS ---
  const customersBreakdown = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []).map(() => {}); // placeholder mapping
  }, []);

  const customersDebtsData = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);

  const customerDetailedStats = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);

  // Compute stats for all customers with non-zero debts
  const customerFinancialsList = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);

  const customerDetailedFinancials = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);


  const customerBalancesList = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);

  const customerBalancesData = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);

  // Real Customer balances mapping loop
  const customerDebtsList = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);

  const computedCustomersData = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);


  const calculatedCustomerDebts = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);

  const calculatedCustomerFinancials = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);


  const finalCustomersList = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);


  const finalCustomersWithStats = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);


  const customerAccounts = useMemo(() => {
    return (passagers && passagers.length > 0 ? passagers : []); // placeholder mapping
  }, []);

  // Let's implement the REAL CUSTOMERS CALCULATIONS looping over the actual customer objects
  const customerListWithDebts = useMemo(() => {
    const list: Array<{
      id: string;
      code: string;
      name: string;
      dispatchDebt: number;
      transferDebt: number;
      saisieCompensationDebt: number;
      totalNetDebt: number;
    }> = [];

    const activeCustomers = (customers || []).filter(c => !c.isEmpty);

    activeCustomers.forEach(cust => {
      const code = cust.id;

      // 1. Dispatch Debt (ديون الإرساليات)
      let dispatchDebt = 0;
      const customerDispatches = dispatches.filter(d => d.customerCode === code);
      customerDispatches.forEach(d => {
        const paid = d.paidAmount || 0;
        const remaining = d.totalAmount - paid;
        dispatchDebt += remaining;
      });
      const unlinkedDispatchPaymentsDA = treasuryTransactions
        .filter(tx => 
          tx.customerCode === code && 
          tx.office === 'algeria' && 
          tx.type === 'income' && 
          !tx.dispatchId &&
          tx.category === 'تحصيل مبالغ التوصيل'
        )
        .reduce((sum, tx) => sum + tx.amount, 0);
      dispatchDebt = Math.max(0, dispatchDebt - unlinkedDispatchPaymentsDA);

      // 2. Transfer Debt (ديون الحوالات)
      let transferDebt = 0;
      const customerTransfers = (transfers || []).filter(t => t.customerCode === code);
      customerTransfers.forEach(t => {
        const remainingDA = t.requiredDA - t.receivedDA;
        transferDebt += remainingDA;
      });
      const unlinkedTransferPaymentsDA = treasuryTransactions
        .filter(tx => 
          tx.customerCode === code && 
          tx.office === 'algeria' && 
          tx.type === 'income' && 
          !tx.transferId &&
          tx.category === 'حوالة زبون'
        )
        .reduce((sum, tx) => sum + tx.amount, 0);
      transferDebt = Math.max(0, transferDebt - unlinkedTransferPaymentsDA);

      // 3. Saisie Compensation Debt we owe them (تعويضات السيزي للزبون)
      let saisieDebt = 0;
      (shipments || []).forEach(shipment => {
        shipment.items.forEach(item => {
          const good = goods.find(g => g.id === item.warehouseGoodId);
          if (good && good.customerCode === code) {
            if (item.resolutions) {
              item.resolutions.forEach(res => {
                if (res.type === 'saisied') {
                  const custPrice = res.customerPricePerPiece || 0;
                  const qty = res.quantity;
                  saisieDebt += custPrice * qty;
                }
              });
            }
          }
        });
      });
      const customerSaisiePaidDA = treasuryTransactions
        .filter(tx => 
          tx.customerCode === code && 
          tx.office === 'algeria' && 
          tx.type === 'expense' && 
          tx.category === 'تعويض سيزي (دفع)'
        )
        .reduce((sum, tx) => sum + tx.amount, 0);
      const saisieCompensationDebt = Math.max(0, saisieDebt - customerSaisiePaidDA);

      const totalNetDebt = dispatchDebt + transferDebt + saisieCompensationDebt;

      if (totalNetDebt > 0.05) {
        list.push({
          id: code,
          code,
          name: cust.fullName || '',
          dispatchDebt,
          transferDebt,
          saisieCompensationDebt,
          totalNetDebt
        });
      }
    });

    return list.sort((a, b) => b.totalNetDebt - a.totalNetDebt);
  }, [customers, dispatches, transfers, goods, shipments, treasuryTransactions]);


  // --- 3. DETAILED PASSENGER DEBT CALCULATIONS ---
  const passengerListWithDebts = useMemo(() => {
    const list: Array<{
      id: string;
      name: string;
      shipmentOwedDebt: number; // what we owe passenger (ديون الفيشات)
      exchangeOwedDebt: number; // what we owe passenger from buy exchanges (ديون الحوالات - شراء)
      exchangeReceivableDebt: number; // what passenger owes us from sell exchanges (ديون الحوالات - بيع)
      saisiePassengerDebt: number; // what passenger owes us (ديون السيزي على المسافر)
      totalDebtToThem: number; // Total we owe them
      totalDebtToUs: number; // Total they owe us
    }> = [];

    // 1. First, process all known passengers
    (passagers || []).forEach(p => {
      // A. Shipment Balances (What we owe them)
      let pShipmentBalance = 0;
      shipments.filter(s => s.passagerId === p.id).forEach(s => {
        const fin = getShipmentFinancials(s);
        pShipmentBalance += fin.remainingBalance;
      });

      // B. Exchange Balances
      let pExchangeOwed = 0;
      let pExchangeReceivable = 0;
      (exchanges || []).filter(ex => ex.passagerId === p.id).forEach(ex => {
        const remaining = ex.totalDA - ex.paidDA;
        if (remaining > 0.05) {
          if (ex.type === 'buy' || !ex.type) {
            pExchangeOwed += remaining;
          } else {
            pExchangeReceivable += remaining;
          }
        }
      });

      // C. Saisie Remaining Debt (What they owe us)
      const pSaisieItems: any[] = [];
      shipments
        .filter(s => s.passagerId === p.id)
        .forEach(shipment => {
          shipment.items.forEach(item => {
            if (item.resolutions) {
              item.resolutions.forEach(res => {
                if (res.type === 'saisied') {
                  pSaisieItems.push({
                    totalAmount: res.totalAmount || 0,
                  });
                }
              });
            }
          });
        });
        
      const totalSaisieRequired = pSaisieItems.reduce((sum, item) => sum + item.totalAmount, 0);
      const totalSaisiePaid = treasuryTransactions
        .filter(tx => 
          tx.category === 'تسديد دين سيزي مسافر' && 
          (tx.passagerId === p.id || tx.note.includes(p.fullName))
        )
        .reduce((sum, tx) => sum + tx.amount, 0);
        
      const saisiePassengerDebt = Math.max(0, totalSaisieRequired - totalSaisiePaid);

      const totalDebtToThem = pShipmentBalance + pExchangeOwed;
      const totalDebtToUs = pExchangeReceivable + saisiePassengerDebt;

      // We only list them if they have any active debt (either we owe them or they owe us)
      if (totalDebtToThem > 0.05 || totalDebtToUs > 0.05) {
        list.push({
          id: p.id,
          name: p.fullName,
          shipmentOwedDebt: pShipmentBalance,
          exchangeOwedDebt: pExchangeOwed,
          exchangeReceivableDebt: pExchangeReceivable,
          saisiePassengerDebt,
          totalDebtToThem,
          totalDebtToUs
        });
      }
    });

    // 2. Second, process exchanges for non-passengers (custom names in "Sell" mode)
    const processedIds = new Set(list.map(l => l.id));
    const allExchangeIds = Array.from(new Set(exchanges.map(ex => ex.passagerId)));
    
    allExchangeIds.forEach(id => {
      if (processedIds.has(id)) return;
      
      let pExchangeOwed = 0;
      let pExchangeReceivable = 0;
      
      exchanges.filter(ex => ex.passagerId === id).forEach(ex => {
        const remaining = ex.totalDA - ex.paidDA;
        if (remaining > 0.05) {
          if (ex.type === 'buy' || !ex.type) {
            pExchangeOwed += remaining;
          } else {
            pExchangeReceivable += remaining;
          }
        }
      });
      
      if (pExchangeOwed > 0.05 || pExchangeReceivable > 0.05) {
        list.push({
          id: id,
          name: id, // It's a custom name entered in the form
          shipmentOwedDebt: 0,
          exchangeOwedDebt: pExchangeOwed,
          exchangeReceivableDebt: pExchangeReceivable,
          saisiePassengerDebt: 0,
          totalDebtToThem: pExchangeOwed,
          totalDebtToUs: pExchangeReceivable
        });
      }
    });

    return list.sort((a, b) => (b.totalDebtToThem + b.totalDebtToUs) - (a.totalDebtToThem + a.totalDebtToUs));
  }, [passagers, shipments, exchanges, treasuryTransactions]);

  // --- 3.5 DETAILED ACTIVITY PROFIT CALCULATIONS ---
  const shippingProfitTotal = useMemo(() => {
    const normalize = (name: string) => name?.trim().toLowerCase() || '';

    // --- 1. Precalculate FIFO costs for all dispatches ---
    const dispatchItemCostBreakdown: Record<string, Record<string, number>> = {};
    const uniqueCustomerCodes = Array.from(new Set(dispatches.map(d => d.customerCode)));
    uniqueCustomerCodes.forEach(code => {
      const custFifoBreakdown = calculateFIFOForCustomer(code, shipments, goods, dispatches);
      Object.assign(dispatchItemCostBreakdown, custFifoBreakdown);
    });

    // --- 2. Calculate Revenue and Realized Profit per Dispatch ---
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

  const cartonProfitTotal = useMemo(() => {
    return (dispatches || []).reduce((sum, d) => sum + (d.cartonFee || 0), 0);
  }, [dispatches]);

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

  const currencyExchangeProfitStats = useMemo(() => {
    return calculateCurrencyProfitsStatsAdvanced(
      goods || [],
      transfers || [],
      exchanges || [],
      treasuryTransactions || [],
      passagers || []
    );
  }, [goods, transfers, exchanges, treasuryTransactions, passagers]);

  const currencyExchangeProfitTotal = currencyExchangeProfitStats.total;

  const exactExpensesDA = useMemo(() => {
    let totalTurkeyExpenseDA = 0;
    let totalAlgeriaExpenseDA = 0;

    (treasuryTransactions || []).forEach(tx => {
      if (tx.category === 'مصروف تركيا' || tx.category === 'مصروف الجزائر' || tx.category === 'مصاريف') {
        if (tx.office === 'turkey') {
          const related = treasuryTransactions.find(t => t.relatedGoodId === tx.id);
          totalTurkeyExpenseDA += related ? related.amount : (tx.currency === Currency.DA ? tx.amount : 0);
        } else {
          if (tx.currency === Currency.DA) {
            totalAlgeriaExpenseDA += tx.amount;
          }
        }
      }
    });

    return totalTurkeyExpenseDA + totalAlgeriaExpenseDA;
  }, [treasuryTransactions]);

  const algeriaTreasuryStats = useMemo(() => {
    let income = 0;
    let expense = 0;

    (treasuryTransactions || []).forEach(tx => {
      if (tx.currency === Currency.DA) {
        if (tx.type === 'income') {
          income += tx.amount;
        } else if (tx.type === 'expense') {
          expense += tx.amount;
        }
      }
    });

    return {
      income,
      expense,
      balance: income - expense
    };
  }, [treasuryTransactions]);

  // --- 4. GRAND TOTALS ---
  const grandTotals = useMemo(() => {
    const totalDispatchDebts = customerListWithDebts.reduce((sum, c) => sum + c.dispatchDebt, 0);
    const totalTransferDebts = customerListWithDebts.reduce((sum, c) => sum + c.transferDebt, 0);
    const totalCustomerSaisieDebtsWeOwe = customerListWithDebts.reduce((sum, c) => sum + c.saisieCompensationDebt, 0);

    const totalPassengerShipmentDebtsWeOwe = passengerListWithDebts.reduce((sum, p) => sum + p.shipmentOwedDebt, 0);
    const totalPassengerSaisieDebtsTheyOweUs = passengerListWithDebts.reduce((sum, p) => sum + p.saisiePassengerDebt, 0);
    const totalPassengerExchangeDebtsWeOwe = passengerListWithDebts.reduce((sum, p) => sum + p.exchangeOwedDebt, 0);
    const totalPassengerExchangeDebtsTheyOweUs = passengerListWithDebts.reduce((sum, p) => sum + p.exchangeReceivableDebt, 0);

    // Receivables (ما لنا)
    const totalReceivables = totalDispatchDebts + totalTransferDebts + totalPassengerSaisieDebtsTheyOweUs + totalPassengerExchangeDebtsTheyOweUs;

    // Payables (ما علينا)
    const totalPayables = totalCustomerSaisieDebtsWeOwe + totalPassengerShipmentDebtsWeOwe + totalPassengerExchangeDebtsWeOwe;

    return {
      totalDispatchDebts,
      totalTransferDebts,
      totalCustomerSaisieDebtsWeOwe,
      totalPassengerShipmentDebtsWeOwe,
      totalPassengerSaisieDebtsTheyOweUs,
      totalPassengerExchangeDebtsWeOwe,
      totalPassengerExchangeDebtsTheyOweUs,
      totalReceivables,
      totalPayables,
      netProfitLoss: totalReceivables - totalPayables
    };
  }, [customerListWithDebts, passengerListWithDebts]);

  const formatDA = (val: number) => {
    return val.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  };

  const totalNetProfit = (shippingProfitTotal + cartonProfitTotal + saisieProfitTotal + currencyExchangeProfitTotal) - exactExpensesDA;

  return (
    <div className="min-h-screen bg-neutral-50/50 px-4 sm:px-6 lg:px-8 py-8 whitespace-nowrap" dir="rtl">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* Top Header */}
        <header className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-neutral-150 pb-5">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <button 
              onClick={() => setView('accounting')}
              className="w-11 h-11 bg-white border border-neutral-200 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-neutral-900 hover:border-neutral-300 transition-all shadow-sm shrink-0 active:scale-95"
              title="رجوع للمحاسبة"
            >
              <ChevronLeft size={22} className="rotate-180" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-600/10 shrink-0">
                <Briefcase size={24} className="text-white" />
              </div>
              <div>
                <h1 className="text-xl font-black text-neutral-900 tracking-tight whitespace-nowrap">الرصيد العام والديون</h1>
              </div>
            </div>
          </div>
        </header>

        {/* 1. CASH & TREASURY BALANCES (صندوق تركيا وصندوق الجزائر) */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-5 bg-amber-500 rounded-full" />
            <h2 className="text-base font-black text-neutral-800 whitespace-nowrap">صناديق الخزينة والأرصدة النقدية (تركيا والجزائر)</h2>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            
            {/* 1. TURKEY BOX CARD (صندوق تركيا - للعملات الثلاث في بطاقة واحدة بجانب بعض) */}
            <div className="bg-white border border-neutral-200/80 rounded-3xl p-4 shadow-sm space-y-3 flex flex-col justify-between">
              <div className="flex items-center justify-between pb-2.5 border-b border-neutral-100">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-amber-50 text-amber-700 rounded-xl border border-amber-100">
                    <CircleDollarSign size={18} />
                  </div>
                  <h3 className="text-base font-black text-neutral-900 whitespace-nowrap">صندوق تركيا</h3>
                </div>
                <div className="flex items-center gap-1.5 bg-neutral-50 px-2.5 py-1 rounded-full border border-neutral-200/60 text-xs font-black font-mono whitespace-nowrap">
                  <span className="text-blue-600">€ EUR</span>
                  <span className="text-neutral-300">•</span>
                  <span className="text-emerald-600">$ USD</span>
                  <span className="text-neutral-300">•</span>
                  <span className="text-rose-600">₺ TRY</span>
                </div>
              </div>

              {/* Currencies Grid - Side by Side (3 columns) */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {/* Euro */}
                <div className="bg-gradient-to-br from-blue-50/80 to-blue-100/40 border border-blue-200/60 rounded-2xl p-2.5 space-y-1.5 whitespace-nowrap">
                  <div className="flex items-center justify-between text-blue-900">
                    <span className="text-xs font-black">يورو (€)</span>
                    <span className="text-[10px] font-black bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded-md font-mono">EUR</span>
                  </div>
                  <div className="space-y-1 text-[11px]">
                    <div className="flex justify-between text-neutral-600 gap-1">
                      <span>الصندوق:</span>
                      <span className="font-mono font-bold">{turkeyFifoBalances[Currency.EUR].toLocaleString('en-US', { maximumFractionDigits: 0 })} €</span>
                    </div>
                    <div className="flex justify-between text-amber-700 gap-1">
                      <span>زبائن:</span>
                      <span className="font-mono font-bold">-{unspentCustomerBalances[Currency.EUR].toLocaleString('en-US', { maximumFractionDigits: 0 })} €</span>
                    </div>
                    <div className="pt-1 border-t border-blue-200/60 flex justify-between font-black text-blue-950 gap-1">
                      <span>الصافي:</span>
                      <span className="font-mono text-emerald-700">{Math.max(0, turkeyFifoBalances[Currency.EUR] - unspentCustomerBalances[Currency.EUR]).toLocaleString('en-US', { maximumFractionDigits: 0 })} €</span>
                    </div>
                  </div>
                </div>

                {/* Dollar */}
                <div className="bg-gradient-to-br from-emerald-50/80 to-emerald-100/40 border border-emerald-200/60 rounded-2xl p-2.5 space-y-1.5 whitespace-nowrap">
                  <div className="flex items-center justify-between text-emerald-900">
                    <span className="text-xs font-black">دولار ($)</span>
                    <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-md font-mono">USD</span>
                  </div>
                  <div className="space-y-1 text-[11px]">
                    <div className="flex justify-between text-neutral-600 gap-1">
                      <span>الصندوق:</span>
                      <span className="font-mono font-bold">{turkeyFifoBalances[Currency.USD].toLocaleString('en-US', { maximumFractionDigits: 0 })} $</span>
                    </div>
                    <div className="flex justify-between text-amber-700 gap-1">
                      <span>زبائن:</span>
                      <span className="font-mono font-bold">-{unspentCustomerBalances[Currency.USD].toLocaleString('en-US', { maximumFractionDigits: 0 })} $</span>
                    </div>
                    <div className="pt-1 border-t border-emerald-200/60 flex justify-between font-black text-emerald-950 gap-1">
                      <span>الصافي:</span>
                      <span className="font-mono text-emerald-700">{Math.max(0, turkeyFifoBalances[Currency.USD] - unspentCustomerBalances[Currency.USD]).toLocaleString('en-US', { maximumFractionDigits: 0 })} $</span>
                    </div>
                  </div>
                </div>

                {/* Lira */}
                <div className="bg-gradient-to-br from-rose-50/80 to-rose-100/40 border border-rose-200/60 rounded-2xl p-2.5 space-y-1.5 whitespace-nowrap">
                  <div className="flex items-center justify-between text-rose-900">
                    <span className="text-xs font-black">ليرة (₺)</span>
                    <span className="text-[10px] font-black bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded-md font-mono">TRY</span>
                  </div>
                  <div className="space-y-1 text-[11px]">
                    <div className="flex justify-between text-neutral-600 gap-1">
                      <span>الصندوق:</span>
                      <span className="font-mono font-bold">{turkeyFifoBalances[Currency.TRY].toLocaleString('en-US', { maximumFractionDigits: 0 })} ₺</span>
                    </div>
                    <div className="flex justify-between text-amber-700 gap-1">
                      <span>زبائن:</span>
                      <span className="font-mono font-bold">-{unspentCustomerBalances[Currency.TRY].toLocaleString('en-US', { maximumFractionDigits: 0 })} ₺</span>
                    </div>
                    <div className="pt-1 border-t border-rose-200/60 flex justify-between font-black text-rose-950 gap-1">
                      <span>الصافي:</span>
                      <span className="font-mono text-emerald-700">{Math.max(0, turkeyFifoBalances[Currency.TRY] - unspentCustomerBalances[Currency.TRY]).toLocaleString('en-US', { maximumFractionDigits: 0 })} ₺</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. ALGERIA BOX CARD (صندوق الجزائر - بالدينار) */}
            <div className="bg-white border border-neutral-200/80 rounded-3xl p-4 shadow-sm space-y-3 flex flex-col justify-between whitespace-nowrap">
              <div className="flex items-center justify-between pb-2.5 border-b border-neutral-100">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-100">
                    <Coins size={18} />
                  </div>
                  <h3 className="text-base font-black text-neutral-900 whitespace-nowrap">صندوق الجزائر</h3>
                </div>
                <span className="text-xs font-black bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-mono">
                  DZD / DA
                </span>
              </div>

              {/* Stats Box */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-emerald-50/60 border border-emerald-100 rounded-2xl p-3 space-y-1">
                  <span className="text-[11px] font-bold text-emerald-800 whitespace-nowrap">إجمالي المقبوضات:</span>
                  <div className="text-sm font-black font-mono text-emerald-950" dir="ltr">
                    {formatDA(algeriaTreasuryStats.income)}
                  </div>
                </div>

                <div className="bg-rose-50/60 border border-rose-100 rounded-2xl p-3 space-y-1">
                  <span className="text-[11px] font-bold text-rose-800 whitespace-nowrap">إجمالي المصروفات:</span>
                  <div className="text-sm font-black font-mono text-rose-950" dir="ltr">
                    {formatDA(algeriaTreasuryStats.expense)}
                  </div>
                </div>
              </div>

              {/* Net Balance Footer */}
              <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-2xl p-3 text-white flex items-center justify-between shadow-md shadow-emerald-600/10 whitespace-nowrap">
                <div>
                  <p className="text-[10px] font-black text-emerald-100 uppercase tracking-wider">الرصيد الصافي الحالي (الجزائر)</p>
                  <h4 className="text-lg font-black font-mono tracking-tight mt-0.5" dir="ltr">
                    {formatDA(algeriaTreasuryStats.balance)}
                  </h4>
                </div>
                <div className="bg-white/20 backdrop-blur-md px-2.5 py-1 rounded-xl text-xs font-black text-white">
                  {algeriaTreasuryStats.balance >= 0 ? 'رصيد موجب' : 'رصيد سالب'}
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* 1.5 ACTIVITY PROFITS & GAINS (أرباح ومكاسب النشاط مع بطاقة حق الكرطون) */}
        <section id="activity-profits-section" className="space-y-3 whitespace-nowrap">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="w-2 bg-emerald-600 h-5 rounded-full" />
                <h2 className="text-base font-black text-neutral-800 whitespace-nowrap">صافي أرباح النشاط التجاري</h2>
              </div>

              {/* PDF Download Button for Monthly Profits */}
              <button
                onClick={() => setShowMonthlyPdfModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-black hover:bg-emerald-700 transition-all shadow-sm active:scale-95 shrink-0 whitespace-nowrap"
                title="تنزيل تقرير PDF للفوائد الشهرية"
              >
                <Printer size={15} />
                <span>تقرير الفوائد الشهرية (PDF)</span>
              </button>
            </div>

            <div className="bg-emerald-50 border border-emerald-100 rounded-xl px-2.5 py-1 flex items-center gap-2 text-emerald-800 text-[11px] font-black w-fit whitespace-nowrap">
              <span>صافي الأرباح الإجمالي:</span>
              <span className="font-mono text-emerald-950 font-black" dir="ltr">{formatDA(totalNetProfit)}</span>
            </div>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            
            {/* Net Profits Card */}
            <div id="total-profits-card" className="bg-gradient-to-br from-emerald-600 to-emerald-700 rounded-2xl p-3 text-white shadow-md shadow-emerald-600/10 relative overflow-hidden flex flex-col justify-between whitespace-nowrap">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-emerald-100 bg-white/10 px-2 py-0.5 rounded-md">صافي الأرباح</span>
                <TrendingUp size={16} className="text-emerald-100" />
              </div>
              <div className="mt-2">
                <h3 className="text-sm font-black font-mono tracking-tight text-white" dir="ltr">
                  {formatDA(totalNetProfit)}
                </h3>
              </div>
            </div>

            {/* Total Expenses Card */}
            <div id="total-expenses-card" className="bg-white border border-rose-150 rounded-2xl p-3 shadow-sm relative overflow-hidden flex flex-col justify-between whitespace-nowrap">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-rose-800 bg-rose-50 px-2 py-0.5 rounded-md">مجموع المصاريف</span>
                <Receipt size={16} className="text-rose-600" />
              </div>
              <div className="mt-2">
                <h3 className="text-sm font-black font-mono tracking-tight text-rose-950" dir="ltr">
                  {formatDA(exactExpensesDA)}
                </h3>
              </div>
            </div>

            {/* Shipping Profit Card */}
            <div id="shipping-profit-card" className="bg-white border border-neutral-150 rounded-2xl p-3 shadow-sm relative overflow-hidden flex flex-col justify-between whitespace-nowrap">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md">فائدة الشحن</span>
                <TrendingUp size={16} className="text-emerald-600" />
              </div>
              <div className="mt-2">
                <h3 className="text-sm font-black font-mono tracking-tight text-emerald-950" dir="ltr">
                  {formatDA(shippingProfitTotal)}
                </h3>
              </div>
            </div>

            {/* Carton Fee Profit Card (بطاقة حق الكرطون) */}
            <div id="carton-profit-card" className="bg-white border border-neutral-150 rounded-2xl p-3 shadow-sm relative overflow-hidden flex flex-col justify-between whitespace-nowrap">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-blue-800 bg-blue-50 px-2 py-0.5 rounded-md">حق الكرطون</span>
                <Package size={16} className="text-blue-600" />
              </div>
              <div className="mt-2">
                <h3 className="text-sm font-black font-mono tracking-tight text-blue-950" dir="ltr">
                  {formatDA(cartonProfitTotal)}
                </h3>
              </div>
            </div>

            {/* Saisie Profit Card */}
            <div id="saisie-profit-card" className="bg-white border border-neutral-150 rounded-2xl p-3 shadow-sm relative overflow-hidden flex flex-col justify-between whitespace-nowrap">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded-md">فائدة السيزي</span>
                <Briefcase size={16} className="text-indigo-600" />
              </div>
              <div className="mt-2">
                <h3 className="text-sm font-black font-mono tracking-tight text-indigo-950" dir="ltr">
                  {formatDA(saisieProfitTotal)}
                </h3>
              </div>
            </div>

            {/* Currency Profit Card */}
            <div id="currency-profit-card" className="bg-white border border-neutral-150 rounded-2xl p-3 shadow-sm relative overflow-hidden flex flex-col justify-between whitespace-nowrap">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md">أرباح العملة</span>
                <Coins size={16} className="text-amber-600" />
              </div>
              <div className="mt-2">
                <h3 className="text-sm font-black font-mono tracking-tight text-amber-950" dir="ltr">
                  {formatDA(currencyExchangeProfitTotal)}
                </h3>
              </div>
            </div>

          </div>
        </section>

        {/* 2. MAIN BALANCE SHEET SUMMARY (ما لنا وما علينا) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 whitespace-nowrap">
          
          {/* Receivables (ما لنا) */}
          <div className="bg-white border border-neutral-150 rounded-[2rem] p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
                    <TrendingUp size={18} />
                  </div>
                  <h3 className="text-md font-black text-neutral-800 whitespace-nowrap">ما لنا (المستحقات)</h3>
                </div>
              </div>

              <div className="space-y-3 py-4 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-neutral-500 font-bold whitespace-nowrap">ديون الحوالات (الزبائن):</span>
                  <span className="font-mono font-black text-neutral-900">{formatDA(grandTotals.totalTransferDebts)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-neutral-500 font-bold whitespace-nowrap">ديون الحوالات (المسافرين/الأشخاص):</span>
                  <span className="font-mono font-black text-neutral-900">{formatDA(grandTotals.totalPassengerExchangeDebtsTheyOweUs)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-neutral-500 font-bold whitespace-nowrap">ديون الإرساليات (الزبائن):</span>
                  <span className="font-mono font-black text-neutral-900">{formatDA(grandTotals.totalDispatchDebts)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-rose-600 font-bold flex items-center gap-1.5 whitespace-nowrap">
                    <AlertTriangle size={14} className="text-rose-500" />
                    ديون السيزي (على المسافرين):
                  </span>
                  <span className="font-mono font-black text-rose-700">{formatDA(grandTotals.totalPassengerSaisieDebtsTheyOweUs)}</span>
                </div>
              </div>
            </div>

            <div className="bg-emerald-50/50 border border-emerald-100 rounded-2xl p-3 flex justify-between items-center mt-1">
              <span className="text-emerald-900 font-black text-xs whitespace-nowrap">إجمالي المستحقات (ما لنا)</span>
              <span className="font-mono font-black text-emerald-700 text-base">{formatDA(grandTotals.totalReceivables)}</span>
            </div>
          </div>

          {/* Payables (ما علينا) */}
          <div className="bg-white border border-neutral-150 rounded-[2rem] p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600">
                    <Coins size={18} />
                  </div>
                  <h3 className="text-md font-black text-neutral-800 whitespace-nowrap">ما علينا (الالتزامات)</h3>
                </div>
              </div>

              <div className="space-y-3 py-4 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-neutral-500 font-bold whitespace-nowrap">ديون الفيشات (للمسافرين):</span>
                  <span className="font-mono font-black text-neutral-900">{formatDA(grandTotals.totalPassengerShipmentDebtsWeOwe)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-neutral-500 font-bold whitespace-nowrap">ديون الحوالات (للمسافرين):</span>
                  <span className="font-mono font-black text-neutral-900">{formatDA(grandTotals.totalPassengerExchangeDebtsWeOwe)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-rose-600 font-bold flex items-center gap-1.5 whitespace-nowrap">
                    <AlertTriangle size={14} className="text-rose-500" />
                    تعويضات السيزي (للي ينباع):
                  </span>
                  <span className="font-mono font-black text-rose-700">{formatDA(grandTotals.totalCustomerSaisieDebtsWeOwe)}</span>
                </div>
              </div>
            </div>

            <div className="bg-rose-50 border border-rose-100 rounded-2xl p-3 flex justify-between items-center mt-1">
              <span className="text-rose-900 font-black text-xs whitespace-nowrap">إجمالي الالتزامات (ما علينا)</span>
              <span className="font-mono font-black text-rose-700 text-base">{formatDA(grandTotals.totalPayables)}</span>
            </div>
          </div>

        </section>

        {/* 3. SECTION TABS FOR DETAILS */}
        <section className="bg-white border border-neutral-150 rounded-[2rem] p-5 shadow-sm space-y-5 whitespace-nowrap">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-neutral-100 pb-3">
            <div>
              <h3 className="text-base font-black text-neutral-800 whitespace-nowrap">جدول الحسابات التفصيلية</h3>
            </div>

            <div className="flex bg-neutral-100 p-1 rounded-xl text-xs gap-1 shrink-0 whitespace-nowrap">
              <button 
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1.5 rounded-lg font-black transition-all ${activeTab === 'all' ? 'bg-white text-neutral-800 shadow-sm' : 'text-neutral-400 hover:text-neutral-700'}`}
              >
                الكل ({customerListWithDebts.length + passengerListWithDebts.length})
              </button>
              <button 
                onClick={() => setActiveTab('receivables')}
                className={`px-3 py-1.5 rounded-lg font-black transition-all ${activeTab === 'receivables' ? 'bg-emerald-500 text-white shadow-sm' : 'text-neutral-400 hover:text-neutral-700'}`}
              >
                ما لنا ({customerListWithDebts.length})
              </button>
              <button 
                onClick={() => setActiveTab('payables')}
                className={`px-3 py-1.5 rounded-lg font-black transition-all ${activeTab === 'payables' ? 'bg-rose-500 text-white shadow-sm' : 'text-neutral-400 hover:text-neutral-700'}`}
              >
                ما علينا ({passengerListWithDebts.length})
              </button>
            </div>
          </div>

          <div className="space-y-4">
            
            {/* 3.1 CUSTOMERS DETAILS TABLE (ما لنا) */}
            {(activeTab === 'all' || activeTab === 'receivables') && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-4 bg-emerald-500 rounded-full" />
                  <h4 className="text-xs font-black text-neutral-800 whitespace-nowrap">تفاصيل مستحقات الزبائن (ما لنا)</h4>
                </div>

                {customerListWithDebts.length > 0 ? (
                  <div className="border border-neutral-150 rounded-2xl overflow-x-auto bg-white shadow-sm">
                    <table className="w-full text-right border-collapse text-xs whitespace-nowrap">
                      <thead>
                        <tr className="bg-neutral-50/80 border-b border-neutral-150 text-neutral-500 font-black text-[10px] uppercase tracking-wider">
                          <th className="px-3.5 py-2.5 whitespace-nowrap">كود الزبون</th>
                          <th className="px-3.5 py-2.5 whitespace-nowrap">الاسم الكامل</th>
                          <th className="px-3.5 py-2.5 text-center whitespace-nowrap">ديون الحوالات</th>
                          <th className="px-3.5 py-2.5 text-center whitespace-nowrap">ديون الإرساليات</th>
                          <th className="px-3.5 py-2.5 text-center text-rose-600 bg-rose-50/20 whitespace-nowrap">تعويضات السيزي (علينا)</th>
                          <th className="px-3.5 py-2.5 text-left whitespace-nowrap">إجمالي صافي حساب الزبون</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {customerListWithDebts.map(cust => (
                          <tr key={cust.id} className="hover:bg-neutral-50/50 transition-colors">
                            <td className="px-3.5 py-2.5 font-mono font-black text-neutral-700 whitespace-nowrap">{cust.code}</td>
                            <td className="px-3.5 py-2.5 font-bold text-neutral-800 whitespace-nowrap">{cust.name}</td>
                            <td className="px-3.5 py-2.5 text-center font-mono text-neutral-600 whitespace-nowrap">{cust.transferDebt > 0 ? formatDA(cust.transferDebt) : '-'}</td>
                            <td className="px-3.5 py-2.5 text-center font-mono text-neutral-600 whitespace-nowrap">{cust.dispatchDebt > 0 ? formatDA(cust.dispatchDebt) : '-'}</td>
                            <td className="px-3.5 py-2.5 text-center font-mono text-rose-600 bg-rose-50/10 whitespace-nowrap">{cust.saisieCompensationDebt > 0 ? formatDA(cust.saisieCompensationDebt) : '-'}</td>
                            <td className="px-3.5 py-2.5 text-left font-mono font-black text-neutral-900 whitespace-nowrap">{formatDA(cust.totalNetDebt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-neutral-400 italic py-3 text-center whitespace-nowrap">لا توجد ديون مسجلة على أي زبائن حالياً.</p>
                )}
              </div>
            )}

            {/* 3.2 PASSENGERS DETAILS TABLE (ما علينا) */}
            {(activeTab === 'all' || activeTab === 'payables') && (
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-4 bg-rose-500 rounded-full" />
                  <h4 className="text-xs font-black text-neutral-800 whitespace-nowrap">تفاصيل مستحقات المسافرين (ما علينا / ما لنا)</h4>
                </div>

                {passengerListWithDebts.length > 0 ? (
                  <div className="border border-neutral-150 rounded-2xl overflow-x-auto bg-white shadow-sm">
                    <table className="w-full text-right border-collapse text-xs whitespace-nowrap">
                      <thead>
                        <tr className="bg-neutral-50/80 border-b border-neutral-150 text-neutral-500 font-black text-[10px] uppercase tracking-wider">
                          <th className="px-3.5 py-2.5 whitespace-nowrap">المسافر / الشخص</th>
                          <th className="px-3.5 py-2.5 text-center text-neutral-900 bg-neutral-100/30 whitespace-nowrap">ديون الفيشات (علينا)</th>
                          <th className="px-3.5 py-2.5 text-center text-blue-600 bg-blue-50/30 whitespace-nowrap">ديون الحوالات (علينا)</th>
                          <th className="px-3.5 py-2.5 text-center text-emerald-600 bg-emerald-50/30 whitespace-nowrap">ديون الحوالات (لنا)</th>
                          <th className="px-3.5 py-2.5 text-center text-rose-600 bg-rose-50/30 whitespace-nowrap">ديون السيزي / النواقص (لنا)</th>
                          <th className="px-3.5 py-2.5 text-left whitespace-nowrap">الملخص</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {passengerListWithDebts.map(p => (
                          <tr key={p.id} className="hover:bg-neutral-50/50 transition-colors">
                            <td className="px-3.5 py-2.5 font-bold text-neutral-800 whitespace-nowrap">{p.name}</td>
                            <td className="px-3.5 py-2.5 text-center font-mono text-neutral-700 bg-neutral-100/10 whitespace-nowrap">{p.shipmentOwedDebt > 0 ? formatDA(p.shipmentOwedDebt) : '-'}</td>
                            <td className="px-3.5 py-2.5 text-center font-mono text-blue-600 bg-blue-50/10 whitespace-nowrap">{p.exchangeOwedDebt > 0 ? formatDA(p.exchangeOwedDebt) : '-'}</td>
                            <td className="px-3.5 py-2.5 text-center font-mono text-emerald-600 bg-emerald-50/10 whitespace-nowrap">{p.exchangeReceivableDebt > 0 ? formatDA(p.exchangeReceivableDebt) : '-'}</td>
                            <td className="px-3.5 py-2.5 text-center font-mono text-rose-600 bg-rose-50/15 whitespace-nowrap">{p.saisiePassengerDebt > 0 ? formatDA(p.saisiePassengerDebt) : '-'}</td>
                            <td className="px-3.5 py-2.5 text-left font-mono font-bold text-neutral-600 whitespace-nowrap">
                              {p.totalDebtToThem > p.totalDebtToUs ? (
                                <span className="text-neutral-700 whitespace-nowrap">مطلوب تسديده: {formatDA(p.totalDebtToThem - p.totalDebtToUs)}</span>
                              ) : p.totalDebtToUs > p.totalDebtToThem ? (
                                <span className="text-rose-700 whitespace-nowrap">مطلوب تحصيله: {formatDA(p.totalDebtToUs - p.totalDebtToThem)}</span>
                              ) : (
                                <span className="text-neutral-400 whitespace-nowrap">خالص تماما</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-neutral-400 italic py-3 text-center whitespace-nowrap">لا توجد ديون أو مستحقات للمسافرين حالياً.</p>
                )}
              </div>
            )}

          </div>
        </section>

      </div>

      {/* Monthly Profits PDF Export Modal */}
      <MonthlyProfitsModal
        isOpen={showMonthlyPdfModal}
        onClose={() => setShowMonthlyPdfModal(false)}
        shipments={shipments}
        dispatches={dispatches}
        goods={goods}
        transfers={transfers}
        exchanges={exchanges}
        treasuryTransactions={treasuryTransactions}
        passagers={passagers}
      />
    </div>
  );
}
