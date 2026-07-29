const fs = require('fs');

const file = 'src/pages/ExpensesPage.tsx';
let content = fs.readFileSync(file, 'utf8');

const returnIndex = content.indexOf('  return (\n    <div className="min-h-screen');
if (returnIndex === -1) {
  console.log("Could not find the return statement");
  process.exit(1);
}

const newReturn = `  return (
    <div className="min-h-screen bg-white" dir="rtl">
      {/* Header Area */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-neutral-100 px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="w-10 h-10 flex items-center justify-center bg-neutral-50 hover:bg-neutral-100 text-neutral-600 rounded-full transition-colors shrink-0"
          >
            <ChevronLeft size={20} className="rotate-180" />
          </button>
          <div>
            <h1 className="text-xl font-black text-neutral-900 tracking-tight">مصاريف النشاط التجاري</h1>
            <p className="text-[11px] font-bold text-neutral-400 mt-0.5">تسجيل ومتابعة كافة المصاريف والأرباح الصافية</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
           <button 
            onClick={() => { setOffice('algeria'); setCurrency(Currency.DA); setIsModalOpen(true); }}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-neutral-900 hover:bg-black text-white rounded-full text-xs font-bold transition-all shadow-md active:scale-95"
          >
            <Plus size={14} />
            <span>مصروف الجزائر</span>
          </button>
          <button 
            onClick={() => { setOffice('turkey'); setCurrency(Currency.TRY); setIsModalOpen(true); }}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-white border border-neutral-200 hover:bg-neutral-50 text-neutral-800 rounded-full text-xs font-bold transition-all shadow-sm active:scale-95"
          >
            <Plus size={14} />
            <span>مصروف تركيا</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        
        {/* Minimalist Overview Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          <div className="bg-white rounded-2xl border border-neutral-100 p-6 shadow-sm flex flex-col justify-between h-32">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold text-neutral-400">إجمالي الفوائد قبل المصاريف</span>
              <TrendingUp size={16} className="text-emerald-500" />
            </div>
            <h3 className="text-2xl font-black text-neutral-900">{formatDA(totalProfitsDA)}</h3>
            <p className="text-[10px] font-medium text-neutral-400 mt-2">شحن، صرف وتعويضات</p>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-100 p-6 shadow-sm flex flex-col justify-between h-32">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold text-neutral-400">إجمالي المصاريف المسجلة</span>
              <TrendingDown size={16} className="text-rose-500" />
            </div>
            <h3 className="text-2xl font-black text-rose-600">{formatDA(totalExpensesDA)}</h3>
            <p className="text-[10px] font-medium text-neutral-400 mt-2">مجموع مصاريف تركيا والجزائر (مُقوّمة بالدينار)</p>
          </div>

          <div className="bg-neutral-900 rounded-2xl border border-neutral-800 p-6 shadow-md flex flex-col justify-between h-32">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold text-neutral-400">صافي الأرباح (الربح الفعلي)</span>
              <Coins size={16} className="text-emerald-400" />
            </div>
            <h3 className="text-2xl font-black text-white">{formatDA(netProfitDA)}</h3>
            <p className="text-[10px] font-medium text-neutral-500 mt-2">المتبقي بعد تصفية كافة المصاريف</p>
          </div>
        </section>

        {/* Filters and List */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input 
                type="text" 
                placeholder="ابحث عن مصروف..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-4 pr-10 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-medium focus:outline-none focus:border-neutral-400 transition-colors"
              />
            </div>
            <div className="flex items-center gap-1.5 bg-neutral-50 p-1 rounded-xl border border-neutral-200 w-full sm:w-auto overflow-x-auto">
              <button
                onClick={() => setOfficeFilter('all')}
                className={\`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all \${officeFilter === 'all' ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500 hover:text-neutral-700'}\`}
              >
                الكل
              </button>
              <button
                onClick={() => setOfficeFilter('algeria')}
                className={\`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all \${officeFilter === 'algeria' ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500 hover:text-neutral-700'}\`}
              >
                الجزائر
              </button>
              <button
                onClick={() => setOfficeFilter('turkey')}
                className={\`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all \${officeFilter === 'turkey' ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500 hover:text-neutral-700'}\`}
              >
                تركيا
              </button>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-neutral-50/50 border-b border-neutral-200">
                    <th className="px-5 py-4 text-[10px] font-black text-neutral-400 uppercase tracking-widest w-20 text-center">المكتب</th>
                    <th className="px-5 py-4 text-[10px] font-black text-neutral-400 uppercase tracking-widest w-28">التاريخ</th>
                    <th className="px-5 py-4 text-[10px] font-black text-neutral-400 uppercase tracking-widest">الوصف</th>
                    <th className="px-5 py-4 text-[10px] font-black text-neutral-400 uppercase tracking-widest w-40 text-left">المبلغ</th>
                    <th className="px-5 py-4 w-16"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  <AnimatePresence mode="popLayout">
                    {filteredExpenses.length > 0 ? (
                      filteredExpenses.map((exp) => (
                        <motion.tr 
                          key={exp.id} 
                          layout
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="hover:bg-neutral-50/50 transition-colors group"
                        >
                          <td className="px-5 py-4 text-center">
                            <span className={\`inline-flex items-center justify-center w-8 h-8 rounded-full \${exp.office === 'turkey' ? 'bg-amber-50 text-amber-600' : 'bg-cyan-50 text-cyan-600'}\`} title={exp.office === 'turkey' ? 'تركيا' : 'الجزائر'}>
                              <Building size={14} />
                            </span>
                          </td>
                          <td className="px-5 py-4 font-mono text-xs text-neutral-500">
                            {new Date(exp.date).toLocaleDateString('en-GB')}
                          </td>
                          <td className="px-5 py-4 font-bold text-sm text-neutral-800 whitespace-normal min-w-[200px]">
                            {exp.description}
                          </td>
                          <td className="px-5 py-4 text-left">
                            <div className="font-mono font-black text-sm text-neutral-900" dir="ltr">
                              {exp.amount.toLocaleString('en-US')} {exp.currency}
                            </div>
                            {exp.currency !== Currency.DA && (
                              <div className="text-[10px] text-neutral-400 font-bold mt-0.5">
                                {exp.costDA ? \`تكلفة: \${formatDA(exp.costDA)}\` : \`≈ \${formatDA(exp.amount * getExchangeRateInDA(exp.currency))}\`}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-4 text-center">
                            <button
                              onClick={() => onDeleteExpense(exp.id)}
                              className="w-8 h-8 rounded-full text-neutral-300 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-all mx-auto sm:opacity-0 group-hover:opacity-100"
                              title="حذف"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </motion.tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="text-center py-12">
                          <Receipt size={32} className="mx-auto text-neutral-200 mb-3" />
                          <p className="text-sm font-bold text-neutral-400">لا توجد مصاريف مطابقة.</p>
                        </td>
                      </tr>
                    )}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
            
            <div className="bg-neutral-50 px-5 py-3 border-t border-neutral-200 flex flex-col sm:flex-row items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-neutral-400">
                يتم عرض {filteredExpenses.length} من أصل {expenses.length} مصاريف مسجلة
              </span>
              <span className="text-[10px] font-medium text-neutral-400">
                التقويم: يورو = 220 دج | دولار = 210 دج | ليرة = 6.3 دج
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
              onClick={() => setIsModalOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative bg-white rounded-[2rem] w-full max-w-md shadow-2xl overflow-hidden"
              dir="rtl"
            >
              <div className="px-6 py-5 border-b border-neutral-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={\`w-10 h-10 rounded-full flex items-center justify-center \${office === 'turkey' ? 'bg-amber-50 text-amber-600' : 'bg-cyan-50 text-cyan-600'}\`}>
                    <Receipt size={18} />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-neutral-900 tracking-tight">
                      {office === 'turkey' ? 'إضافة مصروف تركيا' : 'إضافة مصروف الجزائر'}
                    </h2>
                  </div>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-8 h-8 flex items-center justify-center bg-neutral-50 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-all"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-6">
                {errorMessage && (
                  <div className="mb-6 p-3 bg-rose-50 text-rose-600 text-xs font-bold rounded-xl flex items-center gap-2 border border-rose-100">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}
                
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-neutral-500 uppercase tracking-widest">وصف المصروف</label>
                    <input 
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="مثال: كراء المستودع، مصاريف نقل..."
                      className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-bold focus:outline-none focus:border-neutral-400 focus:bg-white transition-all"
                      autoFocus
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[11px] font-bold text-neutral-500 uppercase tracking-widest">المبلغ</label>
                      <input 
                        type="number"
                        step="any"
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono font-bold focus:outline-none focus:border-neutral-400 focus:bg-white transition-all"
                        dir="ltr"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-bold text-neutral-500 uppercase tracking-widest">العملة</label>
                      {office === 'algeria' ? (
                        <div className="w-full px-4 py-3 bg-neutral-100 border border-neutral-200 rounded-xl text-sm font-bold text-neutral-500 flex items-center">
                          DA (دينار جزائري)
                        </div>
                      ) : (
                        <select
                          value={currency}
                          onChange={(e) => setCurrency(e.target.value as Currency)}
                          className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-bold focus:outline-none focus:border-neutral-400 focus:bg-white transition-all"
                        >
                          <option value={Currency.TRY}>TRY (ليرة تركية)</option>
                          <option value={Currency.USD}>USD (دولار)</option>
                          <option value={Currency.EUR}>EUR (يورو)</option>
                        </select>
                      )}
                    </div>
                  </div>

                  {office === 'turkey' && (
                    <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-xl mt-2 space-y-3">
                      <div className="flex gap-2">
                        <TrendingDown size={14} className="text-neutral-400 shrink-0 mt-0.5" />
                        <p className="text-[10px] font-medium text-neutral-500 leading-relaxed">
                          سيتم خصم المبلغ من صندوق تركيا وحساب التكلفة بالدينار بطريقة <strong>(FIFO)</strong> ليتم إنقاصها من أرباح الجزائر.
                        </p>
                      </div>
                      {currency !== Currency.DA && parseFloat(amountInput) > 0 && (
                        <div className="flex items-center justify-between pt-3 border-t border-neutral-200/60">
                          <span className="text-[10px] font-bold text-neutral-400">التكلفة بالدينار:</span>
                          <span className="text-sm font-black text-rose-600" dir="ltr">
                            {formatDA(calculateFifoCostDA(parseFloat(amountInput), currency))}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-3.5 bg-neutral-900 hover:bg-black text-white font-black text-xs rounded-xl transition-all shadow-md active:scale-[0.98] mt-2 flex items-center justify-center gap-2"
                  >
                    <Plus size={16} />
                    <span>تأكيد وإضافة</span>
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
`;

fs.writeFileSync(file, content.substring(0, returnIndex) + newReturn);
console.log("Successfully replaced");
