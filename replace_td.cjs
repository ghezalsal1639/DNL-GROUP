const fs = require('fs');

const file = 'src/pages/CurrencyProfitPage.tsx';
let content = fs.readFileSync(file, 'utf8');

const oldTd = `<td className="px-6 py-4 text-left font-mono whitespace-nowrap">
                      {p.customerRate !== null && p.customerRate !== undefined ? (
                        <span className={\`text-[13px] font-black \${p.profit > 0 ? 'text-emerald-600' : p.profit < 0 ? 'text-rose-600' : 'text-neutral-400'}\`}>
                          {p.profit > 0 
                            ? \`+\${toCentimes(p.profit)}\` 
                            : p.profit < 0 
                              ? \`-\${toCentimes(Math.abs(p.profit))}\` 
                              : toCentimes(0)
                          }
                        </span>
                      ) : (
                        <span className="text-[11px] font-black text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-md">
                          قيد الانتظار
                        </span>
                      )}
                    </td>`;

const newTd = `<td className="px-6 py-4 text-left whitespace-nowrap">
                      {p.customerRate !== null && p.customerRate !== undefined ? (
                        <div className="flex flex-col items-end gap-1">
                          <span className={\`font-mono text-[13px] font-black \${p.profit > 0 ? 'text-emerald-600' : p.profit < 0 ? 'text-rose-600' : 'text-neutral-400'}\`} dir="ltr">
                            {p.profit > 0 
                              ? \`+\${toCentimes(p.profit)}\` 
                              : p.profit < 0 
                                ? \`-\${toCentimes(Math.abs(p.profit))}\` 
                                : toCentimes(0)
                            }
                          </span>
                          {p.profit !== 0 && (
                            <span className={\`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-sm \${p.isConfirmed ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}\`}>
                              {p.isConfirmed ? 'مؤكد' : 'متوقع'}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] font-black text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-md">
                          قيد الانتظار
                        </span>
                      )}
                    </td>`;

content = content.replace(oldTd, newTd);
fs.writeFileSync(file, content);
console.log("Updated TD");
