import { 
  Users, 
  UserPlus, 
  Search, 
  Edit2, 
  Trash2, 
  Phone, 
  MapPin, 
  CheckCircle2,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  Copy,
  Check
} from 'lucide-react';
import { motion } from 'motion/react';
import React, { useState, useRef, useEffect } from 'react';
import { Customer } from '../types';

interface CustomersPageProps {
  customers: Customer[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onAddCustomer: () => void;
  onEditCustomer: (customer: Customer) => void;
  onDeleteCustomer: (id: string) => void;
  setView: (view: any) => void;
}

export default function CustomersPage({ 
  customers, 
  searchQuery, 
  setSearchQuery, 
  onAddCustomer, 
  onEditCustomer, 
  onDeleteCustomer,
  setView
}: CustomersPageProps) {
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);

  const handleCopy = (phone: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(phone);
    setCopiedPhone(phone);
    setTimeout(() => setCopiedPhone(null), 2000);
  };

  const filteredCustomers = customers.filter(c => {
    const q = searchQuery.toLowerCase();
    if (c.isEmpty) {
      if (!q) return true;
      return (c.id || '').includes(q);
    }
    return (
      String(c.fullName || '').toLowerCase().includes(q) ||
      (c.id || '').includes(q) ||
      (c.phone1 || '').includes(q)
    );
  });
  
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);

  const [thumbHeight, setThumbHeight] = useState(40);
  const isDragging = useRef(false);
  const startY = useRef(0);
  const startScrollTop = useRef(0);

  const updateThumbPosition = (scrollTop: number, scrollHeight: number, clientHeight: number) => {
    if (!thumbRef.current || !trackRef.current) return;
    const maxScroll = scrollHeight - clientHeight;
    const progress = maxScroll > 0 ? scrollTop / maxScroll : 0;
    const th = thumbHeight; // using state value
    thumbRef.current.style.top = `calc(${progress * 100}% - ${progress * th}px)`;
  };

  const handleScroll = () => {
    if (scrollContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
      
      if (trackRef.current) {
        const ratio = clientHeight / scrollHeight;
        const newThumbHeight = Math.max(40, trackRef.current.clientHeight * ratio);
        setThumbHeight(Math.round(newThumbHeight));
        
        if (thumbRef.current) {
          const maxScroll = scrollHeight - clientHeight;
          const progress = maxScroll > 0 ? scrollTop / maxScroll : 0;
          thumbRef.current.style.top = `calc(${progress * 100}% - ${progress * newThumbHeight}px)`;
        }
      }
    }
  };

  useEffect(() => {
    handleScroll();
    window.addEventListener('resize', handleScroll);
    return () => window.removeEventListener('resize', handleScroll);
  }, [filteredCustomers]);

  const onThumbPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDragging.current = true;
    startY.current = e.clientY;
    if (scrollContainerRef.current) {
      startScrollTop.current = scrollContainerRef.current.scrollTop;
    }
  };

  const onThumbPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current || !scrollContainerRef.current || !trackRef.current) return;
    const deltaY = e.clientY - startY.current;
    
    const { scrollHeight, clientHeight } = scrollContainerRef.current;
    const scrollableTrack = trackRef.current.clientHeight - thumbHeight;
    if (scrollableTrack <= 0) return;

    const scrollRatio = deltaY / scrollableTrack;
    const maxScroll = scrollHeight - clientHeight;
    
    const newScrollTop = startScrollTop.current + scrollRatio * maxScroll;
    scrollContainerRef.current.scrollTop = newScrollTop;
    
    if (thumbRef.current) {
      const progress = Math.min(1, Math.max(0, newScrollTop / maxScroll));
      thumbRef.current.style.top = `calc(${progress * 100}% - ${progress * thumbHeight}px)`;
    }
  };

  const onThumbPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    isDragging.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // When filtered customers changes, or on initial load, ensure it's scrolled to the right
  // because the container is LTR (to put the scrollbar on the right) but content is RTL.
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = scrollContainerRef.current.scrollWidth;
    }
  }, [filteredCustomers]);

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-2" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-2">
        <header className="flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setView('home')}
              className="w-8 h-8 bg-white border border-neutral-100 rounded-lg flex items-center justify-center text-neutral-400 hover:text-blue-600 hover:border-blue-100 transition-all shadow-sm"
            >
              <ChevronLeft size={18} className="rotate-180" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-100">
                <Users size={20} className="text-white" />
              </div>
              <h1 className="text-xl font-black text-neutral-900 tracking-tight">إدارة الزبائن</h1>
            </div>
          </div>
          
          <button
            onClick={onAddCustomer}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl font-black hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95 text-xs"
          >
            <UserPlus size={16} />
            <span>إضافة زبون</span>
          </button>
        </header>

        <div className="bg-white rounded-[1.5rem] shadow-xl shadow-neutral-100 border border-neutral-100 overflow-hidden">
          <div className="p-2 border-b border-neutral-50 flex flex-col sm:flex-row items-center gap-2">
            <div className="relative group w-full max-w-xs ml-auto">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-300 group-focus-within:text-blue-500 transition-colors" size={14} />
              <input
                type="text"
                placeholder="البحث بالاسم، الكود..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pr-9 pl-3 py-1.5 bg-neutral-50 border-none rounded-lg focus:ring-2 focus:ring-blue-100 transition-all text-neutral-900 font-bold text-[11px] placeholder:text-neutral-300"
              />
            </div>
          </div>

          <div className="relative border-t border-neutral-100 flex flex-row-reverse" style={{ direction: 'ltr' }}>
            {/* Custom Vertical Scrollbar */}
            <div className="w-6 bg-white border-r border-neutral-100 flex flex-col items-center py-1 relative z-20 shrink-0">
              <button 
                onClick={() => {
                  if (scrollContainerRef.current) {
                    scrollContainerRef.current.scrollBy({ top: -150, behavior: 'smooth' });
                  }
                }}
                className="w-5 h-5 flex items-center justify-center text-neutral-300 hover:text-neutral-600 rounded transition-colors"
              >
                <ChevronUp size={14} strokeWidth={2.5} />
              </button>
              
              <div className="flex-1 w-full relative my-1 flex justify-center" ref={trackRef}>
                <div 
                  ref={thumbRef}
                  className="absolute w-1.5 hover:w-3 active:w-3 bg-neutral-300 hover:bg-neutral-400 active:bg-neutral-500 rounded-full cursor-grab active:cursor-grabbing transition-all duration-200"
                  style={{
                    height: `${thumbHeight}px`,
                    top: '0px',
                    touchAction: 'none'
                  }}
                  onPointerDown={onThumbPointerDown}
                  onPointerMove={onThumbPointerMove}
                  onPointerUp={onThumbPointerUp}
                  onPointerCancel={onThumbPointerUp}
                />
              </div>

              <button 
                onClick={() => {
                  if (scrollContainerRef.current) {
                    scrollContainerRef.current.scrollBy({ top: 150, behavior: 'smooth' });
                  }
                }}
                className="w-5 h-5 flex items-center justify-center text-neutral-300 hover:text-neutral-600 rounded transition-colors"
              >
                <ChevronDown size={14} strokeWidth={2.5} />
              </button>
            </div>

            <div 
              ref={scrollContainerRef}
              className="overflow-auto h-[calc(100vh-220px)] min-h-[300px] hide-native-scrollbar w-full" 
              style={{ direction: 'ltr' }}
              onScroll={handleScroll}
            >
              <div style={{ direction: 'rtl', width: '100%', minWidth: '1000px' }}>
              <table className="w-full text-right relative table-auto">
                <thead className="sticky top-0 z-10 bg-neutral-50/95 backdrop-blur-sm shadow-sm">
                  <tr className="text-neutral-400 text-[10px] font-black uppercase tracking-widest text-right">
                    <th className="px-4 py-3 w-16">الكود</th>
                    <th className="px-4 py-3 text-right w-32">الاسم الكامل</th>
                    <th className="px-4 py-3 w-48">أرقام الهاتف</th>
                    <th className="px-4 py-3 w-40">العنوان</th>
                    <th className="px-4 py-3 w-28 text-left">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {filteredCustomers.length > 0 ? (
                    filteredCustomers.map(customer => (
                      <motion.tr 
                        layout
                        key={customer.id}
                        className={`hover:bg-neutral-50/50 transition-colors group ${customer.isEmpty ? 'opacity-50 grayscale bg-neutral-50' : ''}`}
                      >
                        <td className="px-4 py-1.5 whitespace-nowrap border-b border-neutral-100">
                          <span className={`font-mono font-black px-2 py-0.5 rounded-lg text-xs border ${customer.isEmpty ? 'text-neutral-500 bg-neutral-200 border-neutral-300' : 'text-red-600 bg-red-50 border-red-100/50'}`}>
                            {customer.id}
                          </span>
                        </td>
                        <td className="px-4 py-1.5 whitespace-nowrap border-b border-neutral-100">
                          <span className={`font-black text-xs ${customer.isEmpty ? 'text-neutral-400 italic' : 'text-neutral-900'}`}>
                            {customer.isEmpty ? 'كود فارغ' : customer.fullName}
                          </span>
                        </td>
                      <td className="px-4 py-1.5 whitespace-nowrap border-b border-neutral-100">
                        {!customer.isEmpty && (
                          <div className="flex flex-col gap-1">
                            {customer.phone1 && (
                              <div className="flex items-center gap-2 text-neutral-600">
                                <a 
                                  href={`tel:${customer.phone1}`} 
                                  className="flex items-center gap-1.5 hover:text-blue-600 transition-colors" 
                                  dir="ltr"
                                >
                                  <Phone size={10} className="text-neutral-300" />
                                  <span className="font-mono font-bold text-[10px] tracking-tight">{customer.phone1}</span>
                                </a>
                                <button 
                                  onClick={(e) => handleCopy(customer.phone1, e)}
                                  className="text-neutral-300 hover:text-blue-600 transition-colors"
                                  title="نسخ الرقم"
                                >
                                  {copiedPhone === customer.phone1 ? <Check size={10} className="text-green-500" /> : <Copy size={10} />}
                                </button>
                              </div>
                            )}
                            {customer.phone2 && (
                              <div className="flex items-center gap-2 text-neutral-600">
                                <a 
                                  href={`tel:${customer.phone2}`} 
                                  className="flex items-center gap-1.5 hover:text-blue-600 transition-colors" 
                                  dir="ltr"
                                >
                                  <Phone size={10} className="text-neutral-300" />
                                  <span className="font-mono font-bold text-[10px] tracking-tight">{customer.phone2}</span>
                                </a>
                                <button 
                                  onClick={(e) => handleCopy(customer.phone2, e)}
                                  className="text-neutral-300 hover:text-blue-600 transition-colors"
                                  title="نسخ الرقم"
                                >
                                  {copiedPhone === customer.phone2 ? <Check size={10} className="text-green-500" /> : <Copy size={10} />}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-1.5 whitespace-nowrap border-b border-neutral-100">
                        {!customer.isEmpty && (
                          <div className="flex flex-col gap-0">
                            <div className="flex items-center gap-1 text-neutral-900 font-bold text-[10px]">
                              <MapPin size={10} className="text-neutral-300" />
                              <span>{customer.wilaya}</span>
                            </div>
                            <span className="text-[9px] text-neutral-400 font-black mr-3">{customer.commune}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-1.5 whitespace-nowrap text-left border-b border-neutral-100">
                        <div className="flex items-center justify-start gap-1">
                          <button
                            onClick={() => onEditCustomer(customer)}
                            className={`p-1.5 rounded-lg transition-all ${customer.isEmpty ? 'text-blue-500 hover:bg-blue-100 bg-blue-50 w-full flex justify-center items-center gap-1' : 'text-neutral-400 hover:text-blue-600 hover:bg-blue-50'}`}
                            title={customer.isEmpty ? "إضافة زبون" : "تعديل"}
                          >
                            {customer.isEmpty ? (
                               <span className="font-bold text-[10px]">إضافة</span>
                            ) : (
                               <Edit2 size={14} />
                            )}
                          </button>
                          {!customer.isEmpty && (
                            <button
                              onClick={() => onDeleteCustomer(customer.id)}
                              className="p-2 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                              title="حذف"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-8 py-32 text-center">
                      <div className="w-24 h-24 bg-neutral-50 rounded-full flex items-center justify-center mx-auto mb-6 text-neutral-200">
                        <Users size={48} />
                      </div>
                      <p className="text-neutral-400 font-black text-xl">لا توجد نتائج بحث تطابق استفسارك</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
