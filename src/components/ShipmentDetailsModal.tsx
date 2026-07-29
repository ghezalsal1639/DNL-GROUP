import { motion } from 'motion/react';
import { X, CheckCircle2, Clock, User, FileText } from 'lucide-react';
import { Passager, PassagerShipment, Good, ShipmentStatus } from '../types';
import { getShipmentDiscrepancies } from '../financialUtils';

interface ShipmentDetailsModalProps {
  shipment: PassagerShipment;
  passagers: Passager[];
  goods: Good[];
  onClose: () => void;
  onZoomImage: (url: string) => void;
  hideStatusAndPayments?: boolean;
}

export default function ShipmentDetailsModal({ shipment, passagers, goods, onClose, onZoomImage, hideStatusAndPayments }: ShipmentDetailsModalProps) {
  const isArrived = !hideStatusAndPayments && shipment.status === ShipmentStatus.ARRIVED;
  const items = shipment.items || [];
  const { hasUnresolvedShortage } = getShipmentDiscrepancies(shipment);
  const hasShortage = !hideStatusAndPayments && isArrived && !shipment.isShortageShipment && hasUnresolvedShortage;

  return (
    <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 sm:p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="bg-white w-full max-w-xl rounded-[2rem] shadow-2xl flex flex-col max-h-[85vh] overflow-hidden border border-neutral-100"
      >
        <header className="px-6 py-3.5 bg-neutral-50/50 border-b border-neutral-100 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={`p-2 rounded-xl border ${
              hideStatusAndPayments
                ? 'bg-neutral-50 border-neutral-100 text-neutral-400'
                : !isArrived 
                  ? 'bg-amber-50 border-amber-100 text-amber-600' 
                  : hasShortage 
                    ? 'bg-red-50 border-red-100 text-red-650' 
                    : 'bg-emerald-50 border-emerald-100 text-emerald-600'
            }`}>
              {hideStatusAndPayments ? <FileText size={24} /> : isArrived ? <CheckCircle2 size={24} /> : <Clock size={24} />}
            </div>
            <div>
              <h3 className="text-lg font-black text-neutral-900 leading-tight">تفاصيل الفيشة</h3>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white rounded-xl transition-colors text-neutral-400">
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="bg-indigo-600 p-4 rounded-3xl text-white flex items-center gap-4 shadow-lg shadow-indigo-100/50">
            <div className="w-12 h-12 bg-white/15 rounded-2xl flex items-center justify-center shrink-0">
              <User size={24} />
            </div>
            <div className="min-w-0 flex-1 pr-2 text-right" dir="rtl">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[10px] font-extrabold text-indigo-100/80 block">المسافر:</span>
                {!hideStatusAndPayments && (
                  <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-lg border shadow-sm ${
                    !isArrived 
                      ? 'bg-amber-400/90 text-white border-amber-300' 
                      : hasShortage 
                        ? 'bg-rose-500/90 text-white border-rose-400' 
                        : 'bg-emerald-500/90 text-white border-emerald-400'
                  }`}>
                    {!isArrived ? 'في الطريق' : hasShortage ? 'وصلت ناقصة' : 'وصلت كاملة'}
                  </span>
                )}
              </div>
              <h4 className="text-xl font-black truncate leading-tight mb-1">{passagers.find(p => p.id === shipment.passagerId)?.fullName}</h4>
              <div className="flex items-center gap-1.5 text-[10px] font-black text-indigo-100/90 mt-1" dir="rtl">
                <Clock size={10} className="shrink-0" />
                <div className="flex items-center gap-2" dir="ltr">
                  {(() => {
                    const d = new Date(shipment.createdAt);
                    const day = String(d.getDate()).padStart(2, '0');
                    const month = String(d.getMonth() + 1).padStart(2, '0');
                    const year = d.getFullYear();
                    const hours = String(d.getHours()).padStart(2, '0');
                    const minutes = String(d.getMinutes()).padStart(2, '0');
                    return (
                      <>
                        <span>{day}-{month}-{year}</span>
                        <span className="opacity-40">&nbsp;&nbsp;&nbsp;</span>
                        <span>{hours}:{minutes}</span>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h5 className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">قائمة البضاعة ({items.length})</h5>
            </div>
            
            <div className="grid gap-1.5">
              {items.map((item, idx) => (
                <div 
                  key={item.id}
                  className="bg-neutral-50 p-3 px-4 rounded-xl border border-neutral-100 flex items-center justify-between gap-4 group"
                  dir="rtl"
                >
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <div className="w-6 h-6 flex items-center justify-center bg-neutral-200 text-neutral-500 text-[10px] font-black rounded-lg shrink-0">
                      {idx + 1}
                    </div>
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <div className="flex flex-col min-w-0 text-right">
                        <div className="flex items-center gap-2">
                          <h6 className="text-sm font-black text-neutral-900 truncate">
                            {item.quantity} {item.unit === 'weight' ? '' : 'قطعة'} {item.contentName}
                          </h6>
                          <span className="text-sm font-black text-rose-600 font-mono shrink-0">
                            {goods.find(g => g.id === item.warehouseGoodId)?.customerCode}
                          </span>
                          {item.imageUrl && (
                            <button onClick={() => onZoomImage(item.imageUrl!)} className="w-6 h-6 rounded border border-neutral-100 overflow-hidden shrink-0 hover:scale-110 transition-transform">
                              <img src={item.imageUrl} className="w-full h-full object-cover" />
                            </button>
                          )}
                        </div>
                        <span className="text-[10px] font-bold text-neutral-400">
                          {goods.find(g => g.id === item.warehouseGoodId)?.storeName}
                        </span>
                        
                        {(item.resolutions || []).length > 0 && (
                          <div className="mt-2 space-y-1">
                            {item.resolutions!.map((res, rIdx) => (
                              <div key={rIdx} className={`text-[9px] font-black px-2 py-1 rounded-lg border flex items-center justify-between ${res.type === 'brought' ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-rose-50 border-rose-100 text-rose-700'}`}>
                                <span>{res.type === 'brought' ? 'تم جلب: ' : 'تم تعويض (سيزي): '} {res.quantity}</span>
                                {!hideStatusAndPayments && (
                                  <div className="flex flex-col items-end">
                                    <span>{res.totalAmount > 0 ? `${res.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 3 })} دج` : ''}</span>
                                    {res.paidAmount && res.paidAmount > 0 ? (
                                      <span className="text-[8px] opacity-70">تم دفع: {res.paidAmount.toLocaleString(undefined, { minimumFractionDigits: 3 })} دج</span>
                                    ) : null}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
