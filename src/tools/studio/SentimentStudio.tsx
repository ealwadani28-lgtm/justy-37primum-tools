import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
import { arNumber } from '@/lib/utils';
import { analyzeSentiment } from './sentiment-engine';
import { downloadFile } from './download';
export function SentimentStudio() {
 const [text,setText]=useState('');const result=analyzeSentiment(text);
 return <div className="space-y-5"><p className="text-xs text-muted-foreground">تحليل معجمي محلي بالعربية والإنجليزية؛ لا يستخدم نموذج ذكاء اصطناعي، وقد يخطئ في السخرية والسياق.</p><textarea aria-label="نص التحليل" rows={6} value={text} onChange={e=>setText(e.target.value)} className="w-full rounded-lg border border-border bg-input p-4"/><div className="py-6 border-y border-border"><h3 className="text-3xl font-bold text-primary">{result.label}</h3><p className="text-sm text-muted-foreground mt-2">الدرجة المعجمية: {arNumber(result.score)} · الكلمات المطابقة: {arNumber(result.matches.length)}</p><ul className="flex flex-wrap gap-3 mt-4">{result.matches.map((m,i)=><li key={i} className="text-sm">{m.word} ({arNumber(m.score)})</li>)}</ul></div><Button disabled={!text.trim()} onClick={()=>downloadFile(JSON.stringify({text,...result},null,2),'sentiment.json','application/json')}><Download/>تنزيل النتيجة</Button>{!text.trim()&&<p className="text-xs text-muted-foreground">اكتب أو الصق نصاً في الخانة أعلاه ليظهر التحليل ويعمل زر التنزيل.</p>}</div>;
}
