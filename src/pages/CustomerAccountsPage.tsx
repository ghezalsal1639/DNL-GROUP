import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, 
  ChevronLeft, 
  Wallet, 
  Coins, 
  Plus, 
  Minus, 
  AlertCircle, 
  Search, 
  Check, 
  Calendar,
  FileText,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingDown,
  ArrowLeftRight,
  History,
  Package,
  ArrowDown,
  Clock,
  Eye,
  X,
  DollarSign,
  Edit2
} from 'lucide-react';
import { Customer, Dispatch, Currency, TreasuryTransaction, Transfer, Good, TreasuryCategory, Passager, PassagerShipment } from '../types';
import { formatCentimes } from '../financialUtils';

interface CustomerAccountsPageProps {
  customers: Customer[];
  dispatches: Dispatch[];
  goods: Good[];
  customerBalances: Record<string, any>; // Left for props compatibility
  onUpdateBalances: (balances: Record<string, any>) => void; // Left for props compatibility
  onAddTransaction: (data: Omit<TreasuryTransaction, 'id' | 'createdAt'>) => void;
  onConfirmDispatchPayment: (dispatchId: string, receivedAmount: number, deliveryCompany?: string) => void;
  treasuryTransactions: TreasuryTransaction[];
  transfers?: Transfer[];
  onUpdateTransfers?: (transfers: Transfer[]) => void;
  setView: (view: any) => void;
  passagers?: Passager[];
  passagerShipments?: PassagerShipment[];
  setPassagerShipments?: React.Dispatch<React.SetStateAction<PassagerShipment[]>>;
  setTreasuryTransactions?: React.Dispatch<React.SetStateAction<TreasuryTransaction[]>>;
}

