import { 
  Package, 
  Search, 
  ChevronDown, 
  CheckCircle2, 
  X, 
  ChevronLeft,
  Building2,
  Clock,
  User,
  Trash2,
  Truck
} from 'lucide-react';
import { Fragment, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Good, Customer, PassagerShipment, Passager, ShipmentStatus, PassagerShipmentItem, Dispatch } from '../types';

interface ArrivedItemDetail extends PassagerShipmentItem {
  passagerName: string;
  passagerId: string;
  arrivalDate: number;
  shipmentId: string;
  shipmentNumber?: string;
}

interface ContentGroup {
  contentId: string;
  contentName: string;
  goodId?: string;
  unit: 'weight' | 'piece';
  totalReceived: number;
  totalShortages: number;
  totalInTurkeyOrTransit: number;
  totalWeight: number;
  originalQty: number;
  availableQty: number;
  totalDispatched: number;
  details: ArrivedItemDetail[];
  totalSaisie: number;
}

interface WarehouseLine {
  customerCode: string;
  groupItems: ArrivedItemDetail[];
  contents: ContentGroup[];
  latestArrival: number;
}

interface AlgeriaWarehousePageProps {
  passagerShipments: PassagerShipment[];
  goods: Good[];
  customers: Customer[];
  passagers: Passager[];
  setView: (view: any) => void;
  dispatches?: Dispatch[];
  onSetDispatchTarget?: (target: { customerCode: string, contents: any[] } | null) => void;
  onDeleteRow?: (customerCode: string) => void;
}

