import Papa from 'papaparse';
export type Column = { key: string; label: string; type?: 'number' | 'date'; options?: string[] };
export type DataRow = Record<string,string>;
export type WorkspaceSpec = { title: string; columns: Column[]; note: string; amount?: string };
export const workspaceSpecs: Record<string,WorkspaceSpec> = {
 logistics:{title:'سجل الشحنات',note:'سجل محلي؛ الحالات تدخلها أنت، لا اتصال بشركات الشحن أو تتبع GPS.',columns:[{key:'id',label:'رقم الشحنة'},{key:'from',label:'من'},{key:'to',label:'إلى'},{key:'driver',label:'السائق'},{key:'eta',label:'الوصول المتوقع',type:'date'},{key:'status',label:'الحالة',options:['تحضير','في الطريق','تم التسليم','متأخرة']}]},
 'projects-kanban':{title:'لوحة مهامك',note:'مهام محفوظة في هذا المتصفح؛ لا مزامنة أو مشاركة مع الفريق.',columns:[{key:'task',label:'المهمة'},{key:'owner',label:'المسؤول'},{key:'due',label:'الموعد',type:'date'},{key:'priority',label:'الأولوية',options:['عادية','عالية','عاجلة']},{key:'status',label:'الحالة',options:['للتنفيذ','قيد العمل','مكتمل']}]},
 'crm-pipeline':{title:'سجل العملاء',note:'بيانات عملائك محلية، وليست خدمة CRM جماعية متصلة.',amount:'value',columns:[{key:'name',label:'العميل'},{key:'contact',label:'التواصل'},{key:'value',label:'قيمة الصفقة',type:'number'},{key:'status',label:'المرحلة',options:['جديد','تفاوض','عرض','مكتسب','مفقود']},{key:'notes',label:'ملاحظات'}]},
 'payments-dashboard':{title:'سجل المدفوعات',note:'تسجل معاملاتك أو تستوردها؛ هذه ليست بوابة دفع ولا تعالج بطاقات أو تحوّل أموالاً.',amount:'amount',columns:[{key:'reference',label:'مرجع العملية'},{key:'date',label:'التاريخ',type:'date'},{key:'amount',label:'المبلغ',type:'number'},{key:'method',label:'طريقة الدفع'},{key:'status',label:'الحالة',options:['مكتملة','معلقة','مستردة']}]},
 'bloom-analytics':{title:'تحليل بيانات الزيارات',note:'النتائج من الجدول الذي تدخله أو تستورده؛ لا اتصال بـ Google Analytics ولا زيارات وهمية.',amount:'views',columns:[{key:'date',label:'التاريخ',type:'date'},{key:'source',label:'المصدر'},{key:'views',label:'الظهور',type:'number'},{key:'clicks',label:'النقرات',type:'number'}]},
 'marketing-automation':{title:'مخطط الرحلات التسويقية',note:'تخطيط وتصدير رحلة محلية؛ لا إرسال بريد أو تشغيل حملات آلية دون خدمة إرسال خارجية.',columns:[{key:'label',label:'الخطوة'},{key:'type',label:'النوع',options:['محفز','رسالة','انتظار','شرط']},{key:'detail',label:'المحتوى أو الشرط'},{key:'hours',label:'الانتظار بالساعات',type:'number'}]},
};
export function validateRows(rows: unknown, columns: Column[]): DataRow[] {
 if (!Array.isArray(rows)) throw new Error('الملف يجب أن يحتوي قائمة سجلات');
 return rows.map((row,i)=>{if(!row||typeof row!=='object'||Array.isArray(row))throw new Error(`سجل غير صالح: ${i+1}`);const result:DataRow={};for(const col of columns){const value=String((row as Record<string,unknown>)[col.key]??'');if(col.type==='number'&&value!==''&&(!Number.isFinite(Number(value))||Number(value)<0))throw new Error(`قيمة عددية غير صالحة: ${col.label}`);if(col.options&&value!==''&&!col.options.includes(value))throw new Error(`حالة غير صالحة: ${value}`);if(col.type==='date'&&value!==''&&!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error(`تاريخ غير صالح: ${col.label}`);result[col.key]=value;}return result;});
}
export function parseData(text: string, filename: string, columns: Column[]) {
 if(filename.toLowerCase().endsWith('.json')) return validateRows(JSON.parse(text),columns);
 const result=Papa.parse<Record<string,string>>(text,{header:true,skipEmptyLines:true});
 if(result.errors.length)throw new Error('تعذّرت قراءة CSV؛ تحقق من العناوين والفواصل');
 if(!columns.some(c=>result.meta.fields?.includes(c.key)))throw new Error('عناوين CSV لا تطابق حقول الأداة؛ استخدم قالب CSV');
 return validateRows(result.data,columns);
}
export function toCsv(rows: DataRow[], columns: Column[]) { return '\uFEFF'+Papa.unparse({fields:columns.map(c=>c.key),data:rows.map(r=>columns.map(c=>r[c.key]??''))},{escapeFormulae:true}); }
export function sumColumn(rows: DataRow[],key:string) { return rows.reduce((total,row)=>total+(Number(row[key])||0),0); }
