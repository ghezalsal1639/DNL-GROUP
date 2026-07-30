import React, { useState } from 'react';
import { 
  History, 
  ChevronLeft, 
  Search, 
  Trash2, 
  Filter, 
  User, 
  Clock, 
  Printer, 
  FileSpreadsheet,
  Download,
  FileText,
  X,
  Calendar,
  RotateCcw,
  Smartphone
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { utils, write } from 'xlsx';
import { ActivityLog } from '../types';
import { recordGlobalActivityLog, getDeviceSummary } from '../lib/supabase';

interface ActivityLogsPageProps {
  onBack: () => void;
  logs: ActivityLog[];
  setLogs: (logs: ActivityLog[]) => void;
}

const FIELD_LABELS: Record<string, string> = {
  fullName: 'الاسم الكامل',
  name: 'الاسم',
  phone: 'رقم الهاتف',
  phone1: 'رقم الهاتف 1',
  phone2: 'رقم الهاتف 2',
  customerCode: 'كود الزبون',
  code: 'الكود',
  storeName: 'اسم المحل',
  storeDept: 'دين المحل',
  bagFees: 'حق الشوال',
  packageCount: 'عدد الطرود',
  goodsPriceUSD: 'ثمن البضاعة ($)',
  goodsPriceDA: 'ثمن البضاعة (دج)',
  depositEUR: 'العربون (EUR)',
  office: 'المكتب',
  role: 'الدور',
  status: 'الحالة',
  amount: 'المبلغ',
  price: 'السعر',
  quantity: 'الكمية',
  currency: 'العملة',
  note: 'ملاحظات',
  description: 'الوصف',
  address: 'العنوان',
  shipmentNumber: 'رقم الفيشة',
  passagerId: 'المسافر',
  isConfirmed: 'التأكيد',
  isArrived: 'الوصول',
  receivedQuantity: 'الكمية المستلمة',
  receivedWeight: 'الوزن المستلم',
  netWeight: 'الوزن الصافي',
  totalWeight: 'الوزن الإجمالي',
  paidAmount: 'المبلغ المدفوع',
  remainingAmount: 'المبلغ المتبقي',
  supplier: 'المورد',
  type: 'النوع',
  email: 'البريد الإلكتروني / اسم الدخول',
  password: 'كلمة المرور',
  items: 'العناصر/المحتويات',
  contents: 'المحتويات',
  permissions: 'الصلاحيات / الأزرار المتاحة',
  isDeleted: 'تم الحذف',
  cartonFee: 'حق الكارتون',
  deliveryCompany: 'شركة التوصيل',
  resolutions: 'المعالجة والنواقص',
  exchangeRate: 'سعر الصرف',
  paidAmounts: 'المبالغ المدفوعة',
  partialPaidAmounts: 'المدفوع جزئياً',
  partialBagFeeAmounts: 'مدفوع الشوال جزئياً',
  totalAmount: 'المبلغ الإجمالي',
  requiredDA: 'المطلوب (دج)',
  receivedDA: 'المستلم (دج)',
  isDeficit: 'حالة العجز',
  category: 'التصنيف',
  customerPricePerPiece: 'سعر تعويض القطعة للزبون',
  customerTotalAmount: 'إجمالي تعويض الزبون',
};

function resolvePassagerName(passagerId?: string, passagerName?: string): string {
  if (passagerName && typeof passagerName === 'string' && passagerName.trim()) return passagerName;
  if (!passagerId) return '-';
  try {
    const raw = localStorage.getItem('passagers');
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        const found = list.find((p: any) => p.id === passagerId || p.fullName === passagerId);
        if (found && found.fullName) return found.fullName;
      }
    }
  } catch (e) {
    // ignore
  }
  return passagerId;
}

function formatShipmentItemsList(items: any[]): string {
  if (!Array.isArray(items) || items.length === 0) return 'لا توجد محتويات';
  const parts = items.map((item: any) => {
    if (typeof item === 'object' && item !== null) {
      const qty = item.quantity ?? item.receivedQuantity ?? 1;
      const name = item.contentName || item.name || item.packageType || 'بضاعة';
      return `${qty} ${name}`;
    }
    return String(item);
  }).filter(Boolean);
  return parts.length > 0 ? parts.join(' ، ') : 'لا توجد محتويات';
}