export default function AlgeriaWarehousePage({ 
  passagerShipments, 
  goods, 
  customers, 
  passagers,
  setView,
  dispatches = [],
  onSetDispatchTarget,
  onDeleteRow
}: AlgeriaWarehousePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const sortedShipmentsForNumbers = [...passagerShipments].sort((a, b) => a.createdAt - b.createdAt);
  const getShipmentNumber = (id: string, passagerId: string) => {
    const shipment = sortedShipmentsForNumbers.find(s => s.id === id);
    if (shipment?.shipmentNumber) return shipment.shipmentNumber;
    const normalSorted = sortedShipmentsForNumbers.filter(s => !s.isShortageShipment);
    const globalIdx = normalSorted.findIndex(s => s.id === id);
    const passagerSorted = normalSorted.filter(s => s.passagerId === passagerId);
    const passagerIdx = passagerSorted.findIndex(s => s.id === id);
    
    if (globalIdx !== -1) {
      return `${String(globalIdx + 1).padStart(2, '0')}/${String(passagerIdx + 1).padStart(2, '0')}`;
    }
    return 'SH';
  };

  const normalizeName = (name: string) => {
    return (name || '').replace(/[\s]*\((سطر النواقص|نواقص|نقص - Shortage|نقص|Shortage)\)/gi, "").trim();
  };

  // 1. Gather all data from all shipments
  const warehouseItemsByCustomer = passagerShipments.reduce((acc, shipment) => {
    const p = passagers.find(pass => pass.id === shipment.passagerId);
    
    shipment.items.forEach(item => {
      const good = goods.find(g => g.id === item.warehouseGoodId);
      if (!good) return;
      const customerCode = good.customerCode;

      if (!acc[customerCode]) {
        acc[customerCode] = {
          customerCode,
          items: []
        };
      }

      // Add item if it has confirmed arrival OR it is a shortage
      if (item.isArrivalConfirmed || (item.receivedQuantity !== undefined && item.receivedQuantity > 0) || item.isShortageLine) {
        acc[customerCode].items.push({
          ...item,
          passagerName: p?.fullName || 'غير معروف',
          passagerId: shipment.passagerId,
          arrivalDate: shipment.arrivedAt || shipment.createdAt,
          shipmentId: shipment.id,
          shipmentNumber: shipment.shipmentNumber
        });
      }

      // Add resolutions (brought items)
      if (item.resolutions) {
        item.resolutions.forEach(res => {
          if (res.type === 'brought') {
            acc[customerCode].items.push({
              ...item,
              id: res.id,
              quantity: res.quantity,
              receivedQuantity: res.quantity,
              weight: res.weightOrQty,
              pricePerUnit: res.unitPrice,
              isArrivalConfirmed: true,
              isShortageLine: false,
              passagerName: p?.fullName || 'غير معروف',
              passagerId: shipment.passagerId,
              arrivalDate: res.resolvedAt,
              shipmentId: shipment.id,
              shipmentNumber: (shipment.shipmentNumber ? `${shipment.shipmentNumber} (نقص)` : undefined)
            });
          }
        });
      }
    });
    return acc;
  }, {} as Record<string, { customerCode: string, items: ArrivedItemDetail[] }>);

  // 2. Convert to list and calculate totals per content
  const warehouseLines: WarehouseLine[] = Object.values(warehouseItemsByCustomer).map(group => {
    const customerGoods = goods.filter(g => g.customerCode === group.customerCode);
    const contentsMap: Record<string, ContentGroup> = {};
    
    // Initialize from Goods to track original expectations
    customerGoods.forEach(good => {
      if (good.contents) {
        good.contents.forEach(c => {
          const normName = normalizeName(c.name);
          if (!contentsMap[normName]) {
            contentsMap[normName] = {
              contentId: normName,
              contentName: normName,
              goodId: good.id,
              unit: 'piece',
              totalReceived: 0,
              totalShortages: 0,
              totalInTurkeyOrTransit: 0,
              originalQty: 0,
              totalWeight: 0,
              availableQty: 0,
              totalDispatched: 0,
              details: [],
              totalSaisie: 0
            };
          }
          contentsMap[normName].originalQty += c.quantity;
        });
      }
    });

    // Add items (confirmed arrived or shortages)
    group.items.forEach(item => {
      const matchName = normalizeName(item.contentName || 'بدون اسم');
      if (!contentsMap[matchName]) {
        contentsMap[matchName] = {
          contentId: matchName,
          contentName: matchName,
          goodId: item.warehouseGoodId,
          unit: item.unit || 'weight',
          totalReceived: 0,
          totalShortages: 0,
          totalInTurkeyOrTransit: 0,
          originalQty: 0,
          totalWeight: 0,
          availableQty: 0,
          totalDispatched: 0,
          details: [],
          totalSaisie: 0
        };
      }

      const content = contentsMap[matchName];
      if (item.isArrivalConfirmed || (item.receivedQuantity !== undefined && item.receivedQuantity > 0)) {
        const received = item.receivedQuantity !== undefined ? item.receivedQuantity : item.quantity;
        content.totalReceived += received;
        content.totalWeight += (item.weight || 0);
        content.details.push(item);
        if (item.unit) content.unit = item.unit;
      }
    });

    // Calculate Shortages and Transit/Turkey remaining and Saisie
    Object.values(contentsMap).forEach(c => {
      let globalShortages = 0;
      let globalSaisie = 0;
      passagerShipments.forEach(s => {
        s.items?.forEach(i => {
          const good = customerGoods.find(g => g.id === i.warehouseGoodId);
          if (good && normalizeName(i.contentName) === c.contentName) {
            // A shortage is anything marked as shortageLine or in a shortageShipment
            // OR if a shipment is ARRIVED but this item was missing some quantity
            if (s.isShortageShipment || i.isShortageLine) {
              const resolved = (i.resolutions || []).reduce((sum, r) => sum + r.quantity, 0);
              globalShortages += Math.max(0, i.quantity - (i.receivedQuantity || 0) - resolved);
            } else if (s.status === ShipmentStatus.ARRIVED && !i.isArrivalConfirmed) {
                // Should not happen with current logic but good as safety
                globalShortages += i.quantity;
            }

            // Sum up Saisie resolutions
            const saisied = (i.resolutions || []).filter(r => r.type === 'saisied').reduce((sum, r) => sum + r.quantity, 0);
            globalSaisie += saisied;
          }
        });
      });
      c.totalShortages = globalShortages;
      c.totalSaisie = globalSaisie;

      // In Turkey/Transit = Original - Total Received - Total Shortages - Total Saisie
      c.totalInTurkeyOrTransit = Math.max(0, c.originalQty - c.totalReceived - c.totalShortages - c.totalSaisie);

      // Dispatched items
      const dispatchedAmount = (dispatches || [])
        .filter(d => (d.customerCode || '').trim() === (group.customerCode || '').trim())
        .flatMap(d => d.items)
        .filter(i => normalizeName(i.contentName) === c.contentName)
        .reduce((s, i) => s + i.quantity, 0);

      c.totalDispatched = dispatchedAmount;
      c.availableQty = Math.max(0, c.totalReceived - dispatchedAmount);
    });

    const isFullyEmpty = Object.values(contentsMap).every(c => 
      c.totalReceived === 0 && c.totalWeight === 0 && c.totalShortages === 0 && c.totalInTurkeyOrTransit === 0 && c.totalSaisie === 0
    );

    return {
      customerCode: group.customerCode,
      groupItems: group.items,
      contents: Object.values(contentsMap).filter(c => 
        c.totalReceived > 0 || c.totalWeight > 0 || c.totalShortages > 0 || c.originalQty > 0 || c.totalInTurkeyOrTransit > 0 || c.totalSaisie > 0
      ),
      latestArrival: group.items.length > 0 ? Math.max(...group.items.map(s => s.arrivalDate)) : 0,
      isFullyEmpty
    };
  }).filter(line => 
    !line.isFullyEmpty && line.customerCode.includes(searchQuery)
  ).sort((a, b) => b.latestArrival - a.latestArrival);

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-10 pb-32" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex items-center gap-4">
          <button 
            onClick={() => setView('home')}
            className="w-12 h-12 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-blue-600 hover:border-blue-100 transition-all shadow-sm"
          >
            <ChevronLeft size={24} className="rotate-180" />
          </button>
          <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center shadow-xl shadow-blue-100">
            <Building2 size={28} className="text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-neutral-900 tracking-tight">مخزن الجزائر</h1>
            <p className="text-neutral-900 font-bold text-sm">البضائع الواصلة للجزائر والقابلة للتسليم</p>
          </div>
        </header>

        <div className="bg-white rounded-[2.5rem] shadow-xl shadow-neutral-100 border border-neutral-100 overflow-hidden">
          <div className="p-8 border-b border-neutral-50">
            <div className="relative group">
              <Search className="absolute right-6 top-1/2 -translate-y-1/2 text-neutral-300 group-focus-within:text-blue-500 transition-colors" size={22} />
              <input
                type="text"
                placeholder="البحث بكود الزبون أو اسم المحل..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pr-16 pl-6 py-5 bg-neutral-50 border-none rounded-3xl focus:ring-4 focus:ring-blue-50 transition-all text-neutral-900 font-bold text-lg placeholder:text-neutral-300"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse table-fixed">
              <thead>
                <tr className="bg-neutral-50/50 border-b border-rose-200">
                  <th className="w-16 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">التفاصيل</th>
                  <th className="w-16 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">الزبون</th>
                  <th className="w-32 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">إجمالي الواصل</th>
                  <th className="w-32 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">الباقي في المخزن</th>
                  <th className="w-32 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">تم إرساله</th>
                  <th className="w-28 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">النواقص</th>
                  <th className="w-24 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">السيزي</th>
                  <th className="w-28 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">لم تصل بعد</th>
                  <th className="w-24 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">الإرسال</th>
                  <th className="w-16 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-200">
                {warehouseLines.map((line) => {
                  const isExpanded = expandedId === line.customerCode;
                  const customer = customers.find(c => c.id === line.customerCode);

                  return (
                    <Fragment key={line.customerCode}>
                      <tr 
                        className={`group transition-colors ${isExpanded ? 'bg-blue-50/30' : 'hover:bg-neutral-50/50'} border-b border-rose-200`}
                      >
                        <td 
                          onClick={() => setExpandedId(isExpanded ? null : line.customerCode)}
                          className="px-2 py-5 whitespace-nowrap text-center text-neutral-900 cursor-pointer"
                        >
                          <div className={`mx-auto p-1.5 rounded-lg transition-colors w-fit ${isExpanded ? 'bg-blue-100 text-blue-600' : 'bg-neutral-100 text-neutral-400 group-hover:text-blue-500'}`}>
                            <ChevronDown size={16} className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
                          </div>
                        </td>
                        <td 
                          onClick={() => setExpandedId(isExpanded ? null : line.customerCode)}
                          className="px-2 py-5 whitespace-nowrap cursor-pointer"
                        >
                          <div className="flex flex-col items-center">
                            <span className="text-xl font-black text-red-600 bg-red-50 px-2.5 py-0.5 rounded-lg border border-red-100/50 shadow-sm">
                              {line.customerCode}
                            </span>
                            {customer?.fullName && (
                              <span className="text-[10px] font-bold text-neutral-900 truncate max-w-[60px] mt-1">
                                {customer.fullName}
                              </span>
                            )}
                          </div>
                        </td>
                        <td 
                          onClick={() => setExpandedId(isExpanded ? null : line.customerCode)}
                          className="px-2 py-5 cursor-pointer"
                        >
                          <div className="flex flex-col gap-1 items-center">
                            {line.contents.filter(c => c.totalReceived > 0 || c.totalWeight > 0).map((c, idx) => (
                              <div key={idx} className="flex items-center gap-2 bg-neutral-50 px-2 py-1 rounded-lg border border-neutral-200 w-fit shrink-0">
                                <span className="text-[14px] font-black text-neutral-700">
                                  {c.totalReceived}
                                </span>
                                <span className="text-[10px] font-bold text-neutral-500 truncate max-w-[70px]">{c.contentName}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td 
                          onClick={() => setExpandedId(isExpanded ? null : line.customerCode)}
                          className="px-2 py-5 cursor-pointer"
                        >
                          <div className="flex flex-col gap-1 items-center">
                            {line.contents.filter(c => c.totalReceived > 0 || c.totalWeight > 0).map((c, idx) => (
                              <div key={idx} className={`flex items-center gap-2 px-2 py-1 rounded-lg border w-fit shrink-0 ${c.availableQty > 0 ? 'bg-emerald-50 border-emerald-100' : 'bg-neutral-50 border-neutral-100 opacity-50'}`}>
                                <span className={`text-[14px] font-black ${c.availableQty > 0 ? 'text-emerald-700' : 'text-neutral-500'}`}>
                                  {c.availableQty}
                                </span>
                                <span className={`text-[10px] font-bold ${c.availableQty > 0 ? 'text-emerald-600' : 'text-neutral-400'} truncate max-w-[70px]`}>{c.contentName}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td 
                          onClick={() => setExpandedId(isExpanded ? null : line.customerCode)}
                          className="px-2 py-5 cursor-pointer"
                        >
                          <div className="flex flex-col gap-1 items-center">
                            {line.contents.filter(c => c.totalDispatched > 0).map((c, idx) => (
                              <div key={idx} className="flex items-center gap-2 bg-indigo-50 px-2 py-1 rounded-lg border border-indigo-100 w-fit shrink-0">
                                <span className="text-[14px] font-black text-indigo-700">
                                  {c.totalDispatched}
                                </span>
                                <span className="text-[10px] font-bold text-indigo-600 truncate max-w-[70px]">{c.contentName}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td 
                          onClick={() => setExpandedId(isExpanded ? null : line.customerCode)}
                          className="px-2 py-5 cursor-pointer"
                        >
                          <div className="flex flex-col items-center gap-1">
                            {line.contents.filter(c => c.totalShortages > 0).map((c, idx) => (
                              <div key={idx} className="flex items-center gap-2 bg-rose-50 px-2 py-1 rounded-lg border border-rose-100 w-fit shrink-0">
                                <span className="text-[14px] font-black text-rose-700">
                                  {c.totalShortages}
                                </span>
                                <span className="text-[10px] font-bold text-rose-600 truncate max-w-[60px]">{c.contentName}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td 
                          onClick={() => setExpandedId(isExpanded ? null : line.customerCode)}
                          className="px-2 py-5 cursor-pointer"
                        >
                          <div className="flex flex-col items-center gap-1">
                            {line.contents.filter(c => (c.totalSaisie || 0) > 0).map((c, idx) => (
                              <div key={idx} className="flex items-center gap-2 bg-purple-50 px-2 py-1 rounded-lg border border-purple-100 w-fit shrink-0">
                                <span className="text-[14px] font-black text-purple-700">
                                  {c.totalSaisie}
                                </span>
                                <span className="text-[10px] font-bold text-purple-600 truncate max-w-[50px]">{c.contentName}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td 
                          onClick={() => setExpandedId(isExpanded ? null : line.customerCode)}
                          className="px-2 py-5 cursor-pointer"
                        >
                          <div className="flex flex-col items-center gap-1">
                            {line.contents.filter(c => c.totalInTurkeyOrTransit > 0).map((c, idx) => (
                              <div key={idx} className="flex items-center gap-2 bg-amber-50 px-2 py-1 rounded-lg border border-amber-100 w-fit shrink-0">
                                <span className="text-[14px] font-black text-amber-700">
                                  {c.totalInTurkeyOrTransit}
                                </span>
                                <span className="text-[10px] font-bold text-amber-600 truncate max-w-[60px]">{c.contentName}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="px-2 py-5 whitespace-nowrap text-center">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onSetDispatchTarget) {
                                onSetDispatchTarget({
                                  customerCode: line.customerCode.trim(),
                                  contents: line.contents // Pass all contents, not just those with availableQty > 0
                                });
                              }
                            }}
                            className="bg-indigo-100 text-indigo-700 px-2 py-1.5 flex items-center justify-center gap-1 rounded-xl text-xs font-bold w-full hover:bg-indigo-600 hover:text-white transition-colors"
                          >
                            إرسال
                          </button>
                        </td>
                        <td className="px-2 py-5 whitespace-nowrap text-center">
                          <div className="flex justify-center" onClick={e => e.stopPropagation()}>
                            {deleteConfirmId && deleteConfirmId.trim() === line.customerCode.trim() ? (
                              <div className="flex flex-col gap-1 min-w-[60px]">
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteRow?.(line.customerCode.trim());
                                    setDeleteConfirmId(null);
                                  }}
                                  className="bg-red-600 text-white text-[10px] font-black px-2 py-1 rounded-lg hover:bg-red-700 transition-colors shadow-sm"
                                >
                                  تأكيد
                                </button>
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeleteConfirmId(null);
                                  }}
                                  className="bg-neutral-100 text-neutral-600 text-[10px] font-bold px-2 py-1 rounded-lg hover:bg-neutral-200 transition-colors"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteConfirmId(line.customerCode);
                                }}
                                className="p-2 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                title="حذف السطر"
                              >
                                <Trash2 size={20} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.tr
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                          >
                            <td colSpan={10} className="p-0 border-b border-neutral-100 bg-blue-50/10">
                              <div className="p-6 overflow-hidden">
                                <div className="space-y-6 max-w-6xl mx-auto">
                                  {/* Arrival History */}
                                  <div className="bg-white border text-neutral-900 border-neutral-100 shadow-sm rounded-[2rem] overflow-hidden flex flex-col w-full h-full">
                                    <div className="px-6 py-5 border-b border-neutral-50 flex items-center justify-between bg-neutral-50/50">
                                      <h4 className="text-sm font-black text-neutral-900 flex items-center gap-2">
                                        <Clock size={16} className="text-blue-500" />
                                        سجل وصول البضاعة (التفاصيل من المسافرين)
                                      </h4>
                                    </div>
                                    <div className="p-6 overflow-x-auto">
                                      <div className="flex gap-4 min-w-max pb-2">
                                        {line.contents.filter(c => c.details.length > 0).map((content, cIdx) => (
                                          <div key={cIdx} className="w-64 bg-white rounded-2xl border border-neutral-100 shadow-sm flex flex-col shrink-0 overflow-hidden">
                                            <div className="px-4 py-3 border-b border-neutral-50 flex items-center justify-between bg-neutral-50/50">
                                              <span className="text-xs font-black text-neutral-900 truncate ml-1">{content.contentName}</span>
                                            </div>
                                            <div className="flex-1 p-2 space-y-1.5 min-h-[100px] max-h-[250px] overflow-y-auto">
                                              {content.details.map((item, idx) => (
                                                <div key={idx} className="flex items-center justify-between text-[11px] px-3 py-2.5 rounded-xl border border-neutral-100/50 bg-neutral-50 mb-1 last:mb-0">
                                                  <div className="flex items-center gap-2">
                                                    <span className="text-[11px] font-black text-indigo-600 font-mono">#{getShipmentNumber(item.shipmentId, item.passagerId)}</span>
                                                    <span className="font-bold text-neutral-600 truncate italic max-w-[80px]">{item.passagerName}</span>
                                                  </div>
                                                  <span className="text-[12px] font-black px-1.5 py-0.5 rounded-md border bg-white text-neutral-900 border-neutral-100 shrink-0">
                                                    {item.receivedQuantity ?? item.quantity}
                                                  </span>
                                                </div>
                                              ))}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Goods In Transit (في الطريق - قيد تأكيد الوصول) */}
                                  {(() => {
                                    // Extract all in-transit items for this customer code
                                    const inTransitItems: Array<{
                                      shipmentId: string;
                                      shipmentNumber?: string;
                                      passagerId: string;
                                      passagerName: string;
                                      contentName: string;
                                      quantity: number;
                                      unit?: 'weight' | 'piece';
                                    }> = [];

                                    passagerShipments.forEach(s => {
                                      const p = passagers.find(pass => pass.id === s.passagerId);
                                      s.items?.forEach(i => {
                                        const good = goods.find(g => g.id === i.warehouseGoodId);
                                        if (good && (good.customerCode || '').trim() === line.customerCode.trim()) {
                                          if (!i.isArrivalConfirmed && !i.isShortageLine && !i.isHistorical) {
                                            inTransitItems.push({
                                              shipmentId: s.id,
                                              shipmentNumber: getShipmentNumber(s.id, s.passagerId),
                                              passagerId: s.passagerId,
                                              passagerName: p?.fullName || 'غير معروف',
                                              contentName: normalizeName(i.contentName),
                                              quantity: i.quantity,
                                              unit: i.unit
                                            });
                                          }
                                        }
                                      });
                                    });

                                    // Group in-transit items by contentName
                                    const inTransitByContent: Record<string, typeof inTransitItems> = {};
                                    inTransitItems.forEach(item => {
                                      if (!inTransitByContent[item.contentName]) {
                                        inTransitByContent[item.contentName] = [];
                                      }
                                      inTransitByContent[item.contentName].push(item);
                                    });

                                    const contentNames = Object.keys(inTransitByContent);

                                    return (
                                      <div className="bg-white border text-neutral-900 border-amber-200 shadow-sm rounded-[2rem] overflow-hidden flex flex-col w-full h-full">
                                        <div className="px-6 py-5 border-b border-amber-100 flex items-center justify-between bg-amber-50/50">
                                          <h4 className="text-sm font-black text-amber-900 flex items-center gap-2">
                                            <Truck size={18} className="text-amber-600" />
                                            البضاعة التي في الطريق (قيد تأكيد الوصول)
                                            {inTransitItems.length > 0 && (
                                              <span className="text-xs font-black text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full font-mono mr-2">
                                                {inTransitItems.length}
                                              </span>
                                            )}
                                          </h4>
                                        </div>
                                        <div className="p-6 overflow-x-auto">
                                          {contentNames.length > 0 ? (
                                            <div className="flex gap-4 min-w-max pb-2">
                                              {contentNames.map((cName, cIdx) => (
                                                <div key={cIdx} className="w-64 bg-white rounded-2xl border border-amber-100 shadow-sm flex flex-col shrink-0 overflow-hidden">
                                                  <div className="px-4 py-3 border-b border-amber-50 flex items-center justify-between bg-amber-50/40">
                                                    <span className="text-xs font-black text-amber-900 truncate ml-1">{cName}</span>
                                                    <span className="text-[10px] font-black text-amber-700 bg-amber-100/70 px-2 py-0.5 rounded-md font-mono">
                                                      مجموع: {inTransitByContent[cName].reduce((s, it) => s + it.quantity, 0)}
                                                    </span>
                                                  </div>
                                                  <div className="flex-1 p-2 space-y-1.5 min-h-[80px] max-h-[250px] overflow-y-auto">
                                                    {inTransitByContent[cName].map((item, idx) => (
                                                      <div key={idx} className="flex items-center justify-between text-[11px] px-3 py-2.5 rounded-xl border border-amber-100 bg-amber-50/30 mb-1 last:mb-0">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                          <span className="text-[11px] font-black text-amber-700 font-mono shrink-0">#{item.shipmentNumber}</span>
                                                          <span className="font-bold text-neutral-700 truncate italic max-w-[90px]" title={item.passagerName}>
                                                            {item.passagerName}
                                                          </span>
                                                        </div>
                                                        <span className="text-[12px] font-black px-1.5 py-0.5 rounded-md border bg-white text-amber-900 border-amber-200 shrink-0 font-mono">
                                                          {item.quantity}
                                                        </span>
                                                      </div>
                                                    ))}
                                                  </div>
                                                </div>
                                              ))}
                                            </div>
                                          ) : (
                                            <p className="text-xs font-bold text-neutral-400 italic text-center py-2">
                                              لا توجد بضاعة في الطريق لهذا الكود حالياً (جميع البضائع الشاحنة وصلت وتم تأكيدها)
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })()}

                                  {/* Saisie History */}
                                  {line.contents.some(c => (c.totalSaisie || 0) > 0) && (
                                    <div className="bg-white border text-neutral-900 border-neutral-100 shadow-sm rounded-[2rem] overflow-hidden flex flex-col w-full h-full">
                                      <div className="px-6 py-5 border-b border-neutral-50 flex items-center justify-between bg-neutral-50/50">
                                        <h4 className="text-sm font-black text-neutral-900 flex items-center gap-2">
                                          <div className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                                          البضائع المحجوزة لدى الجمارك (السيزي Saisie)
                                        </h4>
                                      </div>
                                      <div className="p-6 overflow-x-auto">
                                        <div className="flex gap-4 min-w-max pb-2">
                                          {line.contents.filter(c => (c.totalSaisie || 0) > 0).map((content, cIdx) => {
                                            // Extract all Saisie resolutions for this content
                                            const saisieDetails: Array<{
                                              shipmentId: string;
                                              passagerId: string;
                                              passagerName: string;
                                              quantity: number;
                                              resolvedAt: number;
                                            }> = [];

                                            passagerShipments.forEach(s => {
                                              const p = passagers.find(pass => pass.id === s.passagerId);
                                              s.items?.forEach(i => {
                                                const good = goods.find(g => g.id === i.warehouseGoodId);
                                                if (good && good.customerCode === line.customerCode && normalizeName(i.contentName) === content.contentName) {
                                                  i.resolutions?.forEach(r => {
                                                    if (r.type === 'saisied') {
                                                      saisieDetails.push({
                                                        shipmentId: s.id,
                                                        passagerId: s.passagerId,
                                                        passagerName: p?.fullName || 'غير معروف',
                                                        quantity: r.quantity,
                                                        resolvedAt: r.resolvedAt
                                                      });
                                                    }
                                                  });
                                                }
                                              });
                                            });

                                            return (
                                              <div key={cIdx} className="w-64 bg-white rounded-2xl border border-neutral-100 shadow-sm flex flex-col shrink-0 overflow-hidden">
                                                <div className="px-4 py-3 border-b border-neutral-50 flex items-center justify-between bg-neutral-50/50">
                                                  <span className="text-xs font-black text-neutral-900 truncate ml-1">{content.contentName}</span>
                                                </div>
                                                <div className="flex-1 p-2 space-y-1.5 min-h-[100px] max-h-[250px] overflow-y-auto">
                                                  {saisieDetails.map((detail, idx) => (
                                                    <div key={idx} className="flex items-center justify-between text-[11px] px-3 py-2.5 rounded-xl border border-purple-100/50 bg-purple-50/30 mb-1 last:mb-0">
                                                      <div className="flex items-center gap-2">
                                                        <span className="text-[11px] font-black text-purple-600 font-mono">#{getShipmentNumber(detail.shipmentId, detail.passagerId)}</span>
                                                        <span className="font-bold text-neutral-600 truncate italic max-w-[80px]">{detail.passagerName}</span>
                                                      </div>
                                                      <span className="text-[12px] font-black px-1.5 py-0.5 rounded-md border bg-white text-purple-700 border-purple-100 shrink-0">
                                                        {detail.quantity}
                                                      </span>
                                                    </div>
                                                  ))}
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </motion.tr>
                        )}
                      </AnimatePresence>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {warehouseLines.length === 0 && (
            <div className="bg-white p-12 text-center">
              <Package size={48} className="mx-auto text-neutral-200 mb-4" />
              <h2 className="text-xl font-bold text-neutral-900 mb-2">لا توجد بضائع واصلة حتى الآن</h2>
              <p className="text-neutral-500 text-sm">البضائع تظهر هنا بعد تأكيد وصولها بنجاح.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
