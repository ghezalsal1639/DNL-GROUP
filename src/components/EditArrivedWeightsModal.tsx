import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Save, Edit3, RefreshCcw } from 'lucide-react';
import { PassagerShipment, PassagerShipmentItem } from '../types';

interface EditArrivedWeightsModalProps {
  shipment: PassagerShipment;
  onClose: () => void;
  onSave: (updatedShipment: PassagerShipment) => void;
}

export default function EditArrivedWeightsModal({ shipment, onClose, onSave }: EditArrivedWeightsModalProps) {
  const [localItems, setLocalItems] = useState<PassagerShipmentItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // Clone items
    setLocalItems(shipment.items.map(item => ({...item})));
  }, [shipment]);

  const handleUpdateItemFields = (itemId: string, fields: Partial<PassagerShipmentItem>) => {
    setLocalItems(prev => prev.map(item => item.id === itemId ? { ...item, ...fields } : item));
  };

  const handleSave = () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    onSave({ ...shipment, items: localItems });
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          onClick={onClose}
        />
        
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          <div className="p-6 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-100 flex items-center justify-center text-indigo-600">
                <Edit3 size={20} />
              </div>
              <div>
                <h2 className="text-lg font-black text-neutral-900">تعديل الأوزان والأسعار للفيشة وصلت</h2>
                <p className="text-xs text-neutral-500 font-medium">فيشة رقم {shipment.shipmentNumber || shipment.id.slice(0,5)}</p>
              </div>
            </div>
            
            <button 
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white border border-neutral-200 flex items-center justify-center text-neutral-500 hover:bg-neutral-50 transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          <div className="p-6 overflow-y-auto flex-1 bg-white">
            <div className="space-y-4">
              {localItems.map(item => (
                <div key={item.id} className="p-4 rounded-2xl border border-neutral-100 bg-neutral-50 flex flex-col gap-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-black text-neutral-900">{item.contentName}</span>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-neutral-600">الكمية الواصلة</label>
                      <input
                        type="number"
                        value={item.receivedQuantity ?? item.quantity}
                        onChange={(e) => {
                           const val = e.target.value;
                           handleUpdateItemFields(item.id, { receivedQuantity: val === '' ? 0 : parseInt(val) });
                        }}
                        className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-sm font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                        placeholder="الكمية"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-neutral-600">الوحدة</label>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleUpdateItemFields(item.id, { unit: 'weight' })}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all \${(item.unit || 'weight') === 'weight' ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-white border border-neutral-200 text-neutral-500'}`}
                        >
                          وزن
                        </button>
                        <button
                          onClick={() => handleUpdateItemFields(item.id, { unit: 'piece' })}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all \${(item.unit || 'weight') === 'piece' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-white border border-neutral-200 text-neutral-500'}`}
                        >
                          قطعة
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-neutral-600">الوزن الواصل (كغ)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={(item.unit || 'weight') === 'weight' ? (item.weight || '') : (item.receivedQuantity ?? item.quantity)}
                        onChange={(e) => {
                          if ((item.unit || 'weight') === 'weight') {
                            handleUpdateItemFields(item.id, { weight: parseFloat(e.target.value) || 0 });
                          }
                        }}
                        readOnly={(item.unit || 'weight') !== 'weight'}
                        className={`w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all \${(item.unit || 'weight') !== 'weight' ? 'bg-neutral-100 text-neutral-400 cursor-not-allowed' : 'bg-white'}`}
                        placeholder="الوزن"
                      />
                    </div>
                    
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-neutral-600">سعر الوحدة</label>
                      <input
                        type="number"
                        step="0.01"
                        value={item.pricePerUnit ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          handleUpdateItemFields(item.id, { pricePerUnit: val === '' ? undefined : parseFloat(val) });
                        }}
                        className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-sm font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                        placeholder="السعر"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 border-t border-neutral-100 bg-neutral-50 flex justify-end gap-3">
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl font-bold text-sm text-neutral-600 hover:bg-neutral-200/50 transition-colors disabled:opacity-50"
            >
              إلغاء
            </button>
            <button
              onClick={handleSave}
              disabled={isSubmitting}
              className={`px-6 py-2.5 rounded-xl font-black text-sm text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200 flex items-center gap-2 transition-all active:scale-95 ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isSubmitting ? <RefreshCcw className="animate-spin" size={18} /> : (
                <>
                  <Save size={18} />
                  حفظ التعديلات
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
