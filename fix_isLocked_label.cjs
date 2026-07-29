const fs = require('fs');
let code = fs.readFileSync('src/components/ArrivalConfirmation.tsx', 'utf8');

const regex = /\{isLocked && \(\s*<span className="bg-emerald-50 text-emerald-700 border border-emerald-100 px-2\.5 py-1 rounded-lg text-\[10px\] font-black shrink-0">\s*رؤية فقط - واصل سابقاً\s*<\/span>\s*\)\}/g;
const replacement = `{isLocked && !isEditingArrived && (
                                            <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 px-2.5 py-1 rounded-lg text-[10px] font-black shrink-0">
                                              رؤية فقط - واصل سابقاً
                                            </span>
                                          )}`;

code = code.replace(regex, replacement);
fs.writeFileSync('src/components/ArrivalConfirmation.tsx', code, 'utf8');
