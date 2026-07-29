import { useState, useMemo } from 'react';
import { formatCentimes } from '../financialUtils';
import { 
  ClipboardList, 
  Search, 
  User, 
  Clock,
  ChevronLeft,
  FileText,
  AlertTriangle,
  Scale,
  TrendingUp,
  Coins,
  Receipt
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { PassagerShipment, Customer, Passager, Good, Currency, TreasuryTransaction } from '../types';

interface SaisiePageProps {
  passagerShipments: PassagerShipment[];
  customers: Customer[];
  passagers: Passager[];
  goods: Good[];
  treasuryTransactions: TreasuryTransaction[];
  setView: (view: any) => void;
}

export default function SaisiePage({
  passagerShipments,
  customers,
  passagers,
  goods,
  treasuryTransactions,
  setView
}: SaisiePageProps) {
  // Search/Filter state
  const [searchQuery, setSearchQuery] = useState('');

  // Extract Saisie rows dynamically from all passenger shipments
  const dynamicSaisieRows = useMemo(() => {
    const rawRows: any[] = [];

    (passagerShipments || []).forEach(shipment => {
      const passager = passagers.find(p => p.id === shipment.passagerId);
      const passagerName = passager?.fullName || 'غير معروف';
      const shipmentNumber = shipment.shipmentNumber || shipment.id.substring(0, 6);

      shipment.items.forEach(item => {
        const good = goods.find(g => g.id === item.warehouseGoodId);
        const customerCode = good?.customerCode || '—';
        const customer = customers.find(c => c.id === customerCode);
        const customerName = customer?.fullName || '—';

        if (item.resolutions) {
          item.resolutions.forEach(res => {
            if (res.type === 'saisied') {
              const passTotal = res.totalAmount || 0;
              const custPrice = res.customerPricePerPiece || 0;
              const custTotal = res.customerTotalAmount || (res.quantity * custPrice);
              const profit = passTotal - custTotal;

              rawRows.push({
                id: `saisie-${shipment.id}-${item.id}-${res.id}`,
                resId: res.id,
                shipmentId: shipment.id,
                shipmentNumber,
                customerCode,
                customerName,
                goodName: item.contentName,
                passagerId: shipment.passagerId,
                passagerName,
                price: passTotal,
                pricePerPiece: res.pricePerPiece || 0,
                customerPricePerPiece: custPrice,
                customerTotalAmount: custTotal,
                profit: profit,
                quantity: res.quantity,
                resolvedAt: res.resolvedAt,
              });
            }
          });
        }
      });
    });

    // Sort by resolution date (oldest first for FIFO distribution)
    const sortedRawRows = [...rawRows].sort((a, b) => a.resolvedAt - b.resolvedAt);

    // Get all Saisie payments from treasury
    const passengerPayments = (treasuryTransactions || [])
        .filter(tx => tx.category === 'تسديد دين سيزي مسافر');
    
    const customerPayments = (treasuryTransactions || [])
        .filter(tx => tx.category === 'تعويض سيزي (دفع)');

    // Tracking distributed balances per entity
    const pBalances: Record<string, number> = {};
    const cBalances: Record<string, number> = {};

    passengerPayments.forEach(tx => {
        const id = tx.passagerId || 'unknown';
        pBalances[id] = (pBalances[id] || 0) + tx.amount;
    });

    customerPayments.forEach(tx => {
        const id = tx.customerCode || 'unknown';
        cBalances[id] = (cBalances[id] || 0) + tx.amount;
    });

    // Distribute payments across rows
    const finalizedRows = sortedRawRows.map(row => {
        const pId = row.passagerId;
        const cId = row.customerCode;

        // Distribute to passenger (Income side)
        const pAvailable = pBalances[pId] || 0;
        const pNeeded = row.price;
        const pPaid = Math.min(pAvailable, pNeeded);
        pBalances[pId] = pAvailable - pPaid;

        // Distribute to customer (Expense side)
        const cAvailable = cBalances[cId] || 0;
        const cNeeded = row.customerTotalAmount;
        const cPaid = Math.min(cAvailable, cNeeded);
        cBalances[cId] = cAvailable - cPaid;

        return {
            ...row,
            paidFromPassenger: pPaid,
            remainingPassenger: Math.max(0, row.price - pPaid),
            paidToCustomer: cPaid,
            remainingCustomer: Math.max(0, row.customerTotalAmount - cPaid),
            realProfit: pPaid - cPaid
        };
    });

    // Final sort by latest resolution date (descending) for display
    return finalizedRows.sort((a, b) => b.resolvedAt - a.resolvedAt);
  }, [passagerShipments, passagers, goods, customers, treasuryTransactions]);

  // Filtered rows based on search
  const filteredRows = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return dynamicSaisieRows;

    return dynamicSaisieRows.filter(row => {
      return (
        String(row.customerCode || '').toLowerCase().includes(query) ||
        String(row.customerName || '').toLowerCase().includes(query) ||
        String(row.goodName || '').toLowerCase().includes(query) ||
        String(row.passagerName || '').toLowerCase().includes(query) ||
        String(row.shipmentNumber || '').toLowerCase().includes(query) ||
        String(row.note || '').toLowerCase().includes(query)
      );
    });
  }, [dynamicSaisieRows, searchQuery]);

  // Summaries
  const summaries = useMemo(() => {
    const totalPassengerSaisie = dynamicSaisieRows.reduce((sum, r) => sum + r.price, 0);
    const totalPassengerRemaining = dynamicSaisieRows.reduce((sum, r) => sum + r.remainingPassenger, 0);
    const totalCustomerSaisie = dynamicSaisieRows.reduce((sum, r) => sum + r.customerTotalAmount, 0);
    const totalCustomerRemaining = dynamicSaisieRows.reduce((sum, r) => sum + r.remainingCustomer, 0);
    const totalProfitSaisie = dynamicSaisieRows.reduce((sum, r) => sum + r.profit, 0);
    const totalRealProfit = dynamicSaisieRows.reduce((sum, r) => sum + r.realProfit, 0);
    const totalSeizedItems = dynamicSaisieRows.reduce((sum, r) => sum + r.quantity, 0);
    const uniquePassengers = new Set(dynamicSaisieRows.map(r => r.passagerId)).size;

    return {
      totalPassengerSaisie,
      totalPassengerRemaining,
      totalCustomerSaisie,
      totalCustomerRemaining,
      totalProfitSaisie,
      totalRealProfit,
      totalSeizedItems,
      uniquePassengers
    };
  }, [dynamicSaisieRows]);

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-10" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header */}
        <header className="flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <button 
              onClick={() => setView('accounting')}
              className="w-12 h-12 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-indigo-600 hover:border-indigo-100 transition-all shadow-sm shrink-0"
            >
              <ChevronLeft size={24} className="rotate-180" />
            </button>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-100 shrink-0">
                <ClipboardList size={28} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-neutral-900 tracking-tight">إدارة السيزي</h1>
              </div>
            </div>
          </div>
        </header>

        {/* Summaries Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Total Passenger Saisie */}
          <div className="bg-white p-4 rounded-3xl border border-neutral-100 shadow-xl shadow-neutral-100/30 flex items-center gap-4">
            <div className="w-10 h-10 bg-red-50 text-red-600 rounded-xl flex items-center justify-center shrink-0">
              <Receipt size={20} />
            </div>
            <div>
              <p className="text-[10px] font-black text-neutral-400 uppercase tracking-wider leading-none">ديون المسافرين (الباقي)</p>
              <p className="text-lg font-black text-red-600 font-mono mt-1" dir="ltr">
                {formatCentimes(summaries.totalPassengerRemaining)} <span className="text-[10px] text-neutral-400">/ {formatCentimes(summaries.totalPassengerSaisie)}</span>
              </p>
            </div>
          </div>

          {/* Total Customer Saisie */}
          <div className="bg-white p-4 rounded-3xl border border-neutral-100 shadow-xl shadow-neutral-100/30 flex items-center gap-4">
            <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center shrink-0">
              <Coins size={20} />
            </div>
            <div>
              <p className="text-[10px] font-black text-neutral-400 uppercase tracking-wider leading-none">تعويضات الزبائن (الباقي)</p>
              <p className="text-lg font-black text-blue-600 font-mono mt-1" dir="ltr">
                {formatCentimes(summaries.totalCustomerRemaining)} <span className="text-[10px] text-neutral-400">/ {formatCentimes(summaries.totalCustomerSaisie)}</span>
              </p>
            </div>
          </div>

          {/* Total Profit */}
          <div className="bg-white p-4 rounded-3xl border border-neutral-100 shadow-xl shadow-neutral-100/30 flex items-center gap-4">
            <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0">
              <TrendingUp size={20} />
            </div>
            <div>
              <p className="text-[10px] font-black text-neutral-400 uppercase tracking-wider leading-none">الربح المحقق</p>
              <p className="text-lg font-black text-emerald-600 font-mono mt-1" dir="ltr">
                {formatCentimes(summaries.totalRealProfit)}
              </p>
              <p className="text-[10px] font-bold text-neutral-400 mt-0.5">
                المتوقع: {formatCentimes(summaries.totalProfitSaisie)}
              </p>
            </div>
          </div>

          {/* Total Seized Pieces */}
          <div className="bg-white p-4 rounded-3xl border border-neutral-100 shadow-xl shadow-neutral-100/30 flex items-center gap-4">
            <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center shrink-0">
              <Scale size={20} />
            </div>
            <div>
              <p className="text-[10px] font-black text-neutral-400 uppercase tracking-wider leading-none">إجمالي القطع المحجوزة</p>
              <p className="text-lg font-black text-neutral-800 font-mono mt-1">
                {summaries.totalSeizedItems.toLocaleString('en-US')} <span className="text-xs font-black">قطعة</span>
              </p>
            </div>
          </div>
        </div>

        {/* Main List Section */}
        <div className="bg-white rounded-[2.5rem] border border-neutral-100 shadow-xl shadow-neutral-100/30 overflow-hidden flex flex-col">
          {/* Search Header */}
          <div className="p-8 border-b border-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-2.5">
              <FileText className="text-indigo-600 shrink-0" size={24} />
              <h3 className="text-xl font-black text-neutral-800">
                العمليات التفصيلية للسيزي ({filteredRows.length})
              </h3>
            </div>
            
            <div className="relative group w-full sm:w-80">
              <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-300 group-focus-within:text-indigo-500 transition-colors" size={18} />
              <input
                type="text"
                placeholder="ابحث بالزبون، البضاعة، المسافر، رقم الفيشة..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pr-11 pl-4 py-3 bg-neutral-50 border-none rounded-2xl focus:ring-4 focus:ring-indigo-50 transition-all text-neutral-900 font-bold text-sm placeholder:text-neutral-400"
              />
            </div>
          </div>

          {/* Table Container */}
          <div className="overflow-x-auto">
            <table className="w-full text-right border-separate border-spacing-0">
              <thead>
                <tr className="bg-neutral-50/50 text-neutral-400 text-[10px] font-black uppercase tracking-widest border-b border-neutral-100">
                  <th className="px-3 py-3 text-right">البضاعة والبيانات</th>
                  <th className="px-3 py-3 text-right">المسافر والفيشة</th>
                  <th className="px-3 py-3 w-20 text-center">الزبون</th>
                  <th className="px-3 py-3 w-40 text-center whitespace-nowrap">حق المسافر</th>
                  <th className="px-3 py-3 w-40 text-center whitespace-nowrap">تعويض الزبون</th>
                  <th className="px-3 py-3 w-28 text-center whitespace-nowrap">الربح</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                <AnimatePresence mode="popLayout">
                  {filteredRows.length > 0 ? (
                    filteredRows.map(row => (
                      <motion.tr 
                        key={row.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="hover:bg-neutral-50/50 transition-colors group"
                      >
                        {/* Combined Good & Quantity */}
                        <td className="px-3 py-3 text-right">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-black text-neutral-900 bg-neutral-100 px-1.5 py-0.5 rounded font-mono">
                              {row.quantity}
                            </span>
                            <span className="text-[11px] font-bold text-neutral-700 truncate max-w-[200px]" title={row.goodName}>
                              {row.goodName}
                            </span>
                          </div>
                        </td>

                        {/* Combined Passenger & Shipment Number */}
                        <td className="px-3 py-3 text-right">
                          <div className="flex flex-col">
                            <span className="text-[11px] font-black text-cyan-700 truncate max-w-[150px]" title={row.passagerName}>
                              {row.passagerName}
                            </span>
                            <span className="text-[9px] font-bold text-neutral-400 font-mono">
                              #{row.shipmentNumber}
                            </span>
                          </div>
                        </td>

                        {/* Customer */}
                        <td className="px-3 py-3 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-100 font-mono">
                            {row.customerCode}
                          </span>
                        </td>

                        {/* Passenger pricing */}
                        <td className="px-3 py-3 text-[11px] font-mono text-center whitespace-nowrap">
                          <div className="font-black text-red-600 mb-1" dir="ltr">
                            {formatCentimes(row.price)}
                          </div>
                          <div className="flex flex-col gap-0.5 border-t border-neutral-100 pt-1 text-[9px] font-black">
                            <span className="text-emerald-600">مدفوع: {formatCentimes(row.paidFromPassenger)}</span>
                            {row.remainingPassenger > 0 && (
                              <span className="text-red-400">متبقي: {formatCentimes(row.remainingPassenger)}</span>
                            )}
                          </div>
                        </td>

                        {/* Customer pricing */}
                        <td className="px-3 py-3 text-[11px] font-mono text-center whitespace-nowrap">
                          <div className="font-black text-blue-600 mb-1" dir="ltr">
                            {formatCentimes(row.customerTotalAmount)}
                          </div>
                          <div className="flex flex-col gap-0.5 border-t border-neutral-100 pt-1 text-[9px] font-black">
                            <span className="text-emerald-600">مدفوع: {formatCentimes(row.paidToCustomer)}</span>
                            {row.remainingCustomer > 0 && (
                              <span className="text-blue-400">متبقي: {formatCentimes(row.remainingCustomer)}</span>
                            )}
                          </div>
                        </td>

                        {/* Profit */}
                        <td className="px-3 py-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black font-mono ${row.realProfit >= 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-red-50 text-red-700 border border-red-100'}`} dir="ltr" title="الربح المحقق">
                              {row.realProfit >= 0 ? '+' : ''}{formatCentimes(row.realProfit)}
                            </span>
                            <span className="text-[9px] font-black text-neutral-400 uppercase tracking-tighter" title="الربح المتوقع">
                              المتوقع: {formatCentimes(row.profit)}
                            </span>
                          </div>
                        </td>
                      </motion.tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="text-center py-20 text-neutral-400 font-bold">
                        <div className="flex flex-col items-center justify-center gap-3">
                          <AlertTriangle size={36} className="text-neutral-300" />
                          <span>
                            {searchQuery ? 'لا توجد نتائج مطابقة لبحثك' : 'لا توجد عمليات سيزي مسجلة تلقائياً حتى الآن'}
                          </span>
                        </div>
                      </td>
                    </tr>
                  )}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
