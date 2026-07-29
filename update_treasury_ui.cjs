const fs = require('fs');

const file = 'src/pages/TreasuryPage.tsx';
let content = fs.readFileSync(file, 'utf8');

const oldCurrencyHtml = `<div className="bg-white rounded-xl border border-blue-100 p-3 shadow-sm">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="text-[9px] font-black uppercase tracking-widest text-blue-600 leading-none">أرباح العملة</div>
                  <TrendingUp size={14} className="text-blue-600" />
                </div>
                <div className="text-xl font-black font-mono tracking-tight text-blue-600 leading-none">
                  {formatCentimes(currencyProfitsCalc.confirmed)}
                </div>
              </div>`;

const newCurrencyHtml = `<div className="bg-white rounded-xl border border-blue-100 p-3 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-[9px] font-black uppercase tracking-widest text-blue-600 leading-none">أرباح العملة</div>
                  <TrendingUp size={14} className="text-blue-600" />
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-[9px] font-bold text-neutral-400 mb-0.5">مؤكدة</div>
                    <div className="text-sm font-black font-mono tracking-tight text-blue-600 leading-none">
                      {formatCentimes(currencyProfitsCalc.confirmed)}
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="text-[9px] font-bold text-neutral-400 mb-0.5">متوقعة</div>
                    <div className="text-xs font-black font-mono tracking-tight text-amber-500 leading-none">
                      {formatCentimes(currencyProfitsCalc.expected)}
                    </div>
                  </div>
                </div>
              </div>`;

const oldSaisieHtml = `<div className="bg-white rounded-xl border border-amber-100 p-3 shadow-sm">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="text-[9px] font-black uppercase tracking-widest text-amber-600 leading-none">أرباح السيزي</div>
                  <TrendingUp size={14} className="text-amber-600" />
                </div>
                <div className="text-xl font-black font-mono tracking-tight text-amber-600 leading-none">
                  {formatCentimes(saisieProfitsCalc.confirmed)}
                </div>
              </div>`;

const newSaisieHtml = `<div className="bg-white rounded-xl border border-amber-100 p-3 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-[9px] font-black uppercase tracking-widest text-amber-600 leading-none">أرباح السيزي</div>
                  <TrendingUp size={14} className="text-amber-600" />
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-[9px] font-bold text-neutral-400 mb-0.5">مؤكدة</div>
                    <div className="text-sm font-black font-mono tracking-tight text-amber-600 leading-none">
                      {formatCentimes(saisieProfitsCalc.confirmed)}
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="text-[9px] font-bold text-neutral-400 mb-0.5">متوقعة</div>
                    <div className="text-xs font-black font-mono tracking-tight text-rose-400 leading-none">
                      {formatCentimes(saisieProfitsCalc.expected)}
                    </div>
                  </div>
                </div>
              </div>`;

content = content.replace(oldCurrencyHtml, newCurrencyHtml);
content = content.replace(oldSaisieHtml, newSaisieHtml);

fs.writeFileSync(file, content);
console.log("Updated Treasury UI");
