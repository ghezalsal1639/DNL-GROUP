import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeftRight, 
  ChevronLeft, 
  Plus, 
  Search, 
  Coins, 
  DollarSign,
  CheckCircle2,
  Trash2,
  Edit2,
  Check,
  History,
  X,
  Calendar,
  TrendingDown,
  Camera,
  Image as ImageIcon,
  Eye
} from 'lucide-react';
import { Customer, Currency, TreasuryTransaction, Transfer } from '../types';
import { formatCentimes } from '../financialUtils';

interface TransfersPageProps {
  customers: Customer[];
  customerBalances: Record<string, any>;
  onUpdateBalances: (balances: Record<string, any>) => void;
  transfers: Transfer[];
  onUpdateTransfers: (transfers: Transfer[]) => void;
  onAddTransaction: (data: Omit<TreasuryTransaction, 'id' | 'createdAt'>) => void;
  treasuryTransactions: TreasuryTransaction[];
  onUpdateTransactions?: (transactions: TreasuryTransaction[]) => void;
  setView: (view: any) => void;
}

export default function TransfersPage({
  customers,
  customerBalances,
  onUpdateBalances,
  transfers = [],
  onUpdateTransfers,
  onAddTransaction,
  treasuryTransactions = [],
  onUpdateTransactions,
  setView
}: TransfersPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  
  // Modals state
  const [isAddTransferModalOpen, setIsAddTransferModalOpen] = useState(false);
  const [activeTransferForPayment, setActiveTransferForPayment] = useState<Transfer | null>(null);
  const [transferIdToDelete, setTransferIdToDelete] = useState<string | null>(null);

  // Edit Transfer states
  const [isEditTransferModalOpen, setIsEditTransferModalOpen] = useState(false);
  const [editingTransfer, setEditingTransfer] = useState<Transfer | null>(null);
  const [editCustomerId, setEditCustomerId] = useState('');
  const [editSearchQuery, setEditSearchQuery] = useState('');
  const [editTargetCurrency, setEditTargetCurrency] = useState<Currency.EUR | Currency.USD>(Currency.EUR);
  const [editTargetAmountInput, setEditTargetAmountInput] = useState('');
  const [editExchangeRateInput, setEditExchangeRateInput] = useState('');
  const [editNoteInput, setEditNoteInput] = useState('');

  // Edit Transaction states
  const [isEditTransactionModalOpen, setIsEditTransactionModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<TreasuryTransaction | null>(null);
  const [editTxAmountInput, setEditTxAmountInput] = useState('');
  const [editTxNoteInput, setEditTxNoteInput] = useState('');

  // Form states
  const [targetCurrency, setTargetCurrency] = useState<Currency.EUR | Currency.USD>(Currency.EUR);
  const [targetAmountInput, setTargetAmountInput] = useState('');
  const [exchangeRateInput, setExchangeRateInput] = useState(''); // Left blank & mandatory
  const [noteInput, setNoteInput] = useState('');
  
  const [successMessage, setSuccessMessage] = useState('');

  // Payment modal input (only numbers)
  const [paymentAmountCentimesInput, setPaymentAmountCentimesInput] = useState('');
  const [paymentImage, setPaymentImage] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const compressAndSetImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        const max_size = 500;
        if (width > height) {
          if (width > max_size) {
            height *= max_size / width;
            width = max_size;
          }
        } else {
          if (height > max_size) {
            width *= max_size / height;
            height = max_size;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.5);
          setPaymentImage(compressedDataUrl);
        }
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const activeCustomers = useMemo(() => {
    return customers.filter(c => !c.isEmpty);
  }, [customers]);

  const selectedCustomer = useMemo(() => {
    return activeCustomers.find(c => c.id === selectedCustomerId) || null;
  }, [activeCustomers, selectedCustomerId]);

  // Convert rate and amount to required centimes for live preview
  const previewDA = useMemo(() => {
    const amt = parseFloat(targetAmountInput) || 0;
    const rate = parseFloat(exchangeRateInput) || 0;
    if (amt <= 0 || rate <= 0) return 0;
    return (amt * rate) / 100;
  }, [targetAmountInput, exchangeRateInput]);

  const editPreviewDA = useMemo(() => {
    const amt = parseFloat(editTargetAmountInput) || 0;
    const rate = parseFloat(editExchangeRateInput) || 0;
    if (amt <= 0 || rate <= 0) return 0;
    return (amt * rate) / 100;
  }, [editTargetAmountInput, editExchangeRateInput]);

  const [showHistory, setShowHistory] = useState(false);
  const [expandedTransferId, setExpandedTransferId] = useState<string | null>(null);
  const [editingRateId, setEditingRateId] = useState<string | null>(null);
  const [rateInput, setRateInput] = useState('');

  const activeTransfers = useMemo(() => 
    transfers.filter(t => (t.requiredDA - t.receivedDA) > 0.1 || (t.isDeficit && !t.exchangeRate)),
  [transfers]);

  const historyTransfers = useMemo(() => 
    transfers.filter(t => (t.requiredDA - t.receivedDA) <= 0.1),
  [transfers]);

  const displayedTransfers = showHistory ? historyTransfers : activeTransfers;

  const getCustomerBalances = (code: string) => {
    const rawVal = customerBalances[code];
    if (typeof rawVal === 'number') {
      return { eur: rawVal, usd: 0 };
    }
    return {
      eur: rawVal?.eur || 0,
      usd: rawVal?.usd || 0
    };
  };

  // Create new pending transfer
  const handleCreateTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    
    let targetCust = selectedCustomer;

    // Fallback: If no customer is explicitly selected, check if searchQuery matches a code
    if (!targetCust && searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      targetCust = activeCustomers.find(c => 
        String(c.id).toLowerCase() === query || 
        String(c.fullName || '').toLowerCase() === query
      ) || null;
    }

    if (!targetCust) {
      alert('الرجاء اختيار زبون أولاً من القائمة');
      return;
    }

    const amt = parseFloat(targetAmountInput) || 0;
    const rate = parseFloat(exchangeRateInput) || 0;

    if (amt <= 0) {
      alert('الرجاء إدخال المبلغ المطلوب');
      return;
    }
    
    if (rate <= 0) {
      alert('الرجاء إدخال سعر الصرف (إجباري)');
      return;
    }

    const cleanRate = exchangeRateInput.trim();
    if (!/^\d{4}$/.test(cleanRate)) {
      alert('يجب أن يتكون سعر الصرف من 4 أرقام بالضبط (مثال: 2860)');
      return;
    }

    const daRequired = (amt * rate) / 100;

    // Calculate sequential number for this customer
    const customerTransfers = transfers.filter(t => t.customerCode === targetCust!.id);
    const nextNumber = customerTransfers.length + 1;

    const newTransfer: Transfer = {
      id: `TX-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      customerCode: targetCust.id,
      targetAmount: amt,
      currency: targetCurrency,
      exchangeRate: rate,
      requiredDA: daRequired,
      receivedDA: 0,
      receivedForeign: amt,
      customerTransferNumber: nextNumber,
      createdAt: Date.now(),
      note: noteInput.trim() || undefined
    };

    onUpdateTransfers([newTransfer, ...transfers]);

    // Reset form & close modal
    setSelectedCustomerId('');
    setSearchQuery('');
    setTargetAmountInput('');
    setExchangeRateInput('');
    setNoteInput('');
    setIsAddTransferModalOpen(false);
  };

  const handleOpenEditTransfer = (transfer: Transfer) => {
    setEditingTransfer(transfer);
    setEditCustomerId(transfer.customerCode);
    setEditSearchQuery('');
    setEditTargetCurrency(transfer.currency as Currency.EUR | Currency.USD);
    setEditTargetAmountInput(transfer.targetAmount.toString());
    setEditExchangeRateInput(transfer.exchangeRate.toString());
    setEditNoteInput(transfer.note || '');
    setIsEditTransferModalOpen(true);
  };

  const handleUpdateTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransfer) return;

    let targetCustId = editCustomerId;
    if (!targetCustId && editSearchQuery.trim()) {
      const query = editSearchQuery.trim().toLowerCase();
      const matched = activeCustomers.find(c => 
        String(c.id).toLowerCase() === query || 
        String(c.fullName || '').toLowerCase() === query
      );
      if (matched) {
        targetCustId = matched.id;
      }
    }

    if (!targetCustId) {
      alert('الرجاء اختيار زبون أولاً من القائمة');
      return;
    }

    const amt = parseFloat(editTargetAmountInput) || 0;
    const rate = parseFloat(editExchangeRateInput) || 0;

    if (amt <= 0) {
      alert('الرجاء إدخال المبلغ المطلوب');
      return;
    }
    
    if (rate <= 0) {
      alert('الرجاء إدخال سعر الصرف (إجباري)');
      return;
    }

    const cleanRate = editExchangeRateInput.trim();
    if (!/^\d{4}$/.test(cleanRate)) {
      alert('يجب أن يتكون سعر الصرف من 4 أرقام بالضبط (مثال: 2860)');
      return;
    }

    const daRequired = (amt * rate) / 100;

    // Check if the edited amount is less than what has been received
    if (daRequired < editingTransfer.receivedDA - 0.05) {
      alert(`القيمة المطلوبة الجديدة بالدينار (${formatCentimes(daRequired)}) أصغر من المجموع الذي تم استلامه بالفعل (${formatCentimes(editingTransfer.receivedDA)})!`);
      return;
    }

    const updatedTransfers = transfers.map(t => {
      if (t.id === editingTransfer.id) {
        return {
          ...t,
          customerCode: targetCustId,
          targetAmount: amt,
          currency: editTargetCurrency,
          exchangeRate: rate,
          requiredDA: daRequired,
          note: editNoteInput.trim() || undefined
        };
      }
      return t;
    });

    onUpdateTransfers(updatedTransfers);
    setIsEditTransferModalOpen(false);
    setEditingTransfer(null);
    setSuccessMessage('تم تعديل الحوالة بنجاح!');
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  const handleOpenEditTransaction = (tx: TreasuryTransaction) => {
    setEditingTransaction(tx);
    setEditTxAmountInput(tx.amount.toString());
    setEditTxNoteInput(tx.note || '');
    setIsEditTransactionModalOpen(true);
  };

  const handleUpdateTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransaction || !onUpdateTransactions) return;

    const newAmount = parseFloat(editTxAmountInput) || 0;
    if (newAmount < 0) {
      alert('المبلغ غير صالح');
      return;
    }

    const transferId = editingTransaction.transferId;
    if (transferId) {
      const parentTransfer = transfers.find(t => t.id === transferId);
      if (parentTransfer) {
        const otherTxsSum = treasuryTransactions
          .filter(tx => tx.transferId === transferId && tx.id !== editingTransaction.id)
          .reduce((sum, tx) => sum + tx.amount, 0);

        const totalProposedReceived = otherTxsSum + newAmount;
        if (totalProposedReceived > parentTransfer.requiredDA + 0.05) {
          alert(`المجموع الجديد للمدفوعات (${formatCentimes(totalProposedReceived)}) أكبر من المطلوب للحوالة (${formatCentimes(parentTransfer.requiredDA)})!`);
          return;
        }

        const updatedTxs = treasuryTransactions.map(tx => 
          tx.id === editingTransaction.id 
            ? { ...tx, amount: newAmount, note: editTxNoteInput.trim() || undefined } 
            : tx
        );
        onUpdateTransactions(updatedTxs);

        const updatedTransfers = transfers.map(t => {
          if (t.id === transferId) {
            return {
              ...t,
              receivedDA: totalProposedReceived
            };
          }
          return t;
        });
        onUpdateTransfers(updatedTransfers);
      }
    } else {
      const updatedTxs = treasuryTransactions.map(tx => 
        tx.id === editingTransaction.id 
          ? { ...tx, amount: newAmount, note: editTxNoteInput.trim() || undefined } 
          : tx
      );
      onUpdateTransactions(updatedTxs);
    }

    setIsEditTransactionModalOpen(false);
    setEditingTransaction(null);
    setSuccessMessage('تم تعديل الدفعة بنجاح!');
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  // Open modal for receipt confirmation
  const handleOpenReceiptModal = (transfer: Transfer) => {
    setActiveTransferForPayment(transfer);
    // Don't suggest amount, let user enter it manually
    setPaymentAmountCentimesInput('');
    setPaymentImage(null);
  };

  // Confirm receipt of full or partial amount (strictly numbers)
  const handleConfirmReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTransferForPayment) return;

    // Use Number() to handle empty string as 0
    const inputAmount = Number(paymentAmountCentimesInput) || 0;
    
    // Convert input to DA for internal DB and financial storage
    // Based on user rule: writing 28600 means 28,600 DA
    const paymentDA = inputAmount;
    const remainingDA = activeTransferForPayment.requiredDA - activeTransferForPayment.receivedDA;

    if (paymentDA > remainingDA + 0.05) {
      alert(`المبلغ المدخل أكبر من المتبقي المطلوب! المتبقي المطلوب هو ${formatCentimes(remainingDA)}`);
      return;
    }

    const code = activeTransferForPayment.customerCode;
    const isFirstTime = activeTransferForPayment.receivedDA === 0;

    // 1. Record DA payment in Algeria treasury only if amount > 0
    if (paymentDA > 0) {
      onAddTransaction({
        amount: paymentDA,
        currency: Currency.DA,
        type: 'income',
        category: 'حوالة زبون',
        note: 'استلام مبلغ حوالة',
        customerCode: code,
        office: 'algeria',
        transferId: activeTransferForPayment.id,
        imageUrl: paymentImage || undefined,
        amounts: [{
          value: (paymentDA * 100) / activeTransferForPayment.exchangeRate,
          currency: activeTransferForPayment.currency as Currency,
          exchangeRate: activeTransferForPayment.exchangeRate
        }]
      } as any);
    }

    // 3. Update the transfer record
    const updatedTransfers = transfers.map(t => {
      if (t.id === activeTransferForPayment.id) {
        return {
          ...t,
          receivedDA: t.receivedDA + paymentDA
        };
      }
      return t;
    });

    onUpdateTransfers(updatedTransfers);

    setActiveTransferForPayment(null);
    setPaymentAmountCentimesInput('');
    setPaymentImage(null);
  };

  // Delete pending transfer
  const handleDeleteTransfer = (id: string) => {
    setTransferIdToDelete(id);
  };

  const confirmDeleteTransfer = () => {
    if (!transferIdToDelete) return;
    onUpdateTransfers(transfers.filter(t => t.id !== transferIdToDelete));
    setTransferIdToDelete(null);
    setSuccessMessage('تم حذف الحوالة بنجاح!');
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  const handleSaveDeficitRate = (id: string) => {
    const cleanRate = rateInput.trim();
    if (!/^\d{4}$/.test(cleanRate)) {
      alert('يجب أن يتكون سعر الصرف من 4 أرقام بالضبط (مثال: 2450)');
      return;
    }

    const rate = parseFloat(cleanRate);
    if (isNaN(rate) || rate <= 0) {
      alert('الرجاء إدخال سعر تكلفة صحيح');
      return;
    }

    const updated = transfers.map(t => {
      if (t.id === id) {
        return {
          ...t,
          exchangeRate: rate,
          requiredDA: (t.targetAmount * rate) / 100
        };
      }
      return t;
    });

    onUpdateTransfers(updated);
    setEditingRateId(null);
    setRateInput('');
  };

  // Filtered customer search for selector
  const searchedCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeCustomers.slice(0, 10);
    return activeCustomers.filter(c => 
      String(c.id).includes(q) || 
      String(c.fullName || '').toLowerCase().includes(q)
    ).slice(0, 10);
  }, [activeCustomers, searchQuery]);

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-8 py-10 pb-36 font-sans select-none animate-fade-in" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header - Architectural & Modern */}
        <header className="flex flex-col md:flex-row items-center justify-between gap-6 border-b border-neutral-200 pb-6">
          <div className="flex items-center gap-5">
            <button 
              onClick={() => setView('home')}
              className="w-10 h-10 bg-white border border-neutral-200 rounded-xl flex items-center justify-center text-neutral-800 hover:text-red-600 hover:border-red-200 transition-all active:scale-95 shadow-sm"
              id="back-to-home-btn"
            >
              <ChevronLeft size={20} className="rotate-180" />
            </button>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black px-2 py-0.5 bg-red-600 text-white rounded-md tracking-widest font-mono">FINANCE</span>
                <h1 className="text-2xl font-black text-neutral-900 tracking-tight">إدارة الحوالات المالية</h1>
              </div>
              <p className="text-neutral-500 font-bold text-xs">تتبع استلام الدفعات وشحن حسابات تركيا للزبائن بشكل فوري</p>
            </div>
          </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <button 
                onClick={() => setShowHistory(!showHistory)}
                className={`flex items-center gap-2 px-5 py-3.5 rounded-xl transition-all font-black text-xs active:scale-95 shadow-lg border ${
                  showHistory 
                    ? 'bg-amber-100 text-amber-700 border-amber-200 shadow-amber-50' 
                    : 'bg-white text-neutral-800 border-neutral-200 shadow-neutral-100'
                }`}
              >
                <History size={16} />
                <span>{showHistory ? 'رجوع للحوالات النشطة' : 'سجل الحوالات المكتملة'}</span>
              </button>

              <button 
                onClick={() => setIsAddTransferModalOpen(true)}
                className="flex-1 md:flex-none bg-red-600 hover:bg-red-700 text-white font-black px-6 py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 text-xs active:scale-95 shadow-lg shadow-red-100"
                id="open-add-transfer-modal-btn"
              >
                <Plus size={16} />
                <span>تسجيل حوالة جديدة</span>
              </button>
            </div>
        </header>

        {/* Dynamic Success Toast */}
        <AnimatePresence>
          {successMessage && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-neutral-950 border border-neutral-800 text-white p-4 rounded-xl flex items-center gap-3 text-xs font-black shadow-lg"
              id="success-toast"
            >
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
              <span>{successMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Modern Elegant Table View */}
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden flex flex-col" id="transfers-history-container">
          <div className="px-6 py-5 border-b border-neutral-150 bg-neutral-50/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History size={18} className="text-neutral-900" />
              <h2 className="text-sm font-black text-neutral-900">سجل عمليات الحوالات المالية</h2>
            </div>
            <span className="text-[10px] font-black font-mono text-neutral-400">{transfers.length} عملية</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse table-fixed min-w-[800px]">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-neutral-500 font-black text-[11px] uppercase tracking-wider">
                  <th className="px-5 py-3 w-36">الزبون</th>
                  <th className="px-5 py-3 w-32 text-center">قيمة الحوالة</th>
                  <th className="px-5 py-3 w-24 text-center">سعر الصرف</th>
                  <th className="px-5 py-3 w-32 text-center">المطلوب دفعه</th>
                  <th className="px-5 py-3 w-32 text-center text-emerald-700">المدفوع المستلم</th>
                  <th className="px-5 py-3 w-32 text-center text-rose-600">الديون المتبقية</th>
                  <th className="px-5 py-3 w-32 text-center">التاريخ والوقت</th>
                  <th className="px-5 py-3 w-28 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-xs font-bold text-neutral-950">
                {displayedTransfers.length === 0 ? (
                  <tr className="bg-white">
                    <td colSpan={8} className="px-6 py-12 text-center text-neutral-400 font-bold">
                      {showHistory ? 'لا توجد حوالات مكتملة في السجل' : 'لا توجد حوالات نشطة حالياً'}
                    </td>
                  </tr>
                ) : (
                  displayedTransfers.map(item => {
                    const dateStr = new Date(item.createdAt).toLocaleDateString('ar-DZ');
                    const timeStr = new Date(item.createdAt).toLocaleTimeString('ar-DZ', { 
                      hour: '2-digit', 
                      minute: '2-digit', 
                      hour12: false 
                    });
                    const cust = activeCustomers.find(c => c.id === item.customerCode);
                    
                    const remainingDA = item.requiredDA - item.receivedDA;
                    const isFullyPaid = remainingDA <= 0.1;
                    const isUnpaid = item.receivedDA === 0;
                    const isExpanded = expandedTransferId === item.id;

                    return (
                      <React.Fragment key={item.id}>
                        <tr 
                          onClick={() => setExpandedTransferId(isExpanded ? null : item.id)}
                          className={`hover:bg-neutral-50/40 transition-colors cursor-pointer border-b border-neutral-100 ${isExpanded ? 'bg-red-50/20' : (item.isDeficit && !item.exchangeRate ? 'bg-amber-50/30' : 'bg-white')}`}
                        >
                            {/* 1. Customer */}
                            <td className="px-3 py-2.5">
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] font-black text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-lg font-mono inline-block">
                                    {item.customerCode}
                                  </span>
                                  {item.isDeficit && (
                                    <span className="text-[8px] font-black bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded uppercase tracking-tighter">دين</span>
                                  )}
                                </div>
                                <div className="text-[11px] text-black font-black truncate max-w-[120px]" title={cust?.fullName}>
                                  {cust?.fullName || 'بدون اسم'}
                                </div>
                              </div>
                            </td>

                            {/* 2. Foreign Amount */}
                            <td className="px-3 py-2.5 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded-lg border font-black font-mono text-[11px] shadow-xs ${
                                item.currency === 'EUR' 
                                  ? 'bg-blue-50 border-blue-200 text-blue-700' 
                                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              }`}>
                                {Math.floor(item.targetAmount).toLocaleString()} {item.currency === 'EUR' ? '€' : '$'}
                              </span>
                            </td>

                            {/* 3. Exchange Rate */}
                            <td className="px-3 py-2.5 text-center font-mono text-[11px] text-neutral-700 font-black">
                              {editingRateId === item.id ? (
                                <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                  <input 
                                    autoFocus
                                    type="number"
                                    value={rateInput}
                                    onChange={e => setRateInput(e.target.value)}
                                    className="w-16 px-1 py-0.5 bg-white border border-black rounded text-[10px] font-black text-center"
                                    placeholder="السعر"
                                  />
                                  <button 
                                    onClick={() => handleSaveDeficitRate(item.id)}
                                    className="bg-emerald-600 text-white p-0.5 rounded"
                                  >
                                    <Check size={12} />
                                  </button>
                                </div>
                              ) : (
                                item.isDeficit && !item.exchangeRate ? (
                                  <button 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingRateId(item.id);
                                      setRateInput('');
                                    }}
                                    className="text-[9px] font-black bg-rose-600 text-white px-2 py-1 rounded-lg animate-pulse"
                                  >
                                    إدخال التكلفة
                                  </button>
                                ) : (
                                  item.exchangeRate
                                )
                              )}
                            </td>

                            {/* 4. Required Amount to Pay */}
                            <td className="px-3 py-2.5 text-center font-mono text-neutral-900 font-black text-[11px]">
                              {formatCentimes(item.requiredDA)}
                            </td>

                            {/* 5. Paid */}
                            <td className="px-3 py-2.5 text-center font-mono text-emerald-700 font-black text-[11px]">
                              {formatCentimes(item.receivedDA)}
                            </td>

                            {/* 6. Debt */}
                            <td className="px-3 py-2.5 text-center font-mono text-rose-600 font-black text-[11px]">
                              {remainingDA > 0.1 ? formatCentimes(remainingDA) : (
                                <span className="text-emerald-600 font-black">خالص</span>
                              )}
                            </td>

                            {/* 7. Date and Time */}
                            <td className="px-3 py-2.5 text-center font-mono text-[10px] text-neutral-500">
                              <div className="flex items-center justify-center gap-1">
                                <Calendar size={10} className="text-neutral-400" />
                                <span>{dateStr}</span>
                              </div>
                              <div className="font-bold text-neutral-600">{timeStr}</div>
                            </td>

                            {/* 8. Actions */}
                            <td className="px-3 py-2.5 text-center">
                              <div className="flex items-center justify-center gap-2" onClick={e => e.stopPropagation()}>
                                {item.isDeficit && !item.exchangeRate ? (
                                  <button
                                    type="button"
                                    onClick={() => { setEditingRateId(item.id); setRateInput(''); }}
                                    className="bg-amber-500 border-amber-600 text-white font-black px-3 py-1.5 rounded-xl transition-all shadow-md flex items-center gap-1.5 text-[10px] active:scale-95 border hover:bg-amber-600"
                                  >
                                    <TrendingDown size={12} />
                                    <span>إدخال التكلفة</span>
                                  </button>
                                ) : isFullyPaid ? (
                                  <div className="bg-emerald-50 text-emerald-600 border border-emerald-200 font-black px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-[10px] shadow-sm">
                                    <CheckCircle2 size={12} className="text-emerald-500" />
                                    <span>تم الاستلام</span>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenReceiptModal(item)}
                                    className={`font-black px-3 py-1.5 rounded-xl transition-all shadow-md flex items-center gap-1.5 text-[10px] active:scale-95 border ${
                                      isUnpaid 
                                        ? 'bg-blue-600 border-blue-700 text-white hover:bg-blue-700 shadow-blue-100' 
                                        : 'bg-amber-500 border-amber-600 text-white hover:bg-amber-600 shadow-amber-100'
                                    }`}
                                  >
                                    {isUnpaid ? <Check size={12} /> : <History size={12} />}
                                    <span>{isUnpaid ? 'تأكيد الاستلام' : 'استكمال الدفع'}</span>
                                  </button>
                                )}
                                
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditTransfer(item)}
                                  className="w-8 h-8 flex items-center justify-center text-neutral-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="تعديل الحوالة"
                                >
                                  <Edit2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>

                          {/* Expandable History Detail */}
                          <AnimatePresence>
                            {isExpanded && (
                              <motion.tr 
                                key={`${item.id}-detail`}
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="bg-neutral-50/50"
                              >
                                <td colSpan={8} className="px-0 py-0 border-none bg-neutral-50/50">
                                  <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="overflow-hidden border-b border-neutral-100"
                                  >
                                    <div className="p-4 px-10">
                                      <div className="flex items-center gap-2 mb-3">
                                        <div className="w-1.5 h-6 bg-red-600 rounded-full" />
                                        <h4 className="text-[11px] font-black text-neutral-900 uppercase tracking-widest">سجل الدفعات المستلمة</h4>
                                      </div>
                                      <div className="grid gap-2">
                                        {(treasuryTransactions || [])
                                          .filter(tx => tx.transferId === item.id)
                                          .sort((a, b) => b.createdAt - a.createdAt)
                                          .map((tx, idx) => {
                                            const txDate = new Date(tx.createdAt);
                                            const datePart = `${txDate.getFullYear()}-${String(txDate.getMonth() + 1).padStart(2, '0')}-${String(txDate.getDate()).padStart(2, '0')}`;
                                            const timePart = txDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
                                            
                                            return (
                                              <div key={`${tx.id}-${Math.random()}`} className="bg-white border border-neutral-200 p-3 rounded-xl flex items-center justify-between shadow-sm">
                                                <div className="flex items-center gap-3">
                                                  <span className="w-6 h-6 rounded-full bg-neutral-100 flex items-center justify-center text-[10px] font-bold text-neutral-500">{idx + 1}</span>
                                                  <div className="flex flex-col">
                                                    <div className="flex items-center gap-1.5">
                                                      <span className="text-[11px] font-black text-neutral-900">استلام دفعة</span>
                                                      <span className="text-[11px] font-black text-emerald-600 font-mono">{formatCentimes(tx.amount)}+</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-[9px] text-neutral-400 font-mono font-bold">
                                                      <span>{datePart}</span>
                                                      <span>{timePart}</span>
                                                    </div>
                                                  </div>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                  {tx.imageUrl && (
                                                    <button
                                                      type="button"
                                                      onClick={() => setPreviewImage(tx.imageUrl!)}
                                                      className="w-10 h-10 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-lg overflow-hidden flex items-center justify-center relative shadow-inner group active:scale-95 transition-all shrink-0"
                                                      title="عرض الإيصال"
                                                    >
                                                      <img src={tx.imageUrl} alt="Receipt Thumbnail" className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity" />
                                                      <div className="absolute inset-0 bg-black/25 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <Eye size={12} className="text-white" />
                                                      </div>
                                                    </button>
                                                  )}

                                                  {onUpdateTransactions && (
                                                    <button
                                                      type="button"
                                                      onClick={() => handleOpenEditTransaction(tx)}
                                                      className="w-8 h-8 flex items-center justify-center text-neutral-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-neutral-250 bg-white"
                                                      title="تعديل الدفعة"
                                                    >
                                                      <Edit2 size={12} />
                                                    </button>
                                                  )}
                                                </div>
                                              </div>
                                            );
                                          })}
                                        {(treasuryTransactions || []).filter(tx => tx.transferId === item.id).length === 0 && (
                                          <div className="text-center py-4 text-neutral-400 text-[11px] italic font-bold">لم يتم تسجيل أي دفعات استلام لهذه الحوالة بعد.</div>
                                        )}
                                      </div>
                                    </div>
                                  </motion.div>
                                </td>
                              </motion.tr>
                            )}
                          </AnimatePresence>
                        </React.Fragment>
                      );
                    })
                  )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* Add Transfer Modal (Slightly larger max-w-md, elegant and beautiful design with red accents) */}
      <AnimatePresence>
        {isAddTransferModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 15 }}
              className="bg-white rounded-[2rem] border border-neutral-900 p-6.5 max-w-md w-full shadow-2xl space-y-5 relative overflow-hidden"
              dir="rtl"
              id="add-transfer-modal"
            >
              {/* Dynamic Accent Header Stripe */}
              <div className={`absolute top-0 left-0 right-0 h-1.5 transition-all duration-300 ${
                targetCurrency === 'EUR' ? 'bg-blue-500' : 'bg-emerald-500'
              }`} />

              <div className="flex items-center justify-between pb-1">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    targetCurrency === 'EUR' ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'
                  }`}>
                    <Plus size={18} />
                  </div>
                  <h3 className="text-sm font-black text-black">تسجيل حوالة جديدة</h3>
                </div>
                <button 
                  onClick={() => setIsAddTransferModalOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-400 hover:text-black transition-all"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateTransfer} className="space-y-4">
                
                {/* Select Customer */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest block mr-1">الزبون</label>
                  {selectedCustomer ? (
                    <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-900 flex items-center justify-between transition-all">
                      <div className="flex items-center gap-2.5">
                        <span className="text-[10px] font-black text-white bg-black px-2.5 py-1 rounded font-mono">
                          {selectedCustomer.id}
                        </span>
                        <span className="text-xs font-black text-black">{selectedCustomer.fullName}</span>
                      </div>
                      <button 
                        type="button"
                        onClick={() => setSelectedCustomerId('')}
                        className="text-[10px] font-black text-rose-600 hover:underline"
                      >
                        تغيير الزبون
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="relative">
                        <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" size={14} />
                        <input 
                          type="text"
                          placeholder="ابحث عن زبون بكود أو اسم..."
                          value={searchQuery}
                          onChange={e => setSearchQuery(e.target.value)}
                          className="w-full pr-9 pl-3 py-3 bg-neutral-50 border border-neutral-900 rounded-xl font-black text-xs outline-none focus:ring-2 focus:ring-black transition-all text-right text-black placeholder-neutral-400"
                        />
                      </div>
                      {searchQuery && (
                        <div className="bg-white border border-neutral-900 rounded-xl shadow-lg max-h-40 overflow-y-auto divide-y divide-neutral-100 z-10 relative">
                          {searchedCustomers.map(c => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSelectedCustomerId(c.id);
                                setSearchQuery('');
                              }}
                              className="w-full px-3 py-2.5 text-right hover:bg-neutral-50 flex items-center gap-2 transition-colors text-xs font-black text-black"
                            >
                              <span className="text-[9px] font-black text-white bg-black px-1.5 py-0.5 rounded font-mono">{c.id}</span>
                              <span>{c.fullName || 'بدون اسم'}</span>
                            </button>
                          ))}
                          {searchedCustomers.length === 0 && (
                            <div className="p-3 text-center text-[11px] text-neutral-400 italic font-bold">لا توجد نتائج</div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Currency Selection - Blue for Euro, Green for USD */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest block mr-1">العملة لتركيا</label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-neutral-100 rounded-xl border border-neutral-200">
                    <button
                      type="button"
                      onClick={() => setTargetCurrency('EUR')}
                      className={`py-2 px-3 rounded-lg font-black text-xs transition-all flex items-center justify-center gap-2 ${
                        targetCurrency === 'EUR' 
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-100 ring-2 ring-blue-500/20' 
                          : 'text-neutral-500 hover:text-black'
                      }`}
                    >
                      <Coins size={12} className={targetCurrency === 'EUR' ? 'text-white' : 'text-blue-500'} />
                      <span>يورو (€)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetCurrency('USD')}
                      className={`py-2 px-3 rounded-lg font-black text-xs transition-all flex items-center justify-center gap-2 ${
                        targetCurrency === 'USD' 
                          ? 'bg-emerald-600 text-white shadow-md shadow-emerald-100 ring-2 ring-emerald-500/20' 
                          : 'text-neutral-500 hover:text-black'
                      }`}
                    >
                      <DollarSign size={12} className={targetCurrency === 'USD' ? 'text-white' : 'text-emerald-500'} />
                      <span>دولار ($)</span>
                    </button>
                  </div>
                </div>

                {/* Amount & Exchange Rate Grid */}
                <div className="grid grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest block mr-1">المبلغ المطلوب</label>
                    <div className="relative">
                      <input 
                        type="number"
                        step="any"
                        placeholder="0.00"
                        value={targetAmountInput}
                        onChange={e => setTargetAmountInput(e.target.value)}
                        className={`w-full pl-8 pr-3.5 py-3 bg-white border border-neutral-900 rounded-xl font-mono text-xs font-black outline-none transition-all text-left text-black ${
                          targetCurrency === 'EUR' ? 'focus:ring-2 focus:ring-blue-500/20' : 'focus:ring-2 focus:ring-emerald-500/20'
                        }`}
                      />
                      <span className={`absolute left-2.5 top-1/2 -translate-y-1/2 font-black text-xs transition-all ${
                        targetCurrency === 'EUR' ? 'text-blue-600' : 'text-emerald-600'
                      }`}>
                        {targetCurrency === 'EUR' ? '€' : '$'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest block mr-1 flex items-center justify-between">
                      <span>سعر الصرف</span>
                      <span className="text-[9px] text-rose-600 font-bold">* إجباري</span>
                    </label>
                    <input 
                      type="number"
                      placeholder="مثال: 2860"
                      value={exchangeRateInput}
                      onChange={e => setExchangeRateInput(e.target.value)}
                      className={`w-full px-3 py-3 bg-white border border-neutral-900 rounded-xl font-mono text-xs font-black outline-none transition-all text-center text-black ${
                        targetCurrency === 'EUR' ? 'focus:ring-2 focus:ring-blue-500/20' : 'focus:ring-2 focus:ring-emerald-500/20'
                      }`}
                    />
                  </div>
                </div>

                {/* Mathematical Live Display */}
                {previewDA > 0 && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={`rounded-xl p-3.5 text-center border transition-all duration-300 ${
                      targetCurrency === 'EUR' 
                        ? 'bg-blue-50/50 border-blue-200 shadow-sm shadow-blue-50' 
                        : 'bg-emerald-50/50 border-emerald-200 shadow-sm shadow-emerald-50'
                    }`}
                    id="math-live-preview"
                  >
                    <span className="text-[9px] font-black uppercase text-neutral-500 block mb-0.5 tracking-wider">
                      المبلغ اللازم دفعه
                    </span>
                    <span className={`text-xl font-black font-mono block tracking-tight ${
                      targetCurrency === 'EUR' ? 'text-blue-700' : 'text-emerald-700'
                    }`}>
                      {formatCentimes(previewDA)}
                    </span>
                  </motion.div>
                )}

                {/* Note input */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest block mr-1">ملاحظة</label>
                  <input 
                    type="text"
                    placeholder="ملاحظة اختيارية..."
                    value={noteInput}
                    onChange={e => setNoteInput(e.target.value)}
                    className={`w-full px-3 py-3 bg-white border border-neutral-900 rounded-xl font-bold text-xs outline-none transition-all text-right text-black ${
                      targetCurrency === 'EUR' ? 'focus:ring-2 focus:ring-blue-500/20' : 'focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                  />
                </div>

                {/* Action buttons with Red submit button */}
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="submit"
                    className="bg-red-600 hover:bg-red-700 text-white font-black py-3 rounded-xl transition-all text-xs active:scale-95 shadow-md shadow-red-100"
                  >
                    حفظ الطلب
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAddTransferModalOpen(false)}
                    className="bg-neutral-100 text-neutral-800 font-black py-3 rounded-xl hover:bg-neutral-200 transition-all text-xs"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Transfer Modal */}
      <AnimatePresence>
        {isEditTransferModalOpen && editingTransfer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.96, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 15 }}
              className="bg-white rounded-[2rem] border border-neutral-900 p-6 max-w-sm w-full shadow-2xl space-y-4"
              dir="rtl"
            >
              <div className="flex items-center justify-between border-b border-neutral-150 pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Edit2 size={16} />
                  </div>
                  <h3 className="text-sm font-black text-black">تعديل الحوالة</h3>
                </div>
                <button 
                  type="button" 
                  onClick={() => {
                    setIsEditTransferModalOpen(false);
                    setEditingTransfer(null);
                  }}
                  className="text-neutral-400 hover:text-neutral-900"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleUpdateTransfer} className="space-y-4">
                {/* Customer Dropdown Selection */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-neutral-400 mr-1 block uppercase tracking-widest text-right">اختر الزبون</label>
                  <div className="relative">
                    <select
                      value={editCustomerId}
                      onChange={e => {
                        setEditCustomerId(e.target.value);
                        setEditSearchQuery('');
                      }}
                      className="w-full px-3 py-3 bg-white border border-neutral-900 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-blue-500/20 text-right text-black appearance-none"
                    >
                      <option value="">-- اختر الزبون --</option>
                      {activeCustomers.map(cust => (
                        <option key={cust.id} value={cust.id}>
                          {cust.id} - {cust.fullName}
                        </option>
                      ))}
                    </select>
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-500">
                      <ChevronLeft size={14} className="rotate-90" />
                    </div>
                  </div>
                </div>

                {/* Target Currency (USD / EUR) Toggle */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-neutral-400 mr-1 block uppercase tracking-widest text-right">العملة المطلوبة</label>
                  <div className="grid grid-cols-2 gap-2 bg-neutral-100 p-1 rounded-xl border border-neutral-200">
                    <button
                      type="button"
                      onClick={() => setEditTargetCurrency(Currency.EUR)}
                      className={`py-2 rounded-lg font-black text-xs transition-all ${
                        editTargetCurrency === Currency.EUR 
                          ? 'bg-blue-600 text-white shadow-sm' 
                          : 'text-neutral-600 hover:bg-neutral-50'
                      }`}
                    >
                      يورو (EUR)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditTargetCurrency(Currency.USD)}
                      className={`py-2 rounded-lg font-black text-xs transition-all ${
                        editTargetCurrency === Currency.USD 
                          ? 'bg-emerald-600 text-white shadow-sm' 
                          : 'text-neutral-600 hover:bg-neutral-50'
                      }`}
                    >
                      دولار (USD)
                    </button>
                  </div>
                </div>

                {/* Grid Inputs for Target Amount and Rate */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-neutral-400 mr-1 block uppercase tracking-widest text-right">المبلغ المطلوب</label>
                    <input 
                      type="number"
                      placeholder="0.00"
                      value={editTargetAmountInput}
                      onChange={e => setEditTargetAmountInput(e.target.value)}
                      className={`w-full px-3 py-3 bg-white border border-neutral-900 rounded-xl font-mono text-xs font-black outline-none transition-all text-center text-black ${
                        editTargetCurrency === 'EUR' ? 'focus:ring-2 focus:ring-blue-500/20' : 'focus:ring-2 focus:ring-emerald-500/20'
                      }`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-neutral-400 block uppercase tracking-widest text-right">سعر الصرف</label>
                    <input 
                      type="number"
                      placeholder="مثال: 2860"
                      value={editExchangeRateInput}
                      onChange={e => setEditExchangeRateInput(e.target.value)}
                      className={`w-full px-3 py-3 bg-white border border-neutral-900 rounded-xl font-mono text-xs font-black outline-none transition-all text-center text-black ${
                        editTargetCurrency === 'EUR' ? 'focus:ring-2 focus:ring-blue-500/20' : 'focus:ring-2 focus:ring-emerald-500/20'
                      }`}
                    />
                  </div>
                </div>

                {/* Mathematical Live Display */}
                {editPreviewDA > 0 && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={`rounded-xl p-3.5 text-center border transition-all duration-300 ${
                      editTargetCurrency === 'EUR' 
                        ? 'bg-blue-50/50 border-blue-200 shadow-sm shadow-blue-50' 
                        : 'bg-emerald-50/50 border-emerald-200 shadow-sm shadow-emerald-50'
                    }`}
                  >
                    <span className="text-[9px] font-black uppercase text-neutral-500 block mb-0.5 tracking-wider">
                      المبلغ اللازم دفعه بالدينار
                    </span>
                    <span className={`text-xl font-black font-mono block tracking-tight ${
                      editTargetCurrency === 'EUR' ? 'text-blue-700' : 'text-emerald-700'
                    }`}>
                      {formatCentimes(editPreviewDA)}
                    </span>
                  </motion.div>
                )}

                {/* Note input */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest block mr-1 text-right font-bold">ملاحظة</label>
                  <input 
                    type="text"
                    placeholder="ملاحظة اختيارية..."
                    value={editNoteInput}
                    onChange={e => setEditNoteInput(e.target.value)}
                    className={`w-full px-3 py-3 bg-white border border-neutral-900 rounded-xl font-bold text-xs outline-none transition-all text-right text-black ${
                      editTargetCurrency === 'EUR' ? 'focus:ring-2 focus:ring-blue-500/20' : 'focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                  />
                </div>

                {/* Action buttons */}
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white font-black py-3 rounded-xl transition-all text-xs active:scale-95 shadow-md shadow-blue-100"
                  >
                    حفظ التعديلات
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditTransferModalOpen(false);
                      setEditingTransfer(null);
                    }}
                    className="bg-neutral-100 text-neutral-800 font-black py-3 rounded-xl hover:bg-neutral-200 transition-all text-xs"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Transaction Modal */}
      <AnimatePresence>
        {isEditTransactionModalOpen && editingTransaction && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 15 }}
              className="bg-white rounded-[2rem] border border-neutral-900 p-6 max-w-sm w-full shadow-2xl space-y-4"
              dir="rtl"
            >
              <div className="flex items-center justify-between border-b border-neutral-150 pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-900">
                    <Edit2 size={16} />
                  </div>
                  <h3 className="text-sm font-black text-black">تعديل الدفعة المستلمة</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditTransactionModalOpen(false);
                    setEditingTransaction(null);
                  }}
                  className="text-neutral-400 hover:text-neutral-900"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleUpdateTransaction} className="space-y-4">
                {/* Input Form for transaction amount in Numbers */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-neutral-400 mr-1 block uppercase tracking-widest text-right">المبلغ المستلم (مثلاً: 8600 تعني 8,600,000 سنتيم)</label>
                  <div className="relative">
                    <input 
                      type="text"
                      required
                      placeholder="0"
                      value={editTxAmountInput ? Number(editTxAmountInput.replace(/,/g, '')).toLocaleString('fr-FR').replace(/\s/g, ',') : ''}
                      onChange={e => {
                        const val = e.target.value.replace(/,/g, '');
                        if (/^\d*$/.test(val)) {
                          setEditTxAmountInput(val);
                        }
                      }}
                      className="w-full pr-16 pl-4 py-2.5 bg-white border border-neutral-900 rounded-xl font-mono text-xl font-black outline-none focus:ring-2 focus:ring-black text-right text-black"
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xl font-black text-black font-mono pointer-events-none" dir="ltr">
                      ,000
                    </div>
                  </div>
                  <div className="mt-1 flex justify-between px-2">
                    <span className="text-[9px] text-neutral-400 font-bold">
                      الدينار: {(Number(editTxAmountInput) || 0).toLocaleString()} دج
                    </span>
                    <span className="text-[9px] text-emerald-600 font-black">
                      {(Number(editTxAmountInput) * 1000 || 0).toLocaleString()} سنتيم
                    </span>
                  </div>
                </div>

                {/* Note input */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest block mr-1 text-right font-bold">ملاحظة</label>
                  <input 
                    type="text"
                    placeholder="ملاحظة اختيارية..."
                    value={editTxNoteInput}
                    onChange={e => setEditTxNoteInput(e.target.value)}
                    className="w-full px-3 py-3 bg-white border border-neutral-900 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-black text-right text-black"
                  />
                </div>

                {/* Action buttons */}
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white font-black py-3 rounded-xl transition-all text-xs active:scale-95 shadow-md shadow-blue-100"
                  >
                    حفظ التعديل
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditTransactionModalOpen(false);
                      setEditingTransaction(null);
                    }}
                    className="bg-neutral-100 text-neutral-800 font-black py-3 rounded-xl hover:bg-neutral-200 transition-all text-xs"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm Receipt Modal (Modern, Beautiful, Centered in soft backdrop) */}
      <AnimatePresence>
        {activeTransferForPayment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 15 }}
              className="bg-white rounded-[2rem] border border-neutral-900 p-6 max-w-sm w-full shadow-2xl space-y-4"
              dir="rtl"
              id="confirm-payment-modal"
            >
              <div className="flex items-center gap-2 border-b border-neutral-150 pb-2">
                <div className="w-8 h-8 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-900">
                  <Check size={16} />
                </div>
                <h3 className="text-sm font-black text-black">تأكيد استلام دفعة مالية</h3>
              </div>

              {/* Specs Summary in luxury card list */}
              <div className="bg-neutral-50 p-3.5 rounded-xl border border-neutral-200 text-xs space-y-2 font-bold text-neutral-600">
                <div className="flex justify-between items-center">
                  <span>الزبون:</span>
                  <span className="font-black text-black">
                    {activeCustomers.find(c => c.id === activeTransferForPayment.customerCode)?.fullName || activeTransferForPayment.customerCode}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span>تفاصيل الحوالة:</span>
                  <span className="font-mono text-black">
                    {Math.floor(activeTransferForPayment.targetAmount)} {activeTransferForPayment.currency === 'EUR' ? '€' : '$'} ({activeTransferForPayment.exchangeRate})
                  </span>
                </div>
                <div className="border-t border-neutral-200 my-1 pt-1.5 flex justify-between items-center text-black">
                  <span>المطلوب دفعه:</span>
                  <span className="font-black font-mono">
                    {formatCentimes(activeTransferForPayment.requiredDA)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span>المدفوع سابقاً:</span>
                  <span className="text-emerald-700 font-black font-mono">
                    {formatCentimes(activeTransferForPayment.receivedDA)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-rose-600">
                  <span>المتبقي:</span>
                  <span className="font-black font-mono">
                    {formatCentimes(activeTransferForPayment.requiredDA - activeTransferForPayment.receivedDA)}
                  </span>
                </div>
              </div>

              {/* Input Form strictly in Numbers */}
              <form onSubmit={handleConfirmReceipt} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-neutral-400 mr-1 block uppercase tracking-widest text-right">المبلغ المستلم (مثلاً: 8600 تعني 8,600,000 سنتيم)</label>
                  <div className="relative">
                    <input 
                      type="text"
                      required
                      placeholder="0"
                      value={paymentAmountCentimesInput ? Number(paymentAmountCentimesInput.replace(/,/g, '')).toLocaleString('fr-FR').replace(/\s/g, ',') : ''}
                      onChange={e => {
                        const val = e.target.value.replace(/,/g, '');
                        if (/^\d*$/.test(val)) {
                          setPaymentAmountCentimesInput(val);
                        }
                      }}
                      className="w-full pr-16 pl-4 py-2.5 bg-white border border-neutral-900 rounded-xl font-mono text-xl font-black outline-none focus:ring-2 focus:ring-black text-right text-black"
                      id="modal-payment-amount-input"
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xl font-black text-black font-mono pointer-events-none" dir="ltr">
                      ,000
                    </div>
                  </div>
                  <div className="mt-1 flex justify-between px-2">
                    <span className="text-[9px] text-neutral-400 font-bold">
                      الدينار: {(Number(paymentAmountCentimesInput) || 0).toLocaleString()} دج
                    </span>
                    <span className="text-[9px] text-emerald-600 font-black">
                      {(Number(paymentAmountCentimesInput) * 1000 || 0).toLocaleString()} سنتيم
                    </span>
                  </div>
                </div>

                {/* Camera / Image Upload Section */}
                <div className="space-y-1">
                  <span className="text-[10px] font-black text-neutral-400 mr-1 block uppercase tracking-widest text-right">تصوير الإيصال أو إرفاق صورة (اختياري)</span>
                  {paymentImage ? (
                    <div className="relative border border-neutral-200 rounded-xl overflow-hidden aspect-[4/3] bg-neutral-100 flex items-center justify-center shadow-inner">
                      <img src={paymentImage} alt="Receipt Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setPaymentImage(null)}
                        className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white p-1.5 rounded-full shadow-md active:scale-95 transition-all"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => document.getElementById('receipt-camera-input')?.click()}
                        className="flex-1 py-3 bg-neutral-50 border border-dashed border-neutral-300 hover:border-black hover:bg-neutral-100/50 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all text-neutral-500 hover:text-black group active:scale-95"
                      >
                        <Camera size={18} className="text-neutral-400 group-hover:text-black transition-colors" />
                        <span className="text-[10px] font-black">تصوير أو اختيار صورة الإيصال</span>
                      </button>
                      <input
                        type="file"
                        accept="image/*"
                        id="receipt-camera-input"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            compressAndSetImage(file);
                          }
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Action buttons */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="submit"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3.5 rounded-2xl transition-all text-xs active:scale-95 shadow-lg shadow-emerald-100 flex items-center justify-center gap-2"
                    id="modal-confirm-btn"
                  >
                    <CheckCircle2 size={16} />
                    <span>تأكيد الحفظ وقيد الاستلام</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTransferForPayment(null);
                      setPaymentAmountCentimesInput('');
                    }}
                    className="bg-neutral-100 text-neutral-800 font-black py-3 rounded-xl hover:bg-neutral-200 transition-all text-xs"
                    id="modal-cancel-btn"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

        {/* Rate Editing Modal (for Deficits) */}
        <AnimatePresence>
          {editingRateId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-md">
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 15 }}
                className="bg-white rounded-[2rem] border border-neutral-900 p-8 max-w-sm w-full shadow-2xl space-y-6"
                dir="rtl"
              >
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-amber-50 border border-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto">
                    <Coins size={24} />
                  </div>
                  <h3 className="text-lg font-black text-neutral-900">إدخال سعر تكلفة العجز</h3>
                  <p className="text-xs text-neutral-400 font-bold">الرجاء إدخال سعر الصرف المتفق عليه لهذا العجز المالي</p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-neutral-400 mr-1 block uppercase tracking-widest">سعر الصرف (دج)</label>
                    <input 
                      type="number"
                      autoFocus
                      placeholder="مثال: 2450"
                      value={rateInput}
                      onChange={e => setRateInput(e.target.value)}
                      className="w-full px-5 py-4 bg-neutral-50 border-2 border-neutral-200 rounded-2xl font-mono text-2xl font-black outline-none focus:border-amber-500 focus:bg-white text-center transition-all"
                    />
                  </div>

                  <button
                    onClick={() => handleSaveDeficitRate(editingRateId)}
                    className="w-full bg-amber-600 hover:bg-amber-700 text-white font-black py-4 rounded-2xl shadow-lg transition-all active:scale-95 text-sm flex items-center justify-center gap-2"
                  >
                    <Check size={18} />
                    <span>حفظ وتحديث التكلفة</span>
                  </button>

                  <button
                    onClick={() => setEditingRateId(null)}
                    className="w-full text-neutral-400 font-bold py-2 text-xs"
                  >
                    إلغاء
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Custom Delete Confirmation Modal */}
        <AnimatePresence>
          {transferIdToDelete && (
            <div key="delete-modal-backdrop" className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
              {(() => {
                const transfer = transfers.find(t => t.id === transferIdToDelete);
                if (!transfer) return null;
                
                const custName = activeCustomers.find(c => c.id === transfer.customerCode)?.fullName || transfer.customerCode;
                const hasPayments = transfer.receivedDA > 0;

                return (
                  <motion.div
                    key="delete-modal-content"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-white rounded-[2rem] border border-neutral-150 p-6 max-w-md w-full shadow-2xl space-y-5"
                    dir="rtl"
                  >
                    {/* Modal Title */}
                    <div className="text-center space-y-2">
                      <div className="w-12 h-12 bg-rose-50 border border-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto">
                        <Trash2 size={24} />
                      </div>
                      <h3 className="text-lg font-black text-neutral-900">تأكيد حذف الحوالة</h3>
                      <p className="text-xs text-neutral-400 font-bold">هل أنت متأكد من رغبتك في حذف طلب الحوالة هذا نهائياً من سجلات النظام؟</p>
                    </div>

                    {/* Transfer Info Summary Card */}
                    <div className="bg-neutral-50 rounded-2xl p-4 text-xs space-y-2.5 border border-neutral-100">
                      <div className="flex justify-between items-center text-neutral-500 font-bold">
                        <span>كود الحوالة:</span>
                        <span className="font-mono text-neutral-800">{transfer.id}</span>
                      </div>
                      <div className="flex justify-between items-center text-neutral-500 font-bold">
                        <span>الزبون صاحب الحوالة:</span>
                        <span className="text-neutral-800 font-black">{custName} ({transfer.customerCode})</span>
                      </div>
                      <div className="flex justify-between items-center text-neutral-500 font-bold">
                        <span>قيمة الحوالة:</span>
                        <span className="font-mono text-black font-black">
                          {transfer.targetAmount.toLocaleString()} {transfer.currency === 'EUR' ? '€' : '$'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-neutral-500 font-bold">
                        <span>سعر الصرف المتفق عليه:</span>
                        <span className="font-mono text-black font-semibold">
                          {transfer.exchangeRate.toLocaleString()} دج
                        </span>
                      </div>
                    </div>

                    {/* Payments Warning Alert */}
                    {hasPayments && (
                      <div className="bg-rose-50/50 border border-rose-150 rounded-2xl p-4 text-xs space-y-1">
                        <span className="font-black text-rose-800 block">⚠️ تنبيه مالي هام جداً:</span>
                        <p className="text-rose-700 font-bold leading-relaxed">
                          هذه الحوالة تحتوي على دفعات مستلمة مسجلة في الخزينة بقيمة <span className="font-mono font-black">{formatCentimes(transfer.receivedDA)}</span>.
                          حذف الحوالة سيؤدي لعدم ربط هذه التحصيلات بأي طلب، لكنها ستبقى مسجلة كمدفوعات عامة.
                        </p>
                      </div>
                    )}

                    {/* Modal Buttons */}
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <button
                        type="button"
                        onClick={confirmDeleteTransfer}
                        className="bg-rose-600 hover:bg-rose-700 text-white font-black py-3 rounded-xl transition-all text-xs active:scale-95 shadow-md shadow-rose-100 cursor-pointer text-center"
                      >
                        نعم، احذف الحوالة
                      </button>
                      <button
                        type="button"
                        onClick={() => setTransferIdToDelete(null)}
                        className="bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-black py-3 rounded-xl transition-all text-xs cursor-pointer text-center"
                      >
                        تراجع وإلغاء
                      </button>
                    </div>
                  </motion.div>
                );
              })()}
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
