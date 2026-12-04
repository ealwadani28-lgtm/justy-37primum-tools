import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Plus, Trash2, ArrowUp, ArrowDown, Download, Code2, Eye, Copy } from 'lucide-react';
import { arNumber } from '@/lib/utils';
import { toast } from 'sonner';
import { widgetSpecs, buildWidget, type WidgetRow } from './widget-engine';
import { downloadFile, readDataUrl } from './download';

export function WidgetStudio({slug}:{slug:string}) {
 const spec=widgetSpecs[slug];
 const [title,setTitle]=useState(spec?.title??'');const [rows,setRows]=useState<WidgetRow[]>(spec?[{...spec.defaults}]:[]);const [tab,setTab]=useState<'preview'|'code'>('preview');const [ready,setReady]=useState(false);
 const [palette,setPalette]=useState({background:'Canvas',foreground:'CanvasText',accent:'LinkText'});
 useEffect(()=>{setReady(false);const current=widgetSpecs[slug];if(!current)return;setTitle(current.title);setRows([{...current.defaults}]);try{const saved=JSON.parse(localStorage.getItem(`justlator-widget-${slug}`)??'null');if(saved&&typeof saved.title==='string'&&Array.isArray(saved.rows)){setTitle(saved.title);setRows(saved.rows);}}catch{}const style=getComputedStyle(document.documentElement);setPalette({background:style.getPropertyValue('--card').trim(),foreground:style.getPropertyValue('--foreground').trim(),accent:style.getPropertyValue('--primary').trim()});setReady(true);},[slug]);
 useEffect(()=>{if(ready)try{localStorage.setItem(`justlator-widget-${slug}`,JSON.stringify({title,rows}));}catch{toast.error('تعذّر حفظ الوسائط في المتصفح؛ يمكنك تنزيل الناتج مباشرة.');}},[title,rows,ready,slug]);
 const html=useMemo(()=>buildWidget(slug,title,rows,palette),[slug,title,rows,palette]);
 if(!spec)return null;
 const update=(i:number,key:string,value:string)=>setRows(old=>old.map((r,n)=>n===i?{...r,[key]:value}:r));
 const move=(i:number,d:number)=>setRows(old=>{const next=[...old],other=i+d,a=next[i],b=next[other];if(!a||!b)return old;next[i]=b;next[other]=a;return next;});
 return <div className="space-y-5 min-w-0">
  {spec.note&&<p className="text-xs text-muted-foreground border-s-2 border-primary ps-3">{spec.note}</p>}
  <label className="block text-sm font-semibold">عنوان الناتج<input aria-label="عنوان الناتج" value={title} onChange={e=>setTitle(e.target.value)} className="mt-2 w-full rounded-md border border-border bg-input p-3" /></label>
  <div className="flex flex-wrap gap-2 items-center justify-between"><span className="text-sm text-muted-foreground">{arNumber(rows.length)} عناصر</span><Button variant="outline" onClick={()=>setRows(old=>[...old,{...spec.defaults}])}><Plus />إضافة عنصر</Button></div>
  <div className="grid gap-4">{rows.map((row,i)=><fieldset key={i} className="border border-border rounded-lg p-4 min-w-0"><legend className="px-2 text-xs text-muted-foreground">{arNumber(i+1)}</legend><div className="grid sm:grid-cols-2 gap-3">{spec.fields.map(f=><label key={f.key} className="block text-xs font-medium min-w-0">{f.label}{f.type==='file'?<input type="file" accept={f.accept} aria-label={`${f.label} ${i+1}`} className="mt-2 w-full text-xs" onChange={async e=>{const file=e.target.files?.[0];if(file)try{update(i,f.key,await readDataUrl(file));}catch{toast.error('تعذرت قراءة الملف');}}}/>:!f.type?<textarea rows={2} aria-label={`${f.label} ${i+1}`} value={row[f.key]??''} onChange={e=>update(i,f.key,e.target.value)} className="mt-1 w-full rounded-md border border-border bg-input p-2 resize-y"/>:<input type={f.type} min={0} aria-label={`${f.label} ${i+1}`} value={row[f.key]??''} onChange={e=>update(i,f.key,e.target.value)} className="mt-1 w-full rounded-md border border-border bg-input p-2"/>}</label>)}</div><div className="mt-3 flex gap-1 justify-end"><Button variant="ghost" size="icon" title="أعلى" aria-label="أعلى" disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp/></Button><Button variant="ghost" size="icon" title="أسفل" aria-label="أسفل" disabled={i===rows.length-1} onClick={()=>move(i,1)}><ArrowDown/></Button><Button variant="ghost" size="icon" title="حذف العنصر" aria-label="حذف العنصر" disabled={rows.length===1} onClick={()=>setRows(old=>old.filter((_,n)=>n!==i))}><Trash2/></Button></div></fieldset>)}</div>
  <div className="flex flex-wrap gap-2 border-y border-border py-3"><Button variant={tab==='preview'?'secondary':'ghost'} onClick={()=>setTab('preview')}><Eye/>معاينة</Button><Button variant={tab==='code'?'secondary':'ghost'} onClick={()=>setTab('code')}><Code2/>HTML</Button><Button className="ms-auto" onClick={()=>downloadFile(html,`${slug}.html`,'text/html;charset=utf-8')}><Download/>تنزيل HTML</Button><Button variant="outline" title="نسخ HTML" aria-label="نسخ HTML" onClick={async()=>{try{await navigator.clipboard.writeText(html);toast.success('تم النسخ');}catch{toast.error('تعذر النسخ؛ نزّل الملف بدلاً منه');}}}><Copy/></Button></div>
  {tab==='preview'?<iframe title="معاينة الناتج" sandbox="allow-scripts" srcDoc={html} className="w-full h-[420px] rounded-lg border border-border bg-card"/>:<pre dir="ltr" className="max-h-[420px] overflow-auto text-xs border border-border rounded-lg p-4 bg-background">{html}</pre>}
 </div>;
}
