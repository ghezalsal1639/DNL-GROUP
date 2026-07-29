import { useState } from 'react';
import { motion } from 'motion/react';
import { X, Save, Calendar, FileText, AlertCircle, ShoppingBag, RefreshCcw } from 'lucide-react';
import { Good, Currency, Amount, Settlement } from '../types';

interface SettlementModalProps {
  good: Good;
  type: 'store' | 'bag';
  onClose: () => void;
  onSave: (settlement: Omit<Settlement, 'id'>) => void;
}

export default function SettlementModal({ good, type, onClose, onSave }: SettlementModalProps) {
  const [note, setNote] = useState('');
  const [amounts, setAmounts] = useState<Amount[]>(() => {
    // Initialize with 0 values for each currency that has a nominal amount
    const nominal = type === 'store' ? (good.paidAmounts || []) : (good.bagFees || []);
    return nominal.map(n => ({ currency: n.currency, value: 0 }));
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAmountChange = (index: number, value: number) => {
    const newAmounts = [...amounts];
    newAmounts[index].value = value;
    setAmounts(newAmounts);
  };

  const handleSave = () => {
    if (isSubmitting) return;
    // Only save non-zero amounts
    const validAmounts = amounts.filter(a => a.value > 0);
    if (validAmounts.length === 0) return;

    setIsSubmitting(true);
    onSave({
      type,
      amounts: validAmounts,
      date: Date.now(),
      note: note.trim()
    });
  };

  return (
    <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-[60]" dir="rtl">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-[2rem] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className={`p-6 flex items-center justify-between text-white ${type === 'store' ? 'bg-rose-600' : 'bg-amber-600'}`}>
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-xl">
              {type === 'store' ? <AlertCircle size={24} /> : <ShoppingBag size={24} />}
            </div>
            <div className="flex flex-col items-center gap-3">
              <span className="text-[10px] font-black text-white/50 uppercase tracking-widest">كود الزبون</span>
              <div className="bg-white px-5 py-1.5 rounded-2xl shadow-xl border-2 border-rose-100 group-hover:scale-105 transition-transform">
                <span className="text-3xl font-black text-rose-600 font-mono tracking-tighter">
                  {good.customerCode}
                </span>
              </div>
              <p className="text-white font-bold text-sm bg-black/20 px-4 py-1 rounded-full backdrop-blur-md">
                {good.storeName}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors">
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-8 space-y-6 overflow-y-auto">
          {/* Info Card */}
          <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-100 flex items-center justify-between">
            <div className="flex items-center gap-2 text-neutral-400">
              <Calendar size={14} />
              <span className="text-xs font-bold">تاريخ التسديد:</span>
            </div>
            <span className="text-sm font-black text-neutral-900">{new Date().toLocaleDateString('ar-DZ')} (تلقائي)</span>
          </div>

          {/* Amounts Grid */}
          <div className="space-y-4">
            <label className="text-xs font-black text-neutral-400 uppercase tracking-widest block">المبالغ المراد تسديدها الآن</label>
            <div className="grid grid-cols-1 gap-3">
              {amounts.map((amount, idx) => {
                // Find remaining for display
                const nominal = type === 'store' ? (good.paidAmounts || []) : (good.bagFees || []);
                const partial = type === 'store' ? (good.partialPaidAmounts || []) : (good.partialBagFeeAmounts || []);
                const n = nominal.find(curr => curr.currency === amount.currency);
                const p = partial.find(curr => curr.currency === amount.currency);
                const remaining = (n?.value || 0) - (p?.value || 0);

                return (
                  <div key={amount.currency} className="bg-neutral-50 p-4 rounded-2xl border border-neutral-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-neutral-900">{amount.currency}</span>
                      <span className="text-[10px] font-bold text-neutral-400">الباقي: {Number(remaining).toFixed(amount.currency === Currency.DA ? 3 : 2)} {amount.currency}</span>
                    </div>
                    <input
                      type="number"
                      value={amount.value === 0 ? '' : amount.value}
                      onChange={e => handleAmountChange(idx, parseFloat(e.target.value) || 0)}
                      className="w-full bg-white border border-neutral-200 rounded-xl px-4 py-3 text-lg font-mono font-bold focus:ring-2 focus:ring-neutral-200 transition-all text-neutral-900"
                      placeholder="0.00"
                      step={amount.currency === Currency.DA ? "0.001" : "0.01"}
                      autoFocus={idx === 0}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Note */}
          <div className="space-y-2">
            <label className="text-xs font-black text-neutral-400 uppercase tracking-widest flex items-center gap-2">
              <FileText size={14} />
              ملاحظات
            </label>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              className="w-full bg-neutral-50 border-neutral-100 rounded-xl px-4 py-3 font-bold text-neutral-900 focus:ring-2 focus:ring-neutral-100 min-h-[100px]"
              placeholder="إضافة تفاصيل إضافية..."
            />
          </div>
        </div>


        {/* Footer */}
        <div className="p-6 bg-neutral-50 border-t border-neutral-100 flex gap-3">
          <button
            onClick={handleSave}
            disabled={isSubmitting}
            className={`flex-1 flex items-center justify-center gap-2 text-white font-black py-4 rounded-2xl transition-all shadow-xl active:scale-95 ${
              isSubmitting ? 'opacity-50 cursor-not-allowed' : (type === 'store' ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-100' : 'bg-amber-600 hover:bg-amber-700 shadow-amber-100')
            }`}
          >
            {isSubmitting ? <RefreshCcw className="animate-spin" size={20} /> : (
              <>
                <Save size={20} />
                حفظ التسديد
              </>
            )}
          </button>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="px-8 py-4 bg-white border border-neutral-200 text-neutral-600 font-bold rounded-2xl hover:bg-neutral-100 transition-all disabled:opacity-50"
          >
            إلغاء
          </button>
        </div>
      </motion.div>
    </div>
  );
}
