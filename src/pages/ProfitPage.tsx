import React, { useState } from 'react';
import { 
  ChevronLeft, 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Package,
  AlertCircle,
  BarChart3,
  ChevronDown,
  CheckCircle2,
  HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  PassagerShipment, 
  Dispatch, 
  TreasuryTransaction, 
  Currency, 
  ShipmentStatus,
  Good
} from '../types';
import { 
  calculateFIFOForCustomer,
  calculateFIFOMatchedShipments,
  getShipmentFinancials
} from '../financialUtils';
import { calculateShippingProfitsStats } from '../profitsUtils';

interface ProfitPageProps {
  onBack: () => void;
  shipments: PassagerShipment[];
  dispatches: Dispatch[];
  goods: Good[];
}

export default function ProfitPage({ onBack, shipments, dispatches, goods }: ProfitPageProps) {
  const [expandedDispatches, setExpandedDispatches] = useState<Record<string, boolean>>({});

  const toggleDispatch = (id: string) => {
    setExpandedDispatches(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // --- Helper: Normalize Names for Matching ---
  const normalize = (name: string) => name?.trim().toLowerCase() || '';

  // --- 1. Calculate Precise Cost per Piece (Customer-Specific) ---
  // We determine how much ONE PIECE costs for a SPECIFIC CUSTOMER from their specific shipments
  const customerContentCostMap: Record<string, { totalPieces: number; totalCostAllocation: number }> = {};

  shipments.filter(s => s.status === ShipmentStatus.ARRIVED).forEach(s => {
    const arrivedItems = s.items.filter(item => item.isArrivalConfirmed && !item.isShortageLine);
    
    // Find any brought resolutions
    const broughtResolutions: Array<{ res: any; item: any }> = [];
    s.items.forEach(item => {
      if (item.resolutions) {
        item.resolutions.forEach(res => {
          if (res.type === 'brought') {
            broughtResolutions.push({ res, item });
          }
        });
      }
    });

    // Total weight and pieces of only truly arrived/received items
    const shipmentTotalArrivedWeight = arrivedItems.reduce((sum, i) => sum + (i.weight || 0), 0) + 
      broughtResolutions.reduce((sum, r) => sum + (r.res.weightOrQty || 0), 0);

    const shipmentTotalArrivedPieces = arrivedItems.reduce((sum, i) => sum + (i.receivedQuantity ?? i.quantity), 0) + 
      broughtResolutions.reduce((sum, r) => sum + r.res.quantity, 0);

    const totalPaid = s.paidAmount || 0;

    // 1. Process standard arrived items
    arrivedItems.forEach(item => {
      const good = goods.find(g => g.id === item.warehouseGoodId);
      const customerCode = good?.customerCode || 'UNKNOWN';
      const key = `${normalize(customerCode)}:${normalize(item.contentName)}`;
      
      if (!customerContentCostMap[key]) {
        customerContentCostMap[key] = { totalPieces: 0, totalCostAllocation: 0 };
      }

      let itemCostAllocation = 0;
      const actualQty = item.receivedQuantity ?? item.quantity;

      if (item.pricePerUnit && item.pricePerUnit > 0) {
        if (item.unit === 'weight') {
          itemCostAllocation = (item.weight || 0) * item.pricePerUnit;
        } else {
          itemCostAllocation = actualQty * item.pricePerUnit;
        }
      } else if (totalPaid > 0) {
        if (shipmentTotalArrivedWeight > 0) {
          itemCostAllocation = ((item.weight || 0) / shipmentTotalArrivedWeight) * totalPaid;
        } else if (shipmentTotalArrivedPieces > 0) {
          itemCostAllocation = (actualQty / shipmentTotalArrivedPieces) * totalPaid;
        }
      }

      customerContentCostMap[key].totalPieces += actualQty;
      customerContentCostMap[key].totalCostAllocation += itemCostAllocation;
    });

    // 2. Process brought resolutions (they also arrived at the warehouse)
    broughtResolutions.forEach(({ res, item }) => {
      const good = goods.find(g => g.id === item.warehouseGoodId);
      const customerCode = good?.customerCode || 'UNKNOWN';
      const key = `${normalize(customerCode)}:${normalize(item.contentName)}`;

      if (!customerContentCostMap[key]) {
        customerContentCostMap[key] = { totalPieces: 0, totalCostAllocation: 0 };
      }

      const resQty = res.quantity;
      const resCost = res.totalAmount || ((res.weightOrQty || res.quantity) * (res.unitPrice || 0));

      customerContentCostMap[key].totalPieces += resQty;
      customerContentCostMap[key].totalCostAllocation += resCost;
    });
  });

  // --- Precalculate FIFO costs for all dispatches ---
  const dispatchItemCostBreakdown: Record<string, Record<string, number>> = {};
  const dispatchMatchedShipmentsMap: Record<string, string[]> = {};
  const uniqueCustomerCodes = Array.from(new Set(dispatches.map(d => d.customerCode)));
  uniqueCustomerCodes.forEach(code => {
    const custFifoBreakdown = calculateFIFOForCustomer(code, shipments, goods, dispatches);
    Object.assign(dispatchItemCostBreakdown, custFifoBreakdown);

    const matchedMap = calculateFIFOMatchedShipments(code, shipments, goods, dispatches);
    Object.assign(dispatchMatchedShipmentsMap, matchedMap);
  });

  // --- 2. Calculate Revenue and Realized Profit per Dispatch (كل إرسالية سطر مستقل) ---
  interface DispatchProfitStat {
    dispatchId: string;
    customerCode: string;
    createdAt: number;
    revenue: number;
    cost: number;
    totalQty: number;
    isAllSettled: boolean;
    items: { name: string; qty: number; totalRevenue: number; totalCost: number; profit: number }[];
  }

  const dispatchProfitStats: DispatchProfitStat[] = dispatches.map(d => {
    const itemCosts = dispatchItemCostBreakdown[d.id] || {};
    const matchedShipmentIds = dispatchMatchedShipmentsMap[d.id] || [];

    const isAllSettled = d.isPaid === true;

    const stat: DispatchProfitStat = {
      dispatchId: d.id,
      customerCode: d.customerCode,
      createdAt: d.createdAt,
      revenue: 0,
      cost: 0,
      totalQty: 0,
      isAllSettled,
      items: []
    };

    // Core Revenue Calculation (Excluding Carton Fees as requested)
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

          stat.revenue += itemRevenue;
          stat.cost += itemTotalCost;
          stat.totalQty += item.quantity;
          stat.items.push({
            name: item.contentName,
            qty: item.quantity,
            totalRevenue: itemRevenue,
            totalCost: itemTotalCost,
            profit: itemRevenue - itemTotalCost
          });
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

        stat.revenue += itemRevenue;
        stat.cost += itemTotalCost;
        stat.totalQty += item.quantity;
        stat.items.push({
          name: item.contentName,
          qty: item.quantity,
          totalRevenue: itemRevenue,
          totalCost: itemTotalCost,
          profit: itemRevenue - itemTotalCost
        });
      });
    }

    return stat;
  });

  // Sort by date descending
  dispatchProfitStats.sort((a, b) => b.createdAt - a.createdAt);

  const formatPrice = (price: number) => {
    return price.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  };

  const stats = calculateShippingProfitsStats(shipments, dispatches, goods);
  const totalRevenue = stats.totalRevenue;
  const totalCost = stats.totalCost;
  const totalProfit = stats.totalProfit;
  const confirmedProfit = stats.confirmedProfit;
  const pendingProfit = stats.pendingProfit;

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-10" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <button 
              onClick={onBack}
              className="w-12 h-12 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-emerald-600 hover:border-emerald-100 transition-all shadow-sm"
            >
              <ChevronLeft size={24} className="rotate-180" />
            </button>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center shadow-xl shadow-emerald-100">
                <TrendingUp size={28} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-neutral-900 tracking-tight">جدول الأرباح</h1>
              </div>
            </div>
          </div>
        </header>

        {/* Global Summary Card */}
        <div className="bg-neutral-900 rounded-[2rem] p-6 text-white relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 blur-[100px] -mr-32 -mt-32 rounded-full" />
          
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
            <div className="space-y-1">
              <h2 className="text-neutral-400 font-black text-[9px] uppercase tracking-widest">إجمالي الأرباح (الكل)</h2>
              <div className="text-4xl font-black font-mono tracking-tighter text-white">
                {formatPrice(totalProfit)}
              </div>
            </div>

            <div className="space-y-1 md:border-r border-white/5 md:pr-6">
              <h2 className="text-emerald-400 font-black text-[9px] uppercase tracking-widest">أرباح مؤكدة (تم استلام المبلغ)</h2>
              <div className="text-3xl font-black font-mono tracking-tighter text-emerald-400">
                {formatPrice(confirmedProfit)}
              </div>
            </div>

            <div className="space-y-1 md:border-r border-white/5 md:pr-6">
              <h2 className="text-amber-400 font-black text-[9px] uppercase tracking-widest">أرباح معلقة (مزال لم يستلم)</h2>
              <div className="text-3xl font-black font-mono tracking-tighter text-amber-400">
                {formatPrice(pendingProfit)}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-6 md:pt-0 border-t md:border-t-0 md:border-r border-white/5 md:pr-6">
              <div>
                <div className="text-[9px] font-black text-neutral-500 uppercase tracking-widest mb-1">إجمالي المداخيل</div>
                <div className="text-lg font-black font-mono">{formatPrice(totalRevenue)}</div>
              </div>
              <div>
                <div className="text-[9px] font-black text-neutral-500 uppercase tracking-widest mb-1">إجمالي التكاليف</div>
                <div className="text-lg font-black font-mono text-rose-400">{formatPrice(totalCost)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Customer Table */}
        <div className="bg-white rounded-[2rem] border-2 border-neutral-100 overflow-hidden shadow-sm">
          <div className="px-8 py-4 border-b border-neutral-100 bg-neutral-50/30 flex items-center justify-between">
            <h3 className="text-lg font-black text-neutral-900 flex items-center gap-3">
              <BarChart3 size={20} className="text-emerald-600" />
              جدول الأرباح
            </h3>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-100">
                  <th className="px-8 py-4 text-[10px] font-black text-neutral-400 uppercase">المادة</th>
                  <th className="px-8 py-4 text-[10px] font-black text-neutral-400 uppercase border-r border-neutral-100/50">الكمية</th>
                  <th className="px-8 py-4 text-[10px] font-black text-neutral-400 uppercase border-r border-neutral-100/50">بكم مرسولة</th>
                  <th className="px-8 py-4 text-[10px] font-black text-neutral-400 uppercase border-r border-neutral-100/50">بكم مكلفة</th>
                  <th className="px-8 py-4 text-[10px] font-black text-neutral-400 uppercase border-r border-neutral-100/50">الربح</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {dispatchProfitStats.map((stat) => {
                  const isExpanded = expandedDispatches[stat.dispatchId];
                  const dispatchProfit = stat.revenue - stat.cost;
                  const isLoss = dispatchProfit < 0;
                  const dateStr = new Date(stat.createdAt).toLocaleDateString('ar-DZ', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                  });

                  return (
                    <React.Fragment key={stat.dispatchId}>
                      {/* Dispatch Summary Row */}
                      <tr 
                        onClick={() => toggleDispatch(stat.dispatchId)}
                        className={`cursor-pointer transition-all hover:bg-neutral-50/50 ${isExpanded ? 'bg-neutral-50' : ''}`}
                      >
                        <td className="px-8 py-5">
                          <div className="flex items-center gap-3">
                            <motion.div
                              animate={{ rotate: isExpanded ? 180 : 0 }}
                              className="text-neutral-400"
                            >
                              <ChevronDown size={18} />
                            </motion.div>
                            <span className="text-[17px] font-black text-red-600 bg-red-50/70 px-4 py-1.5 rounded-xl border border-red-100 shadow-sm">
                              {stat.customerCode}
                            </span>
                            <span className="text-xs text-neutral-400 font-mono">
                              ({dateStr})
                            </span>
                            {stat.isAllSettled ? (
                              <span className="text-[11px] font-black text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-100 flex items-center gap-1">
                                <CheckCircle2 size={12} className="text-emerald-500" />
                                مؤكدة
                              </span>
                            ) : (
                              <span className="text-[11px] font-black text-amber-600 bg-amber-50 px-2 py-1 rounded-lg border border-amber-100 flex items-center gap-1" title="لم يتم استلام كامل مبلغ الإرسالية بعد">
                                <HelpCircle size={12} className="text-amber-500" />
                                معلقة
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-8 py-5 border-r border-neutral-100/50 text-center font-mono text-sm font-bold text-neutral-500">
                          {stat.totalQty} قطعة
                        </td>
                        <td className="px-8 py-5 border-r border-neutral-100/50 text-center font-mono text-sm font-black text-indigo-600">
                          {formatPrice(stat.revenue)}
                        </td>
                        <td className="px-8 py-5 border-r border-neutral-100/50 text-center font-mono text-sm font-black text-rose-500">
                          {formatPrice(stat.cost)}
                        </td>
                        <td className={`px-8 py-5 border-r border-neutral-100/50 text-center font-mono text-lg font-black ${isLoss ? 'text-red-600' : 'text-emerald-600'}`}>
                          {formatPrice(dispatchProfit)}
                        </td>
                      </tr>

                      {/* Detail Items (Expanded) */}
                      <AnimatePresence>
                        {isExpanded && stat.items.map((item, idx) => {
                          const isItemLoss = item.profit < 0;
                          return (
                            <motion.tr 
                              key={`${stat.dispatchId}-${idx}`}
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="bg-white/40 border-b border-neutral-50 last:border-b-0"
                            >
                              <td className="px-12 py-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-1.5 h-1.5 rounded-full bg-neutral-300" />
                                  <div className="text-xs font-bold text-neutral-600">{item.name}</div>
                                </div>
                              </td>
                              <td className="px-8 py-3 border-r border-neutral-100/50 text-center font-mono text-[10px] font-bold text-neutral-400">
                                {item.qty} قطعة
                              </td>
                              <td className="px-8 py-3 border-r border-neutral-100/50 text-center font-mono text-[10px] font-bold text-indigo-400/80">
                                {formatPrice(item.totalRevenue)}
                              </td>
                              <td className="px-8 py-3 border-r border-neutral-100/50 text-center font-mono text-[10px] font-bold text-rose-400/80">
                                {formatPrice(item.totalCost)}
                              </td>
                              <td className={`px-8 py-3 border-r border-neutral-100/50 text-center font-mono text-[10px] font-black ${isItemLoss ? 'text-red-400' : 'text-neutral-400'}`}>
                                {formatPrice(item.profit)}
                              </td>
                            </motion.tr>
                          );
                        })}
                      </AnimatePresence>
                    </React.Fragment>
                  );
                })}
                {dispatchProfitStats.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-8 py-20 text-center text-neutral-400 font-bold italic">
                      لا توجد بيانات بضاعة مرسولة حالياً
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>


      </div>
    </div>
  );
}
