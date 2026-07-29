import { 
  FileText, 
  PlusCircle, 
  ChevronLeft 
} from 'lucide-react';
import { PassagerShipment, Passager, Good, ShipmentStatus } from '../types';
import ShipmentList from '../components/ShipmentList';
import { getShipmentDiscrepancies } from '../financialUtils';

interface ShipmentsPageProps {
  passagerShipments: PassagerShipment[];
  passagers: Passager[];
  goods: Good[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onAddShipment: () => void;
  onEditShipment: (s: PassagerShipment) => void;
  onDeleteShipment: (id: string) => void;
  onViewShipment: (s: PassagerShipment) => void;
  setView: (view: string) => void;
}

export default function ShipmentsPage({
  passagerShipments,
  passagers,
  goods,
  searchQuery,
  setSearchQuery,
  onAddShipment,
  onEditShipment,
  onDeleteShipment,
  onViewShipment,
  setView
}: ShipmentsPageProps) {
  // Logic to filter shipments
  const filteredShipments = passagerShipments.filter(s => {
    // Always show shipments that are still in transit
    if (s.status !== ShipmentStatus.ARRIVED) return true;
    
    // If arrived, show only if there is still an unresolved discrepancy (surplus or shortage)
    // Once all shortages are resolved (jaleb / saisie) or quantity matches receivedQuantity, the sheet automatically disappears.
    const { hasUnresolvedDiscrepancy } = getShipmentDiscrepancies(s);
    
    return hasUnresolvedDiscrepancy;
  });

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-8 py-10" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setView('home')}
              className="w-12 h-12 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center text-neutral-400 hover:text-indigo-600 hover:border-indigo-100 transition-all shadow-sm"
            >
              <ChevronLeft size={24} className="rotate-180" />
            </button>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-100">
                <FileText size={28} className="text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-black text-neutral-900 tracking-tight">فيش الباساجيا</h1>
                <p className="text-neutral-400 font-bold text-sm">متابعة الفيش وتوزيع السلع على المسافرين</p>
              </div>
            </div>
          </div>
          
          <button
            onClick={onAddShipment}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100 active:scale-95"
          >
            <PlusCircle size={20} />
            <span>إضافة فيشة جديدة</span>
          </button>
        </header>

        <div className="bg-white rounded-[2.5rem] shadow-xl shadow-neutral-100 border border-neutral-100 overflow-hidden">
          <div className="p-4 sm:p-8">
            <ShipmentList 
              shipments={filteredShipments}
              passagers={passagers}
              goods={goods}
              onEdit={onEditShipment}
              onDelete={onDeleteShipment}
              onView={onViewShipment}
              setView={setView}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
