import { 
  Package, 
  ChevronDown, 
  CheckCircle2, 
  X, 
  ClipboardList, 
  PlusCircle,
  FileEdit,
  Trash2
} from 'lucide-react';
import { Fragment } from 'react';
import { motion } from 'motion/react';
import { Good, Customer, WarehouseContent, PassagerShipment, Passager } from '../types';

interface WarehousePageProps {
  goods: Good[];
  customers: Customer[];
  passagerShipments: PassagerShipment[];
  passagers: Passager[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  expandedGoodId: string | null;
  setExpandedGoodId: (id: string | null) => void;
  setActiveWarehouseItem: (item: Good) => void;
  getRemainingQuantity: (goodId: string, contentId: string, originalQuantity: number) => number;
  onDeleteGood: (id: string) => void;
  setView: (view: any) => void;
}

export default function WarehousePage({ 
  goods, 
  customers, 
  passagerShipments,
  passagers,
  searchQuery, 
  setSearchQuery, 
  expandedGoodId, 
  setExpandedGoodId, 
  setActiveWarehouseItem,
  getRemainingQuantity,
  onDeleteGood,
  setView
}: WarehousePageProps) {
  const getPackageTypeLabel = (type: string) => {
    switch (type) {
      case 'KOLI': return 'كولي';
      case 'CHAWAL': return 'شوال';
      case 'POCHET': return 'ساشي';
      case 'FRAK': return 'فراك';
      default: return type;
    }
  };

  const filteredGoods = goods.filter(g => {
    const hasContents = g.contents && g.contents.length > 0;
    if (hasContents) {
      const allZero = g.contents!.every(content => {
        const remaining = getRemainingQuantity(g.id, content.id, content.quantity);
        return remaining === 0;
      });
      if (allZero) {
        // Keep visible if there's a surplus in any shipment
        const hasSurplus = passagerShipments.some(shipment => 
          shipment.items.some(item => 
            item.warehouseGoodId === g.id && 
            (item.receivedQuantity || 0) > item.quantity
          )
        );
        if (!hasSurplus) return false;
      }
    }
    return true;
  });

  const sortedShipments = [...passagerShipments].sort((a, b) => a.createdAt - b.createdAt);
  const getShipmentNumber = (id: string) => {
    const shipment = sortedShipments.find(s => s.id === id);
    if (shipment?.shipmentNumber) return shipment.shipmentNumber;
    const normalSorted = sortedShipments.filter(s => !s.isShortageShipment);
    const globalIdx = normalSorted.findIndex(s => s.id === id);
    const passagerSorted = normalSorted.filter(s => s.passagerId === shipment?.passagerId);
    const passagerIdx = passagerSorted.findIndex(s => s.id === id);
    
    if (globalIdx !== -1) {
      return `${String(globalIdx + 1).padStart(2, '0')}/${String(passagerIdx + 1).padStart(2, '0')}`;
    }
    return 'SH';
  };

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-10" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex items-center gap-4">
          <button 
            onClick={() => setView('home')}
            className="w-12 h-12 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-amber-600 hover:border-amber-100 transition-all shadow-sm"
          >
            <ChevronDown size={24} className="rotate-90" />
          </button>
          <div className="w-14 h-14 bg-amber-600 rounded-2xl flex items-center justify-center shadow-xl shadow-amber-100">
            <Package size={28} className="text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-neutral-900 tracking-tight">مخزن تركيا</h1>
            <p className="text-neutral-900 font-bold text-sm">متابعة محتويات الطرود وتوزيعها</p>
          </div>
        </header>

        <div className="bg-white rounded-[2.5rem] shadow-xl shadow-neutral-100 border border-neutral-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-right border-collapse table-fixed">
              <thead>
                <tr className="bg-neutral-50/50 border-b border-red-200/60">
                  <th className="relative w-14 px-1 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">
                    الحالة
                    <div className="absolute left-0 top-3 bottom-3 w-[1px] bg-neutral-200/80" />
                  </th>
                  <th className="relative w-20 px-1 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">
                    الزبون
                    <div className="absolute left-0 top-3 bottom-3 w-[1px] bg-neutral-200/80" />
                  </th>
                  <th className="relative w-28 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">
                    نوع البضاعة
                    <div className="absolute left-0 top-3 bottom-3 w-[1px] bg-neutral-200/80" />
                  </th>
                  <th className="relative w-32 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">
                    المحتويات الأصلية
                    <div className="absolute left-0 top-3 bottom-3 w-[1px] bg-neutral-200/80" />
                  </th>
                  <th className="relative w-20 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">
                    الباقي
                    <div className="absolute left-0 top-3 bottom-3 w-[1px] bg-neutral-200/80" />
                  </th>
                  <th className="relative w-24 px-2 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">
                    الإجراء
                    <div className="absolute left-0 top-3 bottom-3 w-[1px] bg-neutral-200/80" />
                  </th>
                  <th className="w-24 px-1 py-4 text-[10px] font-black text-neutral-900 uppercase tracking-widest text-center whitespace-nowrap">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-red-200/60">
                {filteredGoods.map((item) => {
                  const hasContents = item.contents && item.contents.length > 0;
                  const isExpanded = expandedGoodId === item.id;

                  return (
                    <Fragment key={item.id}>
                      <tr 
                        onClick={() => setExpandedGoodId(isExpanded ? null : item.id)}
                        className={`group cursor-pointer transition-colors ${isExpanded ? 'bg-amber-50/30' : 'hover:bg-neutral-50/50'}`}
                      >
                        <td className="relative px-1 py-5 whitespace-nowrap text-center text-neutral-900">
                          <div className="flex items-center justify-center gap-1.5 font-bold">
                            <div className={`p-1 rounded-lg transition-colors ${isExpanded ? 'bg-amber-100 text-amber-600' : 'text-neutral-300 group-hover:text-neutral-400'}`}>
                              <ChevronDown size={14} className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
                            </div>
                            {hasContents ? (
                              <div className="flex items-center justify-center text-emerald-500 bg-emerald-50 w-6 h-6 rounded-full font-black">
                                <CheckCircle2 size={14} />
                              </div>
                            ) : (
                              <div className="flex items-center justify-center text-rose-300 bg-rose-50 w-6 h-6 rounded-full">
                                <X size={14} />
                              </div>
                            )}
                          </div>
                          <div className="absolute left-0 top-4 bottom-4 w-[1px] bg-neutral-200/80" />
                        </td>
                        <td className="relative px-1 py-5 whitespace-nowrap">
                          <div className="flex flex-col items-center">
                            <span className="text-xl font-black text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-100/50 shadow-sm">
                              {item.customerCode}
                            </span>
                            {customers.find(c => c.id === item.customerCode)?.fullName && (
                              <span className="text-[7px] font-bold text-neutral-900 truncate max-w-[60px]">
                                {customers.find(c => c.id === item.customerCode)?.fullName}
                              </span>
                            )}
                          </div>
                          <div className="absolute left-0 top-4 bottom-4 w-[1px] bg-neutral-200/80" />
                        </td>
                        <td className="relative px-2 py-5 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-sm font-black text-neutral-900 group-hover:text-amber-600 transition-colors truncate">{item.storeName}</span>
                            <div className="flex items-center gap-1 mt-1">
                              <span className="text-amber-600 font-extrabold text-[13px]">{item.packageCount}</span>
                              <span className="text-neutral-600 font-black text-[11px]">{getPackageTypeLabel(item.packageType)}</span>
                            </div>
                          </div>
                          <div className="absolute left-0 top-4 bottom-4 w-[1px] bg-neutral-200/80" />
                        </td>
                        <td className="relative px-2 py-5">
                          <div className="flex flex-col items-center gap-0.5">
                            {hasContents ? (
                              item.contents!.map((content, idx) => (
                                <div key={idx} className="flex items-center gap-1.5 text-neutral-900 leading-tight">
                                  <span className="text-sm font-black">{content.quantity}</span>
                                  <span className="text-[11px] font-bold text-black">{content.name}</span>
                                </div>
                              ))
                            ) : (
                              <span className="text-[10px] font-bold text-neutral-300 tracking-tighter">غير مفصل</span>
                            )}
                          </div>
                          <div className="absolute left-0 top-4 bottom-4 w-[1px] bg-neutral-200/80" />
                        </td>
                        <td className="relative px-2 py-5 cursor-default" onClick={e => e.stopPropagation()}>
                          <div className="flex flex-col items-center gap-0.5">
                            {hasContents ? (
                              item.contents!.map((content, idx) => {
                                const remaining = getRemainingQuantity(item.id, content.id, content.quantity);
                                return (
                                  <div key={idx} className="flex items-center gap-1.5 leading-tight">
                                    <span className={`text-sm font-black whitespace-nowrap ${remaining < 0 ? 'text-rose-600' : remaining > 0 ? 'text-amber-600' : 'text-neutral-300'}`} dir="ltr">
                                      {remaining < 0 ? `-${Math.abs(remaining)}` : remaining}
                                    </span>
                                    <span className="text-[11px] font-black text-black">{content.name}</span>
                                  </div>
                                );
                              })
                            ) : (
                              <span className="text-[10px] font-bold text-neutral-200">-</span>
                            )}
                          </div>
                          <div className="absolute left-0 top-4 bottom-4 w-[1px] bg-neutral-200/80" />
                        </td>
                        <td className="relative px-2 py-5 whitespace-nowrap text-center" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => setActiveWarehouseItem(item)}
                              className={`p-2 rounded-xl transition-all border shrink-0 ${
                                hasContents 
                                  ? 'bg-white text-blue-600 border-blue-100 hover:bg-blue-50' 
                                  : 'bg-amber-600 text-white border-amber-600 hover:bg-amber-700 shadow-sm'
                              }`}
                              title={hasContents ? "تعديل المحتويات" : "إضافة محتويات"}
                            >
                              {hasContents ? <FileEdit size={16} /> : <PlusCircle size={16} />}
                            </button>
                            <button
                              onClick={() => onDeleteGood(item.id)}
                              className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors shrink-0"
                              title="حذف السجل"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                          <div className="absolute left-0 top-4 bottom-4 w-[1px] bg-neutral-200/80" />
                        </td>
                        <td className="px-1 py-5 whitespace-nowrap text-center">
                          {(() => {
                            const dateObj = new Date(item.createdAt);
                            const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
                            const timeStr = dateObj.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
                            return (
                              <span className="text-[10px] font-black text-neutral-900 tracking-tighter flex flex-col items-center">
                                <span>{dateStr}</span>
                                <span className="text-neutral-400 font-bold text-[8px] mt-0.5">{timeStr}</span>
                              </span>
                            );
                          })()}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-amber-50/10">
                          <td colSpan={7} className="px-6 py-4">
                            <div className="bg-white rounded-2xl border border-amber-100/50 shadow-sm overflow-hidden">
                              <div className="bg-neutral-50 px-4 py-3 border-b border-neutral-100">
                                <h4 className="text-[11px] font-black text-neutral-900 flex items-center gap-2">
                                  <ClipboardList size={14} className="text-amber-500" />
                                  تفاصيل توزيع البضاعة
                                </h4>
                              </div>
                              <div className="p-4 bg-neutral-50/10 overflow-x-auto">
                                <div className="flex flex-row items-stretch gap-4 min-w-max pb-2">
                                {hasContents ? (
                                  item.contents!.map(content => {
                                      const assignments = passagerShipments
                                        .filter(s => !s.isShortageShipment)
                                        .flatMap(shipment => {
                                          const passager = passagers.find(p => p.id === shipment.passagerId);
                                          return (shipment.items || [])
                                            .filter(i => i.warehouseGoodId === item.id && i.contentId === content.id && !i.isShortageLine)
                                            .map(i => ({
                                              passagerName: passager?.fullName || 'غير معروف',
                                              quantity: i.quantity,
                                              ticketNo: getShipmentNumber(shipment.id)
                                            }));
                                        });

                                      const remaining = getRemainingQuantity(item.id, content.id, content.quantity);

                                      return (
                                        <div key={content.id} className="w-40 bg-white rounded-2xl border border-neutral-100 shadow-sm flex flex-col shrink-0">
                                          <div className="px-4 py-3 border-b border-neutral-50 flex items-center justify-between bg-neutral-50/50">
                                            <span className="text-xs font-black text-neutral-900 truncate ml-1">{content.name}</span>
                                            <div className="flex flex-col items-end shrink-0">
                                              <span className="text-[9px] font-bold text-neutral-400">الإجمالي</span>
                                              <span className="text-sm font-black text-neutral-900">{content.quantity}</span>
                                            </div>
                                          </div>
                                          
                                          <div className="flex-1 p-2 space-y-1.5 min-h-[120px] max-h-[300px] overflow-y-auto">
                                            {assignments.length > 0 ? (
                                              assignments.map((a, idx) => (
                                                <div key={idx} className="flex items-center justify-between text-[11px] bg-neutral-50 px-2 py-1.5 rounded-lg border border-neutral-100/50">
                                                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                                    <span className="text-[11px] font-black text-indigo-600 font-mono shrink-0">{a.ticketNo}</span>
                                                    <span className="font-bold text-neutral-900 truncate italic">{a.passagerName}</span>
                                                  </div>
                                                  <span className="text-[13px] font-black text-neutral-900 bg-white px-1.5 py-0.5 rounded-md border border-neutral-100 shrink-0 ml-0.5">{a.quantity}</span>
                                                </div>
                                              ))
                                            ) : (
                                              <div className="h-full flex items-center justify-center text-neutral-300 font-bold text-[10px] italic">
                                                لا توجد توزيعات
                                              </div>
                                            )}
                                          </div>

                                          <div className="px-3 py-2.5 border-t border-amber-100 bg-amber-50/50 flex items-center justify-between mt-auto">
                                            <span className="text-[9px] font-black text-amber-800 uppercase tracking-tighter">الباقي :</span>
                                            <span className={`text-base font-black ${remaining < 0 ? 'text-rose-600' : remaining > 0 ? 'text-amber-600' : 'text-neutral-400'}`}>
                                              {remaining}
                                            </span>
                                          </div>
                                        </div>
                                      );
                                    })
                                ) : (
                                  <div className="w-full text-center py-6">
                                    <p className="text-neutral-300 font-bold text-xs italic">يجب تفصيل المحتويات أولاً لرؤية التوزيع</p>
                                  </div>
                                )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}

                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
