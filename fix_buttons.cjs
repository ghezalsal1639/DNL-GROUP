const fs = require('fs');
let code = fs.readFileSync('src/components/ArrivalConfirmation.tsx', 'utf8');

// Fix 1: The "إعادة تعديل" button
const editBtnTarget = `                        onClick={() => {
                          if (window.confirm('هل تريد إعادة تعديل تأكيد وصول هذه الفيشة؟ سيتم إعادتها لحالة "في الطريق".')) {
                            const updated = { 
                              ...selectedShipment, 
                              status: ShipmentStatus.IN_TRANSIT, 
                              arrivedAt: undefined 
                            };
                            onUpdateShipment(updated);
                            setSelectedShipment(null); // Close details on edit
                            if (onEditShipment) onEditShipment(updated);
                          }
                        }}`;
const editBtnReplacement = `                        onClick={() => {
                          setIsEditingArrived(true);
                        }}`;
code = code.replace(editBtnTarget, editBtnReplacement);

// Fix 2: The Footer
const footerTarget = `{selectedShipment && selectedShipment.status !== ShipmentStatus.ARRIVED && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-neutral-100 py-2 px-4 sm:px-8 z-50 shadow-[0_-10px_40px_rgba(0,0,0,0.04)]">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex flex-col justify-center">
              <span className="text-[9px] font-black text-neutral-400 uppercase tracking-widest leading-none mb-0.5">المبلغ الإجمالي للمسافر</span>
              <div className="flex items-baseline gap-1.5 leading-none">
                <span className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">
                  {finalBalance.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                </span>
                <span className="text-[10px] font-black text-neutral-400 uppercase">دج</span>
              </div>
            </div>
            
            <div className="flex items-center">
              <button 
                onClick={() => setShowPaymentModal(true)}
                disabled={!allItemsConfirmed}
                className={\`px-6 py-2.5 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all active:scale-95 shadow-lg \${
                  allItemsConfirmed 
                    ? 'bg-neutral-900 hover:bg-black text-white shadow-neutral-200' 
                    : 'bg-neutral-100 text-neutral-400 cursor-not-allowed shadow-none'
                }\`}
              >
                <CheckCircle2 size={16} />
                متابعة التأكيد والمخالصة
              </button>
            </div>
          </div>
        </div>
      )}`;

const footerReplacement = `{selectedShipment && (selectedShipment.status !== ShipmentStatus.ARRIVED || isEditingArrived) && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-neutral-100 py-2 px-4 sm:px-8 z-50 shadow-[0_-10px_40px_rgba(0,0,0,0.04)]">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex flex-col justify-center">
              <span className="text-[9px] font-black text-neutral-400 uppercase tracking-widest leading-none mb-0.5">المبلغ الإجمالي للمسافر</span>
              <div className="flex items-baseline gap-1.5 leading-none">
                <span className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">
                  {finalBalance.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                </span>
                <span className="text-[10px] font-black text-neutral-400 uppercase">دج</span>
              </div>
            </div>
            
            <div className="flex items-center">
              {isEditingArrived ? (
                <button 
                  onClick={() => setIsEditingArrived(false)}
                  className="px-6 py-2.5 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all active:scale-95 shadow-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200"
                >
                  <CheckCircle2 size={16} />
                  حفظ وإنهاء التعديلات
                </button>
              ) : (
                <button 
                  onClick={() => setShowPaymentModal(true)}
                  disabled={!allItemsConfirmed}
                  className={\`px-6 py-2.5 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all active:scale-95 shadow-lg \${
                    allItemsConfirmed 
                      ? 'bg-neutral-900 hover:bg-black text-white shadow-neutral-200' 
                      : 'bg-neutral-100 text-neutral-400 cursor-not-allowed shadow-none'
                  }\`}
                >
                  <CheckCircle2 size={16} />
                  متابعة التأكيد والمخالصة
                </button>
              )}
            </div>
          </div>
        </div>
      )}`;

code = code.replace(footerTarget, footerReplacement);

fs.writeFileSync('src/components/ArrivalConfirmation.tsx', code, 'utf8');
console.log("Replaced");
