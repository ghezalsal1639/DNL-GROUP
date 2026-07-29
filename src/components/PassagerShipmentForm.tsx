import React, { useState, useEffect } from 'react';
import { Passager, Good, PassagerShipment, PassagerShipmentItem, WarehouseContent, ShipmentStatus } from '../types';
import { X, Search, Plus, Trash2, User, Package, Calculator, Check, AlertCircle, FileText, Camera, RefreshCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PassagerShipmentFormProps {
  passagers: Passager[];
  warehouseItems: Good[];
  onSave: (data: Omit<PassagerShipment, 'id' | 'createdAt'>) => void;
  onCancel: () => void;
  shipment?: PassagerShipment;
  getRemainingQuantity: (goodId: string, contentId: string, originalQuantity: number) => number;
}

export default function PassagerShipmentForm({ 
  passagers, 
  warehouseItems, 
  onSave, 
  onCancel, 
  shipment,
  getRemainingQuantity
}: PassagerShipmentFormProps) {
  const [selectedPassagerId, setSelectedPassagerId] = useState(() => {
    return localStorage.getItem('temp_shipment_passagerId') || '';
  });
  const [items, setItems] = useState<Omit<PassagerShipmentItem, 'id'>[]>(() => {
    const saved = localStorage.getItem('temp_shipment_items');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    if (shipment) {
      setSelectedPassagerId(shipment.passagerId);
      setItems(shipment.items.map(({ id, ...rest }) => rest));
    } else {
      setSelectedPassagerId(localStorage.getItem('temp_shipment_passagerId') || '');
      const savedItems = localStorage.getItem('temp_shipment_items');
      setItems(savedItems ? JSON.parse(savedItems) : []);
    }
  }, [shipment]);

  useEffect(() => {
    if (!shipment) {
      localStorage.setItem('temp_shipment_passagerId', selectedPassagerId);
      localStorage.setItem('temp_shipment_items', JSON.stringify(items));
    }
  }, [selectedPassagerId, items, shipment]);

  const [searchQuery, setSearchQuery] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clearTempData = () => {
    localStorage.removeItem('temp_shipment_passagerId');
    localStorage.removeItem('temp_shipment_items');
  };

  const compressImage = (base64Str: string): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.6));
      };
    });
  };

  const handleImageCapture = async (goodId: string, contentId: string, file: File) => {
    const reader = new FileReader();
    reader.onloadend = async () => {
      const compressed = await compressImage(reader.result as string);
      setItems(prev => {
        const idx = prev.findIndex(i => i.warehouseGoodId === goodId && i.contentId === contentId);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx].imageUrl = compressed;
          return updated;
        }
        return prev;
      });
    };
    reader.readAsDataURL(file);
  };

  // Available items are those in warehouse that have remaining quantity > 0
  const availableItems = warehouseItems.flatMap(good => 
    (good.contents || []).map(content => {
      const remaining = getRemainingQuantity(good.id, content.id, content.quantity);
      return {
        goodId: good.id,
        contentId: content.id,
        contentName: content.name,
        imageUrl: content.imageUrl,
        storeName: good.storeName,
        customerCode: good.customerCode,
        totalQuantity: content.quantity,
        remainingQuantity: remaining,
        createdAt: good.createdAt
      };
    })
  ).filter(item => 
    item.remainingQuantity > 0 || items.some(i => i.warehouseGoodId === item.goodId && i.contentId === item.contentId)
  ).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

  const filteredAvailable = availableItems.filter(item => 
    (item.contentName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.storeName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.customerCode || '').includes(searchQuery)
  );

  const handleUpdateQuantityByIds = (goodId: string, contentId: string, qty: number) => {
    const avail = availableItems.find(a => a.goodId === goodId && a.contentId === contentId);
    if (!avail) return;

    const max = avail.remainingQuantity;
    const newQty = Math.max(0, qty);

    setItems(prev => {
      const existingIdx = prev.findIndex(i => i.warehouseGoodId === goodId && i.contentId === contentId);
      if (existingIdx >= 0) {
        if (newQty === 0) {
          return prev.filter((_, i) => i !== existingIdx);
        }
        const updated = [...prev];
        updated[existingIdx].quantity = newQty;
        return updated;
      } else if (newQty > 0) {
        return [...prev, {
          warehouseGoodId: goodId,
          contentId: contentId,
          contentName: avail.contentName,
          quantity: newQty
        }];
      }
      return prev;
    });
  };

  const handleApplyCorrection = (goodId: string, contentId: string, receivedQty: number) => {
    setItems(prev => {
      const idx = prev.findIndex(i => i.warehouseGoodId === goodId && i.contentId === contentId);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx].quantity = receivedQty;
        // Also mark it as corrected if we want, but just changing quantity is enough for the logic
        return updated;
      }
      return prev;
    });
  };

  const getItemQuantity = (goodId: string, contentId: string) => {
    return items.find(i => i.warehouseGoodId === goodId && i.contentId === contentId)?.quantity || 0;
  };

  const getItemImage = (goodId: string, contentId: string) => {
    return items.find(i => i.warehouseGoodId === goodId && i.contentId === contentId)?.imageUrl;
  };

  const handleSaveAttempt = () => {
    if (!selectedPassagerId) {
      alert('الرجاء اختيار مسافر');
      return;
    }
    if (items.length === 0) {
      alert('الرجاء إضافة صنف واحد على الأقل');
      return;
    }
    
    setShowConfirm(true);
  };

  const handleConfirmSave = () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    clearTempData();
    onSave({
      passagerId: selectedPassagerId,
      status: shipment?.status || ShipmentStatus.IN_TRANSIT, // Preserve status if editing
      items: items.map(item => {
        const existing = (shipment?.items || []).find(i => i.warehouseGoodId === item.warehouseGoodId && i.contentId === item.contentId);
        return { 
          ...item, 
          id: existing?.id || Math.random().toString(36).substring(7) 
        };
      })
    });
  };

  return (
    <div className="min-h-screen bg-neutral-50 pb-20" dir="rtl">
      <header className="bg-white border-b border-neutral-100 sticky top-0 z-40 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between h-20">
          <div className="flex items-center gap-4">
            <button onClick={() => { clearTempData(); onCancel(); }} className="p-2 hover:bg-neutral-100 rounded-xl transition-colors text-neutral-400">
              <X size={24} />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-indigo-100">
                <FileText size={20} />
              </div>
              <h2 className="text-xl font-black text-neutral-900">{shipment ? 'تعديل فيشة باساجيا' : 'فيشة باساجيا جديدة'}</h2>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-4 py-2 bg-indigo-50 rounded-xl">
              <Package size={18} className="text-indigo-600" />
              <span className="text-sm font-black text-indigo-600">{items.length} أصناف</span>
            </div>
            <button
              onClick={handleSaveAttempt}
              className="bg-indigo-600 text-white font-black px-8 py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100 flex items-center gap-2 active:scale-95"
            >
              <Check size={20} />
              مراجعة وحفظ
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {/* Passager Selection */}
        <section className="bg-orange-50 p-6 rounded-[1.5rem] border-2 border-orange-100 shadow-lg max-w-xl mx-auto space-y-4">
          <label className="flex items-center gap-2 text-base font-black text-neutral-900">
            <User size={20} className="text-orange-600" />
            اختيار المسافر المستلم
          </label>
          <select 
            value={selectedPassagerId}
            onChange={e => setSelectedPassagerId(e.target.value)}
            className="w-full bg-white border-2 border-orange-200 rounded-2xl px-6 py-4 text-base font-bold text-neutral-900 focus:border-orange-500 transition-all outline-none appearance-none cursor-pointer shadow-sm"
          >
            <option value="">-- اختر مسافراً من القائمة --</option>
            {passagers.map(p => (
              <option key={p.id} value={p.id}>{p.fullName} ({p.phone})</option>
            ))}
          </select>
        </section>

        {/* Warehouse Inventory Items */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative w-full sm:w-96">
              <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
              <input 
                type="text"
                placeholder="بحث بالكود، الصنف، أو المسكن..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pr-12 pl-4 py-4 bg-white border border-neutral-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all text-sm font-bold outline-none shadow-sm"
              />
            </div>
            {filteredAvailable.length > 0 && (
              <div className="text-xs font-black text-neutral-400 bg-neutral-100/50 px-3 py-1.5 rounded-full">
                متوفر {filteredAvailable.length} أصناف
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAvailable.map((item) => {
              const selectedQty = getItemQuantity(item.goodId, item.contentId);
              const capturedImg = getItemImage(item.goodId, item.contentId);
              const max = item.remainingQuantity;
              const isOver = selectedQty > max;

              return (
                <div 
                  key={`${item.goodId}-${item.contentId}`}
                  className={`bg-white p-2.5 rounded-[1.25rem] border transition-all flex items-center justify-between gap-3 ${
                    selectedQty > 0 
                      ? 'border-indigo-600 ring-4 ring-indigo-50 shadow-md' 
                      : 'border-neutral-100 shadow-sm hover:shadow-md'
                  }`}
                >
                  {/* Right side (RTL first child): Customer details, item info, and photo */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1 justify-start">
                    {/* Image / Camera Upload */}
                    {capturedImg ? (
                      <div className="relative group/img shrink-0">
                        <img src={capturedImg} alt={item.contentName} className="w-12 h-12 rounded-xl object-cover border border-indigo-200" />
                        <label className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-xl opacity-0 group-hover/img:opacity-100 transition-opacity cursor-pointer">
                          <Camera size={16} className="text-white" />
                          <input 
                            type="file" 
                            accept="image/*" 
                            capture="environment" 
                            className="hidden" 
                            onChange={e => e.target.files?.[0] && handleImageCapture(item.goodId, item.contentId, e.target.files[0])}
                          />
                        </label>
                      </div>
                    ) : (
                      <label className={`w-12 h-12 rounded-xl border-2 border-dashed flex flex-col items-center justify-center transition-all cursor-pointer shrink-0 ${selectedQty > 0 ? 'bg-indigo-50 border-indigo-200 text-indigo-400 hover:border-indigo-400 hover:text-indigo-600' : 'bg-neutral-50 border-neutral-100 text-neutral-300'}`}>
                        <Camera size={16} />
                        <span className="text-[8px] font-black mt-0.5">صورة</span>
                        <input 
                          type="file" 
                          accept="image/*" 
                          capture="environment" 
                          className="hidden" 
                          onChange={e => e.target.files?.[0] && handleImageCapture(item.goodId, item.contentId, e.target.files[0])}
                        />
                      </label>
                    )}

                    {/* Customer Code & Name & Quantity */}
                    <div className="min-w-0 flex flex-col gap-0.5 text-right flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap justify-start">
                        <span className="bg-rose-50 text-rose-600 text-[10px] font-black px-1.5 py-0.5 rounded border border-rose-100 shrink-0">
                          كود: {item.customerCode}
                        </span>
                        <span className="text-xs font-black text-neutral-800 truncate">
                          {item.contentName}
                        </span>
                        {(() => {
                          const existingItem = items.find(si => si.warehouseGoodId === item.goodId && si.contentId === item.contentId);
                          if (existingItem && existingItem.receivedQuantity !== undefined && existingItem.receivedQuantity > existingItem.quantity) {
                            return (
                              <div className="flex flex-col gap-1 mt-0.5">
                                <span className="bg-blue-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded-lg animate-pulse w-fit">
                                  واصل زيادة: {existingItem.receivedQuantity}
                                </span>
                                <button
                                  onClick={() => handleApplyCorrection(item.goodId, item.contentId, existingItem.receivedQuantity!)}
                                  className="text-[8px] font-black text-blue-600 underline hover:text-blue-800 transition-colors"
                                >
                                  تصحيح حسب الواصل؟
                                </button>
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-neutral-400 font-bold leading-none justify-start">
                        <span>في المخزن:</span>
                        <span className={`font-black ${isOver ? 'text-red-600 text-xs' : 'text-indigo-600 text-xs'}`}>
                          {max - selectedQty}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Left side (RTL second child): Input field & controls */}
                  <div className="flex flex-col gap-1 items-center shrink-0">
                    <div className="flex items-center bg-neutral-50 rounded-xl border border-neutral-100 p-0.5 h-10 w-28">
                      <button 
                        onClick={() => handleUpdateQuantityByIds(item.goodId, item.contentId, selectedQty - 1)}
                        className="w-8 h-8 flex items-center justify-center text-neutral-400 hover:text-red-500 hover:bg-white rounded-lg transition-all font-black text-base"
                      >
                        -
                      </button>
                      <input 
                        type="number"
                        value={selectedQty ?? ''}
                        placeholder="0"
                        onChange={e => handleUpdateQuantityByIds(item.goodId, item.contentId, parseInt(e.target.value) || 0)}
                        className="w-full text-center text-sm font-black text-neutral-900 bg-transparent border-none focus:ring-0 p-0"
                      />
                      <button 
                        onClick={() => handleUpdateQuantityByIds(item.goodId, item.contentId, selectedQty + 1)}
                        className="w-8 h-8 flex items-center justify-center text-neutral-400 hover:text-indigo-600 hover:bg-white rounded-lg transition-all font-black text-base"
                      >
                        +
                      </button>
                    </div>
                    {isOver && (
                      <div className="flex items-center gap-1 text-[9px] font-black text-red-500 animate-pulse leading-none">
                        <AlertCircle size={12} />
                        <span>تجاوزت الحد!</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          
          {filteredAvailable.length === 0 && (
            <div className="py-20 text-center bg-white rounded-[2.5rem] border border-neutral-100 shadow-sm">
              <Package size={48} className="mx-auto text-neutral-100 mb-4" />
              <p className="text-neutral-400 font-bold text-lg">لا توجد بضاعة تطابق البحث في المخزن</p>
            </div>
          )}
        </section>
      </main>

      {/* Distribution Review & Confirmation Modal */}
      <AnimatePresence>
        {showConfirm && (
          <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="bg-white w-full max-w-xl rounded-[2rem] shadow-2xl flex flex-col max-h-[85vh] overflow-hidden border border-neutral-100"
            >
              <header className="px-8 py-5 bg-neutral-50/50 border-b border-neutral-100 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-neutral-900">مراجعة التوزيع النهائي</h3>
                </div>
                <button onClick={() => setShowConfirm(false)} className="p-2 hover:bg-white rounded-xl transition-colors text-neutral-400">
                  <X size={20} />
                </button>
              </header>

              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {/* Recipient Card - Slimmer */}
                <div className="bg-indigo-600 p-4 rounded-2xl text-white flex items-center gap-4 shadow-lg shadow-indigo-100">
                  <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center shrink-0">
                    <User size={20} />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-indigo-100 block">المستلم:</span>
                    <h4 className="text-base font-black truncate">{passagers.find(p => p.id === selectedPassagerId)?.fullName}</h4>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <h5 className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">قائمة البضاعة ({items.length})</h5>
                  </div>
                  
                  <div className="grid gap-1.5">
                    {items.map((item, idx) => (
                      <div 
                        key={`${item.warehouseGoodId}-${item.contentId}-${idx}`}
                        className="bg-neutral-50 p-3 px-4 rounded-xl border border-neutral-100 flex items-center gap-4 group"
                      >
                        <div className="w-6 h-6 flex items-center justify-center bg-neutral-200 text-neutral-500 text-[10px] font-black rounded-lg shrink-0">
                          {idx + 1}
                        </div>
                        {item.imageUrl && (
                          <img src={item.imageUrl} alt={item.contentName} className="w-10 h-10 rounded-lg object-cover border border-indigo-200 shrink-0" />
                        )}
                        <div className="flex items-center gap-6 min-w-0 flex-1">
                          <span className="text-red-600 text-base font-black shrink-0">
                            {warehouseItems.find(g => g.id === item.warehouseGoodId)?.customerCode}
                          </span>
                          <h6 className="text-sm font-black text-neutral-900 truncate flex items-center gap-2">
                            {item.quantity} {item.contentName}
                            {item.receivedQuantity !== undefined && item.receivedQuantity === item.quantity && (
                              <span className="bg-blue-50 text-blue-600 text-[8px] font-black px-1.5 py-0.5 rounded border border-blue-100">
                                تم التصحيح
                              </span>
                            )}
                          </h6>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <footer className="p-6 bg-neutral-50/50 border-t border-neutral-100 flex gap-3">
                <button 
                  onClick={handleConfirmSave}
                  disabled={isSubmitting}
                  className={`flex-1 bg-emerald-600 text-white font-black py-4 rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 flex items-center justify-center gap-2 text-base active:scale-95 ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {isSubmitting ? (
                    <RefreshCcw className="animate-spin" size={20} />
                  ) : (
                    <>
                      <Check size={20} />
                      تأكيد وحفظ
                    </>
                  )}
                </button>
                <button 
                  onClick={() => setShowConfirm(false)}
                  disabled={isSubmitting}
                  className="px-6 py-4 bg-white text-neutral-500 font-bold border border-neutral-200 rounded-xl hover:bg-neutral-50 transition-all text-base disabled:opacity-50"
                >
                  رجوع
                </button>
              </footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
