import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ArrowRight, ArrowLeft, Send, Calculator, Truck, AlertTriangle, Package, X } from 'lucide-react';
import { Customer, Dispatch, DispatchItem } from '../types';

interface CreateDispatchPageProps {
  customerCode: string;
  customers: Customer[];
  arrivedContents: any[];
  onClose: () => void;
  onSave: (dispatch: Omit<Dispatch, 'id' | 'createdAt'>) => void;
}

export default function CreateDispatchPage({ customerCode, customers, arrivedContents, onClose, onSave }: CreateDispatchPageProps) {
  const customer = customers.find(c => c.id === customerCode);
  
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  
  // Groups of confirmed items mapped to their pricing logic
  const [confirmedGroups, setConfirmedGroups] = useState<Array<{
    id: string;
    items: DispatchItem[];
    type: 'weight' | 'piece';
    val1: string; // weight or piece count
    val2: string; // price per unit
  }>>([]);
  
  const [cartonFee, setCartonFee] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Calculate total
  const calculateTotal = () => {
    let subtotal = 0;
    confirmedGroups.forEach(group => {
      const v1 = parseFloat(group.val1) || 0;
      const v2 = parseFloat(group.val2) || 0;
      subtotal += (v1 * v2);
    });
    return subtotal + (parseFloat(cartonFee) || 0);
  };

  const totalAmount = calculateTotal();

  // Calculate actually available quantities locally (prop available - what's already in groups)
  const getRemainingQty = (contentName: string) => {
    const originalAvailable = arrivedContents.find(c => c.contentName === contentName)?.availableQty || 0;
    const confirmedInGroups = confirmedGroups.reduce((sum, group) => {
      const item = group.items.find(it => it.contentName === contentName);
      return sum + (item?.quantity || 0);
    }, 0);
    return Math.max(0, originalAvailable - confirmedInGroups);
  };

  const handleQuantityChange = (contentName: string, value: number) => {
    const max = getRemainingQty(contentName);
    const safeValue = Math.max(0, Math.min(value, max));
    setQuantities(prev => ({
      ...prev,
      [contentName]: safeValue
    }));
    setErrorMsg(null);
  };

  const confirmAndAddGroup = () => {
    const itemsToAdd: DispatchItem[] = arrivedContents.map(c => ({
      warehouseGoodId: c.goodId,
      contentId: c.contentId,
      contentName: c.contentName,
      quantity: quantities[c.contentName] || 0
    })).filter(i => i.quantity > 0);

    if (itemsToAdd.length === 0) {
      setErrorMsg("يرجى إدخال كمية لمنتج واحد على الأقل قبل التأكيد.");
      return;
    }

    setConfirmedGroups(prev => [
      ...prev,
      { 
        id: Date.now().toString(), 
        items: itemsToAdd, 
        type: 'weight', 
        val1: '', 
        val2: '' 
      }
    ]);

    // Reset quantities in the top selection
    setQuantities({});
    setErrorMsg(null);
  };

  const removeGroup = (id: string) => {
    setConfirmedGroups(prev => prev.filter(g => g.id !== id));
  };

  const removeItemFromGroup = (groupId: string, contentName: string) => {
    setConfirmedGroups(prev => prev.map(g => {
      if (g.id === groupId) {
        const nextItems = g.items.filter(it => it.contentName !== contentName);
        return { ...g, items: nextItems };
      }
      return g;
    }).filter(g => g.items.length > 0));
  };

  const updateGroup = (id: string, field: 'val1' | 'val2' | 'type', value: string) => {
    setConfirmedGroups(prev => prev.map(g => {
      if (g.id === id) {
        const next = { ...g, [field]: value };
        if (field === 'type' && value === 'piece') {
          const sum = g.items.reduce((s, it) => s + it.quantity, 0);
          next.val1 = sum.toString();
        }
        return next;
      }
      return g;
    }));
  };

  const handleSave = () => {
    if (confirmedGroups.length === 0) {
      setErrorMsg("يرجى اختيار البضاعة وتأكيدها لتنزل لجدول الحساب.");
      return;
    }

    // Basic validation for pricing
    if (confirmedGroups.some(g => !g.val1 || parseFloat(g.val1) <= 0)) {
      setErrorMsg("يرجى إكمال بيانات الحساب (الوزن أو العدد إجباري) للمجموعات المؤكدة.");
      return;
    }

    if (!deliveryMethod) {
      setErrorMsg("يرجى اختيار شركة التوصيل / طرونسبور.");
      return;
    }

    // The items in each group carry the exact quantities selected during confirmation.
    // Entering a weight in val1 for pricing should not affect these inventory quantities.
    const allItems = confirmedGroups.flatMap(g => g.items);
    const totalWeight = confirmedGroups.reduce((sum, g) => {
      if (g.type === 'weight') return sum + (parseFloat(g.val1) || 0);
      return sum;
    }, 0);

    onSave({
      customerCode: (customerCode || '').trim(),
      cartonFee: parseFloat(cartonFee) || 0,
      totalAmount,
      items: allItems,
      deliveryMethod,
      calculationGroups: confirmedGroups,
      weight: totalWeight
    });
  };

  const deliveryOptions = [
    { id: 'kazi', label: 'كازي تور' },
    { id: 'zerr', label: 'زر اكسبريس' },
    { id: 'transport', label: 'طرونسبور' },
    { id: 'warehouse', label: 'المخزن' }
  ];

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 py-8 pb-32" dir="rtl">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Modern Multiline Header */}
        <header className="bg-white border border-neutral-200 rounded-[2rem] p-6 shadow-sm overflow-hidden">
          <div className="flex items-center gap-6">
            <button 
              onClick={onClose}
              className="w-12 h-12 bg-neutral-50 border border-neutral-200 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-indigo-600 transition-all shrink-0"
            >
              <ChevronLeft size={24} className="rotate-180" />
            </button>
            
            <div className="flex flex-col gap-2 flex-1">
              <div className="flex items-center gap-4">
                <span className="text-4xl font-black text-red-600 font-mono tracking-tighter drop-shadow-sm leading-none">
                  {customerCode}
                </span>
                <div className="bg-indigo-600 h-1 flex-1 rounded-full opacity-10"></div>
              </div>
              <div className="flex items-center gap-2 whitespace-nowrap overflow-hidden">
                <span className="text-xl font-black text-neutral-900 truncate">
                  {customer?.fullName || 'زبون غير معروف'}
                </span>
                {(customer?.phone1 || customer?.phone2) && (
                  <>
                    <div className="h-6 w-px bg-neutral-200 mx-2"></div>
                    <span className="text-lg font-black text-neutral-500 font-mono">
                      {customer.phone1} {customer.phone2 ? `/ ${customer.phone2}` : ''}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-2 bg-indigo-50 px-5 py-3 rounded-2xl border border-indigo-100 shrink-0">
              <Send size={20} className="text-indigo-600" />
              <span className="text-base font-black text-indigo-900 underline underline-offset-4 decoration-2 decoration-indigo-200">إرسال بضاعة</span>
            </div>
          </div>
        </header>

        {errorMsg && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-2xl flex items-center gap-3">
            <AlertTriangle className="text-red-600 shrink-0" size={20} />
            <span className="text-sm font-black">{errorMsg}</span>
          </motion.div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Section 1: Selection with Confirm Button */}
          <div className="bg-white rounded-[2.5rem] border border-neutral-200 shadow-sm overflow-hidden flex flex-col">
            <div className="p-6 border-b border-neutral-100 bg-neutral-50/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Package className="text-indigo-600" size={20} />
                <h2 className="font-black text-neutral-900">تحديد البضاعة</h2>
              </div>
              <button 
                onClick={confirmAndAddGroup}
                className="bg-indigo-600 text-white px-5 py-2 rounded-xl text-sm font-black shadow-md shadow-indigo-100 hover:bg-indigo-700 transition-all flex items-center gap-1.5"
              >
                <span>تأكيد الإنزال</span>
                <Send size={14} className="rotate-[-20deg]" />
              </button>
            </div>
            <div className="p-6 space-y-3 overflow-y-auto max-h-[60vh] custom-scrollbar">
              {arrivedContents.map((content, idx) => {
                const maxVal = getRemainingQty(content.contentName);
                if (maxVal <= 0 && !quantities[content.contentName]) return null;
                
                return (
                  <div key={idx} className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${quantities[content.contentName] > 0 ? 'bg-indigo-50/15 border-indigo-200 shadow-sm ring-1 ring-indigo-200/50' : 'bg-white border-neutral-150'}`}>
                    <div className="flex items-center gap-3 whitespace-nowrap overflow-hidden">
                      <span className="font-black text-black text-base truncate">
                        {maxVal} {content.contentName}
                      </span>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={maxVal}
                      step="1"
                      value={quantities[content.contentName] ?? ''}
                      onChange={(e) => handleQuantityChange(content.contentName, parseInt(e.target.value) || 0)}
                      className="w-28 px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl focus:ring-4 focus:ring-indigo-100 outline-none text-center font-black text-base transition-all font-mono"
                      placeholder="0"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Calculation & Delivery */}
          <div className="space-y-6">
            <div className="bg-white rounded-[2.5rem] border border-neutral-200 shadow-sm p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-neutral-50 pb-4">
                <div className="flex items-center gap-3">
                  <Calculator className="text-indigo-600" size={20} />
                  <h2 className="font-black text-neutral-900">حق الشحن</h2>
                </div>
                <span className="text-[10px] bg-neutral-100 text-neutral-500 font-black px-2 py-1 rounded-md">{confirmedGroups.length} مجموعات</span>
              </div>

              <div className="space-y-4">
                <AnimatePresence initial={false}>
                  {confirmedGroups.map((group) => (
                    <motion.div 
                      key={group.id} 
                      initial={{ opacity: 0, y: 10, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="bg-neutral-50 border border-neutral-200 rounded-3xl p-5 space-y-4 relative"
                    >
                      <div className="flex flex-wrap gap-2 mb-1">
                        {group.items.map((it, i) => (
                          <div key={i} className="flex items-center gap-1 bg-white border border-neutral-200 pl-1 pr-2 py-1 rounded-lg">
                            <span className="text-[11px] font-black text-neutral-600">
                              {it.quantity} {it.contentName}
                            </span>
                            <button 
                              onClick={() => removeItemFromGroup(group.id, it.contentName)}
                              className="text-neutral-300 hover:text-red-500 transition-colors"
                              title="إزالة هذا المنتج فقط"
                            >
                              <X size={10} />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => updateGroup(group.id, 'type', group.type === 'weight' ? 'piece' : 'weight')}
                          className={`px-4 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-colors shadow-sm border font-black text-xs ${group.type === 'weight' ? 'bg-emerald-50 border-emerald-100 text-emerald-600' : 'bg-blue-50 border-blue-100 text-blue-600'}`}
                        >
                          {group.type === 'weight' ? 'وزن' : 'قطعة'}
                        </button>
                        
                        <div className="grid grid-cols-2 gap-3 flex-1">
                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] font-black text-neutral-400 mr-2 uppercase tracking-tighter">{group.type === 'weight' ? 'الوزن' : 'العدد'}</label>
                            <input 
                              type="number" 
                              placeholder="0.000"
                              value={group.val1}
                              onChange={e => updateGroup(group.id, 'val1', e.target.value)}
                              className="w-full bg-white border border-neutral-200 px-4 py-3 rounded-2xl text-center font-black text-base focus:ring-4 focus:ring-indigo-50 outline-none"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] font-black text-neutral-400 mr-2 uppercase tracking-tighter">السعر</label>
                            <input 
                              type="number" 
                              placeholder="0.000"
                              value={group.val2}
                              onChange={e => updateGroup(group.id, 'val2', e.target.value)}
                              className="w-full bg-white border border-neutral-200 px-4 py-3 rounded-2xl text-center font-black text-base focus:ring-4 focus:ring-indigo-100 outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between bg-white/50 px-4 py-2 rounded-xl border border-white/50">
                        <span className="text-[10px] font-black text-neutral-400 uppercase">المجموع الفرعي:</span>
                        <span className="text-sm font-black text-neutral-900 font-mono">
                          {((parseFloat(group.val1) || 0) * (parseFloat(group.val2) || 0)).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج
                        </span>
                      </div>

                      <button onClick={() => removeGroup(group.id)} className="absolute -top-2 -left-2 bg-white border border-neutral-200 text-red-500 hover:bg-red-50 transition-all p-1.5 rounded-full shadow-sm">
                        <X size={14} />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {confirmedGroups.length === 0 && (
                  <div className="py-12 flex flex-col items-center justify-center text-neutral-300 border-2 border-dashed border-neutral-100 rounded-3xl">
                    <Send size={40} className="mb-2 opacity-20" />
                    <p className="text-xs font-black">لا توجد بضاعة مؤكدة بعد</p>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-4 pt-4 border-t border-neutral-50">
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-2">
                    <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">حق الشوال (الكارطون)</label>
                    <span className="text-[10px] font-black text-indigo-400 font-mono">{(parseFloat(cartonFee) || 0).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} دج</span>
                  </div>
                  <input 
                    type="number" 
                    value={cartonFee} 
                    onChange={e => setCartonFee(e.target.value)}
                    className="w-full bg-neutral-50 border border-neutral-200 px-4 py-3 rounded-2xl font-black text-lg text-center font-mono focus:ring-4 focus:ring-indigo-50 outline-none transition-all" 
                    placeholder="0.000"
                  />
                </div>
                <div className="bg-indigo-600 p-6 rounded-3xl flex flex-col justify-center items-center text-white shadow-xl shadow-indigo-100 transform transition-transform hover:scale-[1.01]">
                  <span className="text-[11px] font-black opacity-80 uppercase tracking-widest mb-1">المجموع الكلي النهائي</span>
                  <span className="text-3xl font-black font-mono tracking-tighter">
                    {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                    <span className="text-sm mr-2 opacity-80">دج</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-[2.5rem] border border-neutral-200 shadow-sm p-6 space-y-4">
              <h3 className="font-black text-neutral-900 text-sm flex items-center gap-2 px-1">
                <Truck size={16} className="text-indigo-600" /> شركة التوصيل
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {deliveryOptions.map(opt => (
                  <button
                    key={opt.id}
                    onClick={() => setDeliveryMethod(opt.label)}
                    className={`py-4 rounded-2xl font-black text-sm transition-all border-2 ${deliveryMethod === opt.label ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : 'bg-neutral-50 border-neutral-100 text-neutral-500 hover:border-indigo-200'}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleSave}
              className="w-full bg-neutral-900 text-white font-black py-6 rounded-[2.5rem] hover:bg-neutral-800 transition-all flex items-center justify-center gap-3 text-xl shadow-2xl shadow-neutral-200 group"
            >
              <span>تأكيد الارسال النهائي</span>
              <ArrowLeft className="group-hover:-translate-x-2 transition-transform" size={24} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
