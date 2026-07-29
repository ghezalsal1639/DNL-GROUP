import React, { useState, useMemo } from 'react';
import { 
  X, 
  Printer, 
  CheckSquare, 
  Square, 
  Calendar, 
  TrendingUp, 
  Receipt, 
  Package, 
  Briefcase, 
  Coins,
  FileSpreadsheet
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  PassagerShipment, 
  Dispatch, 
  Good, 
  Transfer, 
  PassagerExchange, 
  TreasuryTransaction, 
  Passager,
  Currency,
  ShipmentStatus
} from '../types';
import { 
  calculateFIFOForCustomer, 
  calculateFIFOMatchedShipments 
} from '../financialUtils';
import { calculateCurrencyProfitsStatsAdvanced } from '../profitsUtils';

interface MonthlyProfitsModalProps {
  isOpen: boolean;
  onClose: () => void;
  shipments: PassagerShipment[];
  dispatches: Dispatch[];
  goods: Good[];
  transfers: Transfer[];
  exchanges: PassagerExchange[];
  treasuryTransactions: TreasuryTransaction[];
  passagers: Passager[];
}

export interface MonthlyProfitData {
  monthKey: string; // YYYY-MM
  monthName: string;
  shippingProfit: number;
  cartonProfit: number;
  saisieProfit: number;
  currencyProfit: number;
  expenses: number;
  netProfit: number;
}

const getMonthKey = (dateInput: number | string | Date): string => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

const formatMonthName = (monthKey: string): string => {
  if (!monthKey) return '';
  const [yearStr, monthStr] = monthKey.split('-');
  const monthNum = parseInt(monthStr, 10);
  const monthNames = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو',
    'يوليو', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];
  if (monthNum >= 1 && monthNum <= 12) {
    return `${monthNames[monthNum - 1]} ${yearStr}`;
  }
  return monthKey;
};

