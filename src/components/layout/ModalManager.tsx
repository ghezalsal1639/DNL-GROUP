import { AnimatePresence, motion } from 'motion/react';
import { Trash2, X } from 'lucide-react';
import CustomerForm from '../CustomerForm';
import WarehouseContentModal from '../WarehouseContentModal';
import SettlementModal from '../SettlementModal';
import PassagerForm from '../PassagerForm';
import ShipmentDetailsModal from '../ShipmentDetailsModal';

interface ModalManagerProps {
  appState: any;
}

export default function ModalManager({ appState }: ModalManagerProps) {
  const {
    isFormOpen, setIsFormOpen, editingCustomer, setEditingCustomer, handleEditCustomer, handleAddCustomer, customers,
    activeWarehouseItem, setActiveWarehouseItem, handleUpdateWarehouseContents,
    settlementTarget, setSettlementTarget, handleSaveSettlement,
    isPassagerFormOpen, setIsPassagerFormOpen, editingPassager, setEditingPassager, handleEditPassager, handleAddPassager, passagers,
    viewingShipment, setViewingShipment, goods, setZoomedImage, view,
    deletingId, setDeletingId, confirmDeleteCustomer,
    deletingGoodId, setDeletingGoodId, confirmDeleteGood,
    deletingShipmentId, setDeletingShipmentId, confirmDeletePassagerShipment,
    zoomedImage
  } = appState;

  return (
    <>
      <AnimatePresence>
        {isFormOpen && (
          <CustomerForm
            customer={editingCustomer}
            onCancel={() => { setIsFormOpen(false); setEditingCustomer(undefined); }}
            onSave={editingCustomer ? handleEditCustomer : handleAddCustomer}
            existingActiveCodes={customers.filter((c: any) => !c.isEmpty).map((c: any) => c.id)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeWarehouseItem && (
          <WarehouseContentModal
            item={activeWarehouseItem}
            onClose={() => setActiveWarehouseItem(null)}
            onSave={(id, contents) => { handleUpdateWarehouseContents(id, contents); setActiveWarehouseItem(null); }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {settlementTarget && (
          <SettlementModal
            good={settlementTarget.good}
            type={settlementTarget.type}
            onClose={() => setSettlementTarget(null)}
            onSave={handleSaveSettlement}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isPassagerFormOpen && (
          <PassagerForm
            passager={editingPassager}
            existingPassagers={passagers}
            onCancel={() => { setIsPassagerFormOpen(false); setEditingPassager(undefined); }}
            onSave={editingPassager ? handleEditPassager : handleAddPassager}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {viewingShipment && (
          <ShipmentDetailsModal
            shipment={viewingShipment}
            passagers={passagers}
            goods={goods}
            onClose={() => setViewingShipment(undefined)}
            onZoomImage={setZoomedImage}
            hideStatusAndPayments={view === 'passager-shipment-view'}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deletingId && (
          <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center space-y-6">
              <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto"><Trash2 size={32} /></div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-neutral-900">تأكيد الحذف</h3>
                <p className="text-neutral-500 line-clamp-2">هل أنت متأكد من حذف الزبون <span className="font-bold text-neutral-900 mx-1">{customers.find((c: any) => c.id === deletingId)?.fullName}</span>؟ لا يمكن التراجع عن هذا الإجراء وسيظل هذا الكود محجوزاً.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={confirmDeleteCustomer} className="bg-red-600 text-white font-bold py-3 rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-100">تأكيد الحذف</button>
                <button onClick={() => setDeletingId(null)} className="bg-neutral-100 text-neutral-700 font-bold py-3 rounded-xl hover:bg-neutral-200 transition-colors">إلغاء</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deletingGoodId && (
          <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center space-y-6">
              <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto"><Trash2 size={32} /></div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-neutral-900">تأكيد الحذف</h3>
                <p className="text-neutral-500">هل أنت متأكد من حذف هذا السجل؟ لا يمكن التراجع عن هذا الإجراء.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={confirmDeleteGood} className="bg-red-600 text-white font-bold py-3 rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-100">تأكيد الحذف</button>
                <button onClick={() => setDeletingGoodId(null)} className="bg-neutral-100 text-neutral-700 font-bold py-3 rounded-xl hover:bg-neutral-200 transition-colors">إلغاء</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deletingShipmentId && (
          <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center space-y-6">
              <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto"><Trash2 size={32} /></div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-neutral-900">تأكيد حذف الفيشة</h3>
                <p className="text-neutral-500">هل أنت متأكد من حذف هذه الفيشة؟ سيتم إرجاع البضاعة للمخزن تلقائياً.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={confirmDeletePassagerShipment} className="bg-red-600 text-white font-bold py-3 rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-100">تأكيد الحذف</button>
                <button onClick={() => setDeletingShipmentId(null)} className="bg-neutral-100 text-neutral-700 font-bold py-3 rounded-xl hover:bg-neutral-200 transition-colors">إلغاء</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {zoomedImage && (
          <div className="fixed inset-0 bg-neutral-900/90 backdrop-blur-md z-[200] flex items-center justify-center p-4 lg:p-12 cursor-zoom-out" onClick={() => setZoomedImage(null)}>
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="relative max-w-full max-h-full">
              <img src={zoomedImage} className="max-w-full max-h-[90vh] rounded-3xl shadow-2xl" />
              <button className="absolute -top-4 -right-4 w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-lg"><X size={20} /></button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
