with open("src/pages/SettingsPage.tsx", "r") as f:
    content = f.read()

bad_chunk = """                      <img src={companyLogo} alt="Company Logo" className="max-w-full max-h-                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">"""

good_chunk = """                      <img src={companyLogo} alt="Company Logo" className="max-w-full max-h-[120px] object-contain mix-blend-multiply drop-shadow-sm" />
                    ) : (
                      <CompanyLogo size="lg" className="opacity-40 grayscale" />
                    )}
                    <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mt-6">المعاينة الحالية</p>
                  </div>
                </div>
              </div>
            )}

            {tab === 'supabase' && (
              <div className="space-y-6">
                {/* Supabase Status & Actions */}
                <div className="bg-white rounded-[2rem] p-8 border border-neutral-100 shadow-sm space-y-6">
                  <div className="text-right">
                    <h3 className="text-xl font-black text-neutral-800 flex items-center gap-2">
                      <Database size={22} className="text-emerald-600" />
                      إدارة السحابة (Supabase)
                    </h3>
                    <p className="text-sm font-bold text-neutral-400 mt-1">
                      تم ربط التطبيق تلقائياً بقاعدة البيانات السحابية لضمان مزامنة البيانات بين كافة الأجهزة. يمكنك استخدام الخيارات أدناه للتحكم اليدوي إذا لزم الأمر.
                    </p>
                  </div>

                  {supabaseSyncStatus && (
                    <div className={`p-4 rounded-2xl text-sm font-bold text-center border ${
                      supabaseSyncType === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-600' :
                      supabaseSyncType === 'error' ? 'bg-rose-50 border-rose-100 text-rose-600' :
                      'bg-blue-50 border-blue-100 text-blue-600'
                    }`}>
                      {supabaseSyncStatus}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">"""

if bad_chunk in content:
    content = content.replace(bad_chunk, good_chunk)
    with open("src/pages/SettingsPage.tsx", "w") as f:
        f.write(content)
    print("Fixed!")
else:
    print("Chunk not found.")