function formatVal(val: any, key?: string, obj?: any): string {
  if (val === null || val === undefined || val === '') return '-';
  if (key === 'passagerId' || key === 'passagerName') {
    return resolvePassagerName(val, obj?.passagerName);
  }
  if ((key === 'items' || key === 'contents') && Array.isArray(val)) {
    if (val.length === 0) return 'فارغ / لا توجد';
    const isStructured = val.some((i: any) => typeof i === 'object' && i !== null && (i.contentName || i.name || i.quantity || i.packageType));
    if (isStructured) {
      return formatShipmentItemsList(val);
    }
  }
  if (typeof val === 'boolean') return val ? 'نعم' : 'لا';
  if (val === 'MANAGER') return 'مدير (صلاحيات كاملة)';
  if (val === 'WORKER') return 'موظف (صلاحيات مخصصة)';
  if (val === 'turkey') return 'مكتب تركيا';
  if (val === 'algeria') return 'مكتب الجزائر';
  if (val === 'admin') return 'الإدارة العامة';
  if (typeof val === 'number') {
    const DA_KEYS = [
      'goodsPriceDA', 'requiredDA', 'receivedDA', 'paidAmount', 'remainingAmount', 
      'customerTotalAmount', 'cartonFee', 'bagFees', 'storeDept', 'paidAmounts', 
      'partialPaidAmounts', 'partialBagFeeAmounts', 'totalAmount', 'netEarned', 'grossEarned'
    ];
    const isDA = (key && (DA_KEYS.includes(key) || key.toLowerCase().includes('da') || key.includes('دج'))) ||
                 ((key === 'amount' || key === 'price' || key === 'balance') && (obj?.currency === 'DA' || obj?.currency === 'دج' || obj?.currency === 'د.ج' || (!obj?.currency && !obj?.goodsPriceUSD && !obj?.depositEUR)));
    if (isDA) {
      return val.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' دج';
    }
    return Number.isInteger(val) ? val.toLocaleString('en-US') : val.toFixed(2);
  }
  if (typeof val === 'object') {
    if (Array.isArray(val)) {
      if (val.length === 0) return 'فارغ / لا توجد';
      if (val.every(item => typeof item === 'string')) {
        const MODULE_NAMES: Record<string, string> = {
          'turkey': 'مكتب تركيا',
          'warehouse': 'مخزن تركيا',
          'passager-shipment-view': 'فيش الشحن',
          'manager': 'الزبائن',
          'passager': 'المسافرين',
          'treasury': 'صندوق تركيا',
          'arrival-confirmation': 'تأكيد الوصول',
          'algeria-warehouse': 'مخزن الجزائر',
          'dispatched': 'بضاعة مرسلة',
          'algeria-treasury': 'صندوق الجزائر',
          'passager-accounts': 'حسابات الباساجي',
          'customer-accounts': 'حسابات الزبائن',
          'transfers': 'الحوالات',
          'passager-exchanges': 'حوالات الباساجي',
          'accounting': 'إدارة المحاسبة',
          'expenses': 'المصاريف'
        };
        return val.map(item => MODULE_NAMES[item] || item).join('، ');
      }
      return `${val.length} عنصر/سطر`;
    }
    return JSON.stringify(val);
  }
  return String(val);
}

export function parseLogDiff(log: ActivityLog) {
  let beforeFields: { label: string; value: string }[] = [];
  let afterFields: { label: string; value: string }[] = [];
  let beforeSummary = '-';
  let afterSummary = '-';

  if (!log.previousData && !log.newData) {
    return { beforeFields, afterFields, beforeSummary, afterSummary };
  }

  try {
    const p = log.previousData ? JSON.parse(log.previousData) : null;
    const n = log.newData ? JSON.parse(log.newData) : null;

    if (p && n) {
      // Edit operation
      const allKeys = Array.from(new Set([...Object.keys(p), ...Object.keys(n)])).filter(
        k => k !== 'updatedAt' && k !== 'createdAt' && k !== 'id' && k !== 'isEmpty' && k !== 'passagerName'
      );
      const changedKeys = allKeys.filter(
        k => JSON.stringify(p[k]) !== JSON.stringify(n[k])
      );

      if (changedKeys.length > 0) {
        beforeFields = changedKeys.map(k => ({
          label: FIELD_LABELS[k] || k,
          value: formatVal(p[k], k, p)
        }));

        afterFields = changedKeys.map(k => ({
          label: FIELD_LABELS[k] || k,
          value: formatVal(n[k], k, n)
        }));

        beforeSummary = beforeFields.map(f => `${f.label}: ${f.value}`).join(' | ');
        afterSummary = afterFields.map(f => `${f.label}: ${f.value}`).join(' | ');
      }
    } else if (p && !n) {
      // Delete operation
      const keys = Object.keys(p).filter(k => k !== 'updatedAt' && k !== 'createdAt' && k !== 'id' && k !== 'isEmpty' && k !== 'passagerName');
      beforeFields = keys.map(k => ({
        label: FIELD_LABELS[k] || k,
        value: formatVal(p[k], k, p)
      }));
      beforeSummary = beforeFields.slice(0, 4).map(f => `${f.label}: ${f.value}`).join(' | ');
      afterSummary = 'تم الحذف';
    } else if (!p && n) {
      // Create operation
      const isShipment = n.shipmentNumber !== undefined || n.passagerId !== undefined || (Array.isArray(n.items) && n.items.length > 0) || log.action.includes('فيشة') || log.action.includes('شحنة');
      
      if (isShipment) {
        const passName = resolvePassagerName(n.passagerId, n.passagerName);
        const shipNum = n.shipmentNumber ? `#${n.shipmentNumber}` : (n.id ? `#${n.id.slice(0, 5)}` : '-');
        const itemsDetail = formatShipmentItemsList(n.items);

        afterFields = [
          { label: 'اسم المسافر', value: passName },
          { label: 'رقم الفيشة', value: shipNum },
          { label: 'ما أخذه بالتفصيل', value: itemsDetail }
        ];
        beforeSummary = 'جديد (لا يوجد)';
        afterSummary = `اسم المسافر: ${passName} | رقم الفيشة: ${shipNum} | ما أخذه بالتفصيل: ${itemsDetail}`;
        return { beforeFields, afterFields, beforeSummary, afterSummary };
      }

      const keys = Object.keys(n).filter(k => k !== 'updatedAt' && k !== 'createdAt' && k !== 'id' && k !== 'isEmpty' && k !== 'passagerName');
      afterFields = keys.map(k => ({
        label: FIELD_LABELS[k] || k,
        value: formatVal(n[k], k, n)
      }));
      beforeSummary = 'جديد (لا يوجد)';
      afterSummary = afterFields.slice(0, 4).map(f => `${f.label}: ${f.value}`).join(' | ');
    }
  } catch {
    if (log.previousData) beforeSummary = log.previousData;
    if (log.newData) afterSummary = log.newData;
  }

  return { beforeFields, afterFields, beforeSummary, afterSummary };
}

