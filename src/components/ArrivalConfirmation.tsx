import React, { useState } from 'react';
import { PassagerShipment, Passager, ShipmentStatus, Good, Currency, PassagerShipmentItem, ShortageResolution } from '../types';
import { X, Search, CheckCircle2, Truck, ChevronRight, Package, Calculator, AlertCircle, Clock, Edit3, Check, Plus, Image as ImageIcon, DollarSign, Scale, Hash, Coins, PackagePlus, Wallet, TrendingUp, TrendingDown, History, Star, Phone, Copy, RefreshCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import EditArrivedWeightsModal from "./EditArrivedWeightsModal";
import { calculateShipmentFinancials, getShipmentFinancials, getShipmentDiscrepancies } from '../financialUtils';

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text', err);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="p-1 hover:bg-cyan-100 text-cyan-500 hover:text-cyan-700 rounded transition-all active:scale-90"
      title="نسخ الرقم"
    >
      {copied ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
    </button>
  );
}

interface ArrivalConfirmationProps {
  shipments: PassagerShipment[];
  passagers: Passager[];
  goods: Good[];
  onUpdateShipment: (shipment: PassagerShipment, newShortageShipment?: PassagerShipment) => void;
  onUpdateGoods?: (goods: Good[]) => void;
  onResolveShortage?: (shipmentId: string, itemId: string, resolution: ShortageResolution) => void;
  onClose: () => void;
  isShortageOnly?: boolean;
  onViewPassagerAccount?: (passagerId: string) => void;
  onEditShipment?: (shipment: PassagerShipment) => void;
  onEditArrivedShipmentWeights?: (updatedShipment: PassagerShipment) => void;
}

