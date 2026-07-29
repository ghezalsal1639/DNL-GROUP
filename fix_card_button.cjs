const fs = require('fs');
let code = fs.readFileSync('src/components/ArrivalConfirmation.tsx', 'utf8');

const editBtnTarget = `                    {s.status === ShipmentStatus.ARRIVED && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          // Using a safer way to trigger the update
                          const unlockShipment = () => {
                            const updated = { 
                              ...s, 
                              status: ShipmentStatus.IN_TRANSIT, 
                              arrivedAt: undefined 
                            };
                            onUpdateShipment(updated);
                            setSelectedShipment(null); // Close details on edit
                            if (onEditShipment) onEditShipment(updated);
                          };
                          
                          if (window.confirm('هل تريد إعادة تعديل تأكيد وصول هذه الفيشة؟ سيتم إعادتها لحالة "في الطريق".')) {
                            unlockShipment();
                          }
                        }}
                        className="p-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl transition-all active:scale-95 shadow-sm border border-indigo-100 flex items-center justify-center"
                        title="إعادة تعديل"
                      >
                        <Edit3 size={18} />
                      </button>
                    )}`;

const editBtnReplacement = `                    {s.status === ShipmentStatus.ARRIVED && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          setEditingArrivedWeightsShipment(s);
                        }}
                        className="p-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl transition-all active:scale-95 shadow-sm border border-indigo-100 flex items-center justify-center"
                        title="تعديل الأوزان والأسعار"
                      >
                        <Edit3 size={18} />
                      </button>
                    )}`;

code = code.replace(editBtnTarget, editBtnReplacement);
fs.writeFileSync('src/components/ArrivalConfirmation.tsx', code, 'utf8');
