import React, { useMemo, useState } from 'react';
import { 
  Users, 
  ChevronLeft, 
  Wallet, 
  TrendingUp, 
  TrendingDown,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Star,
  Check,
  X,
  Coins,
  History,
  Search,
  DollarSign,
  ArrowLeftRight,
  Package,
  Phone,
  Clock,
  Copy,
  Printer,
  ArrowRight,
  Edit,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Passager, PassagerShipment, TreasuryTransaction, Currency } from '../types';
import { getShipmentFinancials } from '../financialUtils';

interface PassagerAccountsPageProps {
  passagers: Passager[];
  passagerShipments: PassagerShipment[];
  treasuryTransactions: TreasuryTransaction[];
  setView: (view: any) => void;
  onPayShipment: (shipmentId: string, amount: number) => void;
  onDeletePayment?: (transactionId: string) => void;
  onEditPayment?: (transactionId: string, newAmount: number, newNote: string) => void;
  selectedPassagerId?: string | null;
  setSelectedPassagerId?: (id: string | null) => void;
  goods?: any[];
  setPassagerShipments?: React.Dispatch<React.SetStateAction<PassagerShipment[]>>;
  setTreasuryTransactions?: React.Dispatch<React.SetStateAction<TreasuryTransaction[]>>;
}

export default function PassagerAccountsPage({ 
  passagers, 
  passagerShipments, 
  treasuryTransactions,
  setView, 
  onPayShipment,
  onDeletePayment,
  onEditPayment,
  selectedPassagerId: propSelectedPassagerId,
  setSelectedPassagerId: propSetSelectedPassagerId,
  goods = [],
  setPassagerShipments,
  setTreasuryTransactions
}: PassagerAccountsPageProps) {
  const [selectedAccountForPayment, setSelectedAccountForPayment] = useState<any | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [localSelectedPassagerId, setLocalSelectedPassagerId] = useState<string | null>(null);

  const selectedPassagerId = propSelectedPassagerId !== undefined ? propSelectedPassagerId : localSelectedPassagerId;
  const setSelectedPassagerId = propSetSelectedPassagerId || setLocalSelectedPassagerId;
  const [expandedShipmentId, setExpandedShipmentId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeLedgerTab, setActiveLedgerTab] = useState<'shipments' | 'payments'>('shipments');

  const [editingPayment, setEditingPayment] = useState<TreasuryTransaction | null>(null);
  const [editAmount, setEditAmount] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');
  const [deletingPaymentId, setDeletingPaymentId] = useState<string | null>(null);
  const [saisiePassengerPayments, setSaisiePassengerPayments] = useState<Record<string, string>>({});

  // States for General Saisie Payments
  const [saisiePaymentModalOpen, setSaisiePaymentModalOpen] = useState(false);
  const [saisiePaymentAmount, setSaisiePaymentAmount] = useState('');
  const [saisiePaymentNote, setSaisiePaymentNote] = useState('');
  const [isSaisieExpanded, setIsSaisieExpanded] = useState(false);
  const [editingSaisieTx, setEditingSaisieTx] = useState<TreasuryTransaction | null>(null);
  const [editSaisieAmount, setEditSaisieAmount] = useState('');
  const [editSaisieNote, setEditSaisieNote] = useState('');

  const handlePaySaisieDebt = (amountToPay: number) => {
    if (amountToPay <= 0 || !setPassagerShipments || !passagerShipments || !selectedPassagerAccount) return;

    let remaining = amountToPay;
    const dateMs = Date.now();
    const newPaidAmounts: Record<string, number> = {};

    // Sort passagerSaisieItems by date
    const sortedSaisie = [...passagerSaisieItems].sort((a, b) => a.resolvedAt - b.resolvedAt);

    sortedSaisie.forEach(item => {
      const totalAmount = item.totalAmount;
      const currentPaid = item.passagerPaidAmount;
      const remainingDebt = Math.max(0, totalAmount - currentPaid);

      if (remainingDebt > 0 && remaining > 0) {
        const payForThis = Math.min(remaining, remainingDebt);
        newPaidAmounts[item.resolutionId] = currentPaid + payForThis;
        remaining -= payForThis;
      } else {
        newPaidAmounts[item.resolutionId] = currentPaid;
      }
    });

    setPassagerShipments(prev => {
      return prev.map(s => {
        if (s.passagerId !== selectedPassagerId) return s;
        return {
          ...s,
          items: s.items.map(item => {
            if (!item.resolutions) return item;
            return {
              ...item,
              resolutions: item.resolutions.map(res => {
                if (res.type === 'saisied' && newPaidAmounts[res.id] !== undefined) {
                  return {
                    ...res,
                    passagerPaidAmount: newPaidAmounts[res.id]
                  };
                }
                return res;
              })
            };
          })
        };
      });
    });

    if (setTreasuryTransactions) {
      setTreasuryTransactions(prev => {
        const newTx: TreasuryTransaction = {
          id: `TR-PASS-SAISIE-PAY-${selectedPassagerId}-${Date.now()}`,
          amount: amountToPay,
          currency: Currency.DA,
          type: 'income',
          category: 'تسديد دين سيزي مسافر',
          note: saisiePaymentNote.trim() || 'تسديد دين سيزي',
          createdAt: dateMs || Date.now(),
          office: 'algeria',
          passagerId: selectedPassagerId || undefined
        };
        return [newTx, ...prev];
      });
    }

    setSaisiePaymentModalOpen(false);
    setSaisiePaymentAmount('');
    setSaisiePaymentNote('');
  };

  const handleDeleteSaisiePayment = (txId: string, amountToDelete: number) => {
    if (!setPassagerShipments || !setTreasuryTransactions || !passagerShipments) return;

    // 1. Remove from treasuryTransactions
    setTreasuryTransactions(prev => prev.filter(tx => tx.id !== txId));

    // 2. Subtract from Saisie items in passagerShipments.
    // We sort them in reverse order (newest resolution date first) to deduct from the latest payments:
    const sortedSaisie = [...passagerSaisieItems].sort((a, b) => b.resolvedAt - a.resolvedAt);
    let remainingToDeduct = amountToDelete;
    const newPaidAmounts: Record<string, number> = {};

    sortedSaisie.forEach(item => {
      const currentPaid = item.passagerPaidAmount;
      if (currentPaid > 0 && remainingToDeduct > 0) {
        const deductForThis = Math.min(remainingToDeduct, currentPaid);
        newPaidAmounts[item.resolutionId] = currentPaid - deductForThis;
        remainingToDeduct -= deductForThis;
      } else {
        newPaidAmounts[item.resolutionId] = currentPaid;
      }
    });

    setPassagerShipments(prev => {
      return prev.map(s => {
        if (s.passagerId !== selectedPassagerId) return s;
        return {
          ...s,
          items: s.items.map(item => {
            if (!item.resolutions) return item;
            return {
              ...item,
              resolutions: item.resolutions.map(res => {
                if (res.type === 'saisied' && newPaidAmounts[res.id] !== undefined) {
                  return {
                    ...res,
                    passagerPaidAmount: newPaidAmounts[res.id]
                  };
                }
                return res;
              })
            };
          })
        };
      });
    });
  };

  const handleUpdateSaisiePayment = (txId: string, newAmount: number, newNote: string) => {
    if (!setPassagerShipments || !setTreasuryTransactions || !passagerShipments) return;

    const oldTx = treasuryTransactions.find(tx => tx.id === txId);
    if (!oldTx) return;

    const oldAmount = oldTx.amount;

    // 1. Update treasuryTransactions
    setTreasuryTransactions(prev => prev.map(tx => 
      tx.id === txId ? { ...tx, amount: newAmount, note: newNote } : tx
    ));

    // 2. Adjust PassagerShipments
    // Strategy: Deduct old amount (reverse latest payments), then add new amount (pay oldest debts).
    
    // Reverse Old Amount
    const reverseSorted = [...passagerSaisieItems].sort((a, b) => b.resolvedAt - a.resolvedAt);
    let toReverse = oldAmount;
    const midPaidAmounts: Record<string, number> = {};
    
    reverseSorted.forEach(item => {
      const currentPaid = item.passagerPaidAmount;
      if (currentPaid > 0 && toReverse > 0) {
        const deduct = Math.min(toReverse, currentPaid);
        midPaidAmounts[item.resolutionId] = currentPaid - deduct;
        toReverse -= deduct;
      } else {
        midPaidAmounts[item.resolutionId] = currentPaid;
      }
    });

    // Apply New Amount
    const applySorted = [...passagerSaisieItems].sort((a, b) => a.resolvedAt - b.resolvedAt);
    let toApply = newAmount;
    const finalPaidAmounts: Record<string, number> = {};

    applySorted.forEach(item => {
      const currentVal = midPaidAmounts[item.resolutionId] !== undefined ? midPaidAmounts[item.resolutionId] : item.passagerPaidAmount;
      const total = item.totalAmount;
      const debt = Math.max(0, total - currentVal);

      if (debt > 0 && toApply > 0) {
        const pay = Math.min(toApply, debt);
        finalPaidAmounts[item.resolutionId] = currentVal + pay;
        toApply -= pay;
      } else {
        finalPaidAmounts[item.resolutionId] = currentVal;
      }
    });

    setPassagerShipments(prev => {
      return prev.map(s => {
        if (s.passagerId !== selectedPassagerId) return s;
        return {
          ...s,
          items: s.items.map(item => {
            if (!item.resolutions) return item;
            return {
              ...item,
              resolutions: item.resolutions.map(res => {
                if (res.type === 'saisied' && finalPaidAmounts[res.id] !== undefined) {
                  return { ...res, passagerPaidAmount: finalPaidAmounts[res.id] };
                }
                return res;
              })
            };
          })
        };
      });
    });

    setEditingSaisieTx(null);
    setEditSaisieAmount('');
    setEditSaisieNote('');
  };

  const handleSavePassagerSaisiePayment = (
    shipmentId: string,
    itemId: string,
    resolutionId: string,
    passagerPaidAmount: number,
    contentName: string,
    passagerName: string
  ) => {
    if (!setPassagerShipments || !passagerShipments) return;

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
                      passagerPaidAmount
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

    if (setTreasuryTransactions) {
      setTreasuryTransactions(prev => {
        const existingIdx = prev.findIndex(tx => 
          tx.saisieResolutionId === resolutionId && 
          tx.category === 'تسديد دين سيزي مسافر'
        );

        if (passagerPaidAmount > 0) {
          const updatedTx: TreasuryTransaction = {
            id: existingIdx !== -1 ? prev[existingIdx].id : `TR-PASS-SAISIE-${resolutionId}-${Date.now()}`,
            amount: passagerPaidAmount,
            currency: Currency.DA,
            type: 'income',
            category: 'تسديد دين سيزي مسافر',
            note: `بضاعة: ${contentName} (الفيشة #${shipmentId.substring(0, 6)})`,
            createdAt: existingIdx !== -1 ? prev[existingIdx].createdAt : Date.now(),
            office: 'algeria',
            saisieResolutionId: resolutionId
          };

          if (existingIdx !== -1) {
            return prev.map((tx, idx) => idx === existingIdx ? updatedTx : tx);
          } else {
            return [updatedTx, ...prev];
          }
        } else {
          if (existingIdx !== -1) {
            return prev.filter((_, idx) => idx !== existingIdx);
          }
          return prev;
        }
      });
    }
  };

  const formatWithThousands = (val: string) => {
    if (!val) return '';
    const num = parseInt(val, 10);
    if (isNaN(num)) return '';
    return num.toLocaleString('en-US');
  };

  const getShipmentNumber = (shipment: PassagerShipment) => {
    if (shipment.shipmentNumber) return shipment.shipmentNumber;
    const sorted = [...passagerShipments].sort((a, b) => a.createdAt - b.createdAt);
    const normalSorted = sorted.filter(s => !s.isShortageShipment);
    const globalIdx = normalSorted.findIndex(s => s.id === shipment.id);
    const passagerSorted = normalSorted.filter(s => s.passagerId === shipment.passagerId);
    const passagerIdx = passagerSorted.findIndex(s => s.id === shipment.id);
    
    if (globalIdx !== -1) {
      return `${String(globalIdx + 1).padStart(2, '0')}/${String(passagerIdx + 1).padStart(2, '0')}`;
    }
    return shipment.id.substring(0, 6);
  };

  const accounts = useMemo(() => {
    // Group by passenger ID
    const grouped: { [passagerId: string]: any } = {};

    passagerShipments.forEach(shipment => {
      const passager = passagers.find(p => p.id === shipment.passagerId);
      if (!passager) return;

      const fin = getShipmentFinancials(shipment);
      const code = getShipmentNumber(shipment);

      if (!grouped[passager.id]) {
        grouped[passager.id] = {
          id: passager.id,
          passagerId: passager.id,
          passagerName: passager.fullName,
          passagerPhone: passager.phone,
          shipments: [],
          grossEarned: 0,
          saisieTotal: 0,
          saisiePaidTotal: 0,
          remainingSaisieDebt: 0,
          paidAmount: 0,
          balance: 0,
          latestDate: shipment.createdAt
        };
      }

      const acc = grouped[passager.id];
      acc.grossEarned += fin.grossEarned;
      acc.saisieTotal += fin.saisieTotal;
      acc.saisiePaidTotal += fin.saisiePaidTotal;
      acc.remainingSaisieDebt += fin.remainingSaisieDebt;
      acc.paidAmount += fin.paidAmount;
      acc.balance += fin.remainingBalance;
      if (shipment.createdAt > acc.latestDate) {
        acc.latestDate = shipment.createdAt;
      }
      acc.shipments.push({
        id: shipment.id,
        shipmentNumber: code,
        date: shipment.createdAt,
        grossEarned: fin.grossEarned,
        saisieTotal: fin.saisieTotal,
        saisiePaidTotal: fin.saisiePaidTotal,
        remainingSaisieDebt: fin.remainingSaisieDebt,
        paidAmount: fin.paidAmount,
        balance: fin.remainingBalance
      });
    });

    // Sort accounts by the latest date of shipment
    return Object.values(grouped).sort((a: any, b: any) => b.latestDate - a.latestDate);
  }, [passagers, passagerShipments]);

  const totals = useMemo(() => {
    return accounts.reduce((acc, curr) => ({
      earned: acc.earned + curr.grossEarned,
      paid: acc.paid + curr.paidAmount,
      saisie: acc.saisie + curr.saisieTotal,
      saisiePaid: acc.saisiePaid + curr.saisiePaidTotal,
      saisieRemaining: acc.saisieRemaining + curr.remainingSaisieDebt,
      balance: acc.balance + curr.balance
    }), { earned: 0, paid: 0, saisie: 0, saisiePaid: 0, saisieRemaining: 0, balance: 0 });
  }, [accounts]);

  const selectedPassagerAccount = useMemo(() => {
    if (!selectedPassagerId) return null;
    return accounts.find(acc => acc.id === selectedPassagerId);
  }, [accounts, selectedPassagerId]);

  const passagerSaisieItems = useMemo(() => {
    if (!selectedPassagerId) return [];
    const itemsList: Array<{
      shipmentId: string;
      shipmentNumber: string;
      itemId: string;
      contentName: string;
      quantity: number;
      seizedQuantity: number;
      pricePerPiece: number;
      totalAmount: number;
      passagerPaidAmount: number;
      resolvedAt: number;
      resolutionId: string;
      customerCode: string;
    }> = [];

    passagerShipments
      .filter(s => s.passagerId === selectedPassagerId)
      .forEach(shipment => {
        const shipmentNumber = shipment.shipmentNumber || shipment.id.substring(0, 6);

        shipment.items.forEach(item => {
          const good = goods.find(g => g.id === item.warehouseGoodId);
          const customerCode = good?.customerCode || '---';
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
                  pricePerPiece: res.pricePerPiece || 0,
                  totalAmount: res.totalAmount || 0,
                  passagerPaidAmount: res.passagerPaidAmount || 0,
                  resolvedAt: res.resolvedAt,
                  resolutionId: res.id,
                  customerCode
                });
              }
            });
          }
        });
      });

    return itemsList;
  }, [selectedPassagerId, passagerShipments, goods]);

  const totalSaisieRequired = useMemo(() => {
    return passagerSaisieItems.reduce((sum, item) => sum + item.totalAmount, 0);
  }, [passagerSaisieItems]);

  const passagerSaisiePaymentsHistory = useMemo(() => {
    if (!selectedPassagerId) return [];
    return treasuryTransactions
      .filter(tx => 
        tx.category === 'تسديد دين سيزي مسافر' && 
        (tx.passagerId === selectedPassagerId || (selectedPassagerAccount?.passagerName && tx.note.includes(selectedPassagerAccount.passagerName)))
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [treasuryTransactions, selectedPassagerId, selectedPassagerAccount]);

  const totalSaisiePaid = useMemo(() => {
    return passagerSaisiePaymentsHistory.reduce((sum, tx) => sum + tx.amount, 0);
  }, [passagerSaisiePaymentsHistory]);

  const totalSaisieRemaining = useMemo(() => {
    return Math.max(0, totalSaisieRequired - totalSaisiePaid);
  }, [totalSaisieRequired, totalSaisiePaid]);

  React.useEffect(() => {
    if (selectedPassagerId) {
      const initialPayments: Record<string, string> = {};
      passagerSaisieItems.forEach(item => {
        initialPayments[item.resolutionId] = item.passagerPaidAmount > 0 ? String(item.passagerPaidAmount) : '';
      });
      setSaisiePassengerPayments(initialPayments);
    }
  }, [selectedPassagerId, passagerSaisieItems]);

  const allPassengerPayments = useMemo(() => {
    if (!selectedPassagerAccount) return [];
    const shipmentIds = selectedPassagerAccount.shipments.map((s: any) => s.id);
    return treasuryTransactions
      .filter(tx => tx.shipmentId && shipmentIds.includes(tx.shipmentId))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [treasuryTransactions, selectedPassagerAccount]);

  const handleOpenPaymentModal = (acc: any) => {
    setSelectedAccountForPayment(acc);
    setPaymentAmount(''); // Keep the input field empty initially as requested
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccountForPayment) return;
    const amount = parseFloat(paymentAmount);
    if (isNaN(amount) || amount <= 0) return;
    
    if (selectedAccountForPayment.targetShipmentId) {
      // Pay the specific target shipment directly
      onPayShipment(selectedAccountForPayment.targetShipmentId, amount);
    } else {
      // Distribute the payment across the passenger's shipments, sorted from oldest to newest:
      const sortedShipments = [...selectedAccountForPayment.shipments].sort((a: any, b: any) => a.date - b.date);
      let remainingAmount = amount;

      if (sortedShipments.length === 0) {
        // No shipments, but we still need to record the payment as a surplus.
        // We'll link it to a "dummy" id or just passagerId if supported.
        // For now, our system needs a shipmentId to show up in the ledger easily, 
        // but let's try to just record it in treasury if we can.
        // Actually, the current handlePayPassagerShipment requires a shipmentId.
        // I will just return if no shipments for now, but in a real app we'd create a dummy entry.
        return;
      }

      for (let i = 0; i < sortedShipments.length; i++) {
        const s = sortedShipments[i];
        const shipmentRemaining = s.grossEarned - s.paidAmount;

        if (remainingAmount <= 0) break;

        const chunk = Math.min(remainingAmount, Math.max(0, shipmentRemaining));
        if (chunk > 0) {
          onPayShipment(s.id, chunk);
          remainingAmount -= chunk;
        }

        // If it's the last shipment and we still have money left, it's surplus.
        // We record it as a payment linked to this shipment, but the user expects 
        // the shipment's "paidAmount" in the table to NOT exceed its grossEarned.
        if (i === sortedShipments.length - 1 && remainingAmount > 0) {
          onPayShipment(s.id, remainingAmount);
          remainingAmount = 0;
        }
      }
    }
    
    setSelectedAccountForPayment(null);
    setPaymentAmount('');
  };

  // Live calculation for remaining balance after proposed payment
  const remainingAfterProposedPayment = useMemo(() => {
    if (!selectedAccountForPayment) return 0;
    const currentBalance = selectedAccountForPayment.targetShipmentBalance !== undefined 
      ? selectedAccountForPayment.targetShipmentBalance 
      : selectedAccountForPayment.balance;
    const inputVal = parseFloat(paymentAmount) || 0;
    return currentBalance - inputVal;
  }, [selectedAccountForPayment, paymentAmount]);

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-4" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-4">
        {selectedPassagerAccount ? (
          // Redesigned Passenger Ledger Sub-Page
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="space-y-4 bg-zinc-50/50 p-4 rounded-[2.5rem] border border-neutral-200/60 shadow-xs"
          >
            {/* Top Workspace Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-neutral-200/70">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black bg-cyan-50 text-cyan-700 px-3 py-1 rounded-full border border-cyan-100 shadow-2xs tracking-wide uppercase">
                    كشف حساب تفصيلي
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => {
                      setSelectedPassagerId(null);
                      setExpandedShipmentId(null);
                    }}
                    className="group w-10 h-10 bg-white rounded-xl shadow-sm border border-neutral-150 flex items-center justify-center text-neutral-500 hover:text-cyan-600 hover:border-cyan-200 transition-all duration-200 active:scale-90"
                    title="الرجوع للقائمة"
                  >
                    <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                  </button>
                  <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 tracking-tight flex items-center gap-2">
                    <span className="bg-gradient-to-r from-neutral-900 to-cyan-900 bg-clip-text text-transparent">{selectedPassagerAccount.passagerName}</span>
                  </h1>
                </div>
              </div>

              {/* Action Suite */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => handleOpenPaymentModal(selectedPassagerAccount)}
                  className="flex items-center justify-center gap-2 bg-gradient-to-r from-cyan-600 to-indigo-600 text-white px-6 py-3 rounded-2xl text-xs font-black hover:from-cyan-700 hover:to-indigo-700 transition-all shadow-md shadow-cyan-100 active:scale-95"
                >
                  <Coins size={16} />
                  تسجيل دفعة إجمالية للمسافر
                </button>
              </div>
            </div>

            {/* Financial Dashboard Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              {/* 1. Status Card (Compact Focused Card) */}
              {(() => {
                const transportBalance = selectedPassagerAccount.balance; 
                const saisieDebt = selectedPassagerAccount.remainingSaisieDebt;
                const netBalance = transportBalance - saisieDebt;
                
                let bgColor = 'bg-emerald-600 shadow-emerald-100';
                let label = 'خالص';
                let icon = <CheckCircle2 size={20} />;
                let subText = 'الحساب مقفل تماماً';

                if (netBalance > 0.005) {
                  bgColor = 'bg-indigo-600 shadow-indigo-100';
                  label = 'يسالنا';
                  icon = <TrendingUp size={20} />;
                  subText = 'أتعاب نقل متبقية للمسافر';
                } else if (netBalance < -0.005) {
                  bgColor = 'bg-rose-600 shadow-rose-100';
                  label = 'نسالوه';
                  icon = <TrendingDown size={20} />;
                  subText = 'مستحقات بذمة المسافر';
                }

                return (
                  <div className={`${bgColor} p-3.5 rounded-2xl shadow-md relative overflow-hidden group transition-all duration-300`}>
                    <div className="relative z-10 flex flex-col items-center text-center">
                      <span className="text-[9px] font-black text-white/70 uppercase tracking-widest mb-1">حالة الحساب</span>
                      <div className="flex items-center gap-2">
                        <div className="text-white">
                          {icon}
                        </div>
                        <h3 className="text-2xl font-black text-white font-mono tracking-tighter">
                          {Math.abs(netBalance).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                          <span className="text-[10px] font-bold mr-1.5 text-white/80">دج</span>
                        </h3>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="bg-white/20 text-white px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider backdrop-blur-md">
                          {label}
                        </span>
                        <p className="text-[9px] font-bold text-white/70">{subText}</p>
                      </div>
                    </div>
                    <Wallet className="absolute -right-3 -bottom-3 size-20 text-white/5 transform rotate-12 group-hover:scale-110 transition-transform duration-500" />
                  </div>
                );
              })()}

              {/* 2. Transport Fees Card */}
              <div className="bg-white rounded-2xl border border-neutral-200 p-3.5 flex flex-col justify-between group hover:border-cyan-200 transition-all">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-8 h-8 bg-cyan-50 text-cyan-600 rounded-lg flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                    <TrendingUp size={18} />
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-black text-neutral-400 uppercase tracking-widest block mb-0.5">أتعاب النقل المتبقية</span>
                    <div className="flex items-baseline gap-1.5 justify-end">
                      <span className="text-2xl font-black text-cyan-700 font-mono tracking-tighter">
                        {Math.max(0, selectedPassagerAccount.balance).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                      </span>
                      <span className="text-[9px] font-black text-cyan-600">دج</span>
                    </div>
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-neutral-100">
                  <p className="text-[9px] font-bold text-neutral-400 text-right">إجمالي المبالغ المستحقة له مقابل الشحن</p>
                </div>
              </div>

              {/* 3. Saisie Debt Card */}
              <div className="bg-white rounded-2xl border border-neutral-200 p-3.5 flex flex-col justify-between group hover:border-rose-200 transition-all">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-8 h-8 bg-rose-50 text-rose-600 rounded-lg flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                    <AlertCircle size={18} />
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-black text-neutral-400 uppercase tracking-widest block mb-0.5">ديون السيزي (النواقص)</span>
                    <div className="flex items-baseline gap-1.5 justify-end">
                      <span className="text-2xl font-black text-rose-700 font-mono tracking-tighter">
                        {selectedPassagerAccount.remainingSaisieDebt.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                      </span>
                      <span className="text-[9px] font-black text-rose-600">دج</span>
                    </div>
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-neutral-100">
                  <p className="text-[9px] font-bold text-neutral-400 text-right">مبالغ التعويضات المسجلة بذمته</p>
                </div>
              </div>
            </div>

            {/* Shipments Table Workspace (جدول الفيشات المباشر مع دعم الضغط والفتح) */}
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-200/60">
                <h3 className="text-xs font-black text-neutral-800 flex items-center gap-1.5">
                  <Package size={14} className="text-cyan-600" />
                  جدول فيشات الشحن والمستحقات
                </h3>
                <span className="text-[11px] font-bold text-neutral-400 bg-white px-3 py-1 rounded-lg border border-neutral-150">
                  إجمالي الفيشات: {selectedPassagerAccount.shipments.length}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse whitespace-nowrap">
                  <thead>
                    <tr className="bg-neutral-50 text-neutral-500 border-b border-neutral-150 text-[10px] font-black uppercase tracking-wider">
                      <th className="px-5 py-4 whitespace-nowrap">رقم الفيشة</th>
                      <th className="px-5 py-4 whitespace-nowrap">تاريخ الإنشاء</th>
                      <th className="px-5 py-4 text-left whitespace-nowrap">أتعاب النقل</th>
                      <th className="px-5 py-4 text-left whitespace-nowrap">الأتعاب المدفوعة</th>
                      <th className="px-5 py-4 text-left whitespace-nowrap">باقي الأتعاب</th>
                      <th className="px-5 py-4 text-center whitespace-nowrap">العمليات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-150 text-xs font-bold text-neutral-800">
                    {[...selectedPassagerAccount.shipments]
                      .sort((a: any, b: any) => b.date - a.date)
                      .map((s: any) => {
                        const isShipmentExpanded = expandedShipmentId === s.id;
                        const wagesRemaining = s.balance;
                        const sPayments = treasuryTransactions
                          .filter(tx => tx.shipmentId === s.id)
                          .sort((a, b) => b.createdAt - a.createdAt);

                        return (
                          <React.Fragment key={s.id}>
                            <tr 
                              onClick={() => setExpandedShipmentId(isShipmentExpanded ? null : s.id)}
                              className={`group hover:bg-neutral-50/80 cursor-pointer transition-all duration-200 select-none ${
                                isShipmentExpanded ? 'bg-cyan-50/20 hover:bg-cyan-50/30' : ''
                              }`}
                            >
                              <td className="px-5 py-4 font-black font-mono text-cyan-700 flex items-center gap-2 whitespace-nowrap">
                                <div className="w-6 h-6 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-500 group-hover:bg-cyan-100 group-hover:text-cyan-700 transition-colors">
                                  <ChevronLeft 
                                    size={14} 
                                    className={`transition-transform duration-300 ${isShipmentExpanded ? '-rotate-90 text-cyan-600' : ''}`} 
                                  />
                                </div>
                                فيشة #{s.shipmentNumber}
                              </td>
                              <td className="px-5 py-4 text-neutral-400 font-mono whitespace-nowrap">
                                {new Date(s.date).toLocaleDateString('en-CA')}
                              </td>
                              <td className="px-5 py-4 text-left font-mono whitespace-nowrap">
                                {s.grossEarned.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج
                              </td>
                              <td className="px-5 py-4 text-left font-mono text-emerald-600 whitespace-nowrap">
                                {Math.min(s.paidAmount, s.grossEarned).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج
                              </td>
                               <td className={`px-5 py-4 text-left font-mono whitespace-nowrap ${
                                selectedPassagerAccount.balance < -0.005 || Math.abs(Math.max(0, s.grossEarned - s.paidAmount)) < 0.005
                                  ? 'text-emerald-500 font-medium' 
                                  : (s.grossEarned - s.paidAmount) < -0.005 
                                    ? 'text-rose-600 font-black' 
                                    : 'text-indigo-600 font-black'
                              }`}>
                                {selectedPassagerAccount.balance < -0.005 || Math.abs(Math.max(0, s.grossEarned - s.paidAmount)) < 0.005 ? 'خالص' : `${(s.grossEarned - s.paidAmount).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج`}
                              </td>
                              <td className="px-5 py-4 text-center" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center justify-center gap-2">
                                  <button
                                    onClick={() => setExpandedShipmentId(isShipmentExpanded ? null : s.id)}
                                    className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-colors flex items-center gap-1 ${
                                      isShipmentExpanded 
                                        ? 'bg-neutral-100 border-neutral-200 text-neutral-600' 
                                        : 'bg-white border-neutral-200 text-cyan-600 hover:bg-neutral-50'
                                    }`}
                                  >
                                    {isShipmentExpanded ? 'إخفاء الدفعات' : 'عرض الدفعات'} ({sPayments.length})
                                  </button>
                                </div>
                              </td>
                            </tr>
                            
                            {/* Expanded payments table nested row */}
                            {isShipmentExpanded && (
                              <tr>
                                <td colSpan={6} className="bg-neutral-50/50 p-4 border-t border-b border-neutral-200/60">
                                  <motion.div 
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3 shadow-2xs overflow-hidden"
                                  >
                                    <div className="flex items-center justify-between border-b border-neutral-100 pb-1.5 mb-2">
                                      <span className="text-[10px] font-black text-neutral-500 flex items-center gap-1">
                                        <DollarSign size={12} className="text-emerald-500" />
                                        سندات صرف الدفعات المقيدة بالفيشة #{s.shipmentNumber}
                                      </span>
                                      <span className="text-[10px] font-bold text-neutral-400">إجمالي الدفعات: {sPayments.length}</span>
                                    </div>

                                    {sPayments.length > 0 ? (
                                      <div className="divide-y divide-neutral-100">
                                        {sPayments.map((p, pIdx) => {
                                          const pDate = new Date(p.createdAt);
                                          return (
                                            <div key={`${p.id}-${Math.random()}`} className="py-2.5 flex items-center justify-between text-[11px] first:pt-0 last:pb-0">
                                              <div className="flex items-center gap-3">
                                                <div className="w-5 h-5 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center text-[9px] font-black">
                                                  {sPayments.length - pIdx}
                                                </div>
                                                <div>
                                                  <p className="font-black text-neutral-800">
                                                    {p.category === 'دفع للمسافر' ? 'تسليم نقدي (أتعاب شحن)' :
                                                     p.category === 'مصاريف شحن' ? 'تسوية مستحقات عند الوصول' :
                                                     p.category === 'مصاريف شحن (نواقص)' ? 'دفع عند تصفية النواقص' :
                                                     p.category || 'مستند صرف'}
                                                  </p>
                                                  {p.note && (
                                                    <p className="text-[10px] font-bold text-neutral-400 mt-0.5">💬 {p.note}</p>
                                                  )}
                                                </div>
                                              </div>
                                              <div className="flex items-center gap-4">
                                                <span className="text-neutral-400 font-mono text-[10px] hidden sm:inline whitespace-nowrap">
                                                  {pDate.toLocaleDateString('en-CA')} {pDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })}
                                                </span>
                                                <span className="font-black text-emerald-600 font-mono bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-100">
                                                  +{p.amount.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج
                                                </span>
                                                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                  <button
                                                    onClick={() => {
                                                      setEditingPayment(p);
                                                      setEditAmount(p.amount.toString());
                                                      setEditNote(p.note || '');
                                                    }}
                                                    className="p-1 text-neutral-400 hover:text-cyan-600 hover:bg-neutral-100 rounded-md transition-all active:scale-95"
                                                    title="تعديل الدفعة"
                                                  >
                                                    <Edit size={13} />
                                                  </button>
                                                  <button
                                                    onClick={() => setDeletingPaymentId(p.id)}
                                                    className="p-1 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-all active:scale-95"
                                                    title="حذف الدفعة"
                                                  >
                                                    <Trash2 size={13} />
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <p className="text-[11px] text-neutral-400 italic text-center py-2">لا توجد دفعات مقيدة لحساب هذه الفيشة بعد.</p>
                                    )}
                                  </motion.div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Passenger Saisie Goods Debts Widget */}
            {passagerSaisieItems.length > 0 && (
              <div className="space-y-4 mt-8 pt-6 border-t border-neutral-200/60">
                {/* Header with totals & pay button */}
                <div 
                  className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-neutral-200/60 cursor-pointer group"
                  onClick={() => setIsSaisieExpanded(!isSaisieExpanded)}
                >
                  <div className="space-y-1">
                    <h3 className="text-base font-black text-rose-800 flex items-center gap-2 group-hover:text-rose-600 transition-colors">
                      <AlertTriangle size={18} className="text-rose-600" />
                      ديون بضائع السيزي المسجلة بذمة المسافر
                      <ChevronLeft size={16} className={`transition-transform duration-300 ${isSaisieExpanded ? '-rotate-90' : ''}`} />
                    </h3>
                  </div>
                  
                  {/* Saisie Totals Row */}
                  <div className="flex flex-wrap items-center gap-3" onClick={(e) => e.stopPropagation()}>
                    <div className="bg-rose-50 border border-rose-100 px-3.5 py-2 rounded-xl text-center">
                      <span className="block text-[10px] font-black text-rose-700">مجموع ديون السيزي</span>
                      <span className="font-mono text-sm font-black text-rose-800">{totalSaisieRequired.toLocaleString(undefined, { minimumFractionDigits: 3 })} دج</span>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-100 px-3.5 py-2 rounded-xl text-center">
                      <span className="block text-[10px] font-black text-emerald-700">إجمالي المسدد</span>
                      <span className="font-mono text-sm font-black text-emerald-800">{totalSaisiePaid.toLocaleString(undefined, { minimumFractionDigits: 3 })} دج</span>
                    </div>
                    <div className="bg-rose-100 border border-rose-200 px-3.5 py-2 rounded-xl text-center">
                      <span className="block text-[10px] font-black text-rose-800">المتبقي المطلوب</span>
                      <span className="font-mono text-sm font-black text-rose-900">{totalSaisieRemaining.toLocaleString(undefined, { minimumFractionDigits: 3 })} دج</span>
                    </div>

                    {totalSaisieRemaining > 0.005 && (
                      <button
                        onClick={() => setSaisiePaymentModalOpen(true)}
                        className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-rose-600 to-rose-700 text-white font-black px-4 py-3 rounded-2xl text-xs hover:from-rose-700 hover:to-rose-800 transition-all shadow-md shadow-rose-100 active:scale-95 shrink-0"
                      >
                        <Coins size={14} />
                        تسجيل دفع دين سيزي
                      </button>
                    )}
                  </div>
                </div>

                <AnimatePresence>
                  {isSaisieExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden space-y-4"
                    >
                      {/* Saisie Table */}
                      <div className="overflow-x-auto">
                      <table className="w-full text-right border-collapse whitespace-nowrap">
                        <thead>
                          <tr className="bg-neutral-50 text-neutral-500 border-b border-neutral-150 text-[10px] font-black uppercase tracking-wider">
                            <th className="px-5 py-4 whitespace-nowrap">الفيشة</th>
                            <th className="px-5 py-4 text-center whitespace-nowrap">كود الزبون</th>
                            <th className="px-5 py-4 whitespace-nowrap">نوع البضاعة</th>
                            <th className="px-5 py-4 text-left whitespace-nowrap">الكمية المصادرة</th>
                            <th className="px-5 py-4 text-left whitespace-nowrap">سعر القطعة المصادرة</th>
                            <th className="px-5 py-4 text-left whitespace-nowrap">إجمالي الدين المطلوب</th>
                          </tr>
                        </thead>
                          <tbody className="divide-y divide-neutral-150 text-xs font-bold text-neutral-800">
                            {passagerSaisieItems.map((item) => {
                              const totalAmount = item.totalAmount;

                              return (
                                <tr key={`${item.resolutionId}-${Math.random()}`} className="hover:bg-neutral-50/80 transition-all duration-200">
                                  <td className="px-5 py-4 font-mono font-black text-cyan-700 whitespace-nowrap">
                                    فيشة #{item.shipmentNumber}
                                  </td>
                                  <td className="px-5 py-4 text-center whitespace-nowrap">
                                    <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-lg border border-blue-150 font-mono">
                                      {item.customerCode}
                                    </span>
                                  </td>
                                  <td className="px-5 py-4 font-black text-neutral-900 whitespace-nowrap">
                                    {item.contentName}
                                  </td>
                                  <td className="px-5 py-4 text-left font-mono whitespace-nowrap">
                                    {item.seizedQuantity} قطع
                                  </td>
                                  <td className="px-5 py-4 text-left font-mono text-neutral-500 whitespace-nowrap">
                                    {item.pricePerPiece.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج
                                  </td>
                                  <td className="px-5 py-4 text-left font-mono font-black text-rose-600 whitespace-nowrap">
                                    {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Saisie payments history log under the table */}
                      <div className="bg-white border border-neutral-200/80 rounded-2xl p-4 mt-4 space-y-3 shadow-2xs overflow-x-auto">
                        <div className="flex items-center justify-between border-b border-neutral-100 pb-2 whitespace-nowrap min-w-[500px]">
                          <span className="text-xs font-black text-rose-800 flex items-center gap-1.5 whitespace-nowrap">
                            <History size={14} className="text-rose-600" />
                            سجل دفعات وأقساط ديون السيزي المسددة
                          </span>
                          <span className="text-[10px] font-bold text-neutral-400 whitespace-nowrap">عدد الدفعات: {passagerSaisiePaymentsHistory.length}</span>
                        </div>
                        
                        {passagerSaisiePaymentsHistory.length > 0 ? (
                          <div className="divide-y divide-neutral-100 max-h-60 overflow-y-auto">
                            {passagerSaisiePaymentsHistory.map((p, idx) => {
                              const pDate = new Date(p.createdAt);
                              return (
                                <div key={`${p.id}-${Math.random()}`} className="py-3 flex items-center justify-between text-xs first:pt-0 last:pb-0 whitespace-nowrap min-w-[500px]">
                                  <div className="flex items-center gap-4 overflow-hidden">
                                    <div className="w-6 h-6 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center text-[10px] font-black shrink-0">
                                      {passagerSaisiePaymentsHistory.length - idx}
                                    </div>
                                    <div className="overflow-hidden">
                                      <p className="font-black text-neutral-800 whitespace-nowrap">
                                        {p.note || 'دفعة دين سيزي'}
                                      </p>
                                      <p className="text-[10px] font-bold text-neutral-400 mt-0.5 whitespace-nowrap">
                                        📅 {pDate.toLocaleDateString('en-CA')} {pDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-4 shrink-0 pr-8">
                                    <span className="font-black text-rose-600 font-mono bg-rose-50 px-3.5 py-2 rounded-lg border border-rose-100 whitespace-nowrap min-w-[110px] text-center text-sm">
                                      {p.amount.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                    </span>
                                    <button
                                      onClick={() => {
                                        setEditingSaisieTx(p);
                                        setEditSaisieAmount(p.amount.toString());
                                        setEditSaisieNote(p.note || '');
                                      }}
                                      className="p-2 text-neutral-400 hover:text-cyan-600 hover:bg-cyan-50 rounded-lg transition-all active:scale-95"
                                      title="تعديل الدفعة"
                                    >
                                      <Edit size={16} />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-xs text-neutral-400 italic text-center py-4">لم يتم تسجيل أي دفعات لدين السيزي بعد.</p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </motion.div>
        ) : (
          // Main View: List of Passenger Accounts
          <div className="space-y-8">
            {/* Standard Header */}
            <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => setView('home')}
                  className="w-12 h-12 bg-white rounded-2xl shadow-sm border border-neutral-100 flex items-center justify-center text-neutral-400 hover:text-neutral-900 transition-all active:scale-90"
                >
                  <ChevronLeft size={24} />
                </button>
                <div>
                  <h1 className="text-3xl font-black text-neutral-900 tracking-tight">حسابات المسافرين</h1>
                  <p className="text-neutral-400 font-bold text-sm">متابعة المستحقات والديون وحركات النواقص</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 flex-1 lg:max-w-md">
                <div className="relative flex-1 group">
                  <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-300 group-focus-within:text-indigo-500 transition-colors" size={18} />
                  <input
                    type="text"
                    placeholder="البحث باسم المسافر أو رقم الفيشة..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-white border-2 border-neutral-100 rounded-2xl py-3 pr-11 pl-4 text-sm font-bold text-neutral-900 focus:outline-none focus:border-indigo-500 transition-all shadow-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full lg:w-auto">
                 <div className="bg-white px-4 py-3 rounded-2xl border border-neutral-100 shadow-xs flex flex-col gap-1">
                    <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">إجمالي المستحقات</p>
                    <p className="text-base font-black text-neutral-900 font-mono tracking-tighter">{totals.earned.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</p>
                 </div>
                 <div className="bg-rose-50 px-4 py-3 rounded-2xl border border-rose-100 shadow-xs flex flex-col gap-1">
                    <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest">إجمالي السيزي</p>
                    <p className="text-base font-black text-rose-600 font-mono tracking-tighter">{totals.saisie.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</p>
                 </div>
                 <div className="bg-emerald-50 px-4 py-3 rounded-2xl border border-emerald-100 shadow-xs flex flex-col gap-1">
                    <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">إجمالي المدفوع</p>
                    <p className="text-base font-black text-emerald-600 font-mono tracking-tighter">{totals.paid.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</p>
                 </div>
                 <div className="bg-indigo-600 px-4 py-3 rounded-2xl border border-indigo-700 shadow-lg shadow-indigo-100 flex flex-col gap-1">
                    <p className="text-[10px] font-black text-indigo-200 uppercase tracking-widest">الباقي الكلي</p>
                    <p className="text-base font-black text-white font-mono tracking-tighter">{totals.balance.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</p>
                 </div>
              </div>
            </header>

            {/* Accounts List */}
            <div className="grid grid-cols-1 gap-4">
              {accounts.filter(acc => 
                String(acc.passagerName || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                acc.shipments.some((s: any) => String(s.shipmentNumber || '').toLowerCase().includes(searchQuery.toLowerCase()))
              ).map((acc, idx) => {
                return (
                  <motion.div 
                    key={acc.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    onClick={() => setSelectedPassagerId(acc.id)}
                    className="bg-white rounded-[2rem] border border-neutral-150 shadow-xs hover:border-neutral-300 transition-all duration-300 overflow-hidden cursor-pointer"
                  >
                    <div className="p-3.5 flex flex-col gap-2 relative group">
                      {/* الصف العلوي: معلومات المسافر وأزرار العمليات */}
                      <div className="flex items-start justify-between gap-4">
                        {/* يمين: معلومات المسافر */}
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center shrink-0 font-black text-sm shadow-sm border border-indigo-100">
                            {acc.passagerName.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-[13px] font-black text-neutral-900 truncate">
                                {acc.passagerName}
                              </h4>
                              <span className="bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded-lg font-black text-[8px] shadow-sm border border-indigo-100 whitespace-nowrap">
                                {acc.shipments.length} فيشات
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[9px] font-bold text-neutral-400">آخر شحنة:</span>
                              <span className="text-[9px] font-bold text-neutral-400 font-mono whitespace-nowrap bg-neutral-50 px-1.5 py-0.5 rounded">
                                {new Date(acc.latestDate).toLocaleDateString('en-CA')}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* يسار: أزرار العمليات */}
                        <div className="flex items-center gap-2 shrink-0">
                          {acc.balance > 0.005 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenPaymentModal(acc);
                              }}
                              className="w-8 h-8 rounded-lg flex items-center justify-center bg-indigo-600 text-white hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 active:scale-95"
                              title="تسجيل دفعة"
                            >
                              <Coins size={14} />
                            </button>
                          )}
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-white border border-neutral-150 text-neutral-400 group-hover:border-indigo-200 group-hover:text-indigo-600 transition-colors shadow-xs">
                            <ChevronLeft className="rotate-180" size={14} />
                          </div>
                        </div>
                      </div>

                      {/* الصف السفلي: الحالة والأرصدة (أسلوب تأكيد الوصول) */}
                      {(() => {
                        const netBalance = acc.balance - acc.remainingSaisieDebt;
                        const status = netBalance > 0.005 ? 'يسالنا' : netBalance < -0.005 ? 'نسالوه' : 'خالص';
                        const bgColor = netBalance > 0.005 ? 'bg-indigo-600' : netBalance < -0.005 ? 'bg-rose-600' : 'bg-emerald-600';

                        return (
                          <div className="mt-3 space-y-2">
                            {/* Status Bar */}
                            <div className={`${bgColor} rounded-xl px-3 py-1.5 flex items-center justify-between shadow-sm`}>
                              <span className="text-[10px] font-black text-white uppercase tracking-widest">{status}</span>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[13px] font-black font-mono text-white tracking-tighter">
                                  {Math.abs(netBalance).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                </span>
                                <span className="text-[8px] font-bold text-white/70">دج</span>
                              </div>
                            </div>

                            {/* Breakdown Row */}
                            <div className="flex items-center justify-between gap-4 px-1">
                              <div className="flex flex-col">
                                <span className="text-[7px] font-black text-neutral-400 uppercase">أتعاب النقل</span>
                                <span className="text-[10px] font-black text-neutral-600 font-mono">
                                  {Math.max(0, acc.balance).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                </span>
                              </div>
                              <div className="flex flex-col items-end">
                                <span className="text-[7px] font-black text-neutral-400 uppercase">ديون السيزي</span>
                                <span className="text-[10px] font-black text-rose-500 font-mono">
                                  {acc.remainingSaisieDebt.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </motion.div>
                );
              })}
              
              {accounts.length === 0 && (
                <div className="bg-white rounded-[2.5rem] p-20 text-center border border-neutral-100 shadow-xl">
                  <div className="w-20 h-20 bg-neutral-50 text-neutral-200 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Users size={40} />
                  </div>
                  <p className="text-neutral-400 font-bold text-xl">لا توجد حسابات مسجلة حالياً</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Saisie Payment Confirmation Modal */}
      <AnimatePresence>
        {saisiePaymentModalOpen && selectedPassagerAccount && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSaisiePaymentModalOpen(false)}
              className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm"
            />

            {/* Modal Body */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', duration: 0.4 }}
              className="relative w-full max-w-lg bg-white rounded-[2.5rem] border border-neutral-100 shadow-2xl p-6 sm:p-8 space-y-6 text-right z-10"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center">
                    <Coins size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-neutral-900">تسجيل دفع دين سيزي</h3>
                    <p className="text-xs text-neutral-400 font-bold">تسديد كامل أو جزء من دين السيزي المترتب على المسافر</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSaisiePaymentModalOpen(false)}
                  className="w-10 h-10 bg-neutral-50 hover:bg-neutral-100 rounded-xl flex items-center justify-center text-neutral-400 hover:text-neutral-900 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Saisie Info Block */}
              <div className="bg-rose-50/40 rounded-2xl p-4 space-y-3 border border-rose-100">
                <div className="flex justify-between items-center text-sm border-b border-rose-200/50 pb-2">
                  <span className="text-rose-900 font-bold">المسافر:</span>
                  <span className="font-black text-neutral-900">{selectedPassagerAccount.passagerName}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                  <div className="bg-white p-2.5 rounded-xl border border-neutral-100">
                    <p className="text-[9px] font-black text-neutral-400 uppercase mb-0.5">إجمالي دين السيزي</p>
                    <p className="font-bold text-neutral-900 text-xs">
                      {totalSaisieRequired.toLocaleString(undefined, { minimumFractionDigits: 3 })} دج
                    </p>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-neutral-100">
                    <p className="text-[9px] font-black text-neutral-400 uppercase mb-0.5">المدفوع سابقا</p>
                    <p className="font-bold text-emerald-600 text-xs">
                      {totalSaisiePaid.toLocaleString(undefined, { minimumFractionDigits: 3 })} دج
                    </p>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-rose-200 bg-rose-50/20">
                    <p className="text-[9px] font-black text-rose-600 uppercase mb-0.5">المتبقي المطلوب</p>
                    <p className="font-black text-rose-700 text-xs">
                      {totalSaisieRemaining.toLocaleString(undefined, { minimumFractionDigits: 3 })} دج
                    </p>
                  </div>
                </div>
              </div>

              {/* Saisie Payment Form */}
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  const amount = parseFloat(saisiePaymentAmount);
                  if (isNaN(amount) || amount <= 0) return;
                  handlePaySaisieDebt(amount);
                }} 
                className="space-y-4"
              >
                <div className="space-y-2">
                  <label className="block text-xs font-black text-neutral-500">المبلغ المدفوع (دج)</label>
                  <div className="relative flex items-center justify-end bg-neutral-50 border-2 border-neutral-100 focus-within:border-rose-500 focus-within:bg-white rounded-2xl px-4 py-3 transition-all" dir="ltr">
                    <input 
                      type="text"
                      required
                      autoFocus
                      placeholder="0"
                      value={saisiePaymentAmount ? formatWithThousands(saisiePaymentAmount) : ''}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '');
                        setSaisiePaymentAmount(digits);
                      }}
                      className="w-full bg-transparent text-right font-mono text-lg font-black text-neutral-900 focus:outline-none placeholder-neutral-300 pr-1"
                    />
                    <span className="font-mono text-lg font-black text-neutral-400 select-none pointer-events-none shrink-0">.000</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-neutral-500">البيان / الملاحظة</label>
                  <textarea 
                    value={saisiePaymentNote}
                    onChange={(e) => setSaisiePaymentNote(e.target.value)}
                    placeholder="تسديد جزء من دين السيزي..."
                    rows={2}
                    className="w-full bg-neutral-50 border-2 border-neutral-100 focus:border-rose-500 focus:bg-white rounded-xl p-3 text-xs font-bold text-neutral-900 focus:outline-none resize-none"
                  />
                </div>

                {/* Submit & Cancel Actions */}
                <div className="flex gap-3 pt-2">
                  <button 
                    type="submit"
                    className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-black py-3 rounded-2xl shadow-lg shadow-rose-200/50 hover:shadow-rose-300/50 transition-all active:scale-[0.98] text-center text-sm"
                  >
                    تأكيد دفع دين السيزي
                  </button>
                  <button 
                    type="button"
                    onClick={() => {
                      setSaisiePaymentModalOpen(false);
                      setSaisiePaymentAmount('');
                      setSaisiePaymentNote('');
                    }}
                    className="bg-neutral-100 hover:bg-neutral-200 text-neutral-600 font-bold px-6 py-3 rounded-2xl transition-all text-sm"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Saisie Payment Modal */}
      <AnimatePresence>
        {editingSaisieTx && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setEditingSaisieTx(null);
                setEditSaisieAmount('');
                setEditSaisieNote('');
              }}
              className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm"
            />

            {/* Modal Body */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', duration: 0.4 }}
              className="relative w-full max-w-lg bg-white rounded-[2.5rem] border border-neutral-100 shadow-2xl p-6 sm:p-8 space-y-6 text-right z-10"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-cyan-50 text-cyan-600 rounded-2xl flex items-center justify-center">
                    <Edit size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-neutral-900">تعديل دفعة دين سيزي</h3>
                    <p className="text-xs text-neutral-400 font-bold">تعديل قيمة أو بيان دفعة سابقة</p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    setEditingSaisieTx(null);
                    setEditSaisieAmount('');
                    setEditSaisieNote('');
                  }}
                  className="w-10 h-10 bg-neutral-50 hover:bg-neutral-100 rounded-xl flex items-center justify-center text-neutral-400 hover:text-neutral-900 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Saisie Payment Form */}
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  const amount = parseFloat(editSaisieAmount);
                  if (isNaN(amount) || !editingSaisieTx) return;
                  handleUpdateSaisiePayment(editingSaisieTx.id, amount, editSaisieNote);
                }} 
                className="space-y-4"
              >
                <div className="space-y-2">
                  <label className="block text-xs font-black text-neutral-500">المبلغ المعدل (دج)</label>
                  <div className="relative flex items-center justify-end bg-neutral-50 border-2 border-neutral-100 focus-within:border-cyan-500 focus-within:bg-white rounded-2xl px-4 py-3 transition-all" dir="ltr">
                    <input 
                      type="text"
                      required
                      autoFocus
                      placeholder="0"
                      value={editSaisieAmount ? formatWithThousands(editSaisieAmount) : ''}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '');
                        setEditSaisieAmount(digits);
                      }}
                      className="w-full bg-transparent text-right font-mono text-lg font-black text-neutral-900 focus:outline-none placeholder-neutral-300 pr-1"
                    />
                    <span className="font-mono text-lg font-black text-neutral-400 select-none pointer-events-none shrink-0">.000</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-neutral-500">البيان / الملاحظة المعدلة</label>
                  <textarea 
                    value={editSaisieNote}
                    onChange={(e) => setEditSaisieNote(e.target.value)}
                    placeholder="بيان الدفعة..."
                    rows={2}
                    className="w-full bg-neutral-50 border-2 border-neutral-100 focus:border-cyan-500 focus:bg-white rounded-xl p-3 text-xs font-bold text-neutral-900 focus:outline-none resize-none"
                  />
                </div>

                {/* Submit & Cancel Actions */}
                <div className="flex gap-3 pt-2">
                  <button 
                    type="submit"
                    className="flex-1 bg-cyan-600 hover:bg-cyan-700 text-white font-black py-3 rounded-2xl shadow-lg shadow-cyan-200/50 hover:shadow-cyan-300/50 transition-all active:scale-[0.98] text-center text-sm"
                  >
                    حفظ التعديلات
                  </button>
                  <button 
                    type="button"
                    onClick={() => {
                      setEditingSaisieTx(null);
                      setEditSaisieAmount('');
                      setEditSaisieNote('');
                    }}
                    className="bg-neutral-100 hover:bg-neutral-200 text-neutral-600 font-bold px-6 py-3 rounded-2xl transition-all text-sm"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {selectedAccountForPayment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedAccountForPayment(null)}
              className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm"
            />

            {/* Modal Body */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', duration: 0.4 }}
              className="relative w-full max-w-lg bg-white rounded-[2.5rem] border border-neutral-100 shadow-2xl p-6 sm:p-8 space-y-6 text-right z-10"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
                    <Coins size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-neutral-900">تسجيل دفعة جديدة</h3>
                    <p className="text-xs text-neutral-400 font-bold">تسديد مستحقات للمسافر</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedAccountForPayment(null)}
                  className="w-10 h-10 bg-neutral-50 hover:bg-neutral-100 rounded-xl flex items-center justify-center text-neutral-400 hover:text-neutral-900 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Passenger and Shipment Details Info Block */}
              <div className="bg-neutral-50 rounded-2xl p-4 space-y-3 border border-neutral-100">
                <div className="flex justify-between items-center text-sm border-b border-neutral-200/50 pb-2">
                  <span className="text-neutral-400 font-bold">المسافر:</span>
                  <span className="font-black text-neutral-900">{selectedAccountForPayment.passagerName}</span>
                </div>
                <div className="flex justify-between items-center text-sm border-b border-neutral-200/50 pb-2">
                  <span className="text-neutral-400 font-bold">الجهة المستهدفة:</span>
                  <span className="font-black text-indigo-600">
                    {selectedAccountForPayment.targetShipmentNumber ? `فيشة شحن #${selectedAccountForPayment.targetShipmentNumber}` : 'حساب المسافر العام (توزيع تلقائي)'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                  <div className="bg-white p-2.5 rounded-xl border border-neutral-100">
                    <p className="text-[9px] font-black text-neutral-400 uppercase mb-0.5">الواجب دفعه</p>
                    <p className="font-bold text-neutral-900 text-xs">
                      {(selectedAccountForPayment.targetShipmentNetDue !== undefined 
                        ? selectedAccountForPayment.targetShipmentNetDue 
                        : selectedAccountForPayment.grossEarned - selectedAccountForPayment.saisieTotal
                      ).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                    </p>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-neutral-100">
                    <p className="text-[9px] font-black text-neutral-400 uppercase mb-0.5">المدفوع سابقا</p>
                    <p className="font-bold text-emerald-600 text-xs">
                      {(selectedAccountForPayment.targetShipmentPaid !== undefined 
                        ? selectedAccountForPayment.targetShipmentPaid 
                        : selectedAccountForPayment.paidAmount
                      ).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                    </p>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-emerald-100 bg-emerald-50/20">
                    <p className="text-[9px] font-black text-emerald-600 uppercase mb-0.5">الباقي الحالي</p>
                    <p className="font-black text-emerald-700 text-xs">
                      {(selectedAccountForPayment.targetShipmentBalance !== undefined 
                        ? selectedAccountForPayment.targetShipmentBalance 
                        : selectedAccountForPayment.balance
                      ).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                    </p>
                  </div>
                </div>
              </div>

              {/* Payment Input Form */}
              <form onSubmit={handleConfirmPayment} className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-xs font-black text-neutral-500">المبلغ المراد دفعه</label>
                  <div className="relative flex items-center justify-end bg-neutral-50 border-2 border-neutral-100 focus-within:border-emerald-500 focus-within:bg-white rounded-2xl px-4 py-3 transition-all" dir="ltr">
                    <input 
                      type="text"
                      required
                      autoFocus
                      placeholder="0"
                      value={paymentAmount ? formatWithThousands(paymentAmount) : ''}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '');
                        setPaymentAmount(digits);
                      }}
                      className="w-full bg-transparent text-right font-mono text-lg font-black text-neutral-900 focus:outline-none placeholder-neutral-300 pr-1"
                    />
                    <span className="font-mono text-lg font-black text-neutral-400 select-none pointer-events-none shrink-0">.000</span>
                  </div>
                </div>

                {/* Balance after payment dynamic display */}
                <div className={`${remainingAfterProposedPayment < -0.005 ? 'bg-rose-50 border-rose-100' : 'bg-emerald-50 border-emerald-100'} border rounded-2xl p-4 flex items-center justify-between`}>
                  <div>
                    <p className={`text-[10px] font-black ${remainingAfterProposedPayment < -0.005 ? 'text-rose-800' : 'text-emerald-800'}`}>
                      {remainingAfterProposedPayment < -0.005 ? 'الباقي بالسالب (مدفوع بالزيادة)' : 'المبلغ المتبقي بعد هذا الدفع'}
                    </p>
                    <p className="text-sm font-black text-neutral-500">إذا تم تسديد المبلغ المكتوب أعلاه</p>
                  </div>
                  <div className="text-left">
                    <span className={`font-mono text-lg font-black ${remainingAfterProposedPayment < -0.005 ? 'text-rose-600' : 'text-emerald-700'}`}>
                      {Math.abs(remainingAfterProposedPayment) < 0.005 ? 'خالص 🎉' : `${remainingAfterProposedPayment.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}`}
                    </span>
                  </div>
                </div>

                {/* Submit & Cancel Actions */}
                <div className="flex gap-3 pt-2">
                  <button 
                    type="submit"
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3 rounded-2xl shadow-lg shadow-emerald-200/50 hover:shadow-emerald-300/50 transition-all active:scale-[0.98] text-center text-sm"
                  >
                    تأكيد دفع المبلغ
                  </button>
                  <button 
                    type="button"
                    onClick={() => setSelectedAccountForPayment(null)}
                    className="bg-neutral-100 hover:bg-neutral-200 text-neutral-600 font-bold px-6 py-3 rounded-2xl transition-all text-sm"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Payment Confirmation Modal */}
      <AnimatePresence>
        {deletingPaymentId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeletingPaymentId(null)}
              className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2rem] border border-neutral-100 shadow-2xl p-6 space-y-6 text-right z-10"
            >
              <div className="flex items-center gap-3 border-b border-neutral-100 pb-4">
                <div className="w-10 h-10 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center">
                  <AlertCircle size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-neutral-900">حذف سند الصرف</h3>
                  <p className="text-xs text-neutral-400 font-bold">هل أنت متأكد من حذف هذه الدفعة المالية؟</p>
                </div>
              </div>

              <p className="text-xs text-neutral-500 font-medium leading-relaxed">
                سيؤدي حذف هذا السند إلى إزالة الدفعة من حركة الصندوق وإعادة قيد المبلغ كدين مستحق على الفيشة المرتبطة بها. هذه العملية لا يمكن التراجع عنها.
              </p>

              <div className="flex gap-3 pt-2">
                <button 
                  type="button"
                  onClick={() => {
                    if (onDeletePayment) {
                      onDeletePayment(deletingPaymentId);
                    }
                    setDeletingPaymentId(null);
                  }}
                  className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-black py-3 rounded-xl transition-all active:scale-[0.98] text-center text-xs"
                >
                  نعم، احذف الدفعة
                </button>
                <button 
                  type="button"
                  onClick={() => setDeletingPaymentId(null)}
                  className="bg-neutral-100 hover:bg-neutral-200 text-neutral-600 font-bold px-6 py-3 rounded-xl transition-all text-xs"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Payment Modal */}
      <AnimatePresence>
        {editingPayment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingPayment(null)}
              className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2rem] border border-neutral-100 shadow-2xl p-6 space-y-5 text-right z-10"
            >
              <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-cyan-50 text-cyan-600 rounded-xl flex items-center justify-center">
                    <Edit size={18} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-neutral-900">تعديل سند الصرف</h3>
                    <p className="text-xs text-neutral-400 font-bold">تعديل قيمة الدفعة أو البيان الخاص بها</p>
                  </div>
                </div>
                <button 
                  type="button"
                  onClick={() => setEditingPayment(null)}
                  className="w-8 h-8 bg-neutral-50 hover:bg-neutral-100 rounded-lg flex items-center justify-center text-neutral-400"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-neutral-500">مبلغ الدفعة (دج)</label>
                  <div className="relative flex items-center justify-end bg-neutral-50 border-2 border-neutral-100 focus-within:border-cyan-500 focus-within:bg-white rounded-xl px-4 py-2.5 transition-all" dir="ltr">
                    <input 
                      type="text"
                      required
                      placeholder="0"
                      value={editAmount ? formatWithThousands(editAmount) : ''}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '');
                        setEditAmount(digits);
                      }}
                      className="w-full bg-transparent text-right font-mono text-sm font-black text-neutral-900 focus:outline-none placeholder-neutral-300 pr-1"
                    />
                    <span className="font-mono text-sm font-black text-neutral-400 select-none pointer-events-none shrink-0">.000</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-neutral-500">البيان / الملاحظة</label>
                  <textarea 
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="اكتب ملاحظة أو بيان الدفعة هنا..."
                    rows={2}
                    className="w-full bg-neutral-50 border-2 border-neutral-100 focus:border-cyan-500 focus:bg-white rounded-xl p-3 text-xs font-bold text-neutral-900 focus:outline-none resize-none"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  type="button"
                  onClick={() => {
                    const amount = parseFloat(editAmount);
                    if (isNaN(amount) || amount <= 0) return;
                    if (onEditPayment) {
                      onEditPayment(editingPayment.id, amount, editNote);
                    }
                    setEditingPayment(null);
                  }}
                  className="flex-1 bg-cyan-600 hover:bg-cyan-700 text-white font-black py-3 rounded-xl transition-all active:scale-[0.98] text-center text-xs"
                >
                  حفظ التعديلات
                </button>
                <button 
                  type="button"
                  onClick={() => setEditingPayment(null)}
                  className="bg-neutral-100 hover:bg-neutral-200 text-neutral-600 font-bold px-6 py-3 rounded-xl transition-all text-xs"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