export default function ArrivalConfirmation({ 
  shipments, 
  passagers, 
  goods, 
  onUpdateShipment, 
  onUpdateGoods, 
  onResolveShortage,
  onClose,
  isShortageOnly = false,
  onViewPassagerAccount,
  onEditShipment,
  onEditArrivedShipmentWeights,
}: ArrivalConfirmationProps) {
  const [selectedShipment, setSelectedShipment] = useState<PassagerShipment | null>(null);
  const [activeTab, setActiveTab] = useState<'in-transit' | 'arrived'>('in-transit');
  const [searchQuery, setSearchQuery] = useState('');
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [paidAmount, setPaidAmount] = useState<number | string>('');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isEditingArrived, setIsEditingArrived] = useState(false);
  const [selectedShortageIds, setSelectedShortageIds] = useState<string[]>([]);
  const [correctingQuantityItemId, setCorrectingQuantityItemId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  


  // Keep selectedShipment in sync with the shipments prop (for edits/deletions)
  React.useEffect(() => {
    if (selectedShipment) {
      const current = shipments.find(s => s.id === selectedShipment.id);
      if (current) {
        setSelectedShipment(current);
      } else {
        setSelectedShipment(null);
      }
    }
  }, [shipments]);

  const selectedPassagerBalance = React.useMemo(() => {
    if (!selectedShipment) return 0;
    const passagerShipments = shipments.filter(s => s.passagerId === selectedShipment.passagerId);
    return passagerShipments.reduce((sum, s) => {
      const fin = getShipmentFinancials(s);
      return sum + fin.remainingBalance;
    }, 0);
  }, [selectedShipment, shipments]);

  // Shortage Resolution States
  const [selectedShortageForResolution, setSelectedShortageForResolution] = useState<{ shipmentId: string, item: PassagerShipmentItem, type: 'brought' | 'saisied' } | null>(null);
  const [resQty, setResQty] = useState('');
  const [resValue, setResValue] = useState('');
  const [resPrice, setResPrice] = useState('');
  const [resPaidAmount, setResPaidAmount] = useState('');
  const [resUnitType, setResUnitType] = useState<'weight' | 'piece'>('weight');

  // Sync resolution states when a shortage is selected
  React.useEffect(() => {
    if (selectedShortageForResolution) {
      const item = selectedShortageForResolution.item;
      setResUnitType(item.unit === 'weight' ? 'weight' : 'piece');
      // Leave price and value empty as requested
      setResPrice('');
      setResValue('');
      setResPaidAmount('');
      setResQty(''); 
    }
  }, [selectedShortageForResolution]);

  // Auto-sync resValue if unitType is piece
  React.useEffect(() => {
    if (resUnitType === 'piece') {
      setResValue(resQty);
    }
  }, [resQty, resUnitType]);

  const handleResolve = () => {
    if (!selectedShortageForResolution || !onResolveShortage) return;
    if (isSubmitting) return;
    setIsSubmitting(true);
    
    const qty = parseFloat(resQty) || 0;
    const val = parseFloat(resValue) || 0;
    const price = parseFloat(resPrice) || 0;

    if (qty <= 0) return;

    // Validation: cannot resolve more than missing
    const item = selectedShortageForResolution.item;
    const totalResolved = (item.resolutions || []).reduce((s, r) => s + r.quantity, 0);
    const missingAmount = item.quantity - (item.receivedQuantity ?? 0) - totalResolved;

    if (qty > missingAmount) {
      alert(`لا يمكن معالجة كمية أكبر من النقص المتبقي (${missingAmount})`);
      return;
    }

    const resolution: ShortageResolution = {
      id: Math.random().toString(36).substr(2, 9),
      type: selectedShortageForResolution.type,
      quantity: qty,
      resolvedAt: Date.now(),
      totalAmount: selectedShortageForResolution.type === 'saisied' ? qty * val : (price > 0 ? (val * price) : 0),
      paidAmount: parseFloat(resPaidAmount) || 0
    };

    if (selectedShortageForResolution.type === 'saisied') {
      resolution.pricePerPiece = val;
    } else {
      resolution.unitType = resUnitType;
      resolution.weightOrQty = val;
      resolution.unitPrice = price;
    }

    onResolveShortage(selectedShortageForResolution.shipmentId, selectedShortageForResolution.item.id, resolution);
    
    // Refresh selectedShipment if it was the one being resolved
    if (selectedShipment && selectedShipment.id === selectedShortageForResolution.shipmentId) {
      const updatedItems = selectedShipment.items.map(it => {
        if (it.id === selectedShortageForResolution.item.id) {
          return {
            ...it,
            resolutions: [...(it.resolutions || []), resolution]
          };
        }
        return it;
      });
      const newPaidAmount = (selectedShipment.paidAmount || 0) + (resolution.paidAmount || 0);
      const updatedShipment = { 
        ...selectedShipment, 
        items: updatedItems,
        paidAmount: newPaidAmount
      };
      setSelectedShipment(updatedShipment);
      setPaidAmount(newPaidAmount);
      saveDraft(updatedShipment);
      onUpdateShipment(updatedShipment); // Sync to main state
    }
    
    setIsSubmitting(false);
    setSelectedShortageForResolution(null);
  };

  // Sync paidAmount changes to current draft if active
  React.useEffect(() => {
    if (selectedShipment) {
      const updatedShipment = { ...selectedShipment, paidAmount: Number(paidAmount) || 0 };
      saveDraft(updatedShipment);
      onUpdateShipment(updatedShipment); // Sync to main state
    }
  }, [paidAmount]);
  
  // Helper to manage drafts map
  const getDrafts = (): Record<string, PassagerShipment> => {
    try {
      const saved = localStorage.getItem('shipment_arrival_drafts');
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  };

   const saveDraft = (shipment: PassagerShipment) => {
    if (shipment.status === ShipmentStatus.ARRIVED) {
      removeDraft(shipment.id);
      return;
    }
    const drafts = getDrafts();
    drafts[shipment.id] = shipment;
    localStorage.setItem('shipment_arrival_drafts', JSON.stringify(drafts));
  };

  const removeDraft = (id: string) => {
    const drafts = getDrafts();
    delete drafts[id];
    localStorage.setItem('shipment_arrival_drafts', JSON.stringify(drafts));
  };

  const handleSelectShipment = (s: PassagerShipment) => {
    setIsEditingArrived(false);
    const drafts = getDrafts();
    const draft = drafts[s.id];
    if (draft && s.status !== ShipmentStatus.ARRIVED) {
      setSelectedShipment(draft);
      setPaidAmount(draft.paidAmount || '');
    } else {
      setSelectedShipment(s);
      setPaidAmount(s.paidAmount || '');
    }
  };
  
  // Clean filtering: if isShortageOnly, show active separate shortage sheets.
  // Otherwise, show regular sheets that are still in transit (not arrived).
  const tabShipments = shipments.filter(s => {
    if (isShortageOnly) {
      return s.isShortageShipment === true && s.status !== ShipmentStatus.ARRIVED;
    } else {
      const matchesTab = activeTab === 'in-transit' 
        ? s.status !== ShipmentStatus.ARRIVED 
        : s.status === ShipmentStatus.ARRIVED;
      
      const basicPass = matchesTab && !s.isShortageShipment;
      
      // If it is arrived tab, hide shipments that have no unresolved discrepancies and have prices set
      if (basicPass && activeTab === 'arrived') {
        const { hasUnresolvedDiscrepancy } = getShipmentDiscrepancies(s);
        const hasMissingPrice = s.items.some(item => {
          if (item.isShortageLine) return false;
          return typeof item.pricePerUnit !== 'number';
        });
        if (!hasUnresolvedDiscrepancy && !hasMissingPrice) return false;
      }
      
      return basicPass;
    }
  });
  
  const sortedShipments = [...shipments].sort((a, b) => a.createdAt - b.createdAt);
  const getShipmentNumber = (id: string) => {
    const shipment = sortedShipments.find(s => s.id === id);
    if (shipment?.shipmentNumber) return shipment.shipmentNumber;
    const normalSorted = sortedShipments.filter(s => !s.isShortageShipment);
    const globalIdx = normalSorted.findIndex(s => s.id === id);
    const passagerSorted = normalSorted.filter(s => s.passagerId === shipment?.passagerId);
    const passagerIdx = passagerSorted.findIndex(s => s.id === id);
    
    if (globalIdx !== -1) {
      return `${String(globalIdx + 1).padStart(2, '0')}/${String(passagerIdx + 1).padStart(2, '0')}`;
    }
    return 'SH';
  };

  const filteredShipments = tabShipments.filter(s => {
    const passager = passagers.find(p => p.id === s.passagerId);
    return (
      String(passager?.fullName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(s.id).includes(searchQuery)
    );
  }).sort((a, b) => {
    if (activeTab === 'arrived') {
      const timeA = a.arrivedAt || a.createdAt || 0;
      const timeB = b.arrivedAt || b.createdAt || 0;
      return timeB - timeA;
    }
    return 0;
  });

  const isEditingShortageShipment = selectedShipment?.isShortageShipment === true;
  const financials = selectedShipment ? getShipmentFinancials(selectedShipment) : null;
  const grossEarned = financials ? financials.grossEarned : 0;
  const totalDeductions = financials ? financials.saisieTotal : 0;
  const netDue = financials ? financials.netDue : 0;
  const finalBalance = netDue - (Number(paidAmount) || 0);

  const allItemsConfirmed = selectedShipment?.items.every(item => {
    if (item.isShortageLine) return true;
    return item.isArrivalConfirmed;
  }) || false;

  const hasAnySurplus = selectedShipment?.items.some(item => {
    if (item.isShortageLine) return false;
    const received = item.receivedQuantity !== undefined ? item.receivedQuantity : item.quantity;
    return received > item.quantity;
  }) || false;


  const handleToggleConfirm = (item: PassagerShipmentItem) => {
    // Validation: Cannot confirm if price or received quantity/weight is missing
    const hasPrice = typeof item.pricePerUnit === 'number';
    const hasQuantity = (item.unit || 'weight') === 'weight' ? (item.weight || 0) > 0 : true;
    
    if (!hasPrice || !hasQuantity) {
      return; // Validation failed
    }

    const isConfirmed = item.isArrivalConfirmed;
    const updatedItems = selectedShipment?.items.map(it => {
      if (it.id === item.id) {
        return { ...it, isArrivalConfirmed: !isConfirmed, unit: it.unit || 'weight' };
      }
      return it;
    }) || [];

    if (selectedShipment) {
      const updatedShipment = { ...selectedShipment, items: updatedItems };
      setSelectedShipment(updatedShipment);
      saveDraft(updatedShipment);
      onUpdateShipment(updatedShipment); // Sync to main state
    }
  };

  const handleQuickConfirm = (itemId: string) => {
    if (!selectedShipment) return;
    
    const updatedItems = selectedShipment.items.map(item => {
      if (item.id === itemId) {
        return { 
          ...item, 
          receivedQuantity: item.quantity,
          isArrivalConfirmed: true,
          unit: item.unit || 'weight'
        };
      }
      return item;
    });
    
    const updatedShipment = { ...selectedShipment, items: updatedItems };
    setSelectedShipment(updatedShipment);
    saveDraft(updatedShipment);
    onUpdateShipment(updatedShipment); // Sync to main state
  };

  const handleUpdateItemFields = (itemId: string, fields: Partial<any>) => {
    if (!selectedShipment) return;
    
    const updatedItems = selectedShipment.items.map(item => {
      if (item.id === itemId) {
        return { ...item, unit: item.unit || 'weight', ...fields };
      }
      return item;
    });
    
    const updatedShipment = { ...selectedShipment, items: updatedItems };
    setSelectedShipment(updatedShipment);
    saveDraft(updatedShipment);
    onUpdateShipment(updatedShipment); // Sync to main state
  };

  const handleFinalizeArrival = () => {
    if (!selectedShipment || !allItemsConfirmed) return;
    if (isSubmitting) return;
    setIsSubmitting(true);
    
    if (selectedShipment.isShortageShipment) {
      // Just finalize this shortage shipment
      const finalizedShipment: PassagerShipment = {
        ...selectedShipment,
        status: ShipmentStatus.ARRIVED,
        arrivedAt: Date.now(),
        totalAmount: netDue,
        paidAmount: Number(paidAmount) || 0
      };
      // Mark all items as confirmed arrived for history
      finalizedShipment.items = finalizedShipment.items.map(item => ({
        ...item,
        isArrivalConfirmed: true,
        isHistorical: true
      }));
      
      onUpdateShipment(finalizedShipment);
    } else {
      // It is a normal shipment.
      const arrivedItems: PassagerShipmentItem[] = [];

      selectedShipment.items.forEach(item => {
        const received = item.receivedQuantity ?? item.quantity;
        if (received < item.quantity) {
          // There is a shortage!
          const shortageQty = item.quantity - received;
          
          // Arrived item KEEPS original quantity
          arrivedItems.push({
            ...item,
            receivedQuantity: received,
            isArrivalConfirmed: true,
            isHistorical: true
          });
          
          // Shortage item gets quantity = shortageQty in the SAME shipment!
          arrivedItems.push({
            ...item,
            id: `${item.id}_short_${Date.now()}`,
            contentId: `${item.contentId}_short_${Date.now()}`,
            contentName: item.contentName.replace(/[\s]*\((سطر النواقص|نواقص|نقص - Shortage|نقص|Shortage)\)/gi, "").trim(),
            quantity: shortageQty,
            receivedQuantity: undefined,
            isArrivalConfirmed: false,
            isShortageLine: true,
            weight: item.unit === 'weight' ? (item.weight || 0) * (shortageQty / item.quantity) : 0,
            pricePerUnit: item.pricePerUnit
          });
        } else {
          // No shortage, or surplus (surplus handles itself)
          arrivedItems.push({
            ...item,
            isArrivalConfirmed: true,
            isHistorical: true
          });
        }
      });

      const finalizedShipment: PassagerShipment = {
        ...selectedShipment,
        status: ShipmentStatus.ARRIVED,
        arrivedAt: Date.now(),
        items: arrivedItems,
        totalAmount: netDue, // Total reflects calculated final amount including debits & deductions
        paidAmount: Number(paidAmount) || 0
      };
      
      onUpdateShipment(finalizedShipment, undefined);
    }
    
    removeDraft(selectedShipment.id);
    setSelectedShipment(null);
    setPaidAmount('');
    setIsSubmitting(false);
  };

  const remainingDebt = finalBalance;

  return (
    <div className="fixed inset-0 bg-white z-[60] flex flex-col overflow-hidden" dir="rtl">
      {/* Header */}
      <header className="bg-white border-b border-neutral-100 px-4 sm:px-6 lg:px-8 shrink-0">
        <div className="max-w-7xl mx-auto flex items-center justify-between h-20">
          <div className="flex items-center gap-4">
            <button 
              onClick={selectedShipment ? () => setSelectedShipment(null) : onClose} 
              className="p-2 hover:bg-neutral-100 rounded-xl transition-colors text-neutral-400"
            >
              {selectedShipment ? < ChevronRight size={24} className="rotate-180" /> : <X size={24} />}
            </button>
            <div className="flex flex-col">
              <h1 className="text-xl font-black text-neutral-900 leading-tight flex items-center gap-2">
                <span>
                  {selectedShipment 
                    ? passagers.find(p => p.id === selectedShipment.passagerId)?.fullName || (isShortageOnly ? 'نواقص المسافر' : 'تأكيد وصول')
                    : (isShortageOnly ? 'إدارة النواقص المعلقة' : 'تأكيد الوصول')
                  }
                </span>
                {selectedShipment && onViewPassagerAccount && (() => {
                  const passager = passagers.find(p => p.id === selectedShipment.passagerId);
                  if (!passager) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        onViewPassagerAccount(passager.id);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-black bg-cyan-50 border border-cyan-100 text-cyan-700 hover:bg-cyan-100 rounded-xl transition-all active:scale-95 cursor-pointer shadow-sm"
                      title="عرض كشف حساب المسافر"
                    >
                      <Wallet size={12} />
                      <span>كشف الحساب</span>
                    </button>
                  );
                })()}
              </h1>
            </div>
          </div>

          {/* Removed Confirm All button from here to put it in footer only */}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto overflow-x-hidden bg-neutral-50/50 relative">
        <div className={`${selectedShipment ? 'w-full px-4 sm:px-6' : 'max-w-2xl px-4'} mx-auto py-4 sm:py-6 lg:py-8 pb-32`}>
          {!selectedShipment ? (
            <div className="space-y-6">
              {/* Tab Switcher */}
              {!isShortageOnly && (
                <div className="flex bg-white p-1.5 rounded-2xl border border-neutral-100 shadow-sm w-fit mx-auto gap-1">
                  <button 
                    onClick={() => setActiveTab('in-transit')}
                    className={`px-8 py-2.5 rounded-xl font-black text-xs transition-all flex items-center gap-2 ${activeTab === 'in-transit' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-100' : 'text-neutral-400 hover:bg-neutral-50'}`}
                  >
                    <Truck size={16} />
                    في الطريق ({shipments.filter(s => !s.isShortageShipment && s.status !== ShipmentStatus.ARRIVED).length})
                  </button>
                  <button 
                    onClick={() => setActiveTab('arrived')}
                    className={`px-8 py-2.5 rounded-xl font-black text-xs transition-all flex items-center gap-2 ${activeTab === 'arrived' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-neutral-400 hover:bg-neutral-50'}`}
                  >
                    <CheckCircle2 size={16} />
                    وصلت ({shipments.filter(s => !s.isShortageShipment && s.status === ShipmentStatus.ARRIVED).length})
                  </button>
                </div>
              )}

              {/* Search */}
              <div className="relative group">
                <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 group-focus-within:text-emerald-500 transition-colors" size={20} />
                <input 
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن مسافر أو رقم فيشة..."
                  className="w-full bg-white border-2 border-neutral-100 rounded-2xl pr-12 pl-4 py-4 text-sm font-bold text-neutral-900 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/5 transition-all outline-none"
                />
              </div>

              {/* Shipments List */}
              <div className="grid gap-3">
                {filteredShipments.length > 0 ? (
                  filteredShipments.map(s => {
                    const drafts = getDrafts();
                    const currentShipment = s.status !== ShipmentStatus.ARRIVED ? (drafts[s.id] || s) : s;
                    const passager = passagers.find(p => p.id === currentShipment.passagerId);
                    return (
                      <motion.div
                        key={s.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={() => handleSelectShipment(s)}
                        className={`w-full p-4 rounded-2xl border transition-all flex items-center justify-between group shadow-sm hover:shadow-md cursor-pointer text-right ${
                          (() => {
                            const financials = getShipmentFinancials(currentShipment);
                            const discrepancies = currentShipment.items.reduce((acc, item) => {
                              if (item.isShortageLine) return acc;
                              const received = item.receivedQuantity !== undefined ? item.receivedQuantity : item.quantity;
                              const diff = received - item.quantity;
                              if (diff < 0) acc.shortage += Math.abs(diff);
                              if (diff > 0) acc.surplus += diff;
                              return acc;
                            }, { shortage: 0, surplus: 0 });

                            const hasUnresolvedShortages = currentShipment.items.some(item => {
                              if (item.isShortageLine || currentShipment.isShortageShipment) {
                                const received = item.receivedQuantity || 0;
                                const resolved = (item.resolutions || []).reduce((sum, r) => sum + r.quantity, 0);
                                return item.quantity > (received + resolved);
                              }
                              return false;
                            });

                            const isRed = s.status === ShipmentStatus.ARRIVED && hasUnresolvedShortages;
                            const hasDraftDiscrepancy = s.status !== ShipmentStatus.ARRIVED && (discrepancies.shortage > 0 || discrepancies.surplus > 0);

                            if (isRed) return 'bg-rose-50 border-rose-200 hover:border-rose-400';
                            if (hasDraftDiscrepancy) return 'bg-amber-50 border-amber-200 hover:border-amber-400';
                            return 'bg-white border-neutral-100 hover:border-emerald-200';
                          })()
                        }`}
                      >
                        <div className="flex items-center gap-4 text-right shrink-0">
                          {s.status !== ShipmentStatus.ARRIVED && (
                            <div className="w-12 h-12 rounded-xl flex items-center justify-center border bg-emerald-50 text-emerald-600 border-emerald-100">
                              <Package size={24} />
                            </div>
                          )}
                          <div className="space-y-1">
                            <div className="text-sm font-black text-neutral-900 flex items-center gap-3 flex-wrap">
                              {/* Reversed order: Shipment ID then Passenger Name */}
                              <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-md font-mono border border-emerald-200 shadow-sm">
                                #{getShipmentNumber(s.id)}
                              </span>
                              <span className="text-base font-black text-neutral-800">{passager?.fullName || 'مسافر غير معروف'}</span>
                              {(() => {
                                if (s.status === ShipmentStatus.ARRIVED) return null;
                                const discrepancies = currentShipment.items.reduce((acc, item) => {
                                  if (item.isShortageLine) return acc;
                                  const received = item.receivedQuantity !== undefined ? item.receivedQuantity : item.quantity;
                                  const diff = received - item.quantity;
                                  if (diff < 0) acc.shortage += Math.abs(diff);
                                  if (diff > 0) acc.surplus += diff;
                                  return acc;
                                }, { shortage: 0, surplus: 0 });

                                if (discrepancies.shortage === 0 && discrepancies.surplus === 0) return null;

                                return (
                                  <div className="flex items-center gap-1.5 animate-in fade-in zoom-in duration-300">
                                    {discrepancies.shortage > 0 && (
                                      <span className="bg-rose-100 text-rose-700 px-2 py-0.5 rounded-lg text-[10px] font-black border border-rose-200 flex items-center gap-1">
                                        <AlertCircle size={10} />
                                        نقص: {discrepancies.shortage}
                                      </span>
                                    )}
                                    {discrepancies.surplus > 0 && (
                                      <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-lg text-[10px] font-black border border-blue-200 flex items-center gap-1">
                                        <TrendingUp size={10} />
                                        زيادة: {discrepancies.surplus}
                                      </span>
                                    )}
                                  </div>
                                );
                              })()}
                              {s.status === ShipmentStatus.ARRIVED && (() => {
                                const fin = getShipmentFinancials(currentShipment);
                                const isPaid = Math.abs(fin.remainingBalance) < 0.05 && fin.remainingSaisieDebt < 0.05;
                                return (
                                  <div className={`px-4 py-1.5 rounded-xl text-[18px] font-black flex items-center gap-2 shadow-lg border animate-in fade-in zoom-in duration-300 ${
                                    isPaid 
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-100' 
                                      : (fin.remainingBalance < 0 
                                          ? 'bg-rose-50 text-rose-800 border-rose-100' 
                                          : 'bg-indigo-50 text-indigo-800 border-indigo-100')
                                  }`}>
                                    {isPaid ? (
                                      <>
                                        <CheckCircle2 size={20} className="text-emerald-600" />
                                        <span>خالص</span>
                                      </>
                                    ) : (
                                      <span>{fin.remainingBalance < 0 ? 'نسالوه' : 'يسالنا'}</span>
                                    )}
                                  </div>
                                );
                              })()}
                              {passager?.phone && s.status !== ShipmentStatus.ARRIVED && (
                                <span className="inline-flex items-center gap-1 bg-cyan-50 text-cyan-700 border border-cyan-100 rounded-lg px-2 py-0.5 text-[11px] select-all" onClick={(e) => e.stopPropagation()}>
                                  <a 
                                    href={`tel:${passager.phone}`}
                                    className="flex items-center gap-1 hover:underline text-cyan-700 font-mono"
                                    title="اتصل بالمسافر"
                                  >
                                    <Phone size={11} className="shrink-0 text-cyan-500" />
                                    <span dir="ltr">{passager.phone}</span>
                                  </a>
                                  <CopyButton text={passager.phone} />
                                </span>
                              )}
                              {passager && onViewPassagerAccount && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onViewPassagerAccount(passager.id);
                                  }}
                                  className="p-1.5 hover:bg-neutral-100 text-neutral-400 hover:text-cyan-600 rounded-lg transition-all active:scale-90"
                                  title="عرض كشف حساب المسافر"
                                >
                                  <Wallet size={14} />
                                </button>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] font-bold text-neutral-400">
                              <Clock size={12} />
                              {(() => {
                                const d = new Date(s.createdAt);
                                const day = String(d.getDate()).padStart(2, '0');
                                const month = String(d.getMonth() + 1).padStart(2, '0');
                                const year = d.getFullYear();
                                const hours = String(d.getHours()).padStart(2, '0');
                                const minutes = String(d.getMinutes()).padStart(2, '0');
                                return `${day}-${month}-${year}   ${hours}:${minutes}`;
                              })()} - {s.items.length} أصناف
                            </div>
                            {s.status === ShipmentStatus.ARRIVED && (() => {
                              const fin = getShipmentFinancials(currentShipment);
                              const totalRemainingPlusSaisie = fin.remainingBalance + fin.remainingSaisieDebt;
                              return (
                                <div className="mt-1.5 text-[10px] font-black text-rose-700 bg-rose-50 border border-rose-100 px-2 py-1 rounded-lg flex items-center gap-1 w-fit shadow-xs">
                                  <span>المجموع:</span>
                                  <span className="font-mono text-xs">
                                    {totalRemainingPlusSaisie.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                  </span>
                                </div>
                              );
                            })()}
                            {s.status === ShipmentStatus.ARRIVED && s.items.some(item => {
                              if (item.isShortageLine || s.isShortageShipment) {
                                const received = item.receivedQuantity || 0;
                                const resolved = (item.resolutions || []).reduce((sum, r) => sum + r.quantity, 0);
                                return item.quantity > (received + resolved);
                              }
                              return false;
                            }) && (
                              <div className="flex pt-1">
                                <span className="text-[13px] font-black bg-rose-50 text-rose-600 px-2 py-1 rounded-lg border border-rose-100 animate-blink uppercase tracking-wider">
                                  بضاعة ناقصة
                                </span>
                              </div>
                            )}
                            {s.status !== ShipmentStatus.ARRIVED && (
                              <div className="flex items-center gap-1 bg-neutral-50 px-1.5 py-0.5 rounded-lg border border-neutral-100 shadow-sm mt-1 w-fit">
                                <span className="text-[8px] font-black text-neutral-400 uppercase">منذ</span>
                                <span className="text-[10px] font-black text-neutral-600">
                                  {(() => {
                                    const diff = Date.now() - s.createdAt;
                                    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
                                    const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                                    const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                                    let parts = [];
                                    if (d > 0) parts.push(`${d} يوم`);
                                    if (h > 0) parts.push(`${h} ساعة`);
                                    if (m > 0) parts.push(`${m} دقيقة`);
                                    if (parts.length === 0) return 'الآن';
                                    return parts.join(' و ');
                                  })()}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Quick Financial Summary */}
                        <div className={`flex flex-1 items-center px-2 sm:px-4 ${s.status === ShipmentStatus.ARRIVED ? 'justify-end' : 'justify-between'} min-w-0`}>
                          {s.status === ShipmentStatus.ARRIVED && (() => {
                            const fin = getShipmentFinancials(currentShipment);
                            const isPaid = Math.abs(fin.remainingBalance) < 0.05 && fin.remainingSaisieDebt < 0.05;

                            return (
                              <div className="flex items-center gap-2 sm:gap-4 w-full justify-end">
                                {/* Detailed Amounts */}
                                <div className="flex flex-col items-end gap-0.5 shrink-0">
                                  {fin.grossEarned > 0 && (
                                    <div className="flex items-center gap-1">
                                      <span className="text-[7px] sm:text-[8px] font-black text-neutral-400 uppercase">الواجب</span>
                                      <span className="text-[10px] sm:text-[12px] font-black text-neutral-900 font-mono leading-none">
                                        {fin.grossEarned.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                      </span>
                                    </div>
                                  )}
                                  {fin.paidAmount > 0 && (
                                    <div className="flex items-center gap-1">
                                      <span className="text-[7px] sm:text-[8px] font-black text-emerald-400 uppercase">مدفوع</span>
                                      <span className="text-[10px] sm:text-[12px] font-black text-emerald-600 font-mono leading-none">
                                        {Math.min(fin.paidAmount, fin.grossEarned).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                      </span>
                                    </div>
                                  )}
                                  {Math.abs(fin.remainingBalance) > 0.005 && (
                                    <div className="flex items-center gap-1">
                                      <span className={`text-[7px] sm:text-[8px] font-black uppercase ${fin.remainingBalance < 0 ? 'text-rose-400' : 'text-neutral-400'}`}>
                                        الباقي
                                      </span>
                                      <span className={`text-[10px] sm:text-[12px] font-black font-mono leading-none ${fin.remainingBalance < 0 ? 'text-rose-600' : 'text-indigo-600'}`}>
                                        {Math.abs(fin.remainingBalance).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                      </span>
                                    </div>
                                  )}

                                  {fin.remainingSaisieDebt > 0.005 && (
                                    <div className="flex items-center gap-1 mt-1 pt-1 border-t border-neutral-100">
                                      <span className="text-[7px] sm:text-[8px] font-black text-rose-500 uppercase">باقي السيزي</span>
                                      <span className="text-[10px] sm:text-[12px] font-black text-rose-600 font-mono leading-none">
                                        {fin.remainingSaisieDebt.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        <div className="flex items-center gap-1 sm:gap-2 shrink-0 ml-2">
                          {s.status === ShipmentStatus.ARRIVED && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          handleSelectShipment(s);
                          setIsEditingArrived(true);
                        }}
                        className="p-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl transition-all active:scale-95 shadow-sm border border-indigo-100 flex items-center justify-center"
                        title="تعديل الأوزان والأسعار"
                      >
                        <Edit3 size={18} />
                      </button>
                    )}
                          <ChevronRight size={20} className="text-neutral-300 group-hover:text-emerald-500 transition-colors shrink-0" />
                        </div>
                      </motion.div>
                    );
                  })
                ) : (
                  <div className="text-center py-20 space-y-4">
                    <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center mx-auto text-neutral-300">
                      <Search size={40} />
                    </div>
                    <div className="text-neutral-400 font-bold text-sm">لا توجد فيش بانتظار التأكيد</div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-neutral-100 pb-4 px-1">
                  <div className="flex-1">
                    <h2 className="text-lg font-black text-neutral-900 flex items-center gap-2">
                      محتويات الفيشة
                      <span className="text-xs bg-neutral-100 text-neutral-500 px-2 py-0.5 rounded-lg border border-neutral-200 font-mono">
                        #{getShipmentNumber(selectedShipment.id)}
                      </span>
                    </h2>
                    <p className="text-xs text-neutral-400 font-bold">
                      {selectedShipment.status === ShipmentStatus.ARRIVED 
                        ? 'مراجعة البضاعة التي تم تأكيد وصولها سابقاً' 
                        : 'يرجى التأكد من وصول الكميات الصحيحة'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className={`${selectedShipment.status === ShipmentStatus.ARRIVED ? 'bg-indigo-50 text-indigo-700 border-indigo-100' : 'bg-emerald-50 text-emerald-700 border-emerald-100'} px-3 py-2 rounded-xl text-[10px] font-black border flex items-center gap-1.5`}>
                      {selectedShipment.status === ShipmentStatus.ARRIVED ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                      {selectedShipment.status === ShipmentStatus.ARRIVED ? 'وصلت وتم التأكيد' : 'قيد التأكيد'}
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-[2rem] border border-neutral-100/50 shadow-xl shadow-neutral-100/50">
                  {selectedShipment.status === ShipmentStatus.ARRIVED && !isEditingArrived ? (
                    <div className="p-0 space-y-0">
                      <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {(() => {
                          const groups: Record<string, any> = {};
                          selectedShipment.items.forEach(item => {
                            const good = goods.find(g => g.id === item.warehouseGoodId);
                            const code = good?.customerCode || '???';
                            const key = `${code}-${item.contentName.replace(/[\s]*\((سطر النواقص|نواقص|نقص - Shortage|نقص|Shortage)\)/gi, "").trim()}`;
                            if (!groups[key]) {
                              groups[key] = {
                                code, qty: 0, name: item.contentName.replace(/[\s]*\((سطر النواقص|نواقص|نقص - Shortage|نقص|Shortage)\)/gi, "").trim(),
                                weight: 0, total: 0, prices: [], items: [], hasBrought: false
                              };
                            }
                            const group = groups[key];
                            group.items.push(item);
                            if (!item.isShortageLine) {
                              const arrivedQty = item.receivedQuantity !== undefined ? item.receivedQuantity : item.quantity;
                              if (arrivedQty > 0) {
                                group.qty += arrivedQty;
                                if (item.unit === 'weight') group.weight += item.weight || 0;
                                const price = item.pricePerUnit || 0;
                                if (!group.prices.includes(price)) group.prices.push(price);
                                group.total += item.unit === 'weight' ? ((item.weight || 0) * price) : (arrivedQty * price);
                              }
                            }
                            (item.resolutions || []).forEach((res: any) => {
                              if (res.type === 'brought') {
                                group.hasBrought = true;
                                group.qty += res.quantity;
                                if (res.unitType === 'weight') group.weight += res.weightOrQty || 0;
                                const price = res.unitPrice || item.pricePerUnit || 0;
                                if (!group.prices.includes(price)) group.prices.push(price);
                                group.total += res.totalAmount;
                              }
                            });
                          });

                          return Object.entries(groups)
                            .filter(([_, g]) => g.qty > 0)
                            .map(([key, group]) => {
                              const avgPrice = group.prices.length > 0 ? group.prices[0] : 0;
                              return (
                                <div key={key} className={`flex flex-col p-3 rounded-2xl border transition-all ${group.hasBrought ? 'bg-emerald-50/20 border-emerald-100 hover:bg-emerald-50/40' : 'bg-neutral-50/50 border-neutral-100 hover:bg-neutral-50'}`}>
                                  <div className="flex items-start justify-between gap-3 mb-2">
                                    <div className="flex flex-col gap-1 min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg shrink-0 ${group.hasBrought ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                          {group.code}
                                        </span>
                                        <span className="font-bold text-sm text-neutral-800 truncate">{group.name}</span>
                                      </div>
                                      {group.hasBrought && (
                                        <span className="text-[9px] text-emerald-500 font-black uppercase inline-block">تم جلب النواقص</span>
                                      )}
                                    </div>
                                    <div className="bg-white border border-neutral-200 rounded-xl px-3 py-1 flex flex-col items-center justify-center shrink-0 min-w-[3rem]">
                                      <span className="text-[10px] text-neutral-400 font-bold uppercase mb-0.5">العدد</span>
                                      <span className="text-base font-black text-neutral-900 leading-none">{group.qty}</span>
                                    </div>
                                  </div>
                                  
                                  <div className="flex items-end justify-between mt-1 pt-2 border-t border-neutral-100/60">
                                    <div className="flex flex-col gap-0.5">
                                      <span className="text-[10px] text-neutral-400 font-bold uppercase">السعر الفردي</span>
                                      <span className="text-xs font-black text-neutral-600 font-mono">
                                        {avgPrice.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                        {group.weight > 0 && <span className="mr-1 text-amber-600">({group.weight.toLocaleString('en-US', { maximumFractionDigits: 3 })} kg)</span>}
                                      </span>
                                    </div>
                                    <div className="flex flex-col items-end gap-0.5">
                                      <span className="text-[10px] text-neutral-400 font-bold uppercase">الإجمالي</span>
                                      <div className="flex items-baseline gap-1">
                                        <span className={`text-base font-black font-mono leading-none ${group.hasBrought ? 'text-emerald-700' : 'text-indigo-700'}`}>
                                          {group.total.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                        </span>
                                        <span className="text-[9px] font-black text-neutral-400 uppercase">دج</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            });
                        })()}
                      </div>

                      {/* Shortages Section with Resolution Buttons */}
                      {(() => {
                        const shortages = selectedShipment.items.filter(item => item.isShortageLine && !item.isArrivalConfirmed);
                        
                        if (shortages.length === 0) return null;

                        const allSelected = selectedShortageIds.length === shortages.length;
                        
                        return (
                          <div className="px-2 pb-4">
                            <div className="bg-rose-50/10 rounded-[2rem] border-2 border-rose-100/30 overflow-hidden shadow-sm">
                              <div className="bg-rose-50/50 px-5 py-3 border-b border-rose-100/30 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 bg-rose-100 text-rose-600 rounded-xl flex items-center justify-center shadow-sm">
                                    <AlertCircle size={18} />
                                  </div>
                                  <div>
                                    <h4 className="text-sm font-black text-rose-900">النواقص المعلقة</h4>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                </div>
                              </div>
                              
                              <div className="p-3 space-y-1.5">
                                {shortages.map(item => {
                                  const resolutions = item.resolutions || [];
                                  const totalResolved = resolutions.reduce((s, r) => s + r.quantity, 0);
                                  const missingAmount = item.quantity - (item.receivedQuantity ?? 0) - totalResolved;
                                  const isFullyResolved = missingAmount <= 0;
                                  const customerCode = goods.find(g => g.id === item.warehouseGoodId)?.customerCode;
                                  const isSelected = selectedShortageIds.includes(item.id);
                                  
                                  if (isFullyResolved) return null;

                                  return (
                                    <div 
                                      key={item.id} 
                                      className="flex items-center justify-between gap-4 px-4 py-2.5 rounded-2xl border transition-all bg-white border-neutral-100 hover:border-rose-100"
                                    >
                                      <div className="flex items-center gap-4 flex-1">
                                        <div className="w-10 h-10 bg-neutral-50 text-neutral-600 rounded-xl flex items-center justify-center font-black text-xs border border-neutral-100 shrink-0">
                                          {customerCode}
                                        </div>
                                        
                                        <div className="flex items-baseline gap-2">
                                          <span className="text-lg font-black text-rose-700 font-mono">{missingAmount}</span>
                                          <span className="text-sm font-bold text-neutral-800">{item.contentName}</span>
                                        </div>
                                      </div>

                                      <div className="flex gap-1.5" onClick={e => e.stopPropagation()}>
                                        <button 
                                          onClick={() => {
                                            setSelectedShortageForResolution({ shipmentId: selectedShipment.id, item, type: 'brought' });
                                            setResQty(missingAmount.toString());
                                          }}
                                          className="h-8 px-3 bg-emerald-600 text-white rounded-lg flex items-center gap-1.5 text-[10px] font-black shadow-sm hover:bg-emerald-700 transition-all active:scale-95"
                                        >
                                          <Truck size={12} />
                                          <span>جلب</span>
                                        </button>
                                        <button 
                                          onClick={() => {
                                            setSelectedShortageForResolution({ shipmentId: selectedShipment.id, item, type: 'saisied' });
                                            setResQty(missingAmount.toString());
                                          }}
                                          className="h-8 px-3 bg-rose-600 text-white rounded-lg flex items-center gap-1.5 text-[10px] font-black shadow-sm hover:bg-rose-700 transition-all active:scale-95"
                                        >
                                          <DollarSign size={12} />
                                          <span>سيزي</span>
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}

                                {/* Detailed Resolution History Section */}
                                {(() => {
                                  const resolvedItems = selectedShipment.items.filter(item => (item.resolutions || []).length > 0);
                                  if (resolvedItems.length === 0) return null;

                                  return (
                                    <div className="mt-8 pt-4 border-t border-rose-100">
                                      <div className="flex items-center gap-2 mb-4 px-3">
                                        <div className="w-7 h-7 bg-emerald-100 text-emerald-600 rounded-lg flex items-center justify-center shadow-sm">
                                          <Check size={16} />
                                        </div>
                                        <div>
                                          <h5 className="text-xs font-black text-neutral-900 leading-tight">سجل التسويات المحققة</h5>
                                          <p className="text-[9px] text-neutral-400 font-bold uppercase">تفاصيل البضائع التي تم جلبها أو سحبها</p>
                                        </div>
                                      </div>
                                      
                                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 px-1">
                                        {resolvedItems.flatMap(item => {
                                          const customerCode = goods.find(g => g.id === item.warehouseGoodId)?.customerCode;
                                          return (item.resolutions || []).map(res => (
                                            <div key={res.id} className={`flex flex-col p-3 rounded-2xl border transition-all ${
                                              res.type === 'brought' 
                                                ? 'bg-emerald-50/30 border-emerald-100 hover:bg-emerald-50' 
                                                : 'bg-rose-50/30 border-rose-100 hover:bg-rose-50'
                                            }`}>
                                              <div className="flex items-center justify-between mb-2">
                                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${
                                                  res.type === 'brought' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                                                }`}>
                                                  {res.type === 'brought' ? 'تم جلبها' : 'تم سيزي'}
                                                </span>
                                                <span className="font-black text-xs text-neutral-400 font-mono">#{customerCode}</span>
                                              </div>
                                              
                                              <div className="flex items-baseline gap-2">
                                                <span className={`text-lg font-black font-mono tracking-tighter ${
                                                  res.type === 'brought' ? 'text-emerald-700' : 'text-rose-700'
                                                }`}>
                                                  {res.quantity}
                                                </span>
                                                <span className="text-xs font-bold text-neutral-800 truncate">{item.contentName}</span>
                                              </div>
                                              
                                              <div className="mt-2 pt-2 border-t border-black/5 flex items-center justify-between text-[8px] font-bold text-neutral-400 uppercase tracking-widest">
                                                <span>{new Date(res.resolvedAt).toLocaleDateString('ar-EG')}</span>
                                                {res.totalAmount > 0 && (
                                                  <span className="text-neutral-600 font-black">{res.totalAmount.toLocaleString()} دج</span>
                                                )}
                                              </div>
                                            </div>
                                          ));
                                        })}
                                      </div>
                                    </div>
                                  );
                                })()}
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                      
                      <div className="pt-4 border-t-2 border-neutral-100 bg-neutral-50/20 px-8 py-4 space-y-4">
                        {/* Summary Header */}
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-indigo-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-100">
                            <Coins size={24} />
                          </div>
                          <div>
                            <span className="text-lg font-black text-neutral-900 block">تفاصيل مالية الوصل</span>
                            <span className="text-xs text-neutral-400 font-bold italic">المبالغ النهائية بعد تأكيد الاستلام</span>
                          </div>
                        </div>

                        {/* Summary Cards */}
                        <div className="space-y-6">
                          {(() => {
                            const fin = getShipmentFinancials(selectedShipment);

                            return (
                              <>
                                {/* Main Financials: Side by Side */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                  <div className="bg-white p-5 rounded-3xl border-2 border-neutral-100 shadow-sm relative overflow-hidden group">
                                    <div className="relative z-10">
                                      <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest block mb-1">المبلغ الواجب دفعه</span>
                                      <div className="flex items-baseline gap-2">
                                        <span className="text-3xl font-black text-neutral-900 font-mono tracking-tighter">
                                          {fin.grossEarned.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                        </span>
                                        <span className="text-[10px] font-black text-neutral-400 uppercase">دج</span>
                                      </div>
                                    </div>
                                    <DollarSign className="absolute -right-2 -bottom-2 text-neutral-50 size-20 transform -rotate-12 group-hover:scale-110 transition-transform" />
                                  </div>

                                  <div className="bg-emerald-50/50 p-5 rounded-3xl border-2 border-emerald-100/50 shadow-sm relative overflow-hidden group">
                                    <div className="relative z-10">
                                      <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest block mb-1">المبلغ المدفوع</span>
                                      <div className="flex items-baseline gap-2">
                                        <span className="text-3xl font-black text-emerald-700 font-mono tracking-tighter">
                                          {Math.min(fin.paidAmount, fin.grossEarned).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                        </span>
                                        <span className="text-[10px] font-black text-emerald-600 uppercase">دج</span>
                                      </div>
                                    </div>
                                    <CheckCircle2 className="absolute -right-2 -bottom-2 text-emerald-100/50 size-20 transform rotate-12 group-hover:scale-110 transition-transform" />
                                  </div>
                                </div>

                                 {/* Status / Balance: Large Focused Card */}
                                 <div className={`${
                                   selectedPassagerBalance <= 0.005 || fin.remainingBalance <= 0.005
                                     ? 'bg-emerald-600 shadow-lg shadow-emerald-100' 
                                     : fin.remainingBalance > 0.005 
                                       ? 'bg-indigo-600 shadow-lg shadow-indigo-100' 
                                       : 'bg-emerald-700 shadow-lg shadow-emerald-200'
                                 } p-6 rounded-[2.5rem] relative overflow-hidden group transition-all duration-500`}>
                                   <div className="relative z-10 flex flex-col items-center text-center">
                                     <span className="text-[10px] font-black text-white/60 uppercase tracking-[0.2em] mb-2">
                                       {'الحساب النهائي'}
                                     </span>
                                     <div className="flex items-center gap-3">
                                       <div className="text-white">
                                         {selectedPassagerBalance <= 0.005 || fin.remainingBalance <= 0.005 ? <CheckCircle2 size={32} /> : <TrendingUp size={32} />}
                                       </div>
                                       <h3 className="text-4xl font-black text-white font-mono tracking-tighter">
                                         {(selectedPassagerBalance <= 0.005 || fin.remainingBalance <= 0.005) ? '0' : Math.abs(fin.remainingBalance).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                         <span className="text-xs font-bold mr-2 text-white/80">دج</span>
                                       </h3>
                                     </div>
                                     <span className="mt-3 bg-white/20 text-white px-4 py-1 rounded-full text-[11px] font-black uppercase tracking-widest backdrop-blur-md">
                                       {selectedPassagerBalance <= 0.005 || fin.remainingBalance <= 0.005 ? 'خالص' : 'يسالنا'}
                                     </span>
                                   </div>
                                   <Calculator className="absolute -right-4 -bottom-4 size-32 text-white/5 transform rotate-12 group-hover:scale-110 transition-transform duration-700" />
                                   <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                 </div>

                                {/* Saisie Section: Separated */}
                                {(fin.saisieTotal > 0 || fin.remainingSaisieDebt > 0.005) && (
                                  <div className="pt-2">
                                    <div className="flex items-center gap-2 mb-3 px-1">
                                      <div className="w-5 h-5 bg-rose-100 text-rose-600 rounded-lg flex items-center justify-center">
                                        <AlertCircle size={12} />
                                      </div>
                                      <h4 className="text-[10px] font-black text-rose-600 uppercase tracking-[0.2em]">ديون السيزي والمستحقات</h4>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                      <div className="bg-rose-50/50 p-5 rounded-3xl border-2 border-rose-100/50 shadow-sm relative overflow-hidden group">
                                        <div className="relative z-10">
                                          <span className="text-[10px] font-black text-rose-600 uppercase tracking-widest block mb-1">المبلغ الواجب قطعه (سيزي)</span>
                                          <div className="flex items-baseline gap-2">
                                            <span className="text-2xl font-black text-rose-700 font-mono tracking-tighter">
                                              {fin.saisieTotal.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                            </span>
                                            <span className="text-[10px] font-black text-rose-600 uppercase">دج</span>
                                          </div>
                                        </div>
                                        <AlertCircle className="absolute -right-2 -bottom-2 text-rose-100/50 size-20 transform -rotate-12 group-hover:scale-110 transition-transform" />
                                      </div>

                                      {fin.remainingSaisieDebt > 0.005 && (
                                        <div className="bg-rose-600 p-5 rounded-3xl shadow-lg shadow-rose-100 relative overflow-hidden group">
                                          <div className="relative z-10">
                                            <span className="text-[10px] font-black text-rose-100 uppercase tracking-widest block mb-1">الباقي من السيزي</span>
                                            <div className="flex items-baseline gap-2">
                                              <span className="text-2xl font-black text-white font-mono tracking-tighter">
                                                {fin.remainingSaisieDebt.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                              </span>
                                              <span className="text-[10px] font-black text-rose-100 uppercase">دج</span>
                                            </div>
                                          </div>
                                          <Coins className="absolute -right-2 -bottom-2 text-white/10 size-20 transform rotate-12 group-hover:scale-110 transition-transform" />
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 p-1">
                        {(() => {
                          const normalItems = [...selectedShipment.items].filter(item => !item.isShortageLine);
                          const shortageItems = [...selectedShipment.items].filter(item => item.isShortageLine);

                          const renderRow = (item: PassagerShipmentItem) => {
                            const receivedAmount = item.receivedQuantity ?? item.quantity;
                            const diff = receivedAmount - item.quantity;
                            const isConfirmed = item.isArrivalConfirmed;
                            const isLocked = item.isHistorical === true;
                            const isInputDisabled = !isEditingArrived && (isConfirmed || isLocked);
                            const lineTotal = (item.unit || 'weight') === 'weight' 
                              ? ((item.weight || 0) * (item.pricePerUnit || 0))
                              : (receivedAmount * (item.pricePerUnit || 0));

                            return (
                              <div 
                                key={item.id} 
                                className={`flex flex-col p-3.5 sm:p-4 rounded-[1.5rem] border-2 transition-all ${
                                  item.isShortageLine
                                    ? 'bg-red-50/30 border-red-100'
                                    : (isInputDisabled) 
                                      ? 'bg-neutral-50/70 opacity-80 border-neutral-100' 
                                      : 'bg-white border-neutral-100 hover:border-indigo-100 hover:shadow-lg shadow-sm hover:shadow-indigo-500/5'
                                }`}
                              >
                                <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 mb-4">
                                  <div className="flex items-start gap-3 min-w-0 flex-1">
                                    <span className={`font-black text-2xl shrink-0 ${(isInputDisabled) ? 'text-neutral-400' : 'text-red-600'}`}>
                                      {goods.find(g => g.id === item.warehouseGoodId)?.customerCode}
                                    </span>
                                    <div className="flex flex-col min-w-0">
                                      <div className={`font-black text-sm sm:text-base truncate ${(isInputDisabled) ? 'text-neutral-400 line-through/20' : 'text-neutral-900'}`}>
                                        {item.contentName}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                        {isLocked && !isEditingArrived && (
                                          <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 px-2 py-0.5 rounded-lg text-[9px] font-black shrink-0">
                                            رؤية فقط - واصل سابقاً
                                          </span>
                                        )}
                                        {!isLocked && item.isShortageLine && (
                                          <span className="bg-rose-50 text-rose-600 border border-rose-100 px-2 py-0.5 rounded-lg text-[9px] font-black shrink-0 animate-pulse">
                                            سطر ناقص معلّق
                                          </span>
                                        )}
                                        {diff < 0 && !(isInputDisabled) && (
                                          <span className="text-[9px] text-rose-600 bg-rose-50 px-2 py-0.5 rounded-lg font-extrabold border border-rose-100 flex items-center gap-1">
                                            <AlertCircle size={10} /> نقص {Math.abs(diff)}
                                          </span>
                                        )}
                                        {diff > 0 && !(isInputDisabled) && (
                                          <span className="text-[9px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded-lg font-extrabold border border-blue-100 flex items-center gap-1">
                                            <CheckCircle2 size={10} /> زيادة {diff}
                                          </span>
                                        )}
                                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 flex items-center gap-1 border ${
                                          (isInputDisabled) ? 'bg-neutral-100 text-neutral-500 border-neutral-200' : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                                        }`}>
                                          الأصلي: {item.quantity}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="shrink-0 flex items-center justify-end w-full sm:w-auto">
                                    <button
                                      onClick={() => handleToggleConfirm(item)}
                                      disabled={isLocked}
                                      className={`px-4 py-2 sm:p-2.5 rounded-xl flex items-center justify-center border transition-all text-sm sm:text-base flex-1 sm:flex-none ${
                                        isConfirmed 
                                          ? 'bg-emerald-500 border-emerald-500 text-white font-black' 
                                          : (item.pricePerUnit !== undefined) && (item.unit === 'weight' ? (item.weight || 0) > 0 : true)
                                          ? 'bg-white border-emerald-200 text-emerald-600 hover:bg-emerald-50 font-bold'
                                          : 'bg-neutral-50 border-neutral-200 text-neutral-400 cursor-not-allowed font-medium'
                                      } ${isLocked ? 'opacity-80 cursor-not-allowed' : ''}`}
                                    >
                                      {isConfirmed ? (
                                        <span className="flex items-center gap-1.5"><CheckCircle2 size={18} strokeWidth={2.5} /> <span className="sm:hidden">مؤكد</span></span>
                                      ) : (
                                        <span className="flex items-center gap-1.5"><CheckCircle2 size={18} /> <span className="sm:hidden">تأكيد</span></span>
                                      )}
                                    </button>
                                  </div>
                                </div>
                                
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-neutral-50/50 p-3 rounded-[1rem] border border-neutral-100/60">
                                  <div className="flex flex-col gap-1.5">
                                    <label className="text-[10px] font-black text-neutral-500 uppercase">الواصل</label>
                                    <input 
                                      type="number"
                                      value={item.receivedQuantity ?? item.quantity}
                                      readOnly={isInputDisabled}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        handleUpdateItemFields(item.id, { receivedQuantity: val === '' ? 0 : parseInt(val) });
                                      }}
                                      className={`w-full border-2 rounded-xl px-2.5 py-2 text-sm sm:text-base font-black outline-none transition-all ${
                                        (isInputDisabled) ? 'bg-neutral-100 border-transparent text-neutral-400 cursor-not-allowed'
                                        : diff === 0 ? 'bg-white border-neutral-200 focus:border-emerald-500'
                                        : 'bg-white border-rose-200 text-rose-600 focus:border-rose-400'
                                      }`}
                                    />
                                  </div>

                                  <div className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between">
                                      <label className="text-[10px] font-black text-neutral-500 uppercase">الوزن/العدد</label>
                                      <button 
                                        onClick={() => handleUpdateItemFields(item.id, { unit: (item.unit || 'weight') === 'weight' ? 'piece' : 'weight' })}
                                        disabled={isInputDisabled}
                                        className={`px-1.5 py-0.5 rounded border transition-all text-[8px] font-black shrink-0 ${
                                          (isInputDisabled) ? 'bg-neutral-100 border-transparent text-neutral-400 cursor-not-allowed'
                                          : (item.unit || 'weight') === 'weight' ? 'bg-amber-100 border-amber-200 text-amber-700' : 'bg-emerald-100 border-emerald-200 text-emerald-700'
                                        }`}
                                      >
                                        {(item.unit || 'weight') === 'weight' ? 'وزن' : 'قطعة'}
                                      </button>
                                    </div>
                                    <input 
                                      type="number" step="0.01"
                                      value={(item.unit || 'weight') === 'weight' ? (item.weight || '') : (item.receivedQuantity ?? item.quantity)}
                                      readOnly={isInputDisabled || (item.unit || 'weight') !== 'weight'}
                                      onChange={(e) => {
                                        if ((item.unit || 'weight') === 'weight') {
                                          handleUpdateItemFields(item.id, { weight: parseFloat(e.target.value) || 0 });
                                        }
                                      }}
                                      className={`w-full border-2 rounded-xl px-2.5 py-2 text-sm sm:text-base font-black outline-none ${
                                        isInputDisabled || (item.unit || 'weight') !== 'weight' ? 'bg-neutral-100 border-transparent text-neutral-400 cursor-not-allowed' : 'bg-white border-neutral-200 focus:border-blue-400'
                                      }`}
                                    />
                                  </div>

                                  <div className="flex flex-col gap-1.5">
                                    <label className="text-[10px] font-black text-neutral-500 uppercase">السعر</label>
                                    <input 
                                      type="number" step="0.001"
                                      value={item.pricePerUnit ?? ''}
                                      readOnly={isInputDisabled}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        handleUpdateItemFields(item.id, { pricePerUnit: val === '' ? undefined : parseFloat(val) });
                                      }}
                                      placeholder="0.000"
                                      className={`w-full border-2 rounded-xl px-2.5 py-2 text-sm sm:text-base font-black outline-none ${
                                        (isInputDisabled) ? 'bg-neutral-100 border-transparent text-neutral-400 cursor-not-allowed' : 'bg-white border-neutral-200 focus:border-neutral-800'
                                      }`}
                                    />
                                  </div>

                                  <div className="flex flex-col gap-1.5 pt-4 md:pt-0">
                                    <label className="text-[10px] font-black text-neutral-500 uppercase md:text-right">الإجمالي</label>
                                    <div className="flex items-baseline md:justify-end gap-1 mt-auto pb-2 md:pb-0">
                                      <span className="text-lg font-black text-neutral-900 font-mono leading-none">
                                        {lineTotal.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                                      </span>
                                      <span className="text-[10px] font-black text-neutral-400">دج</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          };

                          return (
                            <>
                              {normalItems.map(item => renderRow(item))}
                              
                              {normalItems.length > 0 && shortageItems.length > 0 && (
                                <div className="py-2 border-y border-dashed border-red-200 bg-red-50/20 rounded-xl px-4 flex items-center justify-center md:justify-start gap-2">
                                  <AlertCircle size={14} className="text-red-700" />
                                  <span className="text-xs font-black text-red-950">النواقص والذمم المستحقة في هذه الفيشة</span>
                                </div>
                              )}

                              {shortageItems.map(item => renderRow(item))}
                            </>
                          );
                        })()}
                      </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer Total & Payment Trigger */}
      {selectedShipment && (selectedShipment.status !== ShipmentStatus.ARRIVED || isEditingArrived) && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-neutral-100 py-2 px-4 sm:px-8 z-50 shadow-[0_-10px_40px_rgba(0,0,0,0.04)]">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex flex-col justify-center">
              <span className="text-[9px] font-black text-neutral-400 uppercase tracking-widest leading-none mb-0.5">المبلغ الإجمالي للمسافر</span>
              <div className="flex items-baseline gap-1.5 leading-none">
                <span className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">
                  {finalBalance.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                </span>
                <span className="text-[10px] font-black text-neutral-400 uppercase">دج</span>
              </div>
            </div>
            
            <div className="flex items-center">
              {isEditingArrived ? (
                <button 
                  onClick={() => {
                    if (onEditArrivedShipmentWeights) {
                      // We must recalculate totalAmount since weights/prices changed
                      const newTotalAmount = selectedShipment.items.reduce((sum, item) => {
                        const qty = item.receivedQuantity ?? item.quantity;
                        const price = item.pricePerUnit || 0;
                        if ((item.unit || 'weight') === 'weight') {
                           return sum + ((item.weight || 0) * price);
                        } else {
                           return sum + (qty * price);
                        }
                      }, 0);
                      const finalizedShipment = {
                        ...selectedShipment,
                        totalAmount: newTotalAmount
                      };
                      onEditArrivedShipmentWeights(finalizedShipment);
                    }
                    setIsEditingArrived(false);
                  }}
                  className="px-6 py-2.5 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all active:scale-95 shadow-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200"
                >
                  <CheckCircle2 size={16} />
                  حفظ وإنهاء التعديلات
                </button>
              ) : (
                <>
                  {hasAnySurplus && (
                    <div className="flex items-center gap-2 text-blue-600 bg-blue-50 px-4 py-2 rounded-xl border border-blue-100 animate-pulse">
                      <AlertCircle size={16} />
                      <span className="text-[10px] font-black">يوجد زيادة! سيتم تأكيد الوصول، ويرجى من مكتب تركيا تصحيح الفيشة لاحقاً.</span>
                    </div>
                  )}
                  <button 
                    onClick={() => setShowPaymentModal(true)}
                    disabled={!allItemsConfirmed}
                    className={`px-6 py-2.5 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all active:scale-95 shadow-lg ${
                      allItemsConfirmed 
                        ? 'bg-neutral-900 hover:bg-black text-white shadow-neutral-200' 
                        : 'bg-neutral-100 text-neutral-400 cursor-not-allowed shadow-none'
                    }`}
                  >
                    <CheckCircle2 size={16} />
                    متابعة التأكيد والمخالصة
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      <AnimatePresence>
        {showPaymentModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-neutral-100"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-5 text-center">
                <div className="flex items-center justify-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0">
                    <Calculator size={20} />
                  </div>
                  <div className="text-right">
                    <h3 className="text-lg font-black text-neutral-900">المخالصة المالية</h3>
                    <p className="text-neutral-400 text-xs font-bold leading-none">تأكيد المبلغ واستلام الدفع</p>
                  </div>
                </div>

                {/* Unified compact box */}
                <div className="bg-neutral-50 rounded-2xl p-4 mb-4 border border-neutral-100 space-y-3">
                  <div className="flex flex-col items-center justify-center py-2.5 bg-white rounded-xl border border-neutral-100/50">
                    <span className="text-xs font-black text-neutral-400 mb-1">
                      {finalBalance === 0 ? "الحالة المالية" : (finalBalance > 0 ? "الباقي للمسافر (المجموع)" : "المسافر مدين (المجموع)")}
                    </span>
                    <div className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${finalBalance === 0 ? 'text-emerald-600' : (finalBalance > 0 ? 'text-neutral-900' : 'text-rose-600')}`}>
                      {finalBalance === 0 ? "خالص" : Math.abs(finalBalance).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                      {finalBalance !== 0 && <span className="text-xs font-black text-neutral-400 mr-1.5 align-middle">دج</span>}
                    </div>
                  </div>
                  
                  {/* Optional Breakdown */}
                  <div className="border-t border-neutral-200/50 pt-2 space-y-1.5 text-right text-[11px] font-bold text-neutral-500">
                    {grossEarned > 0 && (
                      <div className="flex justify-between">
                        <span>الواجب دفعه (قيمة السلع):</span>
                        <span>{grossEarned.toLocaleString('en-US', { minimumFractionDigits: 3 })} دج</span>
                      </div>
                    )}
                    {totalDeductions > 0 && (
                      <div className="flex justify-between text-rose-600">
                        <span>السيزي (يقطعه المكتب):</span>
                        <span>-{totalDeductions.toLocaleString('en-US', { minimumFractionDigits: 3 })} دج</span>
                      </div>
                    )}
                    {Number(paidAmount) > 0 && (
                      <div className="flex justify-between text-emerald-600">
                        <span>المدفوع:</span>
                        <span>-{(Number(paidAmount) || 0).toLocaleString('en-US', { minimumFractionDigits: 3 })} دج</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mb-4 text-right">
                  <label className="text-[11px] font-black text-neutral-400 uppercase tracking-widest block mb-1.5 pr-1">
                    المبلغ المدفوع (دج)
                  </label>
                  <div className="relative">
                    <Coins className="absolute right-4 top-1/2 -translate-y-1/2 text-emerald-500" size={20} />
                    <input
                      type="number"
                      value={paidAmount}
                      onChange={e => setPaidAmount(e.target.value)}
                      placeholder="اترك فارغاً لتسجيل كامل المبلغ كدين"
                      className="w-full bg-neutral-50/50 border-2 border-neutral-100 rounded-xl pr-12 pl-4 py-3 text-2xl font-black text-neutral-900 focus:border-neutral-950 focus:bg-white outline-none transition-all placeholder:text-neutral-300 text-center"
                    />
                  </div>
                  
                  <div className="mt-4 p-4 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-3 text-right">
                    <div className="flex justify-between items-center text-emerald-600">
                      <span className="text-xs font-black">المبلغ المدفوع:</span>
                      <span className="text-2xl sm:text-3xl font-black tracking-tight flex items-baseline gap-1">
                        {(Number(paidAmount) || 0).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                        <span className="text-xs font-black text-neutral-400">دج</span>
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-rose-600 font-extrabold border-t border-neutral-200/50 pt-3">
                      <span className="text-xs font-black">المتبقي كدين:</span>
                      <span className="text-2xl sm:text-3xl font-black tracking-tight flex items-baseline gap-1">
                        {finalBalance.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                        <span className="text-xs font-black text-neutral-400">دج</span>
                      </span>
                    </div>
                    <div className="text-[9px] text-neutral-400 pt-1 text-center font-bold">
                      * إذا كُتب المبلغ كاملاً يعني دفع كامل، وإذا تُرِك فارغاً يعني دين.
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowPaymentModal(false)}
                    className="flex-1 py-3 bg-neutral-100 text-neutral-500 rounded-xl font-black text-xs hover:bg-neutral-200 transition-all"
                  >
                    إلغاء
                  </button>
                  <button
                    onClick={() => {
                      if (isSubmitting) return;
                      handleFinalizeArrival();
                      setShowPaymentModal(false);
                    }}
                    disabled={isSubmitting}
                    className={`flex-[2] py-3 bg-neutral-900 text-white rounded-xl font-black text-xs hover:bg-black transition-all shadow-md shadow-neutral-200 flex items-center justify-center gap-2 ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    {isSubmitting ? <RefreshCcw className="animate-spin" size={16} /> : 'تأكيد نهائي وحفظ'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Shortage Resolution Modal */}
      <AnimatePresence>
        {selectedShortageForResolution && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedShortageForResolution(null)}
              className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
              dir="rtl"
            >
              <div className={`p-6 ${selectedShortageForResolution.type === 'brought' ? 'bg-emerald-600' : 'bg-rose-600'} text-white`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                      {selectedShortageForResolution.type === 'brought' ? <Truck size={20} /> : <DollarSign size={20} />}
                    </div>
                    <div>
                      <h2 className="text-xl font-black">{selectedShortageForResolution.type === 'brought' ? 'إحضار بضاعة ناقصة' : 'تسوية سيزي (تعويض)'}</h2>
                      <p className="text-white/70 text-[10px] font-bold uppercase tracking-wider">{selectedShortageForResolution.item.contentName}</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedShortageForResolution(null)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto">
                <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5 mr-1">
                        <label className="block text-[10px] font-black text-neutral-400 uppercase">الكمية التي تمت معالجتها</label>
                        {(() => {
                          const item = selectedShortageForResolution.item;
                          const maxVal = item.quantity - (item.receivedQuantity || 0) - (item.resolutions || []).reduce((s, r) => s + r.quantity, 0);
                          return (
                            <span 
                              onClick={() => setResQty(maxVal.toString())}
                              className="text-[10px] font-black text-rose-500 uppercase bg-rose-50 px-1.5 py-0.5 rounded cursor-pointer hover:bg-rose-100 transition-colors"
                            >
                              الأقصى: {maxVal}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="relative">
                        <input 
                          type="number"
                          value={resQty}
                          onChange={(e) => setResQty(e.target.value)}
                          placeholder="0"
                          className={`w-full bg-neutral-50 border-2 border-neutral-100 rounded-2xl pl-24 pr-5 py-3.5 font-black text-neutral-900 focus:ring-0 transition-all outline-none ${
                            selectedShortageForResolution.type === 'brought' ? 'focus:border-emerald-500' : 'focus:border-rose-500'
                          }`}
                        />
                        <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none flex items-center">
                          <span className="text-[10px] font-black text-neutral-400 uppercase tracking-tighter truncate max-w-[80px]">
                            {selectedShortageForResolution.item.contentName}
                          </span>
                        </div>
                      </div>
                  </div>

                  {selectedShortageForResolution.type === 'saisied' ? (
                    <div>
                      <label className="block text-[10px] font-black text-neutral-400 uppercase mb-1.5 mr-1">سعر القطعة (تعويض)</label>
                      <input 
                        type="number"
                        value={resValue}
                        onChange={(e) => setResValue(e.target.value)}
                        placeholder="0.000"
                        className="w-full bg-neutral-50 border-2 border-neutral-100 rounded-2xl px-5 py-3.5 font-black text-neutral-900 focus:border-rose-500 focus:ring-0 transition-all outline-none font-mono text-left"
                      />
                      <p className="mt-2 text-[10px] font-bold text-neutral-400">الإجمالي: <span className="text-rose-600">{((parseFloat(resQty) || 0) * (parseFloat(resValue) || 0)).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج</span></p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-4">
                        <div className="grid grid-cols-1 gap-4">
                          <div>
                            <label className="block text-[10px] font-black text-neutral-400 uppercase mb-1.5 mr-1">
                              الميزان / العدد
                            </label>
                            <div className="flex items-center gap-1.5">
                              <button 
                                onClick={() => setResUnitType(resUnitType === 'weight' ? 'piece' : 'weight')}
                                className={`px-4 py-3.5 rounded-2xl border-2 transition-all text-[10px] font-black shrink-0 ${
                                  resUnitType === 'weight' 
                                    ? 'bg-amber-100 border-amber-200 text-amber-700 shadow-sm' 
                                    : 'bg-emerald-100 border-emerald-200 text-emerald-700 shadow-sm'
                                }`}
                              >
                                {resUnitType === 'weight' ? 'بالوزن' : 'بالقطعة'}
                              </button>
                              <input 
                                type="number"
                                value={resValue}
                                readOnly={resUnitType === 'piece'}
                                onChange={(e) => {
                                  if (resUnitType === 'piece') return;
                                  const val = e.target.value;
                                  setResValue(val);
                                }}
                                placeholder="0.00"
                                className={`w-full border-2 rounded-2xl px-5 py-3.5 font-black text-neutral-900 focus:ring-0 transition-all outline-none font-mono text-left ${
                                  resUnitType === 'piece' 
                                    ? 'bg-emerald-50 border-emerald-100 text-emerald-600 cursor-not-allowed' 
                                    : 'bg-neutral-50 border-neutral-100 focus:border-emerald-500'
                                }`}
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-neutral-400 uppercase mb-1.5 mr-1">سعر الوحدة</label>
                            <input 
                              type="number"
                              value={resPrice}
                              onChange={(e) => {
                                const price = e.target.value;
                                setResPrice(price);
                              }}
                              placeholder="0.000"
                              className="w-full bg-neutral-50 border-2 border-neutral-100 rounded-2xl px-5 py-3.5 font-black text-neutral-900 focus:border-emerald-500 focus:ring-0 transition-all outline-none font-mono text-left"
                            />
                          </div>
                        </div>
                        <p className="text-[10px] font-bold text-neutral-400 mr-1 text-right">الإجمالي: <span className="text-emerald-600 font-black" dir="ltr">{((parseFloat(resValue) || 0) * (parseFloat(resPrice) || 0)).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج</span></p>
                        
                      <div className="pt-2 border-t border-neutral-100">
                          <label className="block text-[10px] font-black text-neutral-400 uppercase mb-1.5 mr-1 text-right">المبلغ المسلم له (دج)</label>
                          <input 
                            type="number"
                            value={resPaidAmount}
                            onChange={(e) => setResPaidAmount(e.target.value)}
                            onFocus={(e) => {
                              // Auto-scroll or lift on mobile focus
                              setTimeout(() => {
                                e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              }, 300);
                            }}
                            placeholder="أدخل المبلغ..."
                            className="w-full bg-white border-2 border-neutral-100 rounded-2xl px-5 py-3.5 font-black text-neutral-900 focus:border-emerald-500 focus:ring-0 transition-all outline-none font-mono text-left placeholder:text-neutral-300"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <button 
                    onClick={handleResolve}
                    disabled={isSubmitting}
                    className={`w-full py-4 rounded-2xl font-black text-white shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2 ${selectedShortageForResolution.type === 'brought' ? 'bg-emerald-600 shadow-emerald-100 hover:bg-emerald-700' : 'bg-rose-600 shadow-rose-100 hover:bg-rose-700'} ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    {isSubmitting ? <RefreshCcw className="animate-spin" size={20} /> : (
                      <>
                        {selectedShortageForResolution.type === 'brought' ? <CheckCircle2 size={20} /> : <DollarSign size={20} />}
                        تأكيد التسوية
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Image Modal */}
      <AnimatePresence>
        {zoomedImage && (
          <div 
            className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[200] flex items-center justify-center p-4 cursor-zoom-out"
            onClick={() => setZoomedImage(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, rotate: -2 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.9, rotate: 2 }}
              className="relative max-w-5xl w-full h-full flex items-center justify-center"
              onClick={e => e.stopPropagation()}
            >
              <button 
                onClick={() => setZoomedImage(null)}
                className="absolute top-4 right-4 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-all backdrop-blur-md z-10"
              >
                <X size={24} />
              </button>
              <img 
                src={zoomedImage} 
                className="max-h-full max-w-full rounded-2xl shadow-2xl object-contain border border-white/5" 
                alt="Zoomed"
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

