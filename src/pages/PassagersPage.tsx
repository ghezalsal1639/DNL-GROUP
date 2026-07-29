import React, { useState } from 'react';
import { 
  User, 
  Search, 
  PlusCircle, 
  Phone, 
  Edit2, 
  Trash2, 
  Clock,
  ChevronLeft,
  Copy,
  Check
} from 'lucide-react';
import { motion } from 'motion/react';
import { Passager } from '../types';

interface PassagerCardProps {
  p: Passager;
  onEdit: (p: Passager) => void;
  onDelete: (id: string) => void;
  key?: string;
}

function PassagerCard({ p, onEdit, onDelete }: PassagerCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(p.phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-[2rem] border border-neutral-200 p-5 shadow-sm hover:shadow-xl hover:border-cyan-200/50 transition-all flex flex-col justify-between gap-4 group relative"
    >
      {/* Upper Section: Avatar, Name, Actions */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-cyan-50 text-cyan-600 rounded-2xl flex items-center justify-center font-black text-lg group-hover:bg-cyan-600 group-hover:text-white transition-all shrink-0">
            {p.fullName ? p.fullName[0].toUpperCase() : 'B'}
          </div>
          <div className="space-y-0.5 overflow-hidden">
            <h3 className="font-black text-neutral-800 text-lg tracking-tight line-clamp-1">
              {p.fullName}
            </h3>
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-neutral-400 whitespace-nowrap">
              <Clock size={11} className="shrink-0" />
              <span>انظم في {new Date(p.createdAt).toLocaleDateString('ar-DZ')}</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onEdit(p)}
            className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-600 hover:text-white rounded-xl transition-all active:scale-90 shadow-sm shadow-blue-100"
            title="تعديل البيانات"
          >
            <Edit2 size={15} />
          </button>
          <button
            onClick={() => onDelete(p.id)}
            className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-600 hover:text-white rounded-xl transition-all active:scale-90 shadow-sm shadow-rose-100"
            title="حذف المسافر"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* Phone Call and Copy Section */}
      <div className="flex items-center justify-between gap-3 bg-neutral-50/50 hover:bg-cyan-50/40 p-3 rounded-2xl border border-neutral-100 transition-all">
        <a
          href={`tel:${p.phone}`}
          className="flex items-center gap-2 hover:underline text-cyan-700 font-mono font-bold text-sm"
          title="اضغط للاتصال بالمسافر"
        >
          <Phone size={14} className="text-cyan-500" />
          <span dir="ltr">{p.phone}</span>
        </a>

        <button
          onClick={handleCopy}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1 active:scale-95 ${
            copied
              ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
              : 'bg-white hover:bg-neutral-50 text-neutral-600 border-neutral-200'
          }`}
          title="نسخ رقم الهاتف"
        >
          {copied ? (
            <>
              <Check size={12} className="text-emerald-600" />
              <span>تم النسخ</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>نسخ</span>
            </>
          )}
        </button>
      </div>
    </motion.div>
  );
}

interface PassagersPageProps {
  passagers: Passager[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onAddPassager: () => void;
  onEditPassager: (p: Passager) => void;
  onDeletePassager: (id: string) => void;
  setView: (view: any) => void;
}

export default function PassagersPage({
  passagers,
  searchQuery,
  setSearchQuery,
  onAddPassager,
  onEditPassager,
  onDeletePassager,
  setView
}: PassagersPageProps) {
  const filteredPassagers = passagers.filter(p => 
    String(p.fullName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    String(p.phone || '').includes(searchQuery)
  );

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-10" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setView('home')}
              className="w-12 h-12 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-cyan-600 hover:border-cyan-100 transition-all shadow-sm"
            >
              <ChevronLeft size={24} className="rotate-180" />
            </button>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-cyan-600 rounded-2xl flex items-center justify-center shadow-xl shadow-cyan-100">
                <User size={28} className="text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-black text-neutral-900 tracking-tight">إدارة الباساجيا</h1>
                <p className="text-neutral-400 font-bold text-sm">إدارة بيانات المسافرين والناقلين</p>
              </div>
            </div>
          </div>
          
          <button
            onClick={onAddPassager}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-cyan-600 text-white px-8 py-4 rounded-2xl font-black hover:bg-cyan-700 transition-all shadow-xl shadow-cyan-100 active:scale-95"
          >
            <PlusCircle size={20} />
            <span>إضافة باساجي جديد</span>
          </button>
        </header>

        <div className="bg-white rounded-[2.5rem] shadow-xl shadow-neutral-100 border border-neutral-100 overflow-hidden">
          <div className="p-8 border-b border-neutral-50">
            <div className="relative group">
              <Search className="absolute right-6 top-1/2 -translate-y-1/2 text-neutral-300 group-focus-within:text-cyan-500 transition-colors" size={22} />
              <input
                type="text"
                placeholder="البحث باسم الباساجي أو رقم الهاتف..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pr-16 pl-6 py-5 bg-neutral-50 border-none rounded-3xl focus:ring-4 focus:ring-cyan-50 transition-all text-neutral-900 font-bold text-lg placeholder:text-neutral-300"
              />
            </div>
          </div>

          <div className="p-8">
            {filteredPassagers.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredPassagers.map(p => (
                  <PassagerCard 
                    key={p.id}
                    p={p}
                    onEdit={onEditPassager}
                    onDelete={onDeletePassager}
                  />
                ))}
              </div>
            ) : (
              <div className="py-24 text-center">
                <div className="w-16 h-16 bg-neutral-50 text-neutral-300 rounded-3xl flex items-center justify-center mx-auto mb-4">
                  <User size={32} />
                </div>
                <h3 className="text-xl font-black text-neutral-700">لا يوجد باساجيا مسجلين حالياً</h3>
                <p className="text-sm font-bold text-neutral-400 mt-1">يمكنك البدء بإضافة باساجي جديد من خلال الزر أعلاه.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
