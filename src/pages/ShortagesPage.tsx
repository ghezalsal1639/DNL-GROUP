import { 
  AlertCircle, 
  Search, 
  Package, 
  CheckCircle2, 
  X,
  ChevronLeft,
  Truck,
  DollarSign,
  Plus,
  Scale,
  User,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useState } from 'react';
import { Good, Customer, PassagerShipment, Passager, ShortageResolution, PassagerShipmentItem } from '../types';

interface ShortagesPageProps {
  goods: Good[];
  customers: Customer[];
  passagers: Passager[];
  passagerShipments: PassagerShipment[];
  getRemainingQuantity: (goodId: string, contentId: string, originalQuantity: number) => number;
  setView: (view: any) => void;
  onResolveShortage: (shipmentId: string, itemId: string, resolution: ShortageResolution) => void;
}

export default function ShortagesPage({
  goods,
  customers,
  passagers,
  passagerShipments,
  getRemainingQuantity,
  setView,
  onResolveShortage
}: ShortagesPageProps) {
  const [selectedShortage, setSelectedShortage] = useState<{ shipmentId: string, item: PassagerShipmentItem, type: 'brought' | 'saisied' } | null>(null);
  
  // Resolution form states
  const [resQty, setResQty] = useState('');
  const [resValue, setResValue] = useState(''); // weight/qty for brought, or price per piece for saisied
  const [resPrice, setResPrice] = useState(''); // unit price for brought
  const [resPaidAmount, setResPaidAmount] = useState(''); // amount paid to passager
  const [resUnitType, setResUnitType] = useState<'weight' | 'piece'>('weight');
  // Find all arrival shortages from shipments
  const arrivalShortages = passagerShipments.flatMap(shipment => {
    const passager = passagers.find(p => p.id === shipment.passagerId);
    return (shipment.items || [])
      .filter(item => item.isShortageLine && !item.isArrivalConfirmed)
      .map(item => {
        const totalResolved = (item.resolutions || []).reduce((sum, r) => sum + r.quantity, 0);
        const remaining = item.quantity - totalResolved;
        
        const good = goods.find(g => g.id === item.warehouseGoodId);
        return {
          good,
          content: item,
          remaining: remaining,
          passager,
          shipment,
          type: 'arrival' as const
        };
      })
      .filter(item => item.remaining > 0);
  });

  // Only show arrival shortages as warehouse tab is removed
  const allShortages = arrivalShortages;

  const handleResolve = () => {
    if (!selectedShortage) return;
    
    const qty = parseFloat(resQty) || 0;
    const val = parseFloat(resValue) || 0;
    const price = parseFloat(resPrice) || 0;

    if (qty <= 0) return;

    const resolution: ShortageResolution = {
      id: Math.random().toString(36).substr(2, 9),
      type: selectedShortage.type,
      quantity: qty,
      resolvedAt: Date.now(),
      totalAmount: selectedShortage.type === 'saisied' ? qty * val : (price > 0 ? (val * price) : 0),
      paidAmount: parseFloat(resPaidAmount) || 0
    };

    if (selectedShortage.type === 'saisied') {
      resolution.pricePerPiece = val;
    } else {
      resolution.unitType = resUnitType;
      resolution.weightOrQty = val;
      resolution.unitPrice = price;
    }

    onResolveShortage(selectedShortage.shipmentId, selectedShortage.item.id, resolution);
    setSelectedShortage(null);
    setResQty('');
    setResValue('');
    setResPrice('');
    setResPaidAmount('');
  };

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-10" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex items-center gap-4">
          <button 
            onClick={() => setView('accounting')}
            className="w-12 h-12 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-rose-600 hover:border-rose-100 transition-all shadow-sm"
          >
            <ChevronLeft size={24} className="rotate-180" />
          </button>
          <div className="w-14 h-14 bg-rose-600 rounded-2xl flex items-center justify-center shadow-xl shadow-rose-100">
            <AlertCircle size={28} className="text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-neutral-900 tracking-tight">النواقص والمتبقي</h1>
            <p className="text-neutral-400 font-bold text-sm">قائمة بكافة السلع التي لم تصل أو لم يتم توزيعها</p>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {allShortages.length > 0 ? (
            allShortages.map((item, idx) => {
              const customer = customers.find(c => c.id === item.good?.customerCode);
              const isArrival = item.type === 'arrival';
              
              return (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  key={isArrival ? `${item.shipment?.id}-${item.content.id}` : `${item.good?.id}-${item.content.id}`}
                  className="bg-white rounded-[2.5rem] border border-neutral-100 shadow-xl shadow-neutral-100/40 hover:shadow-2xl hover:shadow-rose-100/20 transition-all duration-300 overflow-hidden group flex flex-col h-full"
                >
                  {/* Premium color header accent line */}
                  <div className={`h-1.5 bg-gradient-to-l ${isArrival ? 'from-rose-500 to-rose-400' : 'from-amber-500 to-amber-400'}`} />
                  
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                    {/* Top Row: Thumbnail & Product Info alongside Status Badge */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 border shrink-0 ${
                          isArrival 
                            ? 'bg-rose-50 border-rose-100 text-rose-600 group-hover:bg-rose-100' 
                            : 'bg-amber-50 border-amber-100 text-amber-600 group-hover:bg-amber-100'
                        }`}>
                          {'imageUrl' in item.content && item.content.imageUrl ? (
                            <img 
                              src={item.content.imageUrl} 
                              className="w-full h-full object-cover rounded-2xl" 
                              referrerPolicy="no-referrer" 
                            />
                          ) : (
                            <Package size={22} className="stroke-[1.5]" />
                          )}
                        </div>
                        
                        <div className="flex flex-col min-w-0" dir="rtl">
                          <div className="flex items-baseline gap-1.5 flex-wrap">
                            <span className={`text-2xl font-black font-mono tracking-tight leading-none ${isArrival ? 'text-rose-600' : 'text-amber-600'}`}>
                              {item.remaining}
                            </span>
                            <span className="text-sm font-black text-neutral-800 leading-tight">
                              {'name' in item.content ? item.content.name : ('contentName' in item.content ? item.content.contentName : '')}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-neutral-400 mt-0.5">
                            {isArrival ? 'نقص شحنة' : 'في مخزن تركيا'}
                          </span>
                        </div>
                      </div>
                      
                      <span className={`text-[10px] font-black px-2.5 py-1 rounded-full flex items-center gap-1 shrink-0 border ${
                        isArrival 
                          ? 'text-rose-600 bg-rose-50 border-rose-100' 
                          : 'text-amber-600 bg-amber-50 border-amber-100'
                      }`}>
                        <span className={`w-1 h-1 rounded-full ${isArrival ? 'bg-rose-500 animate-pulse' : 'bg-amber-500'} inline-block`} />
                        {isArrival ? 'معلق' : 'مخزن'}
                      </span>
                    </div>

                    {/* Details Box (No borders/backgrounds, larger fonts, bold red code) */}
                    <div className="space-y-2.5 pt-3 border-t border-neutral-100/60" dir="rtl">
                      {/* Customer Row (Larger, No Frame, Bold Red Code) */}
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-red-600 text-base">
                          {item.good?.customerCode}
                        </span>
                        <span className="font-black text-neutral-800 text-[13px]">
                          {customer?.fullName || 'بدون اسم'}
                        </span>
                      </div>

                      {/* Passenger and Shipment Row */}
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        {/* Passenger (No Frame, Larger) */}
                        <div className="flex items-center gap-1.5 text-neutral-700 text-[13px] font-black">
                          <Truck size={14} className="text-neutral-400 shrink-0 stroke-[2]" />
                          <span>{item.passager?.fullName || 'بدون اسم'}</span>
                        </div>

                        {/* Shipment Badge */}
                        <div className="flex items-center gap-1 bg-indigo-50/70 border border-indigo-100 text-indigo-700 px-2 py-0.5 rounded-lg text-[10px] font-black shadow-xs font-mono">
                          <FileText size={11} className="text-indigo-400 shrink-0" />
                          <span>#{item.shipment?.shipmentNumber || item.shipment?.id?.substring(0, 6)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Quick Resolution Controls */}
                    {isArrival && (
                      <div className="pt-2 flex gap-3">
                        <button 
                          onClick={() => {
                            setSelectedShortage({ shipmentId: item.shipment!.id, item: item.content as PassagerShipmentItem, type: 'brought' });
                            setResQty(item.remaining.toString());
                          }}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3 rounded-2xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-100/50 hover:shadow-xl active:scale-[0.98] transition-all duration-200"
                        >
                          <CheckCircle2 size={15} />
                          <span>تسوية جلب</span>
                        </button>
                        <button 
                          onClick={() => {
                            setSelectedShortage({ shipmentId: item.shipment!.id, item: item.content as PassagerShipmentItem, type: 'saisied' });
                            setResQty(item.remaining.toString());
                          }}
                          className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-black py-3 rounded-2xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-rose-100/50 hover:shadow-xl active:scale-[0.98] transition-all duration-200"
                        >
                          <AlertCircle size={15} />
                          <span>تسوية سيزي</span>
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })
          ) : (
            <div className="col-span-full py-32 text-center bg-white rounded-[3rem] border border-neutral-100 shadow-xl shadow-neutral-100/50">
              <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 size={40} />
              </div>
              <h2 className="text-2xl font-black text-neutral-900 mb-2">المخزن فارغ من النواقص</h2>
              <p className="text-neutral-400 font-bold">تم توزيع كافة السلع والطرود بنجاح</p>
            </div>
          )}
        </div>
      </div>

      {/* Resolution Modal */}
      <AnimatePresence>
        {selectedShortage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedShortage(null)}
              className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
            >
              <div className={`p-6 ${selectedShortage.type === 'brought' ? 'bg-emerald-600' : 'bg-rose-600'} text-white`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                      {selectedShortage.type === 'brought' ? <Truck size={20} /> : <DollarSign size={20} />}
                    </div>
                    <div>
                      <h2 className="text-xl font-black">{selectedShortage.type === 'brought' ? 'إحضار بضاعة ناقصة' : 'تسوية سيزي (تعويض)'}</h2>
                      <p className="text-white/70 text-[10px] font-bold uppercase tracking-wider">{selectedShortage.item.contentName}</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedShortage(null)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="p-8 space-y-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-neutral-400 uppercase mb-1.5 mr-1">الكمية التي تمت معالجتها</label>
                    <div className="relative">
                      <input 
                        type="number"
                        value={resQty}
                        onChange={(e) => setResQty(e.target.value)}
                        placeholder="0"
                        className="w-full bg-neutral-50 border-2 border-neutral-100 rounded-2xl px-5 py-3.5 font-black text-neutral-900 focus:border-rose-500 focus:ring-0 transition-all outline-none"
                      />
                    </div>
                  </div>

                  {selectedShortage.type === 'saisied' ? (
                    <div>
                      <label className="block text-[10px] font-black text-neutral-400 uppercase mb-1.5 mr-1">سعر القطعة (تعويض)</label>
                      <input 
                        type="number"
                        value={resValue}
                        onChange={(e) => setResValue(e.target.value)}
                        placeholder="0.000"
                        className="w-full bg-neutral-50 border-2 border-neutral-100 rounded-2xl px-5 py-3.5 font-black text-neutral-900 focus:border-rose-500 focus:ring-0 transition-all outline-none font-mono"
                      />
                      <p className="mt-2 text-[10px] font-bold text-neutral-400">الإجمالي: <span className="text-rose-600">{((parseFloat(resQty) || 0) * (parseFloat(resValue) || 0)).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج</span></p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-4">
                        <div className="grid grid-cols-2 gap-4">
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
                                onChange={(e) => setResValue(e.target.value)}
                                placeholder="0.00"
                                className="w-full bg-neutral-50 border-2 border-neutral-100 rounded-2xl px-5 py-3.5 font-black text-neutral-900 focus:border-emerald-500 focus:ring-0 transition-all outline-none font-mono"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-neutral-400 uppercase mb-1.5 mr-1">سعر الوحدة</label>
                            <input 
                              type="number"
                              value={resPrice}
                              onChange={(e) => setResPrice(e.target.value)}
                              placeholder="0.000"
                              className="w-full bg-neutral-50 border-2 border-neutral-100 rounded-2xl px-5 py-3.5 font-black text-neutral-900 focus:border-emerald-500 focus:ring-0 transition-all outline-none font-mono"
                            />
                          </div>
                        </div>
                        <p className="text-[10px] font-bold text-neutral-400 mr-1 text-left">الإجمالي: <span className="text-emerald-600 font-black" dir="ltr">{((parseFloat(resValue) || 0) * (parseFloat(resPrice) || 0)).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج</span></p>
                        
                        <div className="pt-2 border-t border-neutral-100">
                          <label className="block text-[10px] font-black text-neutral-400 uppercase mb-1.5 mr-1 text-right">المبلغ المسلم له (دج)</label>
                          <input 
                            type="number"
                            value={resPaidAmount}
                            onChange={(e) => setResPaidAmount(e.target.value)}
                            placeholder="0.000"
                            className="w-full bg-white border-2 border-neutral-100 rounded-2xl px-5 py-3.5 font-black text-neutral-900 focus:border-emerald-500 focus:ring-0 transition-all outline-none font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <button 
                    onClick={handleResolve}
                    className={`w-full py-4 rounded-2xl font-black text-white shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2 ${selectedShortage.type === 'brought' ? 'bg-emerald-600 shadow-emerald-100 hover:bg-emerald-700' : 'bg-rose-600 shadow-rose-100 hover:bg-rose-700'}`}
                  >
                    {selectedShortage.type === 'brought' ? <CheckCircle2 size={20} /> : <DollarSign size={20} />}
                    تأكيد التسوية
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
