import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trash2, Pencil, Calendar, FileText, CheckCircle2, AlertCircle, ShoppingBag, Clock, Coins, Tag, Phone, Copy, Check } from 'lucide-react';
import { Passager, PassagerShipment, PassagerShipmentItem, Good, ShipmentStatus } from '../types';
import { calculateShipmentFinancials, getShipmentDiscrepancies } from '../financialUtils';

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

interface ShipmentListProps {
  shipments: PassagerShipment[];
  passagers: Passager[];
  goods: Good[];
  onEdit: (shipment: PassagerShipment) => void;
  onDelete: (id: string) => void;
  onView: (shipment: PassagerShipment) => void;
  setView: (view: string) => void;
  hideStatusAndPayments?: boolean;
}

export default function ShipmentList({ shipments, passagers, goods, onEdit, onDelete, onView, setView, hideStatusAndPayments }: ShipmentListProps) {
  if (shipments.length === 0) {
    return (
      <div className="bg-white rounded-[2.5rem] p-20 text-center border border-neutral-100 shadow-xl">
        <div className="w-20 h-20 bg-indigo-50 text-indigo-200 rounded-full flex items-center justify-center mx-auto mb-6">
          <FileText size={40} />
        </div>
        <p className="text-neutral-400 font-bold text-xl">لا توجد فيشات مسجلة</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {shipments.map(shipment => {
        const passager = passagers.find(p => p.id === shipment.passagerId);
        
        let sequenceNumber = shipment.shipmentNumber;
        if (!sequenceNumber) {
          const allSortedShipments = [...shipments].sort((a, b) => a.createdAt - b.createdAt);
          const normalSorted = allSortedShipments.filter(s => !s.isShortageShipment);
          const globalIdx = normalSorted.findIndex(s => s.id === shipment.id);
          const passagerSorted = normalSorted.filter(s => s.passagerId === shipment.passagerId);
          const passagerIdx = passagerSorted.findIndex(s => s.id === shipment.id);
          
          if (globalIdx !== -1) {
            sequenceNumber = `${String(globalIdx + 1).padStart(2, '0')}/${String(passagerIdx + 1).padStart(2, '0')}`;
          } else {
            sequenceNumber = 'SH';
          }
        }

        const isArrived = !hideStatusAndPayments && shipment.status === ShipmentStatus.ARRIVED;
        const items = shipment.items || [];
        
        const { hasUnresolvedShortage, hasUnresolvedSurplus, totalResolvedCount } = getShipmentDiscrepancies(shipment);
        const hasSurplus = hasUnresolvedSurplus;
        const hasShortage = hasUnresolvedShortage;
        const isShortageResolved = !hasUnresolvedShortage && totalResolvedCount > 0;

        const totalAmount = calculateShipmentFinancials(shipment);
        const remainingBalance = totalAmount - (shipment.paidAmount || 0);

        let cardBgClass = "bg-white border-neutral-100 hover:border-neutral-200 text-neutral-900";
        if (!hideStatusAndPayments) {
          if (hasSurplus) {
            cardBgClass = "bg-blue-50/60 border-blue-200 hover:border-blue-300 text-neutral-950";
          } else if (hasShortage) {
            cardBgClass = "bg-amber-50/60 border-amber-200 hover:border-amber-300 text-neutral-950";
          } else if (remainingBalance > 0 && totalAmount > 0) {
            cardBgClass = "bg-rose-50/70 border-rose-200 hover:border-rose-300 text-neutral-950";
          } else if (totalAmount > 0) {
            cardBgClass = "bg-emerald-50/40 border-emerald-200 hover:border-emerald-300 text-emerald-950";
          } else if (shipment.isShortageShipment) {
            cardBgClass = "bg-rose-50/70 border-rose-200 hover:border-rose-300 text-neutral-950";
          }
        }

        return (
          <motion.div 
            key={shipment.id}
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`rounded-2xl border shadow-sm transition-all overflow-hidden group/card ${cardBgClass}`}
          >
            <div className="p-3 sm:px-4 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 font-mono transition-colors ${hideStatusAndPayments ? 'bg-neutral-100 text-neutral-500' : shipment.isShortageShipment ? 'bg-rose-100 text-rose-700' : shipment.status === ShipmentStatus.ARRIVED ? 'bg-emerald-50 text-emerald-600' : 'bg-indigo-50 text-indigo-600'}`}>
                    <span className="text-xs font-black">{sequenceNumber}</span>
                  </div>
                  <div className="min-w-0 flex flex-col gap-1 text-right flex-1" dir="rtl">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base sm:text-lg font-black text-neutral-900 group-hover/card:text-indigo-600 transition-colors">
                        {passager?.fullName || 'مسافر مجهول'}
                      </h3>
                      {passager?.phone && (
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
                      {!hideStatusAndPayments && (
                        shipment.status === ShipmentStatus.ARRIVED ? (
                          <div className="flex items-center gap-1">
                            <span className="bg-emerald-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-lg uppercase tracking-tighter shadow-sm">وصلت</span>
                            {hasSurplus && <span className="bg-blue-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-lg uppercase tracking-tighter shadow-sm animate-pulse">يوجد زيادة</span>}
                            {hasShortage && <span className="bg-amber-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-lg uppercase tracking-tighter shadow-sm">يوجد نقص</span>}
                            {isShortageResolved && <span className="bg-emerald-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-lg uppercase tracking-tighter shadow-sm">تم تسوية النواقص</span>}
                          </div>
                        ) : hasSurplus ? (
                          <span className="bg-blue-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-lg uppercase tracking-tighter shadow-sm animate-pulse">يوجد زيادة</span>
                        ) : hasShortage ? (
                          <span className="bg-amber-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-lg uppercase tracking-tighter shadow-sm">يوجد نقص</span>
                        ) : (
                          <span className="bg-neutral-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-lg uppercase tracking-tighter shadow-sm">في الطريق</span>
                        )
                      )}
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1.5 text-neutral-400 text-right" dir="rtl">
                        <Clock size={11} className="text-neutral-300 shrink-0" />
                        <div className="flex items-center gap-2 font-black text-[10px]" dir="ltr">
                          {(() => {
                            const d = new Date(shipment.createdAt);
                            const day = String(d.getDate()).padStart(2, '0');
                            const month = String(d.getMonth() + 1).padStart(2, '0');
                            const year = d.getFullYear();
                            const hours = String(d.getHours()).padStart(2, '0');
                            const minutes = String(d.getMinutes()).padStart(2, '0');
                            return (
                              <>
                                <span className="text-neutral-500">{day}-{month}-{year}</span>
                                <span className="text-neutral-300">|</span>
                                <span className="text-neutral-500">{hours}:{minutes}</span>
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <div className="flex items-center gap-1 bg-neutral-50 px-1.5 py-0.5 rounded-lg border border-neutral-100 shadow-sm">
                    <span className="text-[8px] font-black text-neutral-400 uppercase">منذ</span>
                    <span className="text-[10px] font-black text-neutral-600">
                      {(() => {
                        const days = Math.floor((Date.now() - shipment.createdAt) / (1000 * 60 * 60 * 24));
                        if (days === 0) return 'اليوم';
                        return `${days} يوم`;
                      })()}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(shipment);
                      }}
                      className="p-1.5 text-black hover:text-indigo-600 hover:bg-neutral-100 rounded-lg transition-all"
                    >
                      <Pencil size={15} />
                    </button>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(shipment.id);
                      }}
                      className="p-1.5 text-black hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>

              {(() => {
                const displayItems = items.filter(i => !i.isShortageLine);
                
                return (
                  <div className="flex flex-col gap-2 mt-4 w-full" dir="rtl">
                    {displayItems.slice(0, 20).map(item => {
                      const good = goods.find(g => g.id === item.warehouseGoodId);
                      return (
                        <div key={item.id} className="flex items-center justify-between px-3 py-2.5 bg-neutral-50/80 text-neutral-900 rounded-xl border border-neutral-100 group-hover/card:bg-indigo-50/50 group-hover/card:border-indigo-100 transition-all duration-300">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="text-2xl font-black text-blue-600 shrink-0 min-w-[35px] text-center">
                              {item.quantity}
                            </span>
                            
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              <span className="text-[13px] font-bold text-neutral-800 truncate">
                                {item.contentName}
                              </span>

                              <span className="text-neutral-200 shrink-0">&nbsp;&nbsp;&nbsp;</span>

                              <span className="text-xl font-black text-rose-600 font-mono bg-white px-4 py-1 rounded-2xl border border-rose-100 shrink-0 shadow-sm">
                                {good?.customerCode}
                              </span>
                            </div>
                          </div>

                          {item.imageUrl && (
                            <div className="mr-4 w-12 h-12 rounded-lg shadow-sm overflow-hidden shrink-0 border border-neutral-200 bg-white">
                              <img src={item.imageUrl} className="w-full h-full object-cover" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {displayItems.length > 20 && (
                      <span className="text-[10px] font-black text-neutral-400 mr-3">
                        ... (+{displayItems.length - 20} أصناف أخرى)
                      </span>
                    )}

                    {items.some(item => (item.receivedQuantity || 0) > item.quantity) && (
                      <div className="mt-4 p-4 bg-blue-50/50 border border-blue-100 rounded-2xl flex flex-col gap-2">
                        <div className="flex items-center gap-2 text-blue-600 mb-1">
                          <AlertCircle size={14} />
                          <span className="text-[11px] font-black uppercase tracking-tighter">تنبيه بالزيادة من الجزائر:</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {items.filter(item => (item.receivedQuantity || 0) > item.quantity).map(item => {
                            const good = goods.find(g => g.id === item.warehouseGoodId);
                            const extra = (item.receivedQuantity || 0) - item.quantity;
                            return (
                              <div key={item.id} className="bg-white px-3 py-1.5 rounded-xl border border-blue-200 shadow-sm flex items-center gap-2">
                                <span className="text-sm font-black text-blue-600">{extra} {item.contentName} زائدة</span>
                                <span className="text-neutral-300">|</span>
                                <span className="text-[10px] font-black text-rose-600">كود: {good?.customerCode}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