export default function MonthlyProfitsModal({
  isOpen,
  onClose,
  shipments,
  dispatches,
  goods,
  transfers,
  exchanges,
  treasuryTransactions,
  passagers
}: MonthlyProfitsModalProps) {

  // --- Calculate Monthly Profits Breakdown ---
  const monthlyStats = useMemo(() => {
    const monthMap: Record<string, {
      shippingProfit: number;
      cartonProfit: number;
      saisieProfit: number;
      currencyProfit: number;
      expenses: number;
    }> = {};

    const getOrCreateMonth = (key: string) => {
      if (!key) return null;
      if (!monthMap[key]) {
        monthMap[key] = {
          shippingProfit: 0,
          cartonProfit: 0,
          saisieProfit: 0,
          currencyProfit: 0,
          expenses: 0
        };
      }
      return monthMap[key];
    };

    // Helper: normalize
    const normalize = (name: string) => name?.trim().toLowerCase() || '';

    // 1. Dispatch Item Costs (FIFO)
    const dispatchItemCostBreakdown: Record<string, Record<string, number>> = {};
    const uniqueCustomerCodes = Array.from(new Set((dispatches || []).map(d => d.customerCode)));
    uniqueCustomerCodes.forEach(code => {
      const custFifoBreakdown = calculateFIFOForCustomer(code, shipments || [], goods || [], dispatches || []);
      Object.assign(dispatchItemCostBreakdown, custFifoBreakdown);
    });

    // 2. Process Dispatches (Shipping Profit & Carton Fee)
    (dispatches || []).forEach(d => {
      const mKey = getMonthKey(d.createdAt || (d as any).date);
      const m = getOrCreateMonth(mKey);
      if (!m) return;

      // Carton Fee
      m.cartonProfit += (d.cartonFee || 0);

      // Shipping Profit
      const itemCosts = dispatchItemCostBreakdown[d.id] || {};
      let totalRevenue = 0;
      let totalCost = 0;

      if (d.calculationGroups && d.calculationGroups.length > 0) {
        d.calculationGroups.forEach(group => {
          const groupMetric = parseFloat(group.val1) || 0;
          const groupPrice = parseFloat(group.val2) || 0;
          const groupTotalRevenue = groupMetric * groupPrice;
          const groupItemsTotalQty = group.items.reduce((sum, i) => sum + i.quantity, 0);

          group.items.forEach(item => {
            const itemRevenue = (item.quantity / (groupItemsTotalQty || 1)) * groupTotalRevenue;
            const normContent = normalize(item.contentName);
            const totalQtyForContentInDispatch = d.calculationGroups?.reduce((sum, g) => 
              sum + g.items.filter(i => normalize(i.contentName) === normContent).reduce((s, i) => s + i.quantity, 0)
            , 0) || 1;

            const portion = item.quantity / totalQtyForContentInDispatch;
            const itemTotalCost = (itemCosts[normContent] || 0) * portion;

            totalRevenue += itemRevenue;
            totalCost += itemTotalCost;
          });
        });
      } else {
        const revenueExcludingCarton = (d.totalAmount || 0) - (d.cartonFee || 0);
        const totalQty = d.items.reduce((sum, i) => sum + i.quantity, 0);

        d.items.forEach(item => {
          const itemRevenue = (item.quantity / (totalQty || 1)) * revenueExcludingCarton;
          const normContent = normalize(item.contentName);
          const totalQtyForContentInDispatch = d.items.filter(i => normalize(i.contentName) === normContent).reduce((s, i) => s + i.quantity, 0) || 1;
          const portion = item.quantity / totalQtyForContentInDispatch;
          const itemTotalCost = (itemCosts[normContent] || 0) * portion;

          totalRevenue += itemRevenue;
          totalCost += itemTotalCost;
        });
      }

      m.shippingProfit += (totalRevenue - totalCost);
    });

    // 3. Process Shipments (Saisie Profit)
    (shipments || []).forEach(shipment => {
      const mKey = getMonthKey(shipment.createdAt);
      const m = getOrCreateMonth(mKey);
      
      shipment.items.forEach(item => {
        if (item.resolutions) {
          item.resolutions.forEach(res => {
            if (res.type === 'saisied') {
              const passTotal = res.totalAmount || 0;
              const custPrice = res.customerPricePerPiece || 0;
              const custTotal = res.customerTotalAmount || (res.quantity * custPrice);
              if (m) {
                m.saisieProfit += (passTotal - custTotal);
              }
            }
          });
        }
      });
    });

    // 4. Process Currency Exchange Profits
    const currencyStats = calculateCurrencyProfitsStatsAdvanced(
      goods || [],
      transfers || [],
      exchanges || [],
      treasuryTransactions || [],
      passagers || []
    );

    if (currencyStats.details && Array.isArray(currencyStats.details)) {
      currencyStats.details.forEach((event: any) => {
        const mKey = getMonthKey(event.date);
        const m = getOrCreateMonth(mKey);
        if (m) {
          m.currencyProfit += (event.profit || 0);
        }
      });
    }

    // 5. Process Expenses (DA)
    (treasuryTransactions || []).forEach(tx => {
      const mKey = getMonthKey(tx.createdAt);
      const m = getOrCreateMonth(mKey);
      if (!m) return;

      if (tx.category === 'مصروف تركيا' || tx.category === 'مصروف الجزائر' || tx.category === 'مصاريف') {
        if (tx.office === 'turkey') {
          const related = treasuryTransactions.find(t => t.relatedGoodId === tx.id);
          m.expenses += related ? related.amount : (tx.currency === Currency.DA ? tx.amount : 0);
        } else {
          if (tx.currency === Currency.DA) {
            m.expenses += tx.amount;
          }
        }
      }
    });

    // Convert map to sorted array (newest month first)
    const sortedKeys = Object.keys(monthMap).sort((a, b) => b.localeCompare(a));

    const result: MonthlyProfitData[] = sortedKeys.map(mKey => {
      const data = monthMap[mKey];
      const net = (data.shippingProfit + data.cartonProfit + data.saisieProfit + data.currencyProfit) - data.expenses;
      return {
        monthKey: mKey,
        monthName: formatMonthName(mKey),
        shippingProfit: data.shippingProfit,
        cartonProfit: data.cartonProfit,
        saisieProfit: data.saisieProfit,
        currencyProfit: data.currencyProfit,
        expenses: data.expenses,
        netProfit: net
      };
    });

    return result;
  }, [shipments, dispatches, goods, transfers, exchanges, treasuryTransactions, passagers]);

  // Available month keys
  const allMonthKeys = useMemo(() => monthlyStats.map(m => m.monthKey), [monthlyStats]);

  // Selected Months state
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);

  // Sync selected months on open or when monthlyStats updates
  React.useEffect(() => {
    if (isOpen) {
      if (selectedMonths.length === 0 && allMonthKeys.length > 0) {
        setSelectedMonths([...allMonthKeys]);
      }
    }
  }, [isOpen, allMonthKeys]);

  const toggleMonth = (mKey: string) => {
    if (selectedMonths.includes(mKey)) {
      setSelectedMonths(selectedMonths.filter(k => k !== mKey));
    } else {
      setSelectedMonths([...selectedMonths, mKey]);
    }
  };

  const handleSelectAll = () => {
    if (selectedMonths.length === allMonthKeys.length) {
      setSelectedMonths([]);
    } else {
      setSelectedMonths([...allMonthKeys]);
    }
  };

  // Selected Months filtered data
  const selectedData = useMemo(() => {
    return monthlyStats.filter(m => selectedMonths.includes(m.monthKey));
  }, [monthlyStats, selectedMonths]);

  // Summary Totals
  const totals = useMemo(() => {
    return selectedData.reduce((acc, m) => {
      acc.shipping += m.shippingProfit;
      acc.carton += m.cartonProfit;
      acc.saisie += m.saisieProfit;
      acc.currency += m.currencyProfit;
      acc.expenses += m.expenses;
      acc.net += m.netProfit;
      return acc;
    }, { shipping: 0, carton: 0, saisie: 0, currency: 0, expenses: 0, net: 0 });
  }, [selectedData]);

  const formatNum = (val: number) => {
    return val.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  };

  // --- PDF Print Export Handler ---
  const handleExportPDF = () => {
    if (selectedData.length === 0) return;

    const monthNamesText = selectedData.map(m => m.monthName).join(' ، ');
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const grossProfit = totals.shipping + totals.carton + totals.saisie + totals.currency;

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="UTF-8">
        <title>تقرير الأرباح والفوائد الشهرية</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
          * { box-sizing: border-box; }
          body {
            font-family: 'Cairo', sans-serif;
            margin: 0;
            padding: 24px;
            background-color: #ffffff;
            color: #111827;
            direction: rtl;
          }
          .header {
            text-align: center;
            border-bottom: 2px solid #e5e7eb;
            padding-bottom: 16px;
            margin-bottom: 20px;
          }
          .header h1 {
            margin: 0;
            font-size: 22px;
            font-weight: 900;
            color: #047857;
          }
          .header p {
            margin: 6px 0 0;
            font-size: 13px;
            color: #6b7280;
            font-weight: 700;
          }
          .meta-info {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #f9fafb;
            border: 1px solid #e5e7eb;
            border-radius: 12px;
            padding: 12px 18px;
            margin-bottom: 20px;
            font-size: 12px;
            font-weight: 700;
          }
          .summary-cards {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 12px;
            margin-bottom: 24px;
          }
          .card {
            border-radius: 12px;
            padding: 14px;
            text-align: center;
            border: 1px solid #e5e7eb;
          }
          .card.gross {
            background: #eff6ff;
            border-color: #bfdbfe;
            color: #1e40af;
          }
          .card.expenses {
            background: #fff1f2;
            border-color: #fecdd3;
            color: #9f1239;
          }
          .card.net {
            background: #ecfdf5;
            border-color: #a7f3d0;
            color: #065f46;
          }
          .card .title {
            font-size: 11px;
            font-weight: 800;
            margin-bottom: 6px;
          }
          .card .value {
            font-size: 17px;
            font-weight: 900;
            font-family: monospace;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            font-size: 12px;
          }
          th, td {
            border: 1px solid #e5e7eb;
            padding: 10px 12px;
            text-align: right;
          }
          th {
            background-color: #f3f4f6;
            font-weight: 800;
            color: #374151;
          }
          tr:nth-child(even) {
            background-color: #f9fafb;
          }
          .grand-total {
            background-color: #047857 !important;
            color: #ffffff !important;
            font-weight: 900;
          }
          .grand-total td {
            border-color: #059669;
            color: #ffffff;
            font-size: 13px;
          }
          .footer {
            margin-top: 36px;
            border-top: 1px solid #e5e7eb;
            padding-top: 12px;
            text-align: center;
            font-size: 11px;
            color: #9ca3af;
            font-weight: 700;
          }
          @media print {
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>تقرير الفوائد والأرباح الشهرية</h1>
          <p>نظام إدارة الشحن (تركيا - الجزائر)</p>
        </div>

        <div class="meta-info">
          <div><strong>تاريخ التقرير:</strong> ${new Date().toLocaleDateString('ar-EG')} - ${new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</div>
          <div><strong>الفترة المحددة:</strong> ${selectedData.length} أشهر (${monthNamesText})</div>
        </div>

        <div class="summary-cards">
          <div class="card gross">
            <div class="title">مجموع الفوائد (قبل المصاريف)</div>
            <div class="value">${formatNum(grossProfit)}</div>
          </div>
          <div class="card expenses">
            <div class="title">مجموع المصاريف</div>
            <div class="value">${formatNum(totals.expenses)}</div>
          </div>
          <div class="card net">
            <div class="title">صافي الأرباح الإجمالي</div>
            <div class="value">${formatNum(totals.net)}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>الشهر</th>
              <th style="text-align: center;">فائدة الشحن</th>
              <th style="text-align: center;">حق الكرطون</th>
              <th style="text-align: center;">فائدة السيزي</th>
              <th style="text-align: center;">أرباح العملة</th>
              <th style="text-align: center;">المصاريف</th>
              <th style="text-align: left;">صافي الفائدة</th>
            </tr>
          </thead>
          <tbody>
            ${selectedData.map(m => `
              <tr>
                <td><strong>${m.monthName}</strong></td>
                <td style="text-align: center; font-family: monospace;">${formatNum(m.shippingProfit)}</td>
                <td style="text-align: center; font-family: monospace;">${formatNum(m.cartonProfit)}</td>
                <td style="text-align: center; font-family: monospace;">${formatNum(m.saisieProfit)}</td>
                <td style="text-align: center; font-family: monospace;">${formatNum(m.currencyProfit)}</td>
                <td style="text-align: center; font-family: monospace; color: #9f1239; font-weight: bold;">${formatNum(m.expenses)}</td>
                <td style="text-align: left; font-family: monospace; font-weight: bold; color: ${m.netProfit >= 0 ? '#065f46' : '#9f1239'};">
                  ${formatNum(m.netProfit)}
                </td>
              </tr>
            `).join('')}
            <tr class="grand-total">
              <td>المجموع الإجمالي (${selectedData.length} أشهر)</td>
              <td style="text-align: center; font-family: monospace;">${formatNum(totals.shipping)}</td>
              <td style="text-align: center; font-family: monospace;">${formatNum(totals.carton)}</td>
              <td style="text-align: center; font-family: monospace;">${formatNum(totals.saisie)}</td>
              <td style="text-align: center; font-family: monospace;">${formatNum(totals.currency)}</td>
              <td style="text-align: center; font-family: monospace;">${formatNum(totals.expenses)}</td>
              <td style="text-align: left; font-family: monospace;">${formatNum(totals.net)}</td>
            </tr>
          </tbody>
        </table>

        <div class="footer">
          برنامج إدارة الشحن وتتبع الفوائد والمصاريف — تقرير رسمي تم توليده آلياً
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir="rtl">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="bg-white border border-neutral-200 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden whitespace-nowrap"
        >
          {/* Modal Header */}
          <div className="p-5 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/50">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-100 text-emerald-800 rounded-2xl">
                <Printer size={22} />
              </div>
              <div>
                <h3 className="text-lg font-black text-neutral-900">تقرير الفوائد والأرباح الشهرية (PDF)</h3>
                <p className="text-xs font-bold text-neutral-400 mt-0.5">اختر أشهراً محددة لمعاينة وتصدير تقرير أرباح النشاط</p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:text-neutral-800 hover:bg-neutral-200 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {/* Modal Content */}
          <div className="p-6 overflow-y-auto space-y-6">
            
            {/* 1. Month Selector Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar size={18} className="text-emerald-600" />
                  <span className="text-sm font-black text-neutral-800">الأشهر المتاحة للتحديد:</span>
                </div>
                <button 
                  onClick={handleSelectAll}
                  className="flex items-center gap-1.5 text-xs font-black text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100 hover:bg-emerald-100 transition-colors"
                >
                  {selectedMonths.length === allMonthKeys.length ? (
                    <>
                      <CheckSquare size={16} />
                      إلغاء تحديد الكل
                    </>
                  ) : (
                    <>
                      <Square size={16} />
                      تحديد كافة الأشهر ({allMonthKeys.length})
                    </>
                  )}
                </button>
              </div>

              {allMonthKeys.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {monthlyStats.map(m => {
                    const isSelected = selectedMonths.includes(m.monthKey);
                    return (
                      <button
                        key={m.monthKey}
                        onClick={() => toggleMonth(m.monthKey)}
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition-all border ${
                          isSelected 
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' 
                            : 'bg-neutral-50 text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                        }`}
                      >
                        {isSelected ? <CheckSquare size={15} /> : <Square size={15} />}
                        <span>{m.monthName}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-neutral-400 italic py-2">لا توجد بيانات شهرية مسجلة حالياً.</p>
              )}
            </div>

            {/* 2. Selected Totals Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-blue-50/80 border border-blue-100 rounded-2xl p-3.5 space-y-1">
                <span className="text-[11px] font-bold text-blue-800">مجموع الفوائد (قبل المصاريف)</span>
                <div className="text-base font-black font-mono text-blue-950" dir="ltr">
                  {formatNum(totals.shipping + totals.carton + totals.saisie + totals.currency)}
                </div>
              </div>

              <div className="bg-rose-50/80 border border-rose-100 rounded-2xl p-3.5 space-y-1">
                <span className="text-[11px] font-bold text-rose-800">مجموع المصاريف (الجزائر وتركيا)</span>
                <div className="text-base font-black font-mono text-rose-950" dir="ltr">
                  {formatNum(totals.expenses)}
                </div>
              </div>

              <div className="bg-emerald-500 rounded-2xl p-3.5 text-white space-y-1 shadow-md shadow-emerald-500/10">
                <span className="text-[11px] font-bold text-emerald-100">صافي الأرباح للأشهر المحددة</span>
                <div className="text-lg font-black font-mono text-white" dir="ltr">
                  {formatNum(totals.net)}
                </div>
              </div>
            </div>

            {/* 3. Detailed Monthly Breakdown Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-neutral-800">تفاصيل الأرباح والفوائد حسب الشهر</h4>
                <span className="text-[11px] font-bold text-neutral-400">تم تحديد {selectedData.length} من {allMonthKeys.length} أشهر</span>
              </div>

              {selectedData.length > 0 ? (
                <div className="border border-neutral-150 rounded-2xl overflow-x-auto bg-white shadow-sm">
                  <table className="w-full text-right border-collapse text-xs whitespace-nowrap">
                    <thead>
                      <tr className="bg-neutral-50 border-b border-neutral-150 text-neutral-500 font-black text-[10px] uppercase tracking-wider">
                        <th className="px-3.5 py-2.5">الشهر</th>
                        <th className="px-3.5 py-2.5 text-center">فائدة الشحن</th>
                        <th className="px-3.5 py-2.5 text-center">حق الكرطون</th>
                        <th className="px-3.5 py-2.5 text-center">فائدة السيزي</th>
                        <th className="px-3.5 py-2.5 text-center">أرباح العملة</th>
                        <th className="px-3.5 py-2.5 text-center text-rose-600 bg-rose-50/30">المصاريف</th>
                        <th className="px-3.5 py-2.5 text-left bg-emerald-50/30 text-emerald-900">صافي الفائدة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {selectedData.map(m => (
                        <tr key={m.monthKey} className="hover:bg-neutral-50/50 transition-colors">
                          <td className="px-3.5 py-2.5 font-bold text-neutral-900">{m.monthName}</td>
                          <td className="px-3.5 py-2.5 text-center font-mono text-neutral-700">{formatNum(m.shippingProfit)}</td>
                          <td className="px-3.5 py-2.5 text-center font-mono text-neutral-700">{formatNum(m.cartonProfit)}</td>
                          <td className="px-3.5 py-2.5 text-center font-mono text-neutral-700">{formatNum(m.saisieProfit)}</td>
                          <td className="px-3.5 py-2.5 text-center font-mono text-neutral-700">{formatNum(m.currencyProfit)}</td>
                          <td className="px-3.5 py-2.5 text-center font-mono text-rose-600 bg-rose-50/10 font-bold">{formatNum(m.expenses)}</td>
                          <td className="px-3.5 py-2.5 text-left font-mono font-black text-emerald-800 bg-emerald-50/20">{formatNum(m.netProfit)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-neutral-900 text-white font-black text-xs">
                        <td className="px-3.5 py-3">المجموع الإجمالي ({selectedData.length} أشهر)</td>
                        <td className="px-3.5 py-3 text-center font-mono">{formatNum(totals.shipping)}</td>
                        <td className="px-3.5 py-3 text-center font-mono">{formatNum(totals.carton)}</td>
                        <td className="px-3.5 py-3 text-center font-mono">{formatNum(totals.saisie)}</td>
                        <td className="px-3.5 py-3 text-center font-mono">{formatNum(totals.currency)}</td>
                        <td className="px-3.5 py-3 text-center font-mono text-rose-300">{formatNum(totals.expenses)}</td>
                        <td className="px-3.5 py-3 text-left font-mono text-emerald-300 text-sm">{formatNum(totals.net)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center bg-neutral-50 border border-neutral-200/80 rounded-2xl">
                  <p className="text-xs font-bold text-neutral-400">يرجى تحديد شهر واحد على الأقل لمعاينة وعرض التقرير.</p>
                </div>
              )}
            </div>

          </div>

          {/* Modal Footer */}
          <div className="p-4 border-t border-neutral-100 bg-neutral-50/50 flex items-center justify-between">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-neutral-200 text-neutral-600 font-bold text-xs hover:bg-neutral-100 transition-colors"
            >
              إلغاء
            </button>

            <button
              onClick={handleExportPDF}
              disabled={selectedData.length === 0}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs hover:bg-emerald-700 disabled:opacity-50 transition-all shadow-md shadow-emerald-600/10 active:scale-95"
            >
              <Printer size={16} />
              تنزيل / طباعة ملف PDF ({selectedData.length} أشهر)
            </button>
          </div>

        </motion.div>
      </div>
    </AnimatePresence>
  );
}
