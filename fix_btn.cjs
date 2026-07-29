const fs = require('fs');
let code = fs.readFileSync('src/components/ArrivalConfirmation.tsx', 'utf8');

const target = `{s.status === ShipmentStatus.ARRIVED && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          setEditingArrivedWeightsShipment(s);
                        }}
                        className="p.2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl transition-all active:scale-95 shadow-sm border border-indigo-100 flex items-center justify-center"
                        title="تعديل الأوزان والأسعار"
                      >
                        <Edit3 size={18} />
                      </button>
                    )}`;

const regex = /\{s\.status === ShipmentStatus\.ARRIVED && \(\s*<button[\s\S]*?title="تعديل الأوزان والأسعار"[\s\S]*?<\/button>\s*\)\}/g;

const replacement = `{s.status === ShipmentStatus.ARRIVED && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          handleSelectShipment(s);
                          setIsEditingArrived(true);
                        }}
                        className="p-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl transition-all active:scale-95 shadow-sm border border-indigo-100 flex items-center justify-center"
                        title="تعديل الأوزان والأسعار"
                      >
                        <Edit3 size={18} />
                      </button>
                    )}`;

code = code.replace(regex, replacement);
fs.writeFileSync('src/components/ArrivalConfirmation.tsx', code, 'utf8');