export default function ActivityLogsPage({ onBack, logs, setLogs }: ActivityLogsPageProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOperator, setSelectedOperator] = useState('all');
  const [selectedActionType, setSelectedActionType] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  // Get unique operators & action types for filters
  const operators = Array.from(new Set(logs.map(log => log.operator || 'المدير')));
  const actionTypes = Array.from(new Set(logs.map(log => log.action)));

  // Date range preset helpers
  const getFormattedDateStr = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const setTodayRange = () => {
    const today = getFormattedDateStr(new Date());
    setStartDate(today);
    setEndDate(today);
  };

  const setYesterdayRange = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const yesterday = getFormattedDateStr(d);
    setStartDate(yesterday);
    setEndDate(yesterday);
  };

  const setThisWeekRange = () => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const monday = new Date(now);
    monday.setDate(now.getDate() - diffToMonday);
    setStartDate(getFormattedDateStr(monday));
    setEndDate(getFormattedDateStr(now));
  };

  const setThisMonthRange = () => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    setStartDate(getFormattedDateStr(firstDay));
    setEndDate(getFormattedDateStr(now));
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setSelectedOperator('all');
    setSelectedActionType('all');
    setStartDate('');
    setEndDate('');
  };

  const todayStr = getFormattedDateStr(new Date());
  const isTodayActive = startDate === todayStr && endDate === todayStr;

  const yesterdayD = new Date();
  yesterdayD.setDate(yesterdayD.getDate() - 1);
  const yesterdayStr = getFormattedDateStr(yesterdayD);
  const isYesterdayActive = startDate === yesterdayStr && endDate === yesterdayStr;

  // Filter logs
  const filteredLogs = logs.filter(log => {
    const diff = parseLogDiff(log);
    const matchesSearch = 
      log.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (log.operator || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      diff.beforeSummary.toLowerCase().includes(searchTerm.toLowerCase()) ||
      diff.afterSummary.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesOperator = selectedOperator === 'all' || (log.operator || 'المدير') === selectedOperator;
    const matchesAction = selectedActionType === 'all' || log.action === selectedActionType;

    let matchesDate = true;
    if (startDate) {
      const startTs = new Date(`${startDate}T00:00:00`).getTime();
      if (log.createdAt < startTs) matchesDate = false;
    }
    if (endDate) {
      const endTs = new Date(`${endDate}T23:59:59.999`).getTime();
      if (log.createdAt > endTs) matchesDate = false;
    }

    return matchesSearch && matchesOperator && matchesAction && matchesDate;
  }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const handleClearLogs = () => {
    setLogs([]);
    localStorage.setItem('activityLogs', '[]');
    setShowClearConfirm(false);
    recordGlobalActivityLog('مسح حركات العمال', 'تم تفريغ ومسح جميع سجلات حركات العمال السابقة من قبل المدير');
  };

  const handlePrintPDF = () => {
    setShowExportModal(false);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleExportExcel = () => {
    try {
      if (filteredLogs.length === 0) {
        alert('لا توجد حركات للتصدير بناءً على التصفية المحددة');
        return;
      }

      const dataToExport = filteredLogs.map((log, index) => {
        const diff = parseLogDiff(log);
        const d = new Date(log.createdAt);
        const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
        
        return {
          '#': index + 1,
          'التاريخ': dateStr,
          'التوقيت': timeStr,
          'اليوم': d.toLocaleDateString('ar-DZ', { weekday: 'long' }),
          'الموظف (المسؤول)': log.operator || 'المدير',
          'جهاز / هاتف الموظف': log.deviceInfo || getDeviceSummary(),
          'نوع الحركة': log.action,
          'الوصف والتفاصيل': log.details,
          'قبل التعديل': diff.beforeSummary,
          'بعد التعديل': diff.afterSummary
        };
      });

      const worksheet = utils.json_to_sheet(dataToExport);

      worksheet['!cols'] = [
        { wch: 6 },
        { wch: 12 },
        { wch: 10 },
        { wch: 12 },
        { wch: 18 },
        { wch: 22 },
        { wch: 45 },
        { wch: 35 },
        { wch: 35 }
      ];

      const workbook = utils.book_new();
      utils.book_append_sheet(workbook, worksheet, 'تقرير حركات العمال');

      const fileDateStr = new Date().toISOString().slice(0, 10);
      const fileName = `تقرير_حركات_العمال_${fileDateStr}.xlsx`;

      const excelBuffer = write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setShowExportModal(false);
    } catch (err) {
      console.error('Error exporting Excel:', err);
      alert('حدث خطأ أثناء تصدير ملف Excel');
    }
  };

  // Format timestamp nicely
  const formatTime = (timestamp: number) => {
    const d = new Date(timestamp);
    const pad = (num: number) => String(num).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  const formatDate = (timestamp: number) => {
    const d = new Date(timestamp);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatDayName = (timestamp: number) => {
    const d = new Date(timestamp);
    return d.toLocaleDateString('ar-DZ', { weekday: 'long' });
  };

  const formatAmountsInText = (text: string) => {
    if (!text) return text;
    
    const regex = /([\d,]+(?:\.\d+)?)\s*(DA|USD|EUR|TRY|د\.ج|دج|د\.ج\.)|((?:كود|رقم|#)\s*[A-Za-z0-9_-]+|#[A-Za-z0-9_-]+)|(["'][^"']+["']|\[[^\]]+\])|(?:(للمسافر|المسافر|باسم|والاسم|للموظف|الموظف|للمحل|المحل|الزبون|المورد|العميل)(?:\s*:\s*|\s+)(?!(?:كود|رقم|فيشة|شحنة|#))([^\s،,.)0-9#]+(?:\s+[^\s،,.)0-9#]+)*))/gi;
    
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(text.substring(lastIndex, match.index));
      }

      if (match[1] !== undefined && match[2] !== undefined) {
        // Amount + Currency
        const numStr = match[1];
        const currency = match[2].toUpperCase();
        const cleanNum = parseFloat(numStr.replace(/,/g, ''));

        if (!isNaN(cleanNum)) {
          let formattedNum = '';
          let colorClass = '';
          let currencyLabel = match[2];

          if (currency === 'DA' || currency === 'دج' || currency === 'د.ج' || currency === 'د.ج.') {
            formattedNum = cleanNum.toLocaleString('en-US', {
              minimumFractionDigits: 3,
              maximumFractionDigits: 3
            });
            colorClass = 'text-rose-700 font-black bg-rose-50/90 border border-rose-200/80 px-1.5 py-0.5 rounded mx-0.5 inline-block shadow-2xs whitespace-nowrap';
            currencyLabel = 'دج';
          } else if (currency === 'EUR') {
            formattedNum = cleanNum.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
            colorClass = 'text-blue-700 font-black bg-blue-50/90 border border-blue-200/80 px-1.5 py-0.5 rounded mx-0.5 inline-block shadow-2xs whitespace-nowrap';
            currencyLabel = 'EUR';
          } else if (currency === 'USD') {
            formattedNum = cleanNum.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
            colorClass = 'text-emerald-700 font-black bg-emerald-50/90 border border-emerald-200/80 px-1.5 py-0.5 rounded mx-0.5 inline-block shadow-2xs whitespace-nowrap';
            currencyLabel = 'USD';
          } else if (currency === 'TRY') {
            formattedNum = cleanNum.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
            colorClass = 'text-pink-700 font-black bg-pink-50/90 border border-pink-200/80 px-1.5 py-0.5 rounded mx-0.5 inline-block shadow-2xs whitespace-nowrap';
            currencyLabel = 'TRY';
          }

          parts.push(
            <span key={`${match.index}-amt`} className={colorClass}>
              {formattedNum} {currencyLabel}
            </span>
          );
        } else {
          parts.push(match[0]);
        }
      } else if (match[3] !== undefined) {
        // Code
        parts.push(
          <span key={`${match.index}-code`} className="text-amber-800 font-black bg-amber-50/90 border border-amber-200/80 px-1.5 py-0.5 rounded mx-0.5 inline-block shadow-2xs whitespace-nowrap">
            {match[3]}
          </span>
        );
      } else if (match[4] !== undefined) {
        // Quoted or bracketed content
        const rawContent = match[4];
        let styleClass = 'text-indigo-800 font-black bg-indigo-50/90 border border-indigo-200/80 px-1.5 py-0.5 rounded mx-0.5 inline-block shadow-2xs whitespace-nowrap';
        let cleanContent = rawContent.replace(/^["']|["']$/g, '');
        
        if (rawContent.startsWith('[')) {
          styleClass = 'text-violet-800 font-black bg-violet-50/90 border border-violet-200/80 px-1.5 py-0.5 rounded mx-0.5 inline-block shadow-2xs whitespace-nowrap';
          cleanContent = rawContent.replace(/^\[|\]$/g, '');
        }

        parts.push(
          <span key={`${match.index}-quote`} className={styleClass}>
            {cleanContent}
          </span>
        );
      } else if (match[5] !== undefined && match[6] !== undefined) {
        // Keyword + Name
        const fullMatch = match[0];
        const namePart = match[6];
        const nameIdx = fullMatch.lastIndexOf(namePart);
        const prefix = fullMatch.substring(0, nameIdx);
        
        parts.push(prefix);
        parts.push(
          <span key={`${match.index}-name`} className="text-indigo-800 font-black bg-indigo-50/90 border border-indigo-200/80 px-1.5 py-0.5 rounded mx-0.5 inline-block shadow-2xs whitespace-nowrap">
            {namePart}
          </span>
        );
      } else {
        parts.push(match[0]);
      }

      if (match.index === regex.lastIndex) {
        regex.lastIndex++;
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }

    return parts.length > 0 ? <>{parts}</> : text;
  };

  return (
    <div className="min-h-screen bg-neutral-50/50 px-4 sm:px-6 lg:px-8 py-10 font-sans print:bg-white print:p-0" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header */}
        <header className="flex flex-col sm:flex-row items-center justify-between gap-6 print:hidden">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <button 
              onClick={onBack}
              className="w-12 h-12 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-indigo-600 hover:border-indigo-100 transition-all shadow-sm shrink-0"
              title="رجوع"
            >
              <ChevronLeft size={24} className="rotate-180" />
            </button>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-100 shrink-0">
                <History size={28} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-neutral-900 tracking-tight">تقرير حركات العمال</h1>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={() => setShowExportModal(true)}
              disabled={filteredLogs.length === 0}
              className="px-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-indigo-600/20 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download size={18} />
              تنزيل التقرير
            </button>
            <button
              onClick={() => setShowClearConfirm(true)}
              disabled={logs.length === 0}
              className="px-4 py-3 bg-rose-50 border border-rose-100 text-rose-600 font-bold text-sm rounded-xl flex items-center gap-2 hover:bg-rose-100 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 size={18} />
              مسح السجل
            </button>
          </div>
        </header>

        {/* Printable Header */}
        <div className="hidden print:block text-center border-b pb-6 space-y-2 mb-6">
          <h1 className="text-2xl font-black text-neutral-900">سجل حركات وعمليات الموظفين</h1>
          <p className="text-xs text-neutral-500">تاريخ استخراج التقرير: {new Date().toLocaleDateString('ar-DZ')} - {new Date().toLocaleTimeString('ar-DZ')}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-neutral-600 pt-1">
            <span>عدد الحركات: {filteredLogs.length}</span>
            {startDate && <span>• من: {startDate}</span>}
            {endDate && <span>• إلى: {endDate}</span>}
            {selectedOperator !== 'all' && <span>• الموظف: {selectedOperator}</span>}
            {selectedActionType !== 'all' && <span>• نوع الحركة: {selectedActionType}</span>}
            {searchTerm && <span>• البحث: "{searchTerm}"</span>}
          </div>
        </div>

        {/* Search & Filters */}
        <div className="bg-white rounded-[2rem] border border-neutral-100 p-6 shadow-[0_4px_25px_-5px_rgba(0,0,0,0.02)] space-y-5 print:hidden">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Search Input */}
            <div className="relative">
              <span className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-neutral-400">
                <Search size={18} />
              </span>
              <input
                type="text"
                placeholder="ابحث عن عملية، تفاصيل، أو موظف..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 block pl-4 pr-11 py-3 transition-all outline-none"
              />
            </div>

            {/* Operator Filter */}
            <div className="relative">
              <span className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-neutral-400">
                <User size={18} />
              </span>
              <select
                value={selectedOperator}
                onChange={(e) => setSelectedOperator(e.target.value)}
                className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 block pl-4 pr-11 py-3 transition-all outline-none appearance-none cursor-pointer"
              >
                <option value="all">كل الموظفين ({operators.length})</option>
                {operators.map(op => (
                  <option key={op} value={op}>{op}</option>
                ))}
              </select>
            </div>

            {/* Action Type Filter */}
            <div className="relative">
              <span className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-neutral-400">
                <Filter size={18} />
              </span>
              <select
                value={selectedActionType}
                onChange={(e) => setSelectedActionType(e.target.value)}
                className="w-full bg-neutral-50 border border-neutral-200 text-neutral-900 text-sm rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 block pl-4 pr-11 py-3 transition-all outline-none appearance-none cursor-pointer"
              >
                <option value="all">كل أنواع الحركات ({actionTypes.length})</option>
                {actionTypes.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

          </div>

          {/* Date Filter Row (من - إلى) + Presets */}
          <div className="pt-4 border-t border-neutral-100 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            
            {/* Start and End Date Inputs */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 bg-neutral-50 border border-neutral-200 px-3.5 py-2 rounded-xl text-xs">
                <Calendar size={16} className="text-indigo-600 shrink-0" />
                <span className="font-bold text-neutral-500 whitespace-nowrap">من:</span>
                <input 
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent border-none text-neutral-900 font-bold text-xs focus:ring-0 outline-none cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-2 bg-neutral-50 border border-neutral-200 px-3.5 py-2 rounded-xl text-xs">
                <Calendar size={16} className="text-indigo-600 shrink-0" />
                <span className="font-bold text-neutral-500 whitespace-nowrap">إلى:</span>
                <input 
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent border-none text-neutral-900 font-bold text-xs focus:ring-0 outline-none cursor-pointer"
                />
              </div>

              {(startDate || endDate) && (
                <button
                  onClick={() => { setStartDate(''); setEndDate(''); }}
                  className="px-2.5 py-2 text-rose-600 hover:bg-rose-50 border border-rose-100 rounded-xl transition-all text-xs font-bold flex items-center gap-1.5 shadow-2xs"
                  title="مسح فلتر التاريخ"
                >
                  <X size={15} />
                  <span>مسح التواريخ</span>
                </button>
              )}
            </div>

            {/* Date Range Preset Badges & Reset Button */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-neutral-400">الفترة:</span>
              <button
                onClick={setTodayRange}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isTodayActive 
                    ? 'bg-indigo-600 text-white shadow-sm' 
                    : 'bg-neutral-100 hover:bg-neutral-200/80 text-neutral-700'
                }`}
              >
                اليوم
              </button>
              <button
                onClick={setYesterdayRange}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isYesterdayActive 
                    ? 'bg-indigo-600 text-white shadow-sm' 
                    : 'bg-neutral-100 hover:bg-neutral-200/80 text-neutral-700'
                }`}
              >
                أمس
              </button>
              <button
                onClick={setThisWeekRange}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-neutral-200/80 text-neutral-700 transition-all cursor-pointer"
              >
                هذا الأسبوع
              </button>
              <button
                onClick={setThisMonthRange}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-neutral-200/80 text-neutral-700 transition-all cursor-pointer"
              >
                هذا الشهر
              </button>
              
              {(searchTerm || selectedOperator !== 'all' || selectedActionType !== 'all' || startDate || endDate) && (
                <button
                  onClick={resetAllFilters}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 border border-rose-100 hover:bg-rose-100 transition-all flex items-center gap-1 cursor-pointer"
                  title="إعادة ضبط كل التصفية"
                >
                  <RotateCcw size={14} />
                  <span>إعادة ضبط الكل</span>
                </button>
              )}
            </div>

          </div>
        </div>

        {/* Logs Table / Timeline */}
        <div className="bg-white rounded-[2rem] border border-neutral-100 shadow-[0_4px_25px_-5px_rgba(0,0,0,0.02)] overflow-hidden">
          {filteredLogs.length === 0 ? (
            <div className="py-20 text-center space-y-4">
              <div className="w-16 h-16 bg-neutral-50 rounded-2xl flex items-center justify-center mx-auto text-neutral-300">
                <History size={32} />
              </div>
              <div className="max-w-xs mx-auto space-y-1">
                <h3 className="text-base font-black text-neutral-700">لا توجد حركات مسجلة</h3>
                <p className="text-xs font-bold text-neutral-400">لم يتم العثور على أي حركات تطابق خيارات البحث والتصفية المحددة.</p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-neutral-100 bg-neutral-50/50">
                    <th className="px-5 py-4 text-xs font-black text-neutral-400 tracking-wider whitespace-nowrap">التوقيت والتاريخ</th>
                    <th className="px-5 py-4 text-xs font-black text-neutral-400 tracking-wider whitespace-nowrap">الموظف (المسؤول)</th>
                    <th className="px-5 py-4 text-xs font-black text-neutral-400 tracking-wider whitespace-nowrap">نوع الحركة</th>
                    <th className="px-5 py-4 text-xs font-black text-neutral-400 tracking-wider min-w-[220px]">التفاصيل والوصف</th>
                    <th className="px-5 py-4 text-xs font-black text-rose-500 tracking-wider min-w-[200px] bg-rose-50/30">قبل التعديل</th>
                    <th className="px-5 py-4 text-xs font-black text-emerald-600 tracking-wider min-w-[200px] bg-emerald-50/30">بعد التعديل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  <AnimatePresence initial={false}>
                    {filteredLogs.map((log, idx) => {
                      const diff = parseLogDiff(log);

                      let badgeStyle = 'bg-indigo-50 text-indigo-700 border-indigo-100';
                      if (log.action.includes('حذف')) {
                        badgeStyle = 'bg-rose-50 text-rose-700 border-rose-100';
                      } else if (log.action.includes('تعديل')) {
                        badgeStyle = 'bg-amber-50 text-amber-700 border-amber-100';
                      } else if (log.action.includes('إضافة') || log.action.includes('إنشاء') || log.action.includes('تأكيد')) {
                        badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-100';
                      } else if (log.action.includes('دفع') || log.action.includes('تسليم')) {
                        badgeStyle = 'bg-sky-50 text-sky-700 border-sky-100';
                      } else if (log.action.includes('تسجيل دخول') || log.action.includes('دخول')) {
                        badgeStyle = 'bg-blue-50 text-blue-700 border-blue-100';
                      }

                      return (
                        <motion.tr 
                          key={log.id}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(idx * 0.02, 0.3) }}
                          className="hover:bg-neutral-50/30 transition-colors"
                        >
                          {/* Date and Time */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              <Clock size={14} className="text-neutral-400 shrink-0" />
                              <span className="text-xs font-black text-neutral-700 whitespace-nowrap">{formatTime(log.createdAt)}</span>
                              <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded whitespace-nowrap">
                                {formatDayName(log.createdAt)}
                              </span>
                              <span className="text-[10px] font-bold text-neutral-500 bg-neutral-100 px-1.5 py-0.5 rounded whitespace-nowrap">
                                {formatDate(log.createdAt)}
                              </span>
                            </div>
                          </td>

                          {/* Operator & Phone/Device */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2.5 whitespace-nowrap">
                              <div className="w-7 h-7 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-black text-xs whitespace-nowrap shrink-0">
                                {log.operator ? log.operator.slice(0, 2) : 'مد'}
                              </div>
                              <div className="flex flex-col">
                                <span className="text-xs font-black text-neutral-800 whitespace-nowrap">{log.operator || 'المدير'}</span>
                                <span className="text-[10px] font-bold text-neutral-500 flex items-center gap-1 mt-0.5 whitespace-nowrap">
                                  <Smartphone size={11} className="shrink-0 text-indigo-500" />
                                  {log.deviceInfo || getDeviceSummary()}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Action Type */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-black border whitespace-nowrap ${badgeStyle}`}>
                              {log.action}
                            </span>
                          </td>

                          {/* Details */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <p className="text-xs font-bold text-neutral-700 leading-relaxed whitespace-nowrap">
                              {formatAmountsInText(log.details)}
                            </p>
                          </td>

                          {/* Before Edit Column */}
                          <td className="px-5 py-4 bg-rose-50/10 whitespace-nowrap">
                            {diff.beforeFields.length > 0 ? (
                              <div className="space-y-1.5">
                                {diff.beforeFields.map((f, i) => (
                                  <div key={i} className="text-[11px] flex items-center gap-1.5 bg-rose-50 border border-rose-100/80 rounded-lg px-2.5 py-1 text-rose-900 shadow-2xs whitespace-nowrap">
                                    <span className="font-bold text-rose-500/90 whitespace-nowrap shrink-0">{f.label}:</span>
                                    <span className="font-semibold whitespace-nowrap text-rose-900">{formatAmountsInText(f.value)}</span>
                                  </div>
                                ))}
                              </div>
                            ) : diff.beforeSummary !== '-' ? (
                              <div className="text-[11px] font-bold text-rose-800 bg-rose-50 border border-rose-100 px-2.5 py-1 rounded-lg whitespace-nowrap">
                                {formatAmountsInText(diff.beforeSummary)}
                              </div>
                            ) : (
                              <span className="text-neutral-300 font-mono text-xs px-2 whitespace-nowrap">-</span>
                            )}
                          </td>

                          {/* After Edit Column */}
                          <td className="px-5 py-4 bg-emerald-50/10 whitespace-nowrap">
                            {diff.afterFields.length > 0 ? (
                              <div className="space-y-1.5">
                                {diff.afterFields.map((f, i) => (
                                  <div key={i} className="text-[11px] flex items-center gap-1.5 bg-emerald-50 border border-emerald-100/80 rounded-lg px-2.5 py-1 text-emerald-900 shadow-2xs whitespace-nowrap">
                                    <span className="font-bold text-emerald-600/90 whitespace-nowrap shrink-0">{f.label}:</span>
                                    <span className="font-semibold whitespace-nowrap text-emerald-950">{formatAmountsInText(f.value)}</span>
                                  </div>
                                ))}
                              </div>
                            ) : diff.afterSummary !== '-' ? (
                              <div className={`text-[11px] font-bold px-2.5 py-1 rounded-lg whitespace-nowrap ${
                                diff.afterSummary === 'تم الحذف' 
                                  ? 'bg-rose-50 border border-rose-100 text-rose-700' 
                                  : 'bg-emerald-50 border border-emerald-100 text-emerald-800'
                              }`}>
                                {formatAmountsInText(diff.afterSummary)}
                              </div>
                            ) : (
                              <span className="text-neutral-300 font-mono text-xs px-2 whitespace-nowrap">-</span>
                            )}
                          </td>

                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Export Options Modal (Excel / PDF) */}
        <AnimatePresence>
          {showExportModal && (
            <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-neutral-100 space-y-6"
              >
                <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                      <Download size={22} />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-neutral-900">تنزيل وتصدير التقرير</h3>
                      <p className="text-xs font-bold text-neutral-400">اختر صيغة الملف المناسبة للتنزيل ({filteredLogs.length} حركة)</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowExportModal(false)}
                    className="w-8 h-8 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-500 flex items-center justify-center transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-3">
                  {/* Excel Export Option */}
                  <button
                    onClick={handleExportExcel}
                    className="w-full text-right p-4 rounded-2xl border border-emerald-100 bg-emerald-50/40 hover:bg-emerald-50 transition-all flex items-center gap-4 group cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/20 group-hover:scale-105 transition-transform shrink-0">
                      <FileSpreadsheet size={24} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-black text-emerald-950">تصدير كملف Excel (.xlsx)</h4>
                        <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">موصى به</span>
                      </div>
                      <p className="text-xs font-medium text-emerald-800/80 mt-1 leading-relaxed">
                        تنزيل جدول الحركات بالكامل في جدول بيانات Excel منظم يحتوي على كافة التفاصيل وخانات قبل/بعد التعديل.
                      </p>
                    </div>
                  </button>

                  {/* PDF Export Option */}
                  <button
                    onClick={handlePrintPDF}
                    className="w-full text-right p-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 hover:bg-indigo-50 transition-all flex items-center gap-4 group cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20 group-hover:scale-105 transition-transform shrink-0">
                      <FileText size={24} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-black text-indigo-950">تصدير أو طباعة PDF (.pdf)</h4>
                        <span className="text-[10px] font-black bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md">رسمي</span>
                      </div>
                      <p className="text-xs font-medium text-indigo-800/80 mt-1 leading-relaxed">
                        إنشاء نسخة PDF جودة عالية جاهزة للطباعة أو التنزيل تحتوي على الجداول والأعمدة وتفاصيل قبل/بعد التعديل.
                      </p>
                    </div>
                  </button>
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => setShowExportModal(false)}
                    className="w-full py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-black text-xs rounded-xl transition-all"
                  >
                    إلغاء
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Clear Logs Confirmation Modal */}
        <AnimatePresence>
          {showClearConfirm && (
            <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-neutral-100 text-center space-y-6"
              >
                <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
                  <Trash2 size={28} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-black text-neutral-800">تأكيد مسح السجل بالكامل؟</h3>
                  <p className="text-xs font-bold text-neutral-400 leading-relaxed">
                    هذا الإجراء سيقوم بحذف جميع حركات وعمليات الموظفين نهائياً من الذاكرة. لا يمكن التراجع عن هذه العملية!
                  </p>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={handleClearLogs}
                    className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl shadow-lg shadow-rose-600/20 transition-all active:scale-[0.98]"
                  >
                    نعم، مسح السجل
                  </button>
                  <button
                    onClick={() => setShowClearConfirm(false)}
                    className="flex-1 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-600 font-black text-xs rounded-xl transition-all active:scale-[0.98]"
                  >
                    إلغاء
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}

