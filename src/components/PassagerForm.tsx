import React, { useState, useEffect, FormEvent } from 'react';
import { Passager } from '../types';
import { X, User, Phone, Save, AlertCircle, RefreshCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PassagerFormProps {
  passager?: Passager;
  existingPassagers: Passager[];
  onSave: (data: Omit<Passager, 'id' | 'createdAt'>) => void;
  onCancel: () => void;
}

export default function PassagerForm({ passager, existingPassagers, onSave, onCancel }: PassagerFormProps) {
  const [fullName, setFullName] = useState(() => {
    const saved = localStorage.getItem(`pending_passager_fullName_${passager?.id || 'new'}`);
    if (saved === 'undefined' || saved === 'null') return passager?.fullName || '';
    return saved !== null ? saved : (passager?.fullName || '');
  });
  const [phone, setPhone] = useState(() => {
    const saved = localStorage.getItem(`pending_passager_phone_${passager?.id || 'new'}`);
    if (saved === 'undefined' || saved === 'null') return passager?.phone || '';
    return saved !== null ? saved : (passager?.phone || '');
  });
  const [formError, setFormError] = useState('');
  const [nameError, setNameError] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const idKey = passager?.id || 'new';
    localStorage.setItem(`pending_passager_fullName_${idKey}`, fullName);
    localStorage.setItem(`pending_passager_phone_${idKey}`, phone);

    // Check for duplicate name
    if (fullName.trim()) {
      const isDuplicate = existingPassagers.some(p => 
        String(p.fullName || '').toLowerCase() === fullName.trim().toLowerCase() && 
        p.id !== passager?.id
      );
      if (isDuplicate) {
        setNameError('موجود مسبقا');
      } else {
        setNameError('');
      }
    } else {
      setNameError('');
    }
  }, [fullName, phone, passager, existingPassagers]);

  const clearPersistence = () => {
    const idKey = passager?.id || 'new';
    localStorage.removeItem(`pending_passager_fullName_${idKey}`);
    localStorage.removeItem(`pending_passager_phone_${idKey}`);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!fullName.trim() || !phone.trim()) {
      setFormError('الرجاء إكمال جميع الحقول');
      return;
    }

    if (nameError) {
      setFormError('هذا الإسم مسجل بالفعل');
      return;
    }

    if (passager) {
      setShowConfirm(true);
    } else {
      setIsSubmitting(true);
      clearPersistence();
      onSave({ fullName, phone });
    }
  };

  const handleConfirmSave = () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    clearPersistence();
    onSave({ fullName, phone });
    setShowConfirm(false);
  };

  const handleCancelClick = () => {
    clearPersistence();
    onCancel();
  };

  return (
    <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm z-[150] flex items-center justify-center p-4" dir="rtl">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white w-full max-w-md rounded-[2.5rem] overflow-hidden shadow-2xl border border-neutral-100"
      >
        <header className="bg-neutral-50 px-8 py-6 border-b border-neutral-100 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
              <User size={24} />
            </div>
            <div>
              <h1 className="text-xl font-black text-neutral-900">{passager ? 'تعديل بيانات باساجي' : 'إضافة باساجي جديد'}</h1>
              <p className="text-xs font-bold text-neutral-400">أدخل معلومات الهوية والاتصال</p>
            </div>
          </div>
          <button onClick={handleCancelClick} className="p-2 hover:bg-white rounded-xl transition-colors text-neutral-400">
            <X size={24} />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mr-1">الإسم واللقب</label>
            <div className="relative">
              <User size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-300" />
              <input
                type="text"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                className={`w-full pr-12 pl-4 py-4 bg-neutral-50 border-2 rounded-2xl focus:bg-white focus:outline-none transition-all text-sm font-bold ${
                  nameError ? 'border-red-500 focus:border-red-500' : 'border-transparent focus:border-blue-500'
                }`}
                placeholder="الإسم الكامل..."
              />
            </div>
            <AnimatePresence>
              {nameError && (
                <motion.p 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="text-red-500 text-[10px] font-black mr-2 bg-red-50 py-1 px-3 rounded-lg inline-block mt-1"
                >
                  {nameError}
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mr-1">رقم الهاتف</label>
            <div className="relative">
              <Phone size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-300" />
              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="w-full pr-12 pl-4 py-4 bg-neutral-50 border-2 border-transparent rounded-2xl focus:border-blue-500 focus:bg-white focus:outline-none transition-all text-sm font-bold font-mono"
                placeholder="0XXXXXXXXX"
              />
            </div>
          </div>

          <div className="pt-4 flex flex-col gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full bg-blue-600 text-white font-black py-4 px-6 rounded-2xl hover:bg-blue-700 transition-all shadow-xl shadow-blue-100 active:scale-95 text-sm flex items-center justify-center gap-2 ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isSubmitting ? (
                <RefreshCcw className="animate-spin" size={18} />
              ) : (
                <>
                  <Save size={18} />
                  {passager ? 'تأكيد التعديلات' : 'حفظ البيانات'}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleCancelClick}
              disabled={isSubmitting}
              className="w-full py-4 bg-white text-neutral-400 border-2 border-neutral-100 font-black rounded-2xl hover:bg-neutral-50 transition-all active:scale-95 text-sm disabled:opacity-50"
            >
              إلغاء
            </button>
          </div>

          <AnimatePresence>
            {formError && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="p-3 bg-red-600 text-white rounded-xl text-[10px] font-black flex items-center justify-center gap-2"
              >
                <AlertCircle size={14} />
                {formError}
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        <AnimatePresence>
          {showConfirm && (
            <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex items-center justify-center p-8 z-[60]">
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center space-y-6"
              >
                <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto">
                  <AlertCircle size={32} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-black text-neutral-900">تأكيد التعديل</h3>
                  <p className="text-neutral-500 font-medium text-sm">هل أنت متأكد من حفظ التغييرات على بيانات الباساجي؟</p>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={handleConfirmSave}
                    disabled={isSubmitting}
                    className={`w-full bg-blue-600 text-white font-black py-3 rounded-xl hover:bg-blue-700 transition-all ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    {isSubmitting ? <RefreshCcw className="animate-spin mx-auto" size={18} /> : 'تأكيد الحفظ'}
                  </button>
                  <button
                    onClick={() => setShowConfirm(false)}
                    disabled={isSubmitting}
                    className="w-full bg-neutral-100 text-neutral-500 font-black py-3 rounded-xl hover:bg-neutral-200 transition-all disabled:opacity-50"
                  >
                    رجوع
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
