const fs = require('fs');

const file = 'src/pages/CurrencyProfitPage.tsx';
let content = fs.readFileSync(file, 'utf8');

const cardsStart = content.indexOf('{/* Summary Cards */}');
const tableStart = content.indexOf('{/* Detailed Table */}');

const newCards = `{/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-neutral-800 to-neutral-950 text-white rounded-3xl p-6 shadow-md flex flex-col justify-between border border-neutral-700/50">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-neutral-300">أرباح العملة الإجمالية</span>
              <TrendingUp size={20} className="text-emerald-400" />
            </div>
            <div>
              <h3 className="text-3xl font-black font-mono tracking-tight" dir="ltr">
                {stats.total < 0 ? '-' : ''}{toCentimes(Math.abs(stats.total))}
              </h3>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 pt-4 border-t border-neutral-700/50">
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">مؤكدة (تم استلامها)</p>
                <p className="text-sm font-black text-emerald-400 font-mono" dir="ltr">
                  {stats.confirmed < 0 ? '-' : ''}{toCentimes(Math.abs(stats.confirmed))}
                </p>
               </div>
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">متوقعة (قيد الانتظار)</p>
                <p className="text-sm font-black text-amber-400 font-mono" dir="ltr">
                  {stats.expected < 0 ? '-' : ''}{toCentimes(Math.abs(stats.expected))}
                </p>
               </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-sm border border-neutral-200 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-neutral-600">أرباح اليورو (EUR)</span>
              <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-black">€</div>
            </div>
            <div>
              <h3 className="text-2xl font-black text-neutral-900 font-mono tracking-tight" dir="ltr">
                {eurProfit < 0 ? '-' : ''}{toCentimes(Math.abs(eurProfit))}
              </h3>
            </div>
             <div className="mt-4 grid grid-cols-2 gap-4 pt-4 border-t border-neutral-100">
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">مؤكدة</p>
                <p className="text-xs font-black text-emerald-600 font-mono" dir="ltr">
                  {toCentimes(stats.confirmedByCurrency[Currency.EUR] || 0)}
                </p>
               </div>
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">متوقعة</p>
                <p className="text-xs font-black text-amber-600 font-mono" dir="ltr">
                  {toCentimes(stats.expectedByCurrency[Currency.EUR] || 0)}
                </p>
               </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-sm border border-neutral-200 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-neutral-600">أرباح الدولار (USD)</span>
              <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center font-black">$</div>
            </div>
            <div>
              <h3 className="text-2xl font-black text-neutral-900 font-mono tracking-tight" dir="ltr">
                {usdProfit < 0 ? '-' : ''}{toCentimes(Math.abs(usdProfit))}
              </h3>
            </div>
             <div className="mt-4 grid grid-cols-2 gap-4 pt-4 border-t border-neutral-100">
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">مؤكدة</p>
                <p className="text-xs font-black text-emerald-600 font-mono" dir="ltr">
                  {toCentimes(stats.confirmedByCurrency[Currency.USD] || 0)}
                </p>
               </div>
               <div>
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">متوقعة</p>
                <p className="text-xs font-black text-amber-600 font-mono" dir="ltr">
                  {toCentimes(stats.expectedByCurrency[Currency.USD] || 0)}
                </p>
               </div>
            </div>
          </div>
        </div>

        `;

content = content.substring(0, cardsStart) + newCards + content.substring(tableStart);
fs.writeFileSync(file, content);
console.log("Updated cards");
