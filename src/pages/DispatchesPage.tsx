import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, ChevronLeft, Search, Truck, X, Calculator, Package, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import { Dispatch, Customer } from '../types';

interface DispatchesPageProps {
  dispatches: Dispatch[];
  customers: Customer[];
  setView: (view: any) => void;
  onConfirmPayment?: (dispatchId: string, receivedAmount: number, deliveryCompany?: string) => void;
}

export default function DispatchesPage({ dispatches, customers, setView, onConfirmPayment }: DispatchesPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null);
  const [paymentConfirmTarget, setPaymentConfirmTarget] = useState<Dispatch | null>(null);
  const [deliveryCompany, setDeliveryCompany] = useState('');
  const [receivedAmountInput, setReceivedAmountInput] = useState('');

  const formatAmountWithDecimals = (val: string) => {
    if (!val) return '';
    const clean = val.replace(/,/g, '');
    const parts = clean.split('.');
    const intPart = parts[0] ? parseInt(parts[0], 10).toLocaleString('en-US') : '0';
    if (parts.length > 1) {
      const decPart = parts[1].slice(0, 3);
      return `${intPart}.${decPart}`;
    }
    return intPart;
  };

  useEffect(() => {
    if (paymentConfirmTarget) {
      setDeliveryCompany(paymentConfirmTarget.deliveryCompany || paymentConfirmTarget.deliveryMethod || '');
      setReceivedAmountInput('');
    }
  }, [paymentConfirmTarget]);

  const filteredDispatches = dispatches.filter(dispatch => {
    const customer = customers.find(c => c.id === dispatch.customerCode);
    return (
      String(dispatch.customerCode).includes(searchQuery) ||
      String(customer?.fullName || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
  }).sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-10 pb-32" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex items-center gap-4">
          <button 
            onClick={() => setView('home')}
            className="w-12 h-12 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-indigo-600 hover:border-indigo-100 transition-all shadow-sm"
          >
            <ChevronLeft size={24} className="rotate-180" />
          </button>
          <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-100">
            <Send size={28} className="text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-neutral-900 tracking-tight">البضائع المرسلة</h1>
            <p className="text-neutral-500 font-bold text-sm">البضائع المرسلة من المخزن للزبائن وتكاليفها</p>
          </div>
        </header>

        <div className="bg-white rounded-[2.5rem] shadow-xl shadow-neutral-100 border border-neutral-100 overflow-hidden">
          <div className="p-8 border-b border-neutral-50">
            <div className="relative group">
              <Search className="absolute right-6 top-1/2 -translate-y-1/2 text-neutral-300 group-focus-within:text-indigo-500 transition-colors" size={22} />
              <input
                type="text"
                placeholder="البحث بكود الزبون أو اسمه..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pr-16 pl-6 py-5 bg-neutral-50 border-none rounded-3xl focus:ring-4 focus:ring-indigo-50 transition-all text-neutral-900 font-bold text-lg placeholder:text-neutral-300"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-neutral-50/50 border-b border-neutral-200">
                  <th className="px-6 py-4 text-[11px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">الزبون</th>
                  <th className="px-6 py-4 text-[11px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">البضاعة</th>
                  <th className="px-6 py-4 text-[11px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">الوزن</th>
                  <th className="px-6 py-4 text-[11px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">طريقة الإرسال</th>
                  <th className="px-6 py-4 text-[11px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">التاريخ</th>
                  <th className="px-6 py-4 text-[11px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">المجموع (دج)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-red-200">
                <AnimatePresence>
                  {filteredDispatches.map((dispatch) => {
                    const customer = customers.find(c => c.id === dispatch.customerCode);
                    const dateObj = new Date(dispatch.createdAt);
                    const year = dateObj.getFullYear();
                    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
                    const day = String(dateObj.getDate()).padStart(2, '0');
                    const dateStr = `${year}-${month}-${day}`;
                    
                    return (
                      <motion.tr 
                        key={dispatch.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setSelectedDispatch(dispatch)}
                        className="hover:bg-neutral-50/50 transition-colors cursor-pointer group"
                      >
                        <td className="px-6 py-3 whitespace-nowrap">
                          <div className="flex flex-col items-center">
                            <span className="text-lg font-black text-red-600 bg-red-50 px-3 py-0.5 rounded-lg border border-red-100 group-hover:scale-105 transition-transform">
                              {dispatch.customerCode}
                            </span>
                            {customer?.fullName && (
                              <span className="text-[10px] font-bold text-neutral-400 mt-1 max-w-[120px] truncate">
                                {customer.fullName}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-3 min-w-[200px]">
                          <div className="flex flex-col gap-1.5 font-bold">
                            {dispatch.items.map((item, idx) => (
                              <div key={idx} className="flex items-center gap-2 bg-neutral-100/50 px-2.5 py-1 rounded-lg border border-neutral-200/50">
                                <span className="text-base font-black text-indigo-600 font-mono">{item.quantity}</span>
                                <span className="text-[11px] font-black text-black">{item.contentName}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-center">
                          <span className="text-sm font-black text-neutral-900 font-mono">
                            {dispatch.weight ? `${dispatch.weight.toFixed(2)}` : '-'}
                          </span>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-center">
                          <div className="inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg border border-indigo-100/50 font-black text-[10px]">
                            <Truck size={12} />
                            <span>{dispatch.deliveryMethod || 'غير محدد'}</span>
                          </div>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-center">
                          <div className="flex flex-col items-center">
                            <span className="text-xs font-bold text-neutral-900">
                              {dateStr}
                            </span>
                            <span className="text-[10px] font-black text-neutral-400 font-mono mt-0.5">
                              {dateObj.toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit', hour12: false })}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-center">
                          <div className="flex flex-col items-center gap-1.5">
                            <span 
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!dispatch.isPaid) {
                                  setPaymentConfirmTarget(dispatch);
                                }
                              }}
                              className={`text-base font-black px-3 py-1.5 rounded-xl border font-mono transition-all ${
                                dispatch.isPaid 
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                                  : 'bg-indigo-50 text-indigo-700 border-indigo-100 hover:bg-indigo-600 hover:text-white cursor-pointer shadow-sm active:scale-95'
                              }`}
                            >
                              {dispatch.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                            </span>
                            {dispatch.isPaid ? (
                              <div className="flex flex-col items-center gap-1">
                                <span className="flex items-center gap-1 text-[9px] font-black text-emerald-600 bg-emerald-50/50 px-2 py-0.5 rounded-full border border-emerald-100/50">
                                  <CheckCircle2 size={10} />
                                  تم الاستلام
                                </span>
                                {dispatch.deliveryCompany && (
                                  <span className="text-[8px] font-black text-neutral-400 bg-white border border-neutral-100 px-1.5 py-0.5 rounded">
                                    {dispatch.deliveryCompany}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="flex items-center gap-1 text-[9px] font-black text-amber-600 bg-amber-50/50 px-2 py-0.5 rounded-full border border-amber-100/50 animate-pulse">
                                <Clock size={10} />
                                في انتظار التحصيل
                              </span>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>

          {filteredDispatches.length === 0 && (
            <div className="bg-white p-12 text-center">
              <Send size={48} className="mx-auto text-neutral-200 mb-4" />
              <h2 className="text-xl font-bold text-neutral-900 mb-2">لا توجد بضائع مرسلة</h2>
              <p className="text-neutral-500 text-sm">البضائع المرسلة للزبائن وسجلاتها تظهر هنا.</p>
            </div>
          )}
        </div>
      </div>

      {/* Dispatch Detail Modal */}
      <AnimatePresence>
        {selectedDispatch && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedDispatch(null)}
              className="absolute inset-0 bg-neutral-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-3xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
              dir="rtl"
            >
              <div className="p-5 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-100">
                    <Send size={20} className="text-white" />
                  </div>
                  <h2 className="text-xl font-black text-neutral-900">تفاصيل الإرسالية</h2>
                </div>
                <button 
                  onClick={() => setSelectedDispatch(null)}
                  className="w-10 h-10 bg-white border border-neutral-200 rounded-xl flex items-center justify-center text-neutral-400 hover:text-red-500 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="p-8 overflow-y-auto max-h-[70vh] space-y-8 custom-scrollbar">
                {/* Info Header */}
                <div className="flex flex-col items-center gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 bg-indigo-50 text-indigo-700 px-4 py-1.5 rounded-full border border-indigo-100 font-black text-[11px] shadow-sm uppercase tracking-wider font-mono whitespace-nowrap">
                      <Truck size={12} className="text-indigo-400" />
                      <span>{selectedDispatch.deliveryMethod}</span>
                    </div>

                    <div className="text-neutral-500 font-black text-[11px] flex items-center gap-2 bg-neutral-100 px-4 py-1.5 rounded-full border border-neutral-200 font-mono whitespace-nowrap">
                      <Clock size={12} className="text-indigo-500" />
                      <span>
                        {new Date(selectedDispatch.createdAt).toLocaleDateString('en-GB').replace(/\//g, '.')}
                        <span className="mx-2 opacity-30">|</span>
                        {new Date(selectedDispatch.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })}
                      </span>
                    </div>
                  </div>

                  {(() => {
                    const customer = customers.find(c => c.id === selectedDispatch.customerCode);
                    return (
                      <div className="w-full bg-red-50 border border-red-100 p-6 rounded-[2rem] relative overflow-hidden">
                        <div className="absolute -top-4 -right-4 opacity-10 rotate-12 pointer-events-none">
                          <Package size={80} />
                        </div>
                        
                        <div className="flex items-center justify-center gap-4">
                          <div className="bg-red-600 text-white px-5 py-2 rounded-2xl shadow-lg shadow-red-100 flex-shrink-0">
                            <span className="text-3xl font-black font-mono tracking-tighter">{selectedDispatch.customerCode}</span>
                          </div>
                          {customer && (
                            <div className="flex flex-col items-start text-right min-w-0">
                              <p className="text-2xl font-black text-red-900 leading-tight truncate">{customer.fullName}</p>
                              <p className="text-sm font-bold text-red-400 font-mono tracking-widest leading-none">{customer.phone1}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Calculation Groups */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 px-1">
                    <Calculator className="text-indigo-600" size={16} />
                    <h3 className="font-black text-neutral-900 text-xs uppercase tracking-widest">تفصيل الحساب</h3>
                  </div>

                  <div className="space-y-3">
                    {selectedDispatch.calculationGroups?.map((group, idx) => (
                      <div key={idx} className="bg-neutral-50/50 border border-neutral-200 rounded-[2rem] px-6 py-3.5 shadow-sm">
                        <div className="flex gap-1.5 mb-2.5 overflow-x-auto pb-1.5 custom-scrollbar flex-nowrap shrink-0">
                          {group.items.map((it, i) => (
                            <div key={i} className="whitespace-nowrap flex items-center gap-2 bg-white border border-neutral-200 px-3 py-1.5 rounded-xl text-neutral-900 shadow-sm flex-shrink-0">
                              <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-lg text-xs font-black font-mono">{it.quantity}</span>
                              <span className="text-xs font-black text-black">{it.contentName}</span>
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center justify-between pt-2.5 border-t border-neutral-100">
                          <div className="flex items-center gap-2">
                            <div className="flex flex-col">
                              <span className="text-[8px] font-black text-black uppercase mb-0.5">{group.type === 'weight' ? 'الوزن' : 'العدد'}</span>
                              <span className="text-[13px] font-black text-black font-mono">
                                {(parseFloat(group.val1) || 0).toLocaleString(undefined, { 
                                  minimumFractionDigits: group.type === 'weight' ? 2 : 0, 
                                  maximumFractionDigits: group.type === 'weight' ? 2 : 0 
                                })} 
                                <span className="text-[9px] text-neutral-500 mr-1">{group.type === 'weight' ? '' : 'قطعة'}</span>
                              </span>
                            </div>
                            <div className="text-black font-black text-base mx-0.5">×</div>
                            <div className="flex flex-col">
                              <span className="text-[8px] font-black text-black uppercase mb-0.5">السعر</span>
                              <span className="text-[13px] font-black text-black font-mono">
                                {(parseFloat(group.val2) || 0).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} 
                              </span>
                            </div>
                          </div>
                          <div className="text-left py-1">
                            <span className="text-[8px] font-black text-black block mb-0.5 uppercase text-right leading-none">المجموع</span>
                            <span className="text-lg font-black text-indigo-600 font-mono leading-none">
                              {((parseFloat(group.val1) || 0) * (parseFloat(group.val2) || 0)).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                    {!selectedDispatch.calculationGroups && (
                      <div className="bg-neutral-50 border border-neutral-200 rounded-3xl p-6 text-center text-neutral-400 italic text-sm">
                        لا توجد تفاصيل حساب لهذه الإرسالية (إصدار قديم)
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Totals */}
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-neutral-50 border border-neutral-100 p-4 rounded-2xl">
                      <span className="text-[9px] font-black text-neutral-400 uppercase block mb-1">المجموع بدون حق الكرطون</span>
                      <span className="text-xl font-black text-neutral-900 font-mono">
                        {(selectedDispatch.totalAmount - selectedDispatch.cartonFee).toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                      </span>
                    </div>
                    <div className="bg-neutral-50 border border-neutral-100 p-4 rounded-2xl">
                      <span className="text-[9px] font-black text-neutral-400 uppercase block mb-1">حق الكرطون</span>
                      <span className="text-xl font-black text-neutral-900 font-mono">
                        {selectedDispatch.cartonFee.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                      </span>
                    </div>
                  </div>

                  <div className="bg-indigo-600 p-6 rounded-[2rem] text-white shadow-xl shadow-indigo-100">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-black opacity-70 uppercase tracking-widest">المجموع الإجمالي</span>
                      <Calculator size={16} className="opacity-70" />
                    </div>
                    <span className="text-4xl font-black font-mono block text-center">
                      {selectedDispatch.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Payment Confirmation Modal */}
      <AnimatePresence>
        {paymentConfirmTarget && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPaymentConfirmTarget(null)}
              className="absolute inset-0 bg-neutral-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-sm bg-white rounded-[2.5rem] shadow-2xl p-6 text-center space-y-5"
              dir="rtl"
            >
              <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-[1.5rem] flex items-center justify-center mx-auto shadow-sm">
                <AlertCircle size={32} />
              </div>
              
              <div className="space-y-3 text-center">
                <h3 className="text-xl font-black text-neutral-900">تأكيد استلام المبلغ</h3>
                
                <div className="flex flex-row items-center justify-center gap-3 bg-rose-50/50 py-2 px-4 rounded-xl border border-rose-100">
                  <span className="text-[10px] font-black text-rose-400 uppercase tracking-widest">الزبون</span>
                  <span className="text-xl font-black text-rose-600 font-mono tracking-tight">
                    {paymentConfirmTarget.customerCode}
                  </span>
                </div>

                <div className="space-y-3 mt-4">
                  <div className="bg-indigo-600 p-4 rounded-2xl shadow-lg shadow-indigo-100 text-white">
                    <span className="block text-[10px] font-black text-indigo-200 uppercase mb-0.5">المجموع الكلي للإرسالية</span>
                    <span className="text-2xl font-black font-mono flex items-center justify-center gap-1.5">
                      {paymentConfirmTarget.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                      <span className="text-xs opacity-80">دج</span>
                    </span>
                    {(paymentConfirmTarget.paidAmount || 0) > 0 && (
                      <div className="mt-2 pt-2 border-t border-indigo-500/50 flex justify-between text-xs font-bold text-indigo-100">
                        <span>المدفوع سابقاً:</span>
                        <span className="font-mono">{(paymentConfirmTarget.paidAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 3 })} دج</span>
                      </div>
                    )}
                    <div className="mt-1 flex justify-between text-xs font-black text-indigo-200">
                      <span>المتبقي حالياً:</span>
                      <span className="font-mono">{(paymentConfirmTarget.totalAmount - (paymentConfirmTarget.paidAmount || 0)).toLocaleString('en-US', { minimumFractionDigits: 3 })} دج</span>
                    </div>
                  </div>

                  {(() => {
                    const remainingReq = paymentConfirmTarget.totalAmount - (paymentConfirmTarget.paidAmount || 0);
                    const currentEntered = parseFloat(receivedAmountInput) || 0;
                    const isExceedingReq = currentEntered > remainingReq + 0.001;
                    const isPartialReq = currentEntered > 0 && currentEntered < remainingReq - 0.001;
                    const isFullReq = currentEntered > 0 && Math.abs(currentEntered - remainingReq) <= 0.001;
                    const remainingDebtAfter = Math.max(0, remainingReq - currentEntered);

                    return (
                      <>
                        <div className="text-right space-y-1">
                          <label className="text-[10px] font-black text-neutral-400 mr-2 uppercase">كم استلمت الآن؟ (دج)</label>
                          <div className={`flex items-center justify-center border rounded-xl px-4 py-3 transition-all font-mono text-lg font-bold ${
                            isExceedingReq 
                              ? 'bg-rose-50 border-rose-300 ring-4 ring-rose-100' 
                              : 'bg-neutral-50 border-neutral-200 focus-within:ring-4 focus-within:ring-indigo-100 focus-within:border-indigo-400'
                          }`}>
                            <div className="flex items-center justify-center" dir="ltr">
                              <input 
                                type="text"
                                dir="ltr"
                                placeholder="0"
                                value={formatAmountWithDecimals(receivedAmountInput)}
                                onChange={(e) => {
                                  const raw = e.target.value.replace(/,/g, '');
                                  if (/^\d*\.?\d*$/.test(raw)) {
                                    setReceivedAmountInput(raw);
                                  }
                                }}
                                className={`bg-transparent text-left font-mono text-lg font-bold outline-none placeholder:text-neutral-400 focus:outline-none ${
                                  isExceedingReq ? 'text-rose-600' : 'text-neutral-900'
                                }`}
                                style={{ width: `${Math.max(1, formatAmountWithDecimals(receivedAmountInput).length || 1)}ch` }}
                              />
                              {!receivedAmountInput.includes('.') && (
                                <span className={`font-mono text-lg font-bold select-none pointer-events-none ${
                                  isExceedingReq ? 'text-rose-300' : 'text-neutral-400'
                                }`}>.000</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right space-y-1">
                          <label className="text-[10px] font-black text-neutral-400 mr-2 uppercase">شركة التوصيل / طرونسبور</label>
                          <div className="w-full px-4 py-3 bg-neutral-100/80 border border-neutral-200/80 rounded-xl text-neutral-800 font-black text-center text-sm shadow-xs select-none">
                            {paymentConfirmTarget.deliveryCompany || paymentConfirmTarget.deliveryMethod || 'غير محدد'}
                          </div>
                        </div>

                        {/* Status / Alert Notices */}
                        {isExceedingReq && (
                          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-right text-xs font-black text-rose-800 space-y-1 animate-pulse">
                            <div className="flex items-center gap-1.5">
                              <AlertCircle size={16} className="shrink-0 text-rose-600" />
                              <span>⚠️ تنبيه: المبلغ يتجاوز المتبقي المطلوب!</span>
                            </div>
                            <p className="text-[11px] font-bold text-rose-600 leading-relaxed pr-5">
                              المبلغ المدخل ({currentEntered.toLocaleString('en-US', { minimumFractionDigits: 3 })} دج) أكبر من المتبقي المطلوب ({remainingReq.toLocaleString('en-US', { minimumFractionDigits: 3 })} دج). يرجى إدخال مبلغ لا يتجاوز المتبقي.
                            </p>
                          </div>
                        )}

                        {isPartialReq && (
                          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-right text-xs font-bold text-amber-900 space-y-1">
                            <div className="flex items-center gap-1.5 text-amber-950 font-black">
                              <AlertCircle size={16} className="shrink-0 text-amber-600" />
                              <span>تسديد جزئي (تسجيل دين):</span>
                            </div>
                            <p className="text-[11px] text-amber-800 leading-relaxed pr-5">
                              سيتم تسديد <strong className="font-mono text-amber-950 font-black">{currentEntered.toLocaleString('en-US', { minimumFractionDigits: 3 })} دج</strong>، والمتبقي <strong className="font-mono text-rose-700 font-black">{remainingDebtAfter.toLocaleString('en-US', { minimumFractionDigits: 3 })} دج</strong> سيبقى كدين مسجل على الزبون.
                            </p>
                          </div>
                        )}

                        {isFullReq && (
                          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-right text-xs font-bold text-emerald-900 flex items-center gap-2">
                            <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
                            <span>سيتم تسديد كامل المبلغ المطلوب ({remainingReq.toLocaleString('en-US', { minimumFractionDigits: 3 })} دج) وتصبح الإرسالية خالصة بالكامل 🎉</span>
                          </div>
                        )}

                        {!receivedAmountInput && (
                          <div className="bg-amber-50/50 border border-amber-100/50 rounded-xl p-2.5">
                            <p className="text-[10px] font-bold text-amber-700 leading-tight">
                              أدخل المبلغ المستلم. إذا كان أقل من المتبقي، سيسجل الباقي كدين على الزبون.
                            </p>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  disabled={(() => {
                    const remainingReq = paymentConfirmTarget.totalAmount - (paymentConfirmTarget.paidAmount || 0);
                    const currentEntered = parseFloat(receivedAmountInput) || 0;
                    return currentEntered <= 0 || currentEntered > remainingReq + 0.001;
                  })()}
                  onClick={() => {
                    const remainingReq = paymentConfirmTarget.totalAmount - (paymentConfirmTarget.paidAmount || 0);
                    const amt = parseFloat(receivedAmountInput) || 0;
                    if (amt <= 0 || amt > remainingReq + 0.001) return;
                    onConfirmPayment?.(
                      paymentConfirmTarget.id, 
                      amt, 
                      paymentConfirmTarget.deliveryCompany || paymentConfirmTarget.deliveryMethod || deliveryCompany
                    );
                    setPaymentConfirmTarget(null);
                    setDeliveryCompany('');
                    setReceivedAmountInput('');
                  }}
                  className={`py-4 rounded-xl font-black transition-all shadow-md active:scale-95 text-sm ${
                    (() => {
                      const remainingReq = paymentConfirmTarget.totalAmount - (paymentConfirmTarget.paidAmount || 0);
                      const currentEntered = parseFloat(receivedAmountInput) || 0;
                      return currentEntered <= 0 || currentEntered > remainingReq + 0.001;
                    })()
                      ? 'bg-neutral-200 text-neutral-400 cursor-not-allowed shadow-none'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-100'
                  }`}
                >
                  تأكيد الاستلام
                </button>
                <button
                  onClick={() => {
                    setPaymentConfirmTarget(null);
                    setDeliveryCompany('');
                    setReceivedAmountInput('');
                  }}
                  className="bg-neutral-100 text-neutral-500 font-black py-4 rounded-xl hover:bg-neutral-200 transition-all text-sm"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

