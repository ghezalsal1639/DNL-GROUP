import React, { useState } from 'react';
import { ChevronRight, FileUp, Save, AlertCircle, CheckCircle2, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { read, utils, write } from 'xlsx';
import { Customer, Passager, Good, PassagerShipment } from '../types';

interface DataImportPageProps {
  onBack: () => void;
  onImportCustomers: (customers: any[]) => void;
  onImportPassagers: (passagers: Omit<Passager, 'id' | 'createdAt'>[]) => void;
}

type ImportType = 'customers' | 'passagers' | 'goods' | 'none';

export default function DataImportPage({ onBack, onImportCustomers, onImportPassagers }: DataImportPageProps) {
  const [importType, setImportType] = useState<ImportType>('none');
  const [parsedData, setParsedData] = useState<any[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement> | React.DragEvent) => {
    let file: File | undefined;
    if ('dataTransfer' in e) {
      file = e.dataTransfer.files[0];
    } else {
      file = e.target.files?.[0];
    }
    
    if (!file) return;

    try {
      setError(null);
      setSuccess(false);
      const data = await file.arrayBuffer();
      const workbook = read(data);
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const json = utils.sheet_to_json(worksheet);
      
      if (!json || json.length === 0) {
        throw new Error('الملف فارغ أو غير صالح');
      }

      setParsedData(json);
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء قراءة الملف');
      setParsedData([]);
    }
  };

  const handleImport = () => {
    try {
      if (importType === 'customers') {
        const customersToImport = parsedData.map(row => ({
          id: row['كود الزبون'] ? String(row['كود الزبون']).padStart(3, '0') : undefined,
          fullName: String(row['الاسم'] || row['اسم الزبون'] || row['Name'] || ''),
          phone1: String(row['رقم الهاتف'] || row['الهاتف'] || row['Phone'] || ''),
          wilaya: String(row['الولاية'] || row['ولاية'] || row['Wilaya'] || '')
        })).filter(c => c.fullName && c.fullName !== 'undefined');
        
        if (customersToImport.length > 0) {
          onImportCustomers(customersToImport);
          setSuccess(true);
        } else {
          throw new Error('لم يتم العثور على بيانات صالحة. تأكد من وجود عمود "الاسم"');
        }
      } else if (importType === 'passagers') {
        const passagersToImport = parsedData.map(row => ({
          fullName: String(row['الاسم'] || row['اسم المسافر'] || row['Name'] || ''),
          phone: String(row['رقم الهاتف'] || row['الهاتف'] || row['Phone'] || '')
        })).filter(p => p.fullName && p.fullName !== 'undefined');

        if (passagersToImport.length > 0) {
          onImportPassagers(passagersToImport);
          setSuccess(true);
        } else {
          throw new Error('لم يتم العثور على بيانات صالحة. تأكد من وجود عمود "الاسم"');
        }
      }
      setParsedData([]);
      setImportType('none');
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const downloadTemplate = (type: ImportType) => {
    let headers: string[] = [];
    let filename = '';
    if (type === 'customers') {
      headers = ['كود الزبون', 'الاسم', 'رقم الهاتف', 'الولاية'];
      filename = 'customers_template.xlsx';
    } else if (type === 'passagers') {
      headers = ['الاسم', 'رقم الهاتف'];
      filename = 'passengers_template.xlsx';
    }

    if (headers.length > 0) {
      const worksheet = utils.json_to_sheet([headers.reduce((acc, h) => ({ ...acc, [h]: '' }), {})]);
      const workbook = utils.book_new();
      utils.book_append_sheet(workbook, worksheet, "Sheet1");
      
      const wbout = write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50/50 px-4 sm:px-6 lg:px-8 py-10 font-sans" dir="rtl">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button 
              onClick={onBack}
              className="p-2 hover:bg-neutral-100 rounded-full transition-colors flex items-center justify-center bg-white border border-neutral-200 shadow-sm"
            >
              <ChevronRight size={20} className="text-neutral-600" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center border border-emerald-200 shadow-sm">
                <FileUp className="text-emerald-600" size={20} />
              </div>
              <div>
                <h1 className="text-2xl font-black text-neutral-900 tracking-tight">استيراد البيانات</h1>
                <p className="text-xs font-bold text-neutral-400 mt-0.5">استيراد من ملفات Excel</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 shadow-sm border border-neutral-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
             <button
                onClick={() => { setImportType('customers'); setParsedData([]); setError(null); }}
                className={`p-4 rounded-xl border-2 text-right transition-all ${
                  importType === 'customers' 
                    ? 'border-blue-500 bg-blue-50/50' 
                    : 'border-neutral-100 hover:border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-black text-neutral-800">استيراد الزبائن</span>
                  {importType === 'customers' && <CheckCircle2 className="text-blue-500" size={20} />}
                </div>
                <p className="text-xs text-neutral-500">استيراد قائمة الزبائن من ملف إكسل</p>
             </button>

             <button
                onClick={() => { setImportType('passagers'); setParsedData([]); setError(null); }}
                className={`p-4 rounded-xl border-2 text-right transition-all ${
                  importType === 'passagers' 
                    ? 'border-cyan-500 bg-cyan-50/50' 
                    : 'border-neutral-100 hover:border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-black text-neutral-800">استيراد المسافرين</span>
                  {importType === 'passagers' && <CheckCircle2 className="text-cyan-500" size={20} />}
                </div>
                <p className="text-xs text-neutral-500">استيراد قائمة المسافرين والباساجيا</p>
             </button>
          </div>

          <AnimatePresence>
            {importType !== 'none' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-6"
              >
                <div className="flex items-center justify-between bg-neutral-50 p-4 rounded-xl border border-neutral-100">
                  <div className="flex items-center gap-3">
                     <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center shadow-sm">
                       <Download size={16} className="text-neutral-600" />
                     </div>
                     <div>
                       <h3 className="text-sm font-bold text-neutral-800">تحميل القالب المعتمد</h3>
                       <p className="text-xs text-neutral-500">قم بتحميل القالب وتعبئته ثم رفعه هنا</p>
                     </div>
                  </div>
                  <button 
                    onClick={() => downloadTemplate(importType)}
                    className="px-4 py-2 bg-white border border-neutral-200 rounded-lg text-sm font-bold text-neutral-700 hover:bg-neutral-50 transition-colors shadow-sm"
                  >
                    تحميل القالب
                  </button>
                </div>

                <div 
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleFileUpload(e);
                  }}
                  className={`
                    border-2 border-dashed rounded-2xl p-10 text-center transition-all relative overflow-hidden
                    ${isDragging ? 'border-emerald-500 bg-emerald-50/50' : 'border-neutral-200 bg-neutral-50/50 hover:bg-neutral-100/50 hover:border-neutral-300'}
                  `}
                >
                  <input 
                    type="file" 
                    accept=".xlsx, .xls, .csv" 
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    onChange={handleFileUpload}
                  />
                  <FileUp className={`mx-auto mb-4 ${isDragging ? 'text-emerald-500' : 'text-neutral-400'}`} size={32} />
                  <p className="text-sm font-bold text-neutral-700">اسحب وافلت ملف الإكسل هنا</p>
                  <p className="text-xs text-neutral-500 mt-1">أو انقر لاختيار ملف من جهازك</p>
                </div>

                {error && (
                  <div className="bg-rose-50 text-rose-600 p-4 rounded-xl text-sm font-bold flex items-center gap-2 border border-rose-100">
                    <AlertCircle size={18} />
                    {error}
                  </div>
                )}

                {success && (
                  <div className="bg-emerald-50 text-emerald-600 p-4 rounded-xl text-sm font-bold flex items-center gap-2 border border-emerald-100">
                    <CheckCircle2 size={18} />
                    تم استيراد البيانات بنجاح!
                  </div>
                )}

                {parsedData.length > 0 && (
                  <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-neutral-700">البيانات المستخرجة ({parsedData.length} سطر)</h3>
                      <button 
                        onClick={handleImport}
                        className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-black transition-colors shadow-sm flex items-center gap-2"
                      >
                        <Save size={16} />
                        تأكيد وحفظ البيانات
                      </button>
                    </div>
                    <div className="max-h-64 overflow-auto rounded-xl border border-neutral-200 bg-white">
                      <table className="w-full text-right text-sm">
                        <thead className="bg-neutral-50 sticky top-0 border-b border-neutral-200">
                          <tr>
                            {Object.keys(parsedData[0] || {}).map(key => (
                              <th key={key} className="px-4 py-3 font-bold text-neutral-600">{key}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {parsedData.slice(0, 10).map((row, i) => (
                            <tr key={i}>
                              {Object.values(row).map((val: any, j) => (
                                <td key={j} className="px-4 py-3 text-neutral-600 font-medium truncate max-w-[200px]">{String(val)}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {parsedData.length > 10 && (
                        <div className="p-3 text-center text-xs font-bold text-neutral-500 bg-neutral-50/50">
                          يتم عرض أول 10 أسطر فقط
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
