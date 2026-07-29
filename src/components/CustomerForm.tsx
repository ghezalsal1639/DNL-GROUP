import React, { useState, useEffect, FormEvent } from 'react';
import { Customer } from '../types';
import { wilayas } from '../data/wilayas';
import { X, RefreshCcw } from 'lucide-react';

interface CustomerFormProps {
  customer?: Customer;
  onSave: (customer: Omit<Customer, 'id' | 'createdAt'>, requestedId?: string) => void;
  onCancel: () => void;
  existingActiveCodes: string[];
}

export default function CustomerForm({ customer, onSave, onCancel, existingActiveCodes }: CustomerFormProps) {
  const [formData, setFormData] = useState(() => {
    const defaults = {
      fullName: customer?.fullName || '',
      phone1: customer?.phone1 || '',
      phone2: customer?.phone2 || '',
      wilaya: customer?.wilaya || wilayas[15], // Default to Alger
      commune: customer?.commune || ''
    };
    const saved = localStorage.getItem(`pending_customer_${customer?.id || 'new'}`);
    if (saved && saved !== 'undefined' && saved !== 'null') {
      try {
        const parsed = JSON.parse(saved);
        return { ...defaults, ...parsed };
      } catch (e) {
        console.error('Error parsing pending customer data', e);
      }
    }
    return defaults;
  });
  const [manualCode, setManualCode] = useState(() => {
    const saved = localStorage.getItem(`pending_customer_manualCode_${customer?.id || 'new'}`);
    if (saved === 'undefined' || saved === 'null') return '';
    return saved || '';
  });
  const [isManualIdEnabled, setIsManualIdEnabled] = useState(() => {
    const saved = localStorage.getItem(`pending_customer_isManualIdEnabled_${customer?.id || 'new'}`);
    if (saved && saved !== 'undefined' && saved !== 'null') {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return false;
      }
    }
    return false;
  });
  const [codeError, setCodeError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    localStorage.setItem(`pending_customer_${customer?.id || 'new'}`, JSON.stringify(formData));
    localStorage.setItem(`pending_customer_manualCode_${customer?.id || 'new'}`, manualCode);
    localStorage.setItem(`pending_customer_isManualIdEnabled_${customer?.id || 'new'}`, JSON.stringify(isManualIdEnabled));
  }, [formData, manualCode, isManualIdEnabled, customer]);

  const clearPersistence = () => {
    localStorage.removeItem(`pending_customer_${customer?.id || 'new'}`);
    localStorage.removeItem(`pending_customer_manualCode_${customer?.id || 'new'}`);
    localStorage.removeItem(`pending_customer_isManualIdEnabled_${customer?.id || 'new'}`);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    
    if (!customer && isManualIdEnabled) {
      const formattedCode = manualCode.padStart(3, '0');
      if (existingActiveCodes.includes(formattedCode)) {
        setCodeError('هذا الكود مستخدم بالفعل لزبون نشط');
        setIsSubmitting(false);
        return;
      }
      clearPersistence();
      onSave(formData, formattedCode);
    } else {
      clearPersistence();
      onSave(formData);
    }
  };

  const handleCancelClick = () => {
    clearPersistence();
    onCancel();
  };

  return (
    <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between p-6 border-b border-neutral-100">
          <h2 className="text-xl font-bold text-neutral-900">
            {customer && !customer.isEmpty ? 'تعديل زبون' : 'إضافة زبون جديد'}
          </h2>
          <button 
            onClick={handleCancelClick}
            className="p-2 hover:bg-neutral-100 rounded-full transition-colors"
          >
            <X size={20} className="text-neutral-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium text-neutral-700">الاسم واللقب <span className="text-red-500">*</span></label>
            <input
              required
              type="text"
              value={formData.fullName}
              onChange={e => setFormData(d => ({ ...d, fullName: e.target.value }))}
              className="w-full px-4 py-2 rounded-lg border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
              placeholder="الاسم واللقب"
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-neutral-700">رقم الهاتف 1 <span className="text-red-500">*</span></label>
            <input
              required
              type="tel"
              value={formData.phone1}
              onChange={e => setFormData(d => ({ ...d, phone1: e.target.value }))}
              className="w-full px-4 py-2 rounded-lg border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
              placeholder="06XXXXXXXX"
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-neutral-700">رقم الهاتف 2 (اختياري)</label>
            <input
              type="tel"
              value={formData.phone2}
              onChange={e => setFormData(d => ({ ...d, phone2: e.target.value }))}
              className="w-full px-4 py-2 rounded-lg border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
              placeholder="06XXXXXXXX"
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-neutral-700">الولاية <span className="text-red-500">*</span></label>
            <select
              required
              value={formData.wilaya}
              onChange={e => setFormData(d => ({ ...d, wilaya: e.target.value }))}
              className="w-full px-4 py-2 rounded-lg border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow bg-white"
            >
              {wilayas.map(w => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-neutral-700">البلدية (اختياري)</label>
            <input
              type="text"
              value={formData.commune}
              onChange={e => setFormData(d => ({ ...d, commune: e.target.value }))}
              className="w-full px-4 py-2 rounded-lg border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
              placeholder="يدوياً"
            />
          </div>

          {/* Manual ID Toggle (only for new customers) */}
          {!customer && (
            <div className="space-y-2 p-3 bg-neutral-50 rounded-xl border border-neutral-100">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-neutral-700 font-bold">تحديد كود خاص يدوياً؟</span>
                <button
                  type="button"
                  onClick={() => setIsManualIdEnabled(!isManualIdEnabled)}
                  className={`w-12 h-6 rounded-full transition-colors relative flex items-center px-1 ${isManualIdEnabled ? 'bg-blue-600' : 'bg-neutral-300'}`}
                >
                  <div className={`w-4 h-4 bg-white rounded-full transition-all transform ${isManualIdEnabled ? '-translate-x-6' : 'translate-x-0'}`} />
                </button>
              </div>
              
              {isManualIdEnabled && (
                <div className="pt-2 animate-in slide-in-from-top-1 duration-200">
                  <input
                    type="number"
                    value={manualCode}
                    onChange={e => {
                      setManualCode(e.target.value);
                      setCodeError('');
                    }}
                    placeholder="مثال: 005"
                    className="w-full px-4 py-2 rounded-lg border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-left font-mono"
                  />
                  {codeError && <p className="text-xs text-red-500 mt-1">{codeError}</p>}
                </div>
              )}
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              disabled={isSubmitting}
              className={`flex-1 bg-blue-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors shadow-sm flex items-center justify-center ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isSubmitting ? <RefreshCcw className="animate-spin" size={20} /> : (customer && !customer.isEmpty ? 'تحديث' : 'إضافة')}
            </button>
            <button
              type="button"
              onClick={handleCancelClick}
              disabled={isSubmitting}
              className="flex-1 bg-neutral-100 text-neutral-700 font-semibold py-2 px-4 rounded-lg hover:bg-neutral-200 transition-colors disabled:opacity-50"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
