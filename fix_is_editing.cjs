const fs = require('fs');
let code = fs.readFileSync('src/components/ArrivalConfirmation.tsx', 'utf8');

// 1. Remove const [isEditingArrived, setIsEditingArrived] = useState(false);
code = code.replace(/const \[isEditingArrived, setIsEditingArrived\] = useState\(false\);\n/g, '');

// 2. Remove && !isEditingArrived from line 793
code = code.replace(/{selectedShipment\.status === ShipmentStatus\.ARRIVED && !isEditingArrived \? \(/g, '{selectedShipment.status === ShipmentStatus.ARRIVED ? (');

// 3. Remove !isEditingArrived from isInputDisabled
code = code.replace(/const isInputDisabled = \(isConfirmed && !isEditingArrived\) \|\| isLocked;/g, 'const isInputDisabled = isConfirmed || isLocked;');

// 4. Remove && isEditingArrived from disabled
code = code.replace(/disabled={isLocked \|\| \(isConfirmed && isEditingArrived\)}/g, 'disabled={isLocked}');

// 5. Remove && isEditingArrived from className
code = code.replace(/\}\ \$\{\(isLocked \|\| \(isConfirmed && isEditingArrived\)\) \? 'opacity-80 cursor-not-allowed' : ''\}/g, "} ${isLocked ? 'opacity-80 cursor-not-allowed' : ''}");

// 6. Remove || isEditingArrived from footer
code = code.replace(/\{selectedShipment && \(selectedShipment\.status !== ShipmentStatus\.ARRIVED \|\| isEditingArrived\) && \(/g, '{selectedShipment && selectedShipment.status !== ShipmentStatus.ARRIVED && (');

// 7. Remove isEditingArrived ? (...) from footer
const footerTarget = `{isEditingArrived ? (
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
              )}`;

const footerReplacement = `<button 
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
                </button>`;
code = code.replace(footerTarget, footerReplacement);

fs.writeFileSync('src/components/ArrivalConfirmation.tsx', code, 'utf8');