export default function CustomerAccountsPage({
  customers,
  dispatches,
  goods = [],
  customerBalances,
  onUpdateBalances,
  onAddTransaction,
  onConfirmDispatchPayment,
  treasuryTransactions = [],
  transfers = [],
  onUpdateTransfers,
  setView,
  passagers = [],
  passagerShipments = [],
  setPassagerShipments,
  setTreasuryTransactions
}: CustomerAccountsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerForDebts, setSelectedCustomerForDebts] = useState<Customer | null>(null);
  const [modalMode, setModalMode] = useState<'dispatches' | 'transfers' | 'statement'>('statement');
  const [detailTab, setDetailTab] = useState<'statement' | 'saisie'>('statement');
  const [showPaymentsHistory, setShowPaymentsHistory] = useState(false);
  
  // Quick Pay Modal States
  const [isQuickPayOpen, setIsQuickPayOpen] = useState(false);
  const [quickPayAmount, setQuickPayAmount] = useState('');

  // Dispatch Pay Form States
  const [payingDispatchId, setPayingDispatchId] = useState<string | null>(null);
  const [payAmountInput, setPayAmountInput] = useState('');
  const [payDeliveryCompany, setPayDeliveryCompany] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [saisiePrices, setSaisiePrices] = useState<Record<string, string>>({});
  const [saisieCompensations, setSaisieCompensations] = useState<Record<string, string>>({});

  const [isSaisiePayOpen, setIsSaisiePayOpen] = useState(false);
  const [saisiePayAmount, setSaisiePayAmount] = useState('');
  const [editingResolutionId, setEditingResolutionId] = useState<string | null>(null);

  // Filter out empty customer slots unless they have active records (e.g. dispatches, transfers, goods, or saisie)
  const activeCustomers = useMemo(() => {
    return customers.filter(c => {
      if (!c.isEmpty) return true;
      const code = c.id;
      
      // Check if this code has any dispatches
      const hasDispatches = (dispatches || []).some(d => d.customerCode === code);
      if (hasDispatches) return true;
      
      // Check if this code has any transfers
      const hasTransfers = (transfers || []).some(t => t.customerCode === code);
      if (hasTransfers) return true;
      
      // Check if this code has any goods in the warehouse
      const hasGoods = (goods || []).some(g => g.customerCode === code);
      if (hasGoods) return true;
      
      // Check if this code has any treasury transactions
      const hasTreasury = (treasuryTransactions || []).some(tx => tx.customerCode === code);
      if (hasTreasury) return true;
      
      // Check if this code has any saisie (seized items) in any shipment
      const hasSaisie = (passagerShipments || []).some(shipment => 
        (shipment.items || []).some(item => {
          const good = (goods || []).find(g => g.id === item.warehouseGoodId);
          if (good && good.customerCode === code) {
            return (item.resolutions || []).some(res => res.type === 'saisied');
          }
          return false;
        })
      );
      if (hasSaisie) return true;
      
      return false;
    });
  }, [customers, dispatches, transfers, goods, treasuryTransactions, passagerShipments]);

  // Calculate detailed financial info for each active customer
  const customerStats = useMemo(() => {
    return activeCustomers.map(customer => {
      const code = customer.id;
      
      // Find all dispatches for this customer
      const customerDispatches = dispatches.filter(d => d.customerCode === code);
      
      // Calculate total dispatch debt
      let totalDebtDA = 0;
      let unpaidDispatchesCount = 0;
      const unpaidList: Dispatch[] = [];

      customerDispatches.forEach(d => {
        const paid = d.paidAmount || 0;
        const remaining = d.totalAmount - paid;
        totalDebtDA += remaining;
        if (remaining > 0) {
          unpaidDispatchesCount++;
          unpaidList.push(d);
        }
      });

      // Subtract unlinked dispatch payments
      const unlinkedDispatchPaymentsDA = treasuryTransactions
        .filter(tx => 
          tx.customerCode === code && 
          tx.office === 'algeria' && 
          tx.type === 'income' && 
          !tx.dispatchId &&
          tx.category === 'تحصيل مبالغ التوصيل'
        )
        .reduce((sum, tx) => sum + tx.amount, 0);
      totalDebtDA = totalDebtDA - unlinkedDispatchPaymentsDA;

      // Find all transfers for this customer
      const customerTransfers = (transfers || []).filter(t => t.customerCode === code);

      // Calculate total transfer debt
      let totalTransferDebtDA = 0;
      let pendingTransfersCount = 0;
      const transferDebtsList: Transfer[] = [];

      customerTransfers.forEach(t => {
        const remainingDA = t.requiredDA - t.receivedDA;
        totalTransferDebtDA += remainingDA;
        if (remainingDA > 0.05) {
          pendingTransfersCount++;
          transferDebtsList.push(t);
        }
      });

      // Subtract unlinked transfer payments
      const unlinkedTransferPaymentsDA = treasuryTransactions
        .filter(tx => 
          tx.customerCode === code && 
          tx.office === 'algeria' && 
          tx.type === 'income' && 
          !tx.transferId &&
          tx.category === 'حوالة زبون'
        )
        .reduce((sum, tx) => sum + tx.amount, 0);
      totalTransferDebtDA = totalTransferDebtDA - unlinkedTransferPaymentsDA;

      // Calculate total general payments (unlinked payments that should reduce net debt)
      const generalPaymentsDA = treasuryTransactions
        .filter(tx => 
          tx.customerCode === code && 
          tx.office === 'algeria' && 
          tx.type === 'income' && 
          !tx.dispatchId && 
          !tx.transferId &&
          tx.category !== 'تحصيل مبالغ التوصيل' &&
          tx.category !== 'حوالة زبون'
        )
        .reduce((sum, tx) => sum + tx.amount, 0);

      // Find all seized items for this customer and calculate Saisie debt we owe them
      let customerSaisieDebtDA = 0;
      let hasUnpricedSaisie = false;
      (passagerShipments || []).forEach(shipment => {
        shipment.items.forEach(item => {
          const good = goods.find(g => g.id === item.warehouseGoodId);
          if (good && good.customerCode === code) {
            if (item.resolutions) {
              item.resolutions.forEach(res => {
                if (res.type === 'saisied') {
                  const custPrice = res.customerPricePerPiece || 0;
                  const qty = res.quantity;
                  customerSaisieDebtDA += custPrice * qty;
                  if (!custPrice || custPrice <= 0) {
                    hasUnpricedSaisie = true;
                  }
                }
              });
            }
          }
        });
      });

      // Calculate total Saisie payments made to this customer (Expenses from our side)
      const customerSaisiePaidDA = treasuryTransactions
        .filter(tx => 
          tx.customerCode === code && 
          tx.office === 'algeria' && 
          tx.type === 'expense' && 
          tx.category === 'تعويض سيزي (دفع)'
        )
        .reduce((sum, tx) => sum + tx.amount, 0);

      const customerSaisieRemainingDA = Math.max(0, customerSaisieDebtDA - customerSaisiePaidDA);

      // Check if customer has any goods remaining in the warehouse
      const hasWarehouseGoods = goods.some(g => {
        if (g.customerCode !== code) return false;
        const hasContents = g.contents && g.contents.length > 0;
        if (hasContents) {
          const allZero = g.contents.every(content => {
            const taken = (passagerShipments || []).reduce((sum, shipment) => {
              const itemsForThisContent = (shipment.items || []).filter(item => item.warehouseGoodId === g.id && item.contentId === content.id);
              return sum + itemsForThisContent.reduce((s, i) => s + i.quantity, 0);
            }, 0);
            const remaining = content.quantity - taken;
            return remaining <= 0;
          });
          return !allZero;
        }
        return true; // if no contents, assume it's still in warehouse
      });

      const hasAnyGoods = goods.some(g => g.customerCode === code);
      const hasAnyTransfers = (transfers || []).some(t => t.customerCode === code);
      const hasAnyDispatches = (dispatches || []).some(d => d.customerCode === code);
      const hasAnyTreasury = (treasuryTransactions || []).some(tx => tx.customerCode === code);

      // Net balance: (Dispatches + Transfers + Saisie)
      const netBalanceDA = totalDebtDA + totalTransferDebtDA + customerSaisieRemainingDA;

      return {
        customer,
        totalDebtDA,
        unpaidDispatchesCount,
        unpaidList,
        totalTransferDebtDA,
        pendingTransfersCount,
        transferDebtsList,
        generalPaymentsDA,
        customerSaisieRemainingDA,
        hasUnpricedSaisie,
        netBalanceDA,
        hasWarehouseGoods,
        hasAnyGoods,
        hasAnyTransfers,
        hasAnyDispatches,
        hasAnyTreasury
      };
    });
  }, [activeCustomers, dispatches, transfers, treasuryTransactions, passagerShipments, goods]);

  // Global Stat Cards
  const totalGlobalDebtDA = useMemo(() => {
    return customerStats.reduce((sum, item) => sum + item.netBalanceDA, 0);
  }, [customerStats]);

  const totalGlobalTransferDebtDA = useMemo(() => {
    return customerStats.reduce((sum, item) => sum + item.totalTransferDebtDA, 0);
  }, [customerStats]);

  const totalIndebtedCustomers = useMemo(() => {
    return customerStats.filter(item => 
      Math.abs(item.totalDebtDA) > 0.05 || 
      Math.abs(item.totalTransferDebtDA) > 0.05 || 
      item.customerSaisieRemainingDA > 0.05
    ).length;
  }, [customerStats]);

  const totalUnpaidInvoicesCount = useMemo(() => {
    return customerStats.reduce((sum, item) => sum + item.unpaidDispatchesCount, 0);
  }, [customerStats]);

  // Filtered stats based on search - showing customers who have debts OR non-zero balances OR goods in warehouse OR any activity (goods, transfers, dispatches, treasury)
  const filteredStats = useMemo(() => {
    const relevantStats = customerStats.filter(item => {
      const hasDebt = 
        Math.abs(item.totalDebtDA) > 0.05 || 
        Math.abs(item.totalTransferDebtDA) > 0.05 || 
        item.customerSaisieRemainingDA > 0.05;
      const balance = customerBalances[item.customer.id] || { eur: 0, usd: 0 };
      const hasBalance = Math.abs(balance.eur) > 0.01 || Math.abs(balance.usd) > 0.01;
      const hasWarehouseGoods = item.hasWarehouseGoods;
      const hasActivity = item.hasAnyGoods || item.hasAnyTransfers || item.hasAnyDispatches || item.hasAnyTreasury;
      return hasDebt || hasBalance || hasWarehouseGoods || hasActivity;
    });
    
    const q = searchQuery.trim().toLowerCase();
    if (!q) return relevantStats;
    return relevantStats.filter(item => 
      String(item.customer.id).toLowerCase().includes(q) || 
      String(item.customer.fullName || '').toLowerCase().includes(q)
    );
  }, [customerStats, searchQuery, customerBalances]);

  // Handle inline dispatch payment
  const handleConfirmDispatchPaymentInline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingDispatchId) return;
    const targetDispatch = dispatches.find(d => d.id === payingDispatchId);
    const remainingReq = targetDispatch ? (targetDispatch.totalAmount - (targetDispatch.paidAmount || 0)) : 0;
    const amt = parseFloat(payAmountInput) || 0;
    if (amt <= 0) return;

    if (amt > remainingReq + 0.001) {
      alert(`⚠️ تنبيه: المبلغ المدخل (${amt.toLocaleString()} دج) أكبر من المتبقي المطلوب (${remainingReq.toLocaleString()} دج)! لا يمكن إدخال مبلغ أكبر من المتبقي.`);
      return;
    }

    onConfirmDispatchPayment(payingDispatchId, amt, payDeliveryCompany);
    
    // Reset paying status
    setPayingDispatchId(null);
    setPayAmountInput('');
    setPayDeliveryCompany('');
  };

  const handleQuickPaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerForDebts) return;
    
    const amt = parseFloat(quickPayAmount) || 0;
    if (amt <= 0) return;

    // Find oldest unpaid dispatch
    const customerDispatches = dispatches.filter(d => d.customerCode === selectedCustomerForDebts.id);
    const oldestUnpaid = customerDispatches.find(d => (d.totalAmount - (d.paidAmount || 0)) > 0);
    
    if (oldestUnpaid) {
      onConfirmDispatchPayment(oldestUnpaid.id, amt, '');
    } else {
      // If no specific dispatch, add a general income transaction
      onAddTransaction({
        amount: amt,
        currency: Currency.DA,
        type: 'income',
        category: 'تحصيل مبالغ التوصيل',
        note: 'استلام مبلغ عام',
        customerCode: selectedCustomerForDebts.id,
        office: 'algeria'
      });
    }

    setIsQuickPayOpen(false);
    setQuickPayAmount('');
    setSelectedCustomerForDebts(null);
  };

  const handleSelectDispatchForPayment = (d: Dispatch, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation(); // Avoid triggering details closure/switches
    }
    setPayingDispatchId(d.id);
    const remaining = d.totalAmount - (d.paidAmount || 0);
    setPayAmountInput(remaining.toString());
    setPayDeliveryCompany(d.deliveryCompany || d.deliveryMethod || '');
  };

  // Get received payments for the selected customer in Algeria
  const customerPayments = useMemo(() => {
    if (!selectedCustomerForDebts) return [];
    return treasuryTransactions.filter(tx => 
      tx.customerCode === selectedCustomerForDebts.id && 
      tx.office === 'algeria' && 
      tx.type === 'income'
    ).sort((a, b) => b.createdAt - a.createdAt);
  }, [selectedCustomerForDebts, treasuryTransactions]);

  const customerSaisieItems = useMemo(() => {
    if (!selectedCustomerForDebts) return [];
    const code = selectedCustomerForDebts.id;
    const itemsList: Array<{
      shipmentId: string;
      shipmentNumber: string;
      itemId: string;
      contentName: string;
      quantity: number;
      seizedQuantity: number;
      pricePerPiece: number;
      totalAmount: number;
      customerCompensatedAmount: number;
      resolvedAt: number;
      resolutionId: string;
      passagerName: string;
    }> = [];

    passagerShipments.forEach(shipment => {
      const passager = passagers.find(p => p.id === shipment.passagerId);
      const passagerName = passager?.fullName || 'غير معروف';
      const shipmentNumber = shipment.shipmentNumber || shipment.id.substring(0, 6);

      shipment.items.forEach(item => {
        const good = goods.find(g => g.id === item.warehouseGoodId);
        if (good && good.customerCode === code) {
          if (item.resolutions) {
            item.resolutions.forEach(res => {
              if (res.type === 'saisied') {
                itemsList.push({
                  shipmentId: shipment.id,
                  shipmentNumber,
                  itemId: item.id,
                  contentName: item.contentName,
                  quantity: item.quantity,
                  seizedQuantity: res.quantity,
                  pricePerPiece: res.customerPricePerPiece || 0,
                  totalAmount: res.customerTotalAmount || 0,
                  customerCompensatedAmount: res.customerCompensatedAmount || 0,
                  resolvedAt: res.resolvedAt,
                  resolutionId: res.id,
                  passagerName
                });
              }
            });
          }
        }
      });
    });

    return itemsList;
  }, [selectedCustomerForDebts, passagerShipments, goods, passagers]);

  const saisiePayments = useMemo(() => {
    if (!selectedCustomerForDebts) return [];
    return treasuryTransactions
      .filter(tx => 
        tx.customerCode === selectedCustomerForDebts.id && 
        tx.category === 'تعويض سيزي (دفع)'
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [selectedCustomerForDebts, treasuryTransactions]);

  // Unified Transaction Report (Account Statement)
  const accountStatementEntries = useMemo(() => {
    if (!selectedCustomerForDebts) return [];
    const code = selectedCustomerForDebts.id;
    
    const entries: any[] = [];
    
    // 1. Dispatches (Sent Goods)
    dispatches.filter(d => d.customerCode === code).forEach(d => {
      entries.push({
        id: `dispatch-${d.id}`,
        rawDate: d.createdAt,
        type: 'dispatch',
        title: 'إرسالية بضاعة',
        subtitle: `إرسالية (${d.deliveryMethod || 'شحن عادي'})`,
        amount: d.totalAmount,
        currency: 'DA',
        isDebit: true,
        dispatchDebt: d.totalAmount, // Debt added
        transferDebt: 0,
        icon: <Package className="text-red-600" size={14} />,
        note: `طريقة الشحن: ${d.deliveryMethod || 'عادي'} | المحتويات: ${d.items?.map(it => it.contentName).join(', ')}`
      });
    });
    
    // 2. Transfers (Hawala)
    (transfers || []).filter(t => t.customerCode === code).forEach(t => {
      entries.push({
        id: `transfer-${t.id}`,
        rawDate: t.createdAt,
        type: 'transfer',
        title: `تحويل ${t.targetAmount}`,
        subtitle: `بسعر: ${t.exchangeRate}`,
        amount: t.targetAmount,
        currency: t.currency,
        isDebit: false,
        dispatchDebt: 0,
        transferDebt: t.requiredDA, // Debt added in DA
        icon: <ArrowLeftRight className="text-amber-600" size={14} />,
        note: `القيمة: ${t.targetAmount} ${t.currency} (تم إيداع الرصيد فوراً)`
      });
    });
    
    // 3. Merchant Payments (Purchases)
    (goods || []).filter(g => g.customerCode === code).forEach(g => {
      const amount = g.deductionAmount || 0;
      const currency = g.deductionCurrency || Currency.EUR;
      
      if (amount > 0) {
        entries.push({
          id: `good-${g.id}`,
          rawDate: g.createdAt,
          type: 'merchant_payment',
          title: 'دفع للمحل (مشتريات)',
          subtitle: `بضاعة من: ${g.storeName}`,
          amount: amount,
          currency: currency,
          isDebit: true,
          dispatchDebt: 0,
          transferDebt: 0,
          icon: <TrendingDown className="text-blue-600" size={14} />,
          note: `المحل: ${g.storeName} | ${g.packageCount || 0} طرود (${g.packageType})`
        });
      }
    });
    
    // 4. Payments Received (Income)
    treasuryTransactions
      .filter(tx => 
        tx.customerCode === code && 
        !tx.isAutomatic && 
        !tx.relatedGoodId && 
        tx.category !== 'خصم رصيد (مشتريات)' && 
        tx.category !== TreasuryCategory.MerchantPayment &&
        tx.category !== 'رصيد حوالة' &&
        tx.category !== 'تعويض نقص (سيزي)' // Filter out old individual compensation txs if they exist
      )
      .forEach(tx => {
        const isIncome = tx.type === 'income';
        const isDispatchPay = tx.category === 'تحصيل مبالغ التوصيل' || !!tx.dispatchId;
        const isTransferPay = tx.category === 'حوالة زبون' || !!tx.transferId;
        const isSaisiePay = tx.category === 'تعويض سيزي (دفع)';

        let displayTitle = tx.category || (isIncome ? 'استلام مبلغ' : 'صرف مبلغ');
        if (isIncome && isDispatchPay) displayTitle = 'دفع دين إرسالية';
        if (isIncome && isTransferPay) displayTitle = 'دفع دين حوالة';
        if (isSaisiePay) displayTitle = 'تسديد تعويض محجوزات';

        entries.push({
          id: `tx-${tx.id}`,
          rawDate: tx.createdAt,
          type: isIncome ? 'payment_received' : 'payment_sent',
          title: displayTitle,
          subtitle: tx.office === 'algeria' ? 'مكتب الجزائر' : 'مكتب تركيا',
          amount: tx.amount,
          currency: tx.currency || 'DA',
          isDebit: !isIncome, // Income is credit (+), Expense is debit (-)
          dispatchDebt: (isIncome && isDispatchPay) ? -tx.amount : 0,
          transferDebt: (isIncome && isTransferPay) ? -tx.amount : 0,
          saisieDebt: isSaisiePay ? -tx.amount : 0,
          icon: isSaisiePay ? <Coins className="text-red-600" size={14} /> : (isIncome ? <History className="text-emerald-600" size={14} /> : <TrendingDown className="text-rose-600" size={14} />),
          note: tx.note,
          relatedId: tx.dispatchId || tx.transferId,
          imageUrl: tx.imageUrl
        });
      });
    
    return entries.sort((a, b) => b.rawDate - a.rawDate);
  }, [selectedCustomerForDebts, dispatches, transfers, goods, treasuryTransactions]);

  const handleSaveSaisieCompensation = (
    shipmentId: string,
    itemId: string,
    resolutionId: string,
    customerPricePerPiece: number,
    seizedQuantity: number
  ) => {
    if (!setPassagerShipments || !passagerShipments) return;

    const customerTotalAmount = seizedQuantity * customerPricePerPiece;

    setPassagerShipments(prev => prev.map(s => {
      if (s.id === shipmentId) {
        return {
          ...s,
          items: s.items.map(item => {
            if (item.id === itemId) {
              return {
                ...item,
                resolutions: (item.resolutions || []).map(res => {
                  if (res.id === resolutionId && res.type === 'saisied') {
                    return {
                      ...res,
                      customerPricePerPiece,
                      customerTotalAmount
                    };
                  }
                  return res;
                })
              };
            }
            return item;
          })
        };
      }
      return s;
    }));

    setEditingResolutionId(null);
  };

  const handlePaySaisieSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerForDebts || !setTreasuryTransactions) return;
    
    const amt = parseFloat(saisiePayAmount) || 0;
    if (amt <= 0) return;

    onAddTransaction({
      amount: amt,
      currency: Currency.DA,
      type: 'expense',
      category: 'تعويض سيزي (دفع)',
      note: 'تسديد تعويض محجوزات',
      customerCode: selectedCustomerForDebts.id,
      office: 'algeria'
    });

    setIsSaisiePayOpen(false);
    setSaisiePayAmount('');
  };

  React.useEffect(() => {
    if (selectedCustomerForDebts) {
      const initialPrices: Record<string, string> = {};
      const initialCompensations: Record<string, string> = {};
      customerSaisieItems.forEach(item => {
        initialPrices[item.resolutionId] = item.pricePerPiece > 0 ? String(item.pricePerPiece) : '';
        initialCompensations[item.resolutionId] = item.customerCompensatedAmount > 0 ? String(item.customerCompensatedAmount) : '';
      });
      setSaisiePrices(initialPrices);
      setSaisieCompensations(initialCompensations);
    } else {
      setDetailTab('statement');
    }
  }, [selectedCustomerForDebts, customerSaisieItems]);

  const totalDispatchDebt = useMemo(() => {
    if (!selectedCustomerForDebts) return 0;
    const baseDebt = dispatches
      .filter(d => d.customerCode === selectedCustomerForDebts.id)
      .reduce((sum, d) => sum + (d.totalAmount - (d.paidAmount || 0)), 0);
    
    const unlinkedPayments = treasuryTransactions
      .filter(tx => 
        tx.customerCode === selectedCustomerForDebts.id && 
        tx.office === 'algeria' && 
        tx.type === 'income' && 
        !tx.dispatchId &&
        (tx.category === 'تحصيل مبالغ التوصيل')
      )
      .reduce((sum, tx) => sum + tx.amount, 0);
      
    return baseDebt - unlinkedPayments;
  }, [selectedCustomerForDebts, dispatches, treasuryTransactions]);

  const totalTransferDebt = useMemo(() => {
    if (!selectedCustomerForDebts) return 0;
    const baseDebt = (transfers || [])
      .filter(t => t.customerCode === selectedCustomerForDebts.id)
      .reduce((sum, t) => sum + (t.requiredDA - t.receivedDA), 0);
      
    const unlinkedPayments = treasuryTransactions
      .filter(tx => 
        tx.customerCode === selectedCustomerForDebts.id && 
        tx.office === 'algeria' && 
        tx.type === 'income' && 
        !tx.transferId &&
        (tx.category === 'حوالة زبون')
      )
      .reduce((sum, tx) => sum + tx.amount, 0);

    return baseDebt - unlinkedPayments;
  }, [selectedCustomerForDebts, transfers, treasuryTransactions]);

  const totalSaisieDebtRemaining = useMemo(() => {
    if (!selectedCustomerForDebts) return 0;
    const code = selectedCustomerForDebts.id;
    
    let totalSaisieDebtDA = 0;
    (passagerShipments || []).forEach(shipment => {
      shipment.items.forEach(item => {
        const good = goods.find(g => g.id === item.warehouseGoodId);
        if (good && good.customerCode === code && item.resolutions) {
          item.resolutions.forEach(res => {
            if (res.type === 'saisied') {
              const custPrice = res.customerPricePerPiece || 0;
              const qty = res.quantity;
              totalSaisieDebtDA += custPrice * qty;
            }
          });
        }
      });
    });

    const totalSaisiePaidDA = treasuryTransactions
      .filter(tx => 
        tx.customerCode === code && 
        tx.office === 'algeria' && 
        tx.type === 'expense' && 
        tx.category === 'تعويض سيزي (دفع)'
      )
      .reduce((sum, tx) => sum + tx.amount, 0);

    return Math.max(0, totalSaisieDebtDA - totalSaisiePaidDA);
  }, [selectedCustomerForDebts, passagerShipments, goods, treasuryTransactions]);

  const totalAllDebts = useMemo(() => {
    return totalDispatchDebt + totalTransferDebt + totalSaisieDebtRemaining;
  }, [totalDispatchDebt, totalTransferDebt, totalSaisieDebtRemaining]);

  const totalPaymentsReceived = useMemo(() => {
    return customerPayments.reduce((sum, tx) => sum + tx.amount, 0);
  }, [customerPayments]);

  const displayNameWithoutCode = useMemo(() => {
    if (!selectedCustomerForDebts) return '';
    const fullName = selectedCustomerForDebts.fullName || '';
    const id = selectedCustomerForDebts.id;
    if (fullName.startsWith(id)) {
      return fullName.replace(new RegExp(`^${id}\\s*(-|:)?\\s*`), '').trim();
    }
    return fullName;
  }, [selectedCustomerForDebts]);

  const customerDebtsDetailed = useMemo(() => {
    if (!selectedCustomerForDebts) return [];
    const code = selectedCustomerForDebts.id;

    interface DebtDetail {
      id: string;
      type: 'dispatch' | 'transfer';
      date: number;
      title: string;
      subtitle: string;
      currencyAmountText?: string;
      totalAmountDA: number;
      paidAmountDA: number;
      remainingAmountDA: number;
      detailsList: string[];
      deliveryCompany?: string;
      isFullyPaid: boolean;
      originalItem: any;
      payments: {
        id: string;
        date: number;
        amount: number;
        note: string;
        office: 'turkey' | 'algeria' | 'virtual';
        originalTx?: any;
      }[];
    }

    const itemsList: DebtDetail[] = [];

    // 1. Process Dispatches
    const custDispatches = dispatches.filter(d => d.customerCode === code);
    custDispatches.forEach(d => {
      const total = d.totalAmount;
      const paid = d.paidAmount || 0;
      const remaining = total - paid;
      
      // Find linked payments in treasury transactions
      const linkedTxs = treasuryTransactions.filter(tx => 
        tx.customerCode === code &&
        tx.office === 'algeria' &&
        tx.type === 'income' &&
        (tx.dispatchId === d.id || (!tx.dispatchId && !tx.transferId && tx.category === 'تحصيل مبالغ التوصيل' && tx.note.includes(`كود ${code}`)))
      );

      const payments = linkedTxs.map(tx => ({
        id: tx.id,
        date: tx.createdAt,
        amount: tx.amount,
        note: tx.note,
        office: tx.office || 'algeria',
        originalTx: tx
      }));

      payments.sort((a, b) => a.date - b.date);

      itemsList.push({
        id: d.id,
        type: 'dispatch',
        date: d.createdAt,
        title: 'شحن بضائع من تركيا',
        subtitle: `طريقة الشحن: ${d.deliveryMethod || 'عادي'}`,
        totalAmountDA: total,
        paidAmountDA: paid,
        remainingAmountDA: remaining,
        detailsList: d.items.map(it => `${it.quantity} ${it.contentName}`),
        deliveryCompany: d.deliveryCompany,
        isFullyPaid: remaining <= 0.05,
        originalItem: d,
        payments
      });
    });

    // 2. Process Transfers
    const custTransfers = (transfers || []).filter(t => t.customerCode === code);
    custTransfers.forEach(t => {
      const total = t.requiredDA;
      const paid = t.receivedDA;
      const remaining = total - paid;

      const linkedTxs = treasuryTransactions.filter(tx => 
        tx.customerCode === code &&
        tx.type === 'income' &&
        (tx.transferId === t.id || (!tx.transferId && !tx.dispatchId && tx.category === 'حوالة زبون'))
      );

      const payments = linkedTxs.map(tx => ({
        id: tx.id,
        date: tx.createdAt,
        amount: tx.amount,
        note: tx.note,
        office: tx.office || 'algeria',
        originalTx: tx
      }));

      payments.sort((a, b) => a.date - b.date);

      itemsList.push({
        id: t.id,
        type: 'transfer',
        date: t.createdAt,
        title: `حوالة مالية واردة (${t.currency})`,
        subtitle: `سعر الصرف: ${t.exchangeRate.toLocaleString()} دج`,
        currencyAmountText: `${t.targetAmount.toLocaleString()} ${t.currency === 'EUR' ? '€' : '$'}`,
        totalAmountDA: total,
        paidAmountDA: paid,
        remainingAmountDA: remaining,
        detailsList: [`قيمة الحوالة بالأجنبي: ${t.targetAmount.toLocaleString()} ${t.currency}`, `سعر الصرف المتفق عليه: ${t.exchangeRate} دج`],
        isFullyPaid: remaining <= 0.05,
        originalItem: t,
        payments
      });
    });

    return itemsList.sort((a, b) => b.date - a.date);
  }, [selectedCustomerForDebts, dispatches, transfers, treasuryTransactions]);

  const generalCustomerPayments = useMemo(() => {
    if (!selectedCustomerForDebts) return [];
    const code = selectedCustomerForDebts.id;
    
    return treasuryTransactions.filter(tx => 
      tx.customerCode === code &&
      tx.office === 'algeria' &&
      tx.type === 'income' &&
      !tx.dispatchId &&
      !tx.transferId &&
      tx.category !== 'تحصيل مبالغ التوصيل' &&
      tx.category !== 'حوالة زبون'
    );
  }, [selectedCustomerForDebts, treasuryTransactions]);

  // Reset showPaymentsHistory when modal closes
  React.useEffect(() => {
    if (!selectedCustomerForDebts) {
      setShowPaymentsHistory(false);
    }
  }, [selectedCustomerForDebts]);

  if (selectedCustomerForDebts && modalMode === 'statement') {
    return (
      <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-6 pb-20 animate-fade-in" dir="rtl">
        <div className="max-w-7xl mx-auto space-y-6">
          
          {/* Header */}
          <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-neutral-200 pb-5">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setSelectedCustomerForDebts(null)}
                className="w-10 h-10 bg-white border border-neutral-150 rounded-xl flex items-center justify-center text-neutral-400 hover:text-red-600 hover:border-red-100 transition-all shadow-sm active:scale-95"
                title="الرجوع لقائمة الديون العامة"
              >
                <ChevronLeft size={18} className="rotate-180" />
              </button>
              <div className="flex items-center gap-3">
                {/* Single clean red badge */}
                <span className="text-xl font-black text-red-600 bg-red-50 px-4 py-2 rounded-2xl border border-red-200 font-mono tracking-wider shadow-sm shrink-0">
                  {selectedCustomerForDebts.id}
                </span>
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">{displayNameWithoutCode || 'زبون غير مسمى'}</h1>
                  <p className="text-neutral-400 font-bold text-xs">كشف الحساب الموحد والتفصيلي للعمليات والتحصيلات المالية للزبون</p>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              {customerSaisieItems.length > 0 && (
                <button
                  onClick={() => setDetailTab(prev => prev === 'saisie' ? 'statement' : 'saisie')}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-black text-xs transition-all shadow-sm active:scale-95 animate-pulse ${
                    detailTab === 'saisie' 
                      ? 'bg-red-600 text-white shadow-lg shadow-red-200' 
                      : 'bg-white text-red-600 border border-red-100 hover:bg-red-50 hover:border-red-200 ring-2 ring-red-500/20'
                  }`}
                >
                  <AlertCircle size={18} className={detailTab !== 'saisie' ? 'animate-bounce' : ''} />
                  <span>{detailTab === 'saisie' ? 'الرجوع لكشف الحساب الموحد' : `البضاعة المحجوزة (${customerSaisieItems.length} قطع)`}</span>
                </button>
              )}
            </div>
          </header>

          {/* Updated Stats Summary Panel: Enhanced layout to prevent number clipping */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {/* Card 1: Euro Balance */}
            <div className="bg-white border border-neutral-150 rounded-2xl p-4 flex items-center shadow-xs min-w-0">
              <div className="flex-1 min-w-0 overflow-hidden">
                <span className="text-[9px] font-black text-neutral-400 uppercase tracking-widest block mb-0.5 truncate">رصيد اليورو (€)</span>
                <span className="text-xl font-black text-blue-600 font-mono leading-none block truncate" dir="ltr">
                  €{(customerBalances[selectedCustomerForDebts.id]?.eur || 0).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Card 2: USD Balance */}
            <div className="bg-white border border-neutral-150 rounded-2xl p-4 flex items-center shadow-xs min-w-0">
              <div className="flex-1 min-w-0 overflow-hidden">
                <span className="text-[9px] font-black text-neutral-400 uppercase tracking-widest block mb-0.5 truncate">رصيد الدولار ($)</span>
                <span className="text-xl font-black text-emerald-600 font-mono leading-none block truncate" dir="ltr">
                  ${(customerBalances[selectedCustomerForDebts.id]?.usd || 0).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Card 3: Goods/Transfer Debt */}
            <div className="bg-white border border-neutral-150 rounded-2xl p-4 flex items-center shadow-xs min-w-0">
              <div className="flex-1 min-w-0 overflow-hidden">
                <span className="text-[9px] font-black text-neutral-400 uppercase tracking-widest block mb-0.5 truncate">دين الحوالات (DA)</span>
                <span className={`text-xl font-black ${totalTransferDebt > 0 ? 'text-amber-600' : totalTransferDebt < 0 ? 'text-emerald-600' : 'text-neutral-300'} font-mono leading-none block truncate`} dir="ltr">
                  {formatCentimes(totalTransferDebt)}
                </span>
              </div>
            </div>

            {/* Card 4: Dispatch Debt */}
            <div className="bg-white border border-neutral-150 rounded-2xl p-4 flex items-center shadow-xs min-w-0">
              <div className="flex-1 min-w-0 overflow-hidden">
                <span className="text-[9px] font-black text-neutral-400 uppercase tracking-widest block mb-0.5 truncate">دين الإرساليات (DA)</span>
                <span className={`text-xl font-black ${totalDispatchDebt > 0 ? 'text-red-600' : totalDispatchDebt < 0 ? 'text-emerald-600' : 'text-neutral-300'} font-mono leading-none block truncate`} dir="ltr">
                  {formatCentimes(totalDispatchDebt)}
                </span>
              </div>
            </div>

            {/* Card 5: Saisie Debt Remaining */}
            <div className="bg-white border border-neutral-150 rounded-2xl p-4 flex items-center shadow-xs min-w-0">
              <div className="flex-1 min-w-0 overflow-hidden">
                <span className="text-[9px] font-black text-red-400 uppercase tracking-widest block mb-0.5 truncate">باقي للتعويض (DA)</span>
                <span className={`text-xl font-black ${totalSaisieDebtRemaining > 0 ? 'text-rose-600' : 'text-neutral-300'} font-mono leading-none block truncate`} dir="ltr">
                  {formatCentimes(totalSaisieDebtRemaining)}
                </span>
              </div>
            </div>

            {/* Card 6: Total All Debts */}
            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 flex items-center shadow-xs min-w-0">
              <div className="flex-1 min-w-0 overflow-hidden">
                <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest block mb-0.5 truncate">إجمالي كل الديون (DA)</span>
                <span className={`text-xl font-black ${totalAllDebts > 0 ? 'text-indigo-700' : 'text-neutral-300'} font-mono leading-none block truncate`} dir="ltr">
                  {formatCentimes(totalAllDebts)}
                </span>
              </div>
            </div>
          </div>

          {/* Unified Payment Modals */}
          <AnimatePresence>
            {payingDispatchId && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  className="bg-white w-full max-w-md rounded-[32px] overflow-hidden shadow-2xl border border-neutral-200 p-8 space-y-6"
                >
                  <div className="flex items-center justify-between border-b border-red-100 pb-4">
                    <h4 className="font-black text-lg text-red-800">تسجيل دفعة (بضاعة)</h4>
                    <button 
                      type="button"
                      onClick={() => setPayingDispatchId(null)}
                      className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-400 hover:text-red-600 transition-all active:scale-95"
                    >
                      <Plus className="rotate-45" size={20} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    <div className={`${(dispatches.find(d => d.id === payingDispatchId)?.totalAmount || 0) - (dispatches.find(d => d.id === payingDispatchId)?.paidAmount || 0) > 0 ? 'bg-red-50 border-red-100' : 'bg-emerald-50 border-emerald-100'} p-4 rounded-2xl border flex justify-between items-center`}>
                      <span className="text-xs font-black text-neutral-500">المتبقي المطلوب:</span>
                      <span className={`text-xl font-black font-mono ${((dispatches.find(d => d.id === payingDispatchId)?.totalAmount || 0) - (dispatches.find(d => d.id === payingDispatchId)?.paidAmount || 0)) > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                        {formatCentimes((dispatches.find(d => d.id === payingDispatchId)?.totalAmount || 0) - (dispatches.find(d => d.id === payingDispatchId)?.paidAmount || 0))} دج
                      </span>
                    </div>
                  </div>

                  <form onSubmit={handleConfirmDispatchPaymentInline} className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-sm font-black text-neutral-800 block text-center">المبلغ المستلم دفعه من الزبون (دج)</label>
                      <input 
                        type="number"
                        required
                        autoFocus
                        placeholder="مثال: 5000"
                        value={payAmountInput}
                        onChange={e => setPayAmountInput(e.target.value)}
                        className="w-full px-4 py-4 bg-neutral-50 border-2 border-red-200 rounded-2xl font-mono text-2xl font-black outline-none focus:border-red-500 focus:bg-white text-center text-black transition-all"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <label className="text-xs font-black text-neutral-500 block">شركة التوصيل / الناقل (اختياري)</label>
                      <input 
                        type="text"
                        placeholder="اسم شركة التوصيل..."
                        value={payDeliveryCompany}
                        onChange={e => setPayDeliveryCompany(e.target.value)}
                        className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl font-bold text-sm outline-none focus:border-red-300 text-center text-black"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-2xl shadow-lg transition-all active:scale-95 text-sm"
                    >
                      تأكيد استلام المبلغ وتحديث الحساب
                    </button>
                  </form>
                </motion.div>
              </div>
            )}

            {isQuickPayOpen && selectedCustomerForDebts && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  className="bg-white w-full max-w-md rounded-[32px] overflow-hidden shadow-2xl border border-neutral-200 p-8 space-y-6"
                >
                  <div className="flex items-center justify-between border-b border-neutral-100 pb-5">
                    <div className="flex flex-col items-start gap-1">
                      <h4 className="font-black text-xl text-neutral-400 uppercase tracking-widest">تسجيل دفعة سريعة</h4>
                      <div className="flex items-center gap-3">
                        <span className="text-3xl font-black text-red-600 bg-red-50 px-3 py-1 rounded-2xl border-2 border-red-100 shadow-sm leading-none">
                          {selectedCustomerForDebts.id}
                        </span>
                        <span className="text-2xl font-black text-neutral-800 tracking-tight leading-tight">
                          {selectedCustomerForDebts.fullName}
                        </span>
                      </div>
                    </div>
                    <button 
                      type="button"
                      onClick={() => {
                        setIsQuickPayOpen(false);
                        setSelectedCustomerForDebts(null);
                      }}
                      className="w-12 h-12 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-400 hover:text-red-600 transition-all active:scale-95 shrink-0"
                    >
                      <Plus className="rotate-45" size={24} />
                    </button>
                  </div>

                  <div className={`p-5 rounded-2xl border flex justify-between items-center ${totalDispatchDebt > 0 ? 'bg-red-50 border-red-100' : 'bg-emerald-50 border-emerald-100'}`}>
                    <span className="text-xs font-black text-neutral-500 uppercase tracking-wider">إجمالي دين الإرساليات الحالي:</span>
                    <span className={`text-2xl font-black font-mono ${totalDispatchDebt > 0 ? 'text-red-600' : 'text-emerald-600'}`} dir="ltr">
                      {formatCentimes(totalDispatchDebt)}
                    </span>
                  </div>

                  <form onSubmit={handleQuickPaySubmit} className="space-y-6">
                    <div className="space-y-3">
                      <label className="text-sm font-black text-neutral-500 block text-center uppercase tracking-widest">المبلغ المستلم (DA)</label>
                      <div className="relative group">
                        <input 
                          type="text"
                          required
                          autoFocus
                          placeholder="0"
                          value={quickPayAmount ? Number(quickPayAmount.replace(/,/g, '')).toLocaleString('fr-FR').replace(/\s/g, ',') : ''}
                          onChange={e => {
                            const val = e.target.value.replace(/,/g, '');
                            if (/^\d*$/.test(val)) {
                              setQuickPayAmount(val);
                            }
                          }}
                          className="w-full pr-32 pl-6 py-5 bg-neutral-50 border-3 rounded-[24px] font-mono text-4xl font-black outline-none text-right transition-all border-red-100 focus:border-red-500 text-red-700 shadow-red-100/50 focus:shadow-xl"
                        />
                        <div className="absolute right-10 top-1/2 -translate-y-1/2 flex items-center pointer-events-none select-none" dir="ltr">
                          <span className={`text-3xl font-black transition-opacity ${quickPayAmount ? 'opacity-100 text-black' : 'opacity-10 text-neutral-300'}`}>
                            ,000
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full text-white font-black py-5 rounded-2xl shadow-xl transition-all active:scale-95 text-base tracking-widest uppercase bg-red-600 hover:bg-red-700 shadow-red-200"
                    >
                      تأكيد تسجيل الدفعة
                    </button>
                  </form>
                </motion.div>
              </div>
            )}

            {/* Saisie Compensation Pay Modal */}
            {isSaisiePayOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsSaisiePayOpen(false)}
                  className="absolute inset-0 bg-red-950/40 backdrop-blur-md"
                />
                <motion.div 
                  initial={{ scale: 0.95, opacity: 0, y: 20 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.95, opacity: 0, y: 20 }}
                  className="relative w-full max-w-md bg-white rounded-[40px] p-10 shadow-2xl overflow-hidden border border-red-100"
                >
                  <button 
                    onClick={() => setIsSaisiePayOpen(false)}
                    className="absolute top-8 left-8 text-neutral-400 hover:text-red-600 transition-colors"
                  >
                    <X size={24} />
                  </button>

                  <div className="text-center mb-8">
                    <div className="w-20 h-20 bg-red-50 text-red-600 rounded-[28px] flex items-center justify-center mx-auto mb-6 shadow-sm border border-red-100">
                      <DollarSign size={40} />
                    </div>
                    <h3 className="text-2xl font-black text-red-950 mb-2">تسديد تعويض المحجوزات</h3>
                    <p className="text-sm font-bold text-neutral-400">تسجيل دفعة مالية للزبون كتعويض عن بضائعه المحجوزة</p>
                  </div>

                  <form onSubmit={handlePaySaisieSubmit} className="space-y-6">
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-neutral-500 block text-center uppercase tracking-widest">المبلغ المدفوع للزبون (DA)</label>
                      <div className="relative group">
                        <input 
                          type="text"
                          required
                          autoFocus
                          placeholder="0"
                          value={saisiePayAmount ? Number(saisiePayAmount.replace(/,/g, '')).toLocaleString('fr-FR').replace(/\s/g, ',') : ''}
                          onChange={e => {
                            const val = e.target.value.replace(/,/g, '');
                            if (/^\d*$/.test(val)) {
                              setSaisiePayAmount(val);
                            }
                          }}
                          className="w-full pr-32 pl-6 py-5 bg-neutral-50 border-3 rounded-[24px] font-mono text-4xl font-black outline-none text-right transition-all border-red-100 focus:border-red-600 text-red-700 shadow-red-100/50 focus:shadow-xl"
                        />
                        <div className="absolute right-10 top-1/2 -translate-y-1/2 flex items-center pointer-events-none select-none" dir="ltr">
                          <span className={`text-3xl font-black transition-opacity ${saisiePayAmount ? 'opacity-100 text-black' : 'opacity-10 text-neutral-300'}`}>
                            ,000
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full text-white font-black py-5 rounded-[22px] shadow-xl transition-all active:scale-95 text-base tracking-widest uppercase bg-red-600 hover:bg-red-700 shadow-red-200"
                    >
                      تأكيد صرف التعويض
                    </button>
                  </form>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Unified Account Statement Table (كشف الحساب الموحد) */}
          {detailTab === 'saisie' ? (
            <div className="space-y-6">
              {/* Financial Summary for Saisie */}
              {(() => {
                const totalDebt = customerSaisieItems.reduce((sum, it) => sum + it.totalAmount, 0);
                const totalPaid = treasuryTransactions
                  .filter(tx => 
                    tx.customerCode === selectedCustomerForDebts?.id && 
                    tx.office === 'algeria' && 
                    tx.type === 'expense' && 
                    tx.category === 'تعويض سيزي (دفع)'
                  )
                  .reduce((sum, tx) => sum + tx.amount, 0);
                const remaining = Math.max(0, totalDebt - totalPaid);

                return (
                  <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
                    <div className="bg-white border border-neutral-200 rounded-[2rem] p-6 flex flex-col justify-center gap-2 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">الباقي للتعويض</p>
                          <p className={`text-xl font-black font-mono ${remaining > 0 ? 'text-indigo-600' : 'text-emerald-600'}`} dir="ltr">
                            {formatCentimes(remaining)} <span className="text-[10px]">دج</span>
                          </p>
                        </div>
                        {remaining > 0 && (
                          <button
                            onClick={() => {
                              setSaisiePayAmount(remaining.toString());
                              setIsSaisiePayOpen(true);
                            }}
                            className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-black text-[10px] hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 flex items-center gap-1.5"
                          >
                            <DollarSign size={14} />
                            تسديد مبلغ
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200 pb-2">
                <div>
                  <h3 className="text-sm font-black text-red-800">تفاصيل السلع المحجوزة</h3>
                  <p className="text-neutral-400 font-bold text-xs">حدد سعر التعويض لكل قطعة ليتم احتسابها في كشف الحساب الموحد</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs bg-red-600 text-white font-bold font-mono px-3 py-1 rounded-lg">
                    {customerSaisieItems.length} بضاعة محجوزة
                  </span>
                </div>
              </div>

              <div className="bg-white border border-neutral-200 rounded-3xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead className="sticky top-0 z-10 bg-neutral-50 shadow-sm border-b border-neutral-200">
                      <tr className="text-[11px] font-black text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                        <th className="px-6 py-4 text-right">البضاعة والكمية</th>
                        <th className="px-6 py-4 text-center whitespace-nowrap w-40">سعر القطعة (دج)</th>
                        <th className="px-6 py-4 text-center whitespace-nowrap w-40">إجمالي القيمة</th>
                        <th className="px-6 py-4 text-center whitespace-nowrap w-32">الحالة</th>
                        <th className="px-6 py-4 text-center whitespace-nowrap w-24">العمليات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {customerSaisieItems.map((item) => {
                        const priceInput = saisiePrices[item.resolutionId] ?? '';
                        const parsedPrice = parseFloat(priceInput.replace(/,/g, '')) || 0;
                        const computedTotal = item.seizedQuantity * (parsedPrice || item.pricePerPiece);
                        const isPriced = item.totalAmount > 0;
                        const isEditing = editingResolutionId === item.resolutionId || !isPriced;

                        return (
                          <tr key={item.resolutionId} className="hover:bg-neutral-50 transition-colors whitespace-nowrap">
                            <td className="px-6 py-4 text-right">
                              <div className="flex flex-col">
                                <span className="text-sm font-black text-neutral-800">{item.seizedQuantity} {item.contentName}</span>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[10px] font-bold text-neutral-400">شحنة: {item.shipmentNumber}</span>
                                  <span className="text-neutral-300">•</span>
                                  <span className="text-[10px] font-bold text-neutral-400">{item.passagerName}</span>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-center">
                              <div className="relative inline-block">
                                <input
                                  type="text"
                                  placeholder="0"
                                  disabled={!isEditing}
                                  value={priceInput ? Number(priceInput.replace(/,/g, '')).toLocaleString('fr-FR').replace(/\s/g, ',') : (item.pricePerPiece ? item.pricePerPiece.toLocaleString() : '')}
                                  onChange={(e) => {
                                    const val = e.target.value.replace(/,/g, '');
                                    if (/^\d*$/.test(val)) {
                                      setSaisiePrices(prev => ({ ...prev, [item.resolutionId]: val }));
                                    }
                                  }}
                                  className={`w-28 text-center px-3 py-2 border rounded-xl font-mono text-xs font-black outline-none transition-all shadow-inner ${
                                    isEditing 
                                      ? 'bg-white border-red-200 focus:border-red-500 text-red-700' 
                                      : 'bg-neutral-50 border-neutral-100 text-neutral-400 cursor-not-allowed'
                                  }`}
                                />
                              </div>
                            </td>
                            <td className="px-6 py-4 text-center font-mono text-xs font-black text-neutral-800">
                              {formatCentimes(computedTotal)} دج
                            </td>
                            <td className="px-6 py-4 text-center">
                              <span className={`text-[9px] font-black px-2.5 py-1 rounded-lg border uppercase tracking-tighter ${isPriced ? 'bg-emerald-50 text-emerald-700 border-emerald-150' : 'bg-neutral-50 text-neutral-400 border-neutral-150'}`}>
                                {isPriced ? 'مسعرة' : 'قيد الانتظار'}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-center">
                              {isEditing ? (
                                <button
                                  onClick={() => handleSaveSaisieCompensation(
                                    item.shipmentId,
                                    item.itemId,
                                    item.resolutionId,
                                    parsedPrice || item.pricePerPiece,
                                    item.seizedQuantity
                                  )}
                                  className="w-9 h-9 bg-emerald-600 text-white rounded-xl flex items-center justify-center transition-all shadow-lg shadow-emerald-100 hover:bg-emerald-700 active:scale-95"
                                  title="تأكيد وحفظ"
                                >
                                  <Check size={18} />
                                </button>
                              ) : (
                                <button
                                  onClick={() => setEditingResolutionId(item.resolutionId)}
                                  className="w-9 h-9 bg-neutral-100 text-neutral-600 rounded-xl flex items-center justify-center transition-all hover:bg-neutral-200 hover:text-indigo-600"
                                  title="تعديل السعر"
                                >
                                  <Edit2 size={16} />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}

                      {customerSaisieItems.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-24 text-center">
                            <AlertCircle className="mx-auto text-neutral-200 mb-4 animate-pulse" size={48} />
                            <p className="text-sm font-black text-neutral-400 italic">لا توجد بضاعة محجوزة (سيزي) مسجلة لهذا الزبون</p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Seized Goods Payments History */}
              {saisiePayments.length > 0 && (
                <div className="mt-8 space-y-3">
                  <div className="flex items-center gap-2 border-b border-neutral-100 pb-2">
                    <History size={16} className="text-emerald-600" />
                    <h4 className="text-xs font-black text-neutral-800 uppercase tracking-wider">سجل دفعات تعويض السيزي</h4>
                  </div>
                  <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-sm">
                    <table className="w-full text-right text-[11px] border-collapse">
                      <thead className="bg-neutral-50 text-neutral-400 font-black uppercase tracking-wider">
                        <tr>
                          <th className="px-6 py-3 border-b border-neutral-100 whitespace-nowrap">التاريخ والساعة</th>
                          <th className="px-6 py-3 border-b border-neutral-100 text-center whitespace-nowrap">المبلغ المدفوع</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {saisiePayments.map((payment: any, idx: number) => {
                          const dateObj = new Date(payment.createdAt);
                          const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
                          const timeStr = dateObj.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
                          
                          return (
                            <tr key={`${payment.id}-${idx}`} className="hover:bg-neutral-50 transition-colors">
                              <td className="px-6 py-3 font-mono text-neutral-600 whitespace-nowrap">
                                <span className="font-black text-neutral-900">{dateStr}</span>
                                <span className="mr-2 text-neutral-400">{timeStr}</span>
                              </td>
                              <td className="px-6 py-3 font-black text-emerald-600 font-mono text-center whitespace-nowrap" dir="ltr">
                                {formatCentimes(payment.amount)} دج
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200 pb-2">
              <div>
                <h3 className="text-sm font-black text-neutral-800">سجل العمليات التفصيلي الموحد (جدول الحركات)</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest italic">Unified Statement</span>
                <span className="text-xs bg-neutral-900 text-white font-bold font-mono px-3 py-1 rounded-lg">
                  {accountStatementEntries.length} حركة مسجلة
                </span>
              </div>
            </div>

            {/* Table Container */}
            <div className="bg-white border border-neutral-200 rounded-3xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto overflow-y-auto max-h-[60vh] custom-scrollbar">
                <table className="w-full text-right border-collapse">
                  <thead className="sticky top-0 z-10 bg-neutral-50 shadow-sm border-b border-neutral-200">
                    <tr className="text-[11px] font-black text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                      <th className="px-6 py-4 text-right whitespace-nowrap">العملية / البيان</th>
                      <th className="px-6 py-4 text-right hidden md:table-cell whitespace-nowrap">التفاصيل / الملاحظات</th>
                      <th className="px-6 py-4 text-center w-36 text-amber-600 whitespace-nowrap">دين الحوالات</th>
                      <th className="px-6 py-4 text-center w-36 text-red-600 whitespace-nowrap">دين الإرساليات</th>
                      <th className="px-6 py-4 text-left w-32 whitespace-nowrap">الدينار (DA)</th>
                      <th className="px-6 py-4 text-left w-32 whitespace-nowrap">العملة (€/$)</th>
                      <th className="px-6 py-4 text-left w-28 whitespace-nowrap">التاريخ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {accountStatementEntries.map((entry, idx) => {
                      const dateObj = new Date(entry.rawDate);
                      const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
                      const timeStr = dateObj.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
                      
                      // Action & Status Logic
                      let actionNode = null;
                      let statusLabel = null;

                      if (entry.type === 'dispatch') {
                        const d = dispatches.find(it => it.id === entry.id.replace('dispatch-', ''));
                        const remaining = d ? (d.totalAmount - (d.paidAmount || 0)) : 0;
                        if (remaining > 0.05) {
                          actionNode = (
                            <button 
                              onClick={() => handleSelectDispatchForPayment(d!, null as any)}
                              className="bg-red-600 hover:bg-red-700 text-white text-[10px] font-black px-3 py-1.5 rounded-lg shadow-sm transition-all active:scale-95 whitespace-nowrap"
                            >
                              تسديد {formatCentimes(remaining)}
                            </button>
                          );
                          statusLabel = <span className="text-[9px] font-black text-red-500 bg-red-50 px-2 py-0.5 rounded-md border border-red-100">باقي</span>;
                        } else {
                          statusLabel = <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">تم</span>;
                        }
                      } else if (entry.type === 'transfer') {
                        const t = transfers.find(it => it.id === entry.id.replace('transfer-', ''));
                        const remainingDA = t ? (t.requiredDA - t.receivedDA) : 0;
                        if (remainingDA > 0.05) {
                          statusLabel = <span className="text-[9px] font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-100">رصيد مضاف / دين معلق</span>;
                        } else {
                          statusLabel = <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">رصيد مضاف / تم التسديد</span>;
                        }
                      } else {
                        statusLabel = <span className={`text-[9px] font-black ${entry.isDebit ? 'text-rose-600 bg-rose-50 border-rose-100' : 'text-emerald-600 bg-emerald-50 border-emerald-100'} px-2 py-0.5 rounded-md border`}>
                          {entry.isDebit ? 'خصم' : 'إيداع'}
                        </span>;
                      }

                      return (
                        <tr 
                          key={`${entry.id}-${idx}`}
                          className={`group transition-colors hover:bg-indigo-50/20 whitespace-nowrap ${idx % 2 === 0 ? 'bg-white' : 'bg-neutral-50/20'}`}
                        >
                          {/* Operation Title */}
                          <td className="px-6 py-4 text-right whitespace-nowrap">
                            <div className="flex items-center gap-3 justify-start rtl:flex-row whitespace-nowrap">
                              <div className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center border shadow-xs whitespace-nowrap ${
                                entry.isDebit ? 'bg-rose-50 border-rose-100 text-rose-600' : 'bg-emerald-50 border-emerald-100 text-emerald-600'
                              }`}>
                                {entry.icon}
                              </div>
                              <div className="flex flex-col whitespace-nowrap">
                                <div className="flex items-center gap-2 mb-0.5 whitespace-nowrap">
                                  <span className="text-xs font-black text-neutral-900 leading-none whitespace-nowrap">{entry.title}</span>
                                  {statusLabel}
                                </div>
                                <span className="text-[10px] font-bold text-neutral-400 whitespace-nowrap">{entry.subtitle}</span>
                              </div>

                              {entry.imageUrl && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewImage(entry.imageUrl);
                                  }}
                                  className="mr-auto w-10 h-10 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-lg overflow-hidden flex items-center justify-center relative shadow-inner group active:scale-95 transition-all shrink-0"
                                  title="عرض الإيصال"
                                >
                                  <img src={entry.imageUrl} alt="Receipt" className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity" />
                                  <div className="absolute inset-0 bg-black/25 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Eye size={12} className="text-white" />
                                  </div>
                                </button>
                              )}
                            </div>
                          </td>

                          {/* Note/Details */}
                          <td className="px-6 py-4 hidden md:table-cell text-right whitespace-nowrap">
                            <div className="text-[11px] text-neutral-500 font-bold italic max-w-md line-clamp-1 group-hover:line-clamp-none transition-all whitespace-nowrap">
                              {entry.note}
                            </div>
                          </td>

                          {/* Transfer Debt Column */}
                          <td className="px-6 py-4 text-center font-mono text-xs font-black whitespace-nowrap">
                            {entry.transferDebt !== 0 ? (
                              <span className={entry.transferDebt > 0 ? 'text-amber-600' : 'text-emerald-600'}>
                                {entry.transferDebt > 0 ? '+' : ''}{formatCentimes(entry.transferDebt)}
                              </span>
                            ) : (
                              <span className="text-neutral-200">0.000</span>
                            )}
                          </td>

                          {/* Dispatch Debt Column */}
                          <td className="px-6 py-4 text-center font-mono text-xs font-black whitespace-nowrap">
                            {entry.dispatchDebt !== 0 ? (
                              <span className={entry.dispatchDebt > 0 ? 'text-red-600' : 'text-emerald-600'}>
                                {entry.dispatchDebt > 0 ? '+' : ''}{formatCentimes(entry.dispatchDebt)}
                              </span>
                            ) : (
                              <span className="text-neutral-200">0.000</span>
                            )}
                          </td>

                          {/* DA Amount */}
                          <td className="px-6 py-4 text-left whitespace-nowrap border-r border-neutral-100">
                            <div className="flex flex-col items-end">
                              {entry.currency === 'DA' ? (
                                <>
                                  <span className={`text-sm font-black font-mono px-2 py-0.5 rounded-lg ${
                                    entry.isDebit ? 'text-rose-600 bg-rose-50/50' : 'text-emerald-600 bg-emerald-50/50'
                                  }`}>
                                    {entry.isDebit ? '-' : '+'}{formatCentimes(entry.amount)}
                                  </span>
                                </>
                              ) : (
                                <span className="text-[10px] font-bold text-neutral-300">---</span>
                              )}
                            </div>
                          </td>

                          {/* Foreign Amount */}
                          <td className="px-6 py-4 text-left whitespace-nowrap">
                            <div className="flex flex-col items-end">
                              {entry.currency !== 'DA' ? (
                                <>
                                  <span className={`text-sm font-black font-mono px-2 py-0.5 rounded-lg ${
                                    entry.currency === 'EUR' ? 'text-blue-700 bg-blue-50/50' : 'text-emerald-700 bg-emerald-50/50'
                                  }`}>
                                    {entry.isDebit ? '-' : '+'}{entry.amount.toLocaleString()}
                                  </span>
                                  <span className={`text-[9px] font-black uppercase tracking-tighter mt-0.5 ${
                                    entry.currency === 'EUR' ? 'text-blue-400' : 'text-emerald-400'
                                  }`}>
                                    {entry.currency}
                                  </span>
                                </>
                              ) : (
                                <span className="text-[10px] font-bold text-neutral-300">---</span>
                              )}
                            </div>
                          </td>

                          {/* Date (Last Column) */}
                          <td className="px-6 py-4 whitespace-nowrap text-left border-r border-neutral-100">
                            <div className="flex flex-col items-start">
                              <span className="text-xs font-black text-neutral-800 whitespace-nowrap">{dateStr}</span>
                              <span className="text-[10px] text-neutral-400 font-bold whitespace-nowrap">{timeStr}</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {accountStatementEntries.length === 0 && (
                  <div className="py-24 text-center">
                    <Clock className="mx-auto text-neutral-200 mb-4 animate-pulse" size={48} />
                    <p className="text-sm font-black text-neutral-400 italic">لا توجد عمليات مسجلة في كشف الحساب لهذا الزبون</p>
                  </div>
                )}
              </div>
            </div>
          </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-6 pb-20 animate-fade-in" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-5">
        
        {/* Header */}
        <header className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setView('home')}
              className="w-10 h-10 bg-white border border-neutral-150 rounded-xl flex items-center justify-center text-neutral-400 hover:text-red-600 hover:border-red-100 transition-all shadow-sm active:scale-95"
            >
              <ChevronLeft size={18} className="rotate-180" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 bg-red-600 rounded-xl flex items-center justify-center shadow-md shadow-red-100/50 animate-pulse-slow">
                <Users size={20} className="text-white" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">حسابات الزبائن</h1>
                <p className="text-neutral-400 font-bold text-xs">إدارة أرصدة العملات والديون والتحصيلات</p>
              </div>
            </div>
          </div>
        </header>

        {/* Global Stats Grid - Elegant Red theme for Algeria debts */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {/* Card 1: Total DA Net Balance (Hero Card 1) */}
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl border border-neutral-150 p-4 sm:p-5 flex items-center justify-between gap-6 shadow-sm bg-gradient-to-l from-white to-red-50/10 col-span-2"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-red-600 shrink-0 shadow-xs">
                  <Wallet size={22} />
                </div>
                <div>
                  <span className="text-[11px] font-black text-neutral-400 uppercase tracking-wider block mb-0.5 whitespace-nowrap">إجمالي ديون الزبائن الصافية (DA)</span>
                  <span className="text-xl sm:text-2xl font-black text-red-600 font-mono leading-none">
                    {formatCentimes(totalGlobalDebtDA)}
                  </span>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Row of Counts (Indebted Customers & Unpaid Invoices on a single row) */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {/* Card 2: Customers with debt */}
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="bg-white rounded-2xl border border-neutral-150 p-3.5 sm:p-4 flex items-center gap-3.5 shadow-sm"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                <Users size={16} />
              </div>
              <div>
                <span className="text-[10px] sm:text-xs font-black text-neutral-400 tracking-wider block mb-0.5 whitespace-nowrap">عدد الزبائن المدانين</span>
                <span className="text-sm sm:text-lg font-black text-neutral-800 font-mono block leading-none">
                  {totalIndebtedCustomers}
                  <span className="text-[10px] mr-1 font-sans opacity-75 font-bold">زبائن</span>
                </span>
              </div>
            </motion.div>

            {/* Card 3: Total unpaid invoices */}
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-white rounded-2xl border border-neutral-150 p-3.5 sm:p-4 flex items-center gap-3.5 shadow-sm"
            >
              <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                <FileText size={16} />
              </div>
              <div>
                <span className="text-[10px] sm:text-xs font-black text-neutral-400 block mb-0.5 whitespace-nowrap">الفواتير غير المدفوعة</span>
                <span className="text-sm sm:text-lg font-black text-neutral-800 font-mono block leading-none">
                  {totalUnpaidInvoicesCount}
                  <span className="text-[10px] mr-1 font-sans opacity-75 font-bold">إرسالية</span>
                </span>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Search & Main Section */}
        <div className="bg-white rounded-[2.5rem] border border-neutral-150 shadow-sm overflow-hidden">
          
          {/* Search bar */}
          <div className="px-8 py-6 border-b border-neutral-100 bg-neutral-50/20">
            <div className="relative group">
              <Search className="absolute right-6 top-1/2 -translate-y-1/2 text-neutral-300 group-focus-within:text-red-500 transition-colors" size={22} />
              <input
                type="text"
                placeholder="البحث بكود الزبون أو الاسم الكامل..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pr-16 pl-6 py-4 bg-white border border-neutral-200 rounded-2xl focus:ring-4 focus:ring-red-50 outline-none text-neutral-900 font-bold text-lg placeholder:text-neutral-300 transition-all shadow-sm"
              />
            </div>
          </div>

          {/* Customers Debt Table - Minimal and Focused */}
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse table-fixed min-w-[850px]">
              <thead>
                <tr className="bg-neutral-50/75 border-b border-neutral-100 text-neutral-500 font-black text-[10px] uppercase tracking-wider text-center">
                  <th className="px-3 py-2.5 w-56 text-right">الزبون</th>
                  <th className="px-3 py-2.5 w-24 text-blue-600">رصيد يورو (€)</th>
                  <th className="px-3 py-2.5 w-24 text-emerald-600">رصيد دولار ($)</th>
                  <th className="px-3 py-2.5 w-28 text-red-600">ديون الإرساليات</th>
                  <th className="px-3 py-2.5 w-28 text-amber-600">ديون الحوالات</th>
                  <th className="px-3 py-2.5 w-28 text-rose-600">ديون السيزي</th>
                  <th className="px-3 py-2.5 w-36 text-black border-r border-neutral-100">الرصيد الصافي (DA)</th>
                  <th className="px-3 py-2.5 w-24">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredStats.map(({ customer, totalDebtDA, unpaidDispatchesCount, totalTransferDebtDA, customerSaisieRemainingDA, hasUnpricedSaisie, netBalanceDA, hasWarehouseGoods }) => {
                  const balance = customerBalances[customer.id] || { eur: 0, usd: 0 };
                  
                  return (
                    <tr 
                      key={customer.id} 
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('button')) return;
                        setSelectedCustomerForDebts(customer);
                        setModalMode('statement');
                      }}
                      className={`hover:bg-neutral-50/60 transition-all cursor-pointer ${hasUnpricedSaisie ? 'bg-red-50/50 hover:bg-red-50/80' : ''}`}
                    >
                      {/* 1. Customer Column */}
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-black text-red-600 bg-red-50 px-2 py-0.5 rounded-lg border border-red-200 font-mono tracking-wider shrink-0 shadow-xs">
                            {customer.id}
                          </span>
                          <span className="text-xs font-black text-neutral-900 truncate min-w-0">
                            {customer.fullName || 'بدون اسم'}
                          </span>
                          {hasWarehouseGoods && (
                            <span 
                              className="inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md shrink-0 whitespace-nowrap"
                              title="لديه بضاعة محجوزة في المخزن"
                            >
                              <Package size={10} className="text-amber-500 shrink-0" />
                              <span>مخزن</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* EUR Balance */}
                      <td className="px-3 py-2.5 text-center font-mono">
                        <span className={`text-[11px] font-black ${balance.eur > 0 ? 'text-blue-600' : balance.eur < 0 ? 'text-rose-600' : 'text-neutral-300'} inline-block`} dir="ltr">
                          {balance.eur.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })} €
                        </span>
                      </td>

                      {/* USD Balance */}
                      <td className="px-3 py-2.5 text-center font-mono">
                        <span className={`text-[11px] font-black ${balance.usd > 0 ? 'text-emerald-600' : balance.usd < 0 ? 'text-rose-600' : 'text-neutral-300'} inline-block`} dir="ltr">
                          {balance.usd.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })} $
                        </span>
                      </td>

                    {/* 3. Debt Amount (Dispatches) - Clickable */}
                    <td className="px-3 py-2.5 text-center font-mono">
                      {Math.abs(totalDebtDA) > 0.05 ? (
                        <span className={`${totalDebtDA > 0 ? 'text-red-600' : 'text-emerald-600'} font-black text-xs inline-block`} dir="ltr">
                          {formatCentimes(totalDebtDA)}
                        </span>
                      ) : (
                        <span className="text-neutral-300 font-bold text-xs">-</span>
                      )}
                    </td>

                    {/* 3b. Debt Amount (Transfers) - Clickable */}
                    <td className="px-3 py-2.5 text-center font-mono">
                      {Math.abs(totalTransferDebtDA) > 0.05 ? (
                        <span className={`${totalTransferDebtDA > 0 ? 'text-amber-600' : 'text-emerald-600'} font-black text-xs inline-block`} dir="ltr">
                          {formatCentimes(totalTransferDebtDA)}
                        </span>
                      ) : (
                        <span className="text-neutral-300 font-bold text-xs">-</span>
                      )}
                    </td>

                    {/* Saisie Debt */}
                    <td className="px-3 py-2.5 text-center font-mono">
                      {customerSaisieRemainingDA > 0.05 ? (
                        <span className="text-rose-600 font-black text-xs inline-block" dir="ltr">
                          {formatCentimes(customerSaisieRemainingDA)}
                        </span>
                      ) : (
                        <span className="text-neutral-300 font-bold text-xs">-</span>
                      )}
                    </td>

                    {/* 4. Net DA Balance */}
                    <td className="px-3 py-2.5 text-center font-mono border-r border-neutral-100 bg-neutral-50/30">
                      <div className={`text-sm font-black tracking-tight ${netBalanceDA > 0.05 ? 'text-rose-600' : netBalanceDA < -0.05 ? 'text-emerald-600' : 'text-neutral-400'}`} dir="ltr">
                        {formatCentimes(netBalanceDA)}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 text-center">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCustomerForDebts(customer);
                          setIsQuickPayOpen(true);
                          setQuickPayAmount('');
                        }}
                        className="w-9 h-9 bg-neutral-900 text-white rounded-xl flex items-center justify-center hover:bg-neutral-800 transition-all active:scale-95 shadow-sm"
                        title="تسديد سريع"
                      >
                        <Wallet size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}

                {filteredStats.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-8 py-20 text-center text-neutral-400 font-bold italic">
                      لا توجد ديون مسجلة لزبائن مطابقين للبحث حالياً
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* OVERLAYS & MODALS (Shown on top of Main Page) */}
      <AnimatePresence>
        {/* Quick Dispatch Payment Modal */}
        {selectedCustomerForDebts && modalMode === 'dispatches' && !payingDispatchId && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white w-full max-w-xl rounded-[32px] overflow-hidden shadow-2xl border border-neutral-200"
            >
              <div className="bg-red-600 px-8 py-6 text-white flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-black tracking-tight">تسديد ديون الإرساليات</h3>
                  <p className="text-red-100 text-xs font-bold mt-1">الزبون: {selectedCustomerForDebts.fullName}</p>
                </div>
                <button 
                  onClick={() => setSelectedCustomerForDebts(null)}
                  className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-all"
                >
                  <Plus className="rotate-45" size={20} />
                </button>
              </div>
              <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar">
                {dispatches
                  .filter(d => d.customerCode === selectedCustomerForDebts.id && (d.totalAmount - (d.paidAmount || 0)) > 0.05)
                  .map(d => (
                  <button
                    key={d.id}
                    onClick={() => handleSelectDispatchForPayment(d)}
                    className="w-full text-right p-5 rounded-2xl border border-neutral-200 hover:border-red-300 hover:bg-red-50 transition-all flex items-center justify-between group active:scale-[0.98]"
                  >
                    <div className="flex-1">
                      <div className="text-sm font-black text-neutral-900 group-hover:text-red-700 transition-colors">إرسالية #{d.id}</div>
                      <div className="text-[10px] font-bold text-neutral-400 mt-0.5">{new Date(d.createdAt).toLocaleDateString('ar-DZ')}</div>
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-black text-neutral-400 block mb-0.5 uppercase tracking-tighter">المتبقي</div>
                      <div className="text-lg font-black text-red-600 font-mono">{formatCentimes(d.totalAmount - (d.paidAmount || 0))}</div>
                    </div>
                  </button>
                ))}
                {dispatches.filter(d => d.customerCode === selectedCustomerForDebts.id && (d.totalAmount - (d.paidAmount || 0)) > 0.05).length === 0 && (
                  <div className="text-center py-10">
                    <p className="text-neutral-400 font-black italic">لا توجد إرساليات غير مدفوعة لهذا الزبون</p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}

        {/* Actual Payment Form Modals (Dispatch) */}
        {payingDispatchId && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white w-full max-w-md rounded-[32px] overflow-hidden shadow-2xl border border-neutral-200 p-8 space-y-6"
            >
              <div className="flex items-center justify-between border-b border-red-100 pb-4">
                <h4 className="font-black text-lg text-red-800">تسجيل دفعة (بضاعة)</h4>
                <button 
                  type="button"
                  onClick={() => setPayingDispatchId(null)}
                  className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-400 hover:text-red-600 transition-all active:scale-95"
                >
                  <Plus className="rotate-45" size={20} />
                </button>
              </div>
              <div className="bg-red-50 p-4 rounded-2xl border border-red-100 flex justify-between items-center">
                <span className="text-xs font-black text-neutral-500">المتبقي المطلوب:</span>
                <span className="text-xl font-black font-mono text-red-600">
                  {formatCentimes(((dispatches.find(d => d.id === payingDispatchId)?.totalAmount || 0) - (dispatches.find(d => d.id === payingDispatchId)?.paidAmount || 0)))}
                </span>
              </div>
              <form onSubmit={handleConfirmDispatchPaymentInline} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-black text-neutral-800 block text-center">المبلغ المستلم دفعه من الزبون (دج)</label>
                  <input 
                    type="number"
                    required
                    autoFocus
                    placeholder="مثال: 5000"
                    value={payAmountInput}
                    onChange={e => setPayAmountInput(e.target.value)}
                    className="w-full px-4 py-4 bg-neutral-50 border-2 border-red-200 rounded-2xl font-mono text-2xl font-black outline-none focus:border-red-500 focus:bg-white text-center text-black transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-neutral-500 block">شركة التوصيل / الناقل (اختياري)</label>
                  <input 
                    type="text"
                    placeholder="اسم شركة التوصيل..."
                    value={payDeliveryCompany}
                    onChange={e => setPayDeliveryCompany(e.target.value)}
                    className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl font-bold text-sm outline-none focus:border-red-300 text-center text-black"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-2xl shadow-lg transition-all active:scale-95 text-sm"
                >
                  تأكيد استلام المبلغ وتحديث الحساب
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Universal Image Lightbox Modal */}
      <AnimatePresence>
        {previewImage && (
          <div 
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
            onClick={() => setPreviewImage(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative max-w-2xl w-full max-h-[85vh] flex items-center justify-center"
              onClick={e => e.stopPropagation()}
            >
              <img 
                src={previewImage} 
                alt="Receipt Proof" 
                className="max-w-full max-h-[80vh] object-contain rounded-2xl shadow-2xl border border-neutral-700" 
              />
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="absolute top-4 right-4 bg-black/60 hover:bg-black/80 text-white p-2.5 rounded-full shadow-lg active:scale-95 transition-all"
              >
                <Plus className="rotate-45" size={24} />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

function XIcon({ size = 16 }: { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"></line>
      <line x1="6" y1="6" x2="18" y2="18"></line>
    </svg>
  );
}
