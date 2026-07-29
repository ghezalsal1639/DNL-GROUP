import React, { useState, useEffect } from 'react';
import { Good, WarehouseContent } from '../types';
import { X, Plus, Trash2, Box, Save, Camera, Image as ImageIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface WarehouseContentModalProps {
  item: Good;
  onSave: (id: string, contents: WarehouseContent[]) => void;
  onClose: () => void;
}

export default function WarehouseContentModal({ item, onSave, onClose }: WarehouseContentModalProps) {
  const [contents, setContents] = useState<WarehouseContent[]>(() => {
    const saved = localStorage.getItem(`pending_warehouse_content_${item.id}`);
    if (saved && saved !== 'undefined' && saved !== 'null') {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return item.contents || [];
      }
    }
    return item.contents || [];
  });

  useEffect(() => {
    localStorage.setItem(`pending_warehouse_content_${item.id}`, JSON.stringify(contents));
  }, [contents, item.id]);

  const clearPersistence = () => {
    localStorage.removeItem(`pending_warehouse_content_${item.id}`);
  };

  const handleAddRow = () => {
    setContents([...contents, { id: `content_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`, name: '', quantity: 0, imageUrl: undefined }]);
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
      img.onerror = () => resolve(base64Str);
    });
  };

  const handleImageUpload = (id: string, file: File) => {
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      const compressed = await compressImage(base64);
      handleUpdateRow(id, 'imageUrl', compressed);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveRow = (id: string) => {
    setContents(contents.filter(c => c.id !== id));
  };

  const handleUpdateRow = (id: string, field: keyof WarehouseContent, value: any) => {
    setContents(contents.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const handleSaveClick = () => {
    clearPersistence();
    onSave(item.id, contents);
  };

  const handleCloseClick = () => {
    clearPersistence();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" dir="rtl">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl border border-neutral-100"
      >
        <header className="px-6 py-5 bg-neutral-50 border-b border-neutral-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center">
              <Box size={20} />
            </div>
            <div>
              <h2 className="text-lg font-black text-neutral-900">تفاصيل محتويات الطرود</h2>
              <p className="text-[10px] font-bold text-neutral-400">تحتوي {item.packageCount} {item.packageType === 'KOLI' ? 'كولي' : 'طرود'} من {item.storeName}</p>
            </div>
          </div>
          <button onClick={handleCloseClick} className="p-2 hover:bg-white rounded-xl transition-colors text-neutral-400">
            <X size={20} />
          </button>
        </header>

        <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto bg-neutral-50/30">
          {contents.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-neutral-100 rounded-3xl bg-white">
              <div className="w-16 h-16 bg-neutral-50 rounded-full flex items-center justify-center mx-auto mb-4 text-neutral-200">
                <Box size={32} />
              </div>
              <p className="text-neutral-400 font-bold text-sm">لا توجد محتويات مسجلة لهذه الطرود</p>
              <button 
                onClick={handleAddRow}
                className="mt-6 bg-neutral-900 text-white px-8 py-3 rounded-2xl text-xs font-black shadow-lg shadow-neutral-100 transition-all hover:scale-105 active:scale-95"
              >
                + إضافة أول صنف
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              <AnimatePresence mode="popLayout">
                {contents.map((row) => (
                  <motion.div 
                    key={row.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="group flex items-center gap-3 bg-white p-2 pr-4 rounded-2xl border border-neutral-100 shadow-sm transition-all hover:shadow-md hover:border-amber-200"
                  >
                    {/* Image Preview / Upload */}
                    <div className="shrink-0">
                      {row.imageUrl ? (
                        <div className="relative group/img w-14 h-14">
                          <img 
                            src={row.imageUrl} 
                            alt={row.name} 
                            className="w-full h-full rounded-xl object-cover border border-neutral-100"
                          />
                          <button 
                            onClick={() => handleUpdateRow(row.id, 'imageUrl', undefined)}
                            className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white p-1 rounded-full shadow-lg opacity-0 group-hover/img:opacity-100 transition-opacity"
                          >
                            <X size={10} />
                          </button>
                        </div>
                      ) : (
                        <label className="w-14 h-14 rounded-xl border-2 border-dashed border-neutral-100 flex flex-col items-center justify-center text-neutral-300 hover:bg-neutral-50 hover:border-amber-400 hover:text-amber-600 transition-all cursor-pointer">
                          <Camera size={16} />
                          <span className="text-[7px] font-black mt-1">إضافة صورة</span>
                          <input 
                            type="file" 
                            accept="image/*" 
                            capture="environment"
                            className="hidden" 
                            onChange={(e) => {
                              if (e.target.files?.[0]) {
                                handleImageUpload(row.id, e.target.files[0]);
                              }
                            }}
                          />
                        </label>
                      )}
                    </div>

                    <div className="flex-1 grid grid-cols-12 gap-3">
                      <div className="col-span-8 flex flex-col justify-center">
                        <span className="text-[8px] font-bold text-neutral-400 mb-0.5 px-1 uppercase tracking-widest">نوع السلعة / اسم الصنف</span>
                        <input 
                          type="text"
                          value={row.name ?? ''}
                          autoFocus={row.name === ''}
                          onChange={e => handleUpdateRow(row.id, 'name', e.target.value)}
                          className="w-full bg-neutral-50 border-transparent rounded-xl px-3 py-2 text-xs font-black text-neutral-900 focus:bg-white focus:ring-2 focus:ring-amber-100 placeholder:text-neutral-300 transition-all"
                          placeholder="مثلاً: تريكو، سروال، عطر..."
                        />
                      </div>
                      <div className="col-span-4 flex flex-col justify-center">
                        <span className="text-[8px] font-bold text-neutral-400 mb-0.5 px-1 uppercase tracking-widest text-center">الكمية</span>
                        <div className="relative">
                          <input 
                            type="number"
                            value={row.quantity ?? ''}
                            onChange={e => handleUpdateRow(row.id, 'quantity', e.target.value === '' ? 0 : parseInt(e.target.value))}
                            className="w-full bg-neutral-50 border-transparent rounded-xl px-3 py-2 text-sm font-black text-neutral-900 focus:bg-white focus:ring-2 focus:ring-amber-100 text-center transition-all"
                            placeholder="0"
                          />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[8px] font-bold text-neutral-300">#</span>
                        </div>
                      </div>
                    </div>

                    <button 
                      onClick={() => handleRemoveRow(row.id)}
                      className="p-3 text-neutral-200 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                    >
                      <Trash2 size={16} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
              
              <button 
                onClick={handleAddRow}
                className="w-full py-4 mt-2 bg-white border-2 border-dashed border-neutral-100 rounded-2xl text-neutral-400 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-600 transition-all font-black text-xs flex items-center justify-center gap-2 group"
              >
                <div className="w-6 h-6 rounded-full bg-neutral-50 flex items-center justify-center group-hover:bg-amber-100 transition-colors">
                  <Plus size={14} />
                </div>
                إضافة صنف جديد للطرد
              </button>
            </div>
          )}
        </div>

        <footer className="p-6 bg-neutral-50 border-t border-neutral-100 flex gap-3">
          <button
            onClick={handleSaveClick}
            className="flex-1 bg-amber-600 text-white font-black py-3.5 rounded-2xl hover:bg-amber-700 transition-all flex items-center justify-center gap-2 text-sm shadow-lg shadow-amber-100"
          >
            <Save size={18} />
            حفظ المحتويات
          </button>
          <button
            onClick={handleCloseClick}
            className="px-6 py-3.5 bg-white text-neutral-500 font-bold border border-neutral-200 rounded-2xl hover:bg-neutral-100 transition-colors text-sm"
          >
            إلغاء
          </button>
        </footer>
      </motion.div>
    </div>
  );
}
