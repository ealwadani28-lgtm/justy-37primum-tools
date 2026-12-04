import { describe,expect,test } from 'vitest';
import { buildWidget,safeLink } from './widget-engine';
import { parseData,toCsv,sumColumn,workspaceSpecs } from './data-engine';
import { analyzeSentiment } from './sentiment-engine';
import { refuseWorker } from '@/lib/pwa/guards';

describe('local user data',()=>{
 test('CSV round trips quoted records and concrete amounts',()=>{const columns=workspaceSpecs['crm-pipeline']?.columns;if(!columns)throw new Error('missing schema');const input=[{name:'عيسى، عميل',contact:'mail@example.com',value:'1250',status:'تفاوض',notes:'line one\nline two'}];const rows=parseData(toCsv(input,columns),'clients.csv',columns);expect(rows).toEqual(input);expect(sumColumn(rows,'value')).toBe(1250);});
 test('malformed numeric records are rejected without partial import',()=>{const columns=workspaceSpecs['payments-dashboard']?.columns;if(!columns)throw new Error('missing schema');expect(()=>parseData('[{"amount":"broken"}]','x.json',columns)).toThrow();});
 test('CSV export neutralizes spreadsheet formulas',()=>{const csv=toCsv([{name:'=IMPORTXML("bad")'}],[{key:'name',label:'name'}]);expect(csv).toContain("'=IMPORTXML");});
});
describe('accurate sentiment rather than fixed percentages',()=>{
 test('Arabic negation reverses a matched positive word',()=>{expect(analyzeSentiment('المنتج ليس جيد').score).toBe(-1);expect(analyzeSentiment('المنتج ممتاز ومفيد').score).toBe(2);});
 test('unmatched text does not manufacture a confidence score',()=>{const result=analyzeSentiment('هذه جملة عن القمر');expect(result.matches).toEqual([]);expect(result.score).toBe(0);expect('confidence' in result).toBe(false);});
});
describe('standalone output safety',()=>{
 test('active protocols cannot be injected through links',()=>{expect(safeLink('javascript:alert(1)')).toBe('');expect(safeLink('https://justlator.com')).toBe('https://justlator.com');});
 test('uploaded media remain embedded data, not remote URLs',()=>{const html=buildWidget('audio','Audio',[{audio:'https://example.com/audio.mp3'}]);expect(html).not.toContain('src="https://example.com');const local=buildWidget('audio','Audio',[{audio:'data:audio/wav;base64,AAAA'}]);expect(local).toContain('data:audio/wav;base64,AAAA');});
 test('entered scripts stay escaped data',()=>{const html=buildWidget('faq','FAQs',[{question:'<script>evil()</script>',answer:'answer'}]);expect(html).not.toContain('<script>evil()');expect(html).toContain('&lt;script&gt;');});
});
describe('preview-safe offline scope',()=>{
 test('all documented development and preview hosts refuse registration',()=>{for(const host of ['id-preview--4dfb.lovable.app','preview-v2--a.lovable.app','preview--a.gpt-eng.com','project--abc-dev.lovable.app','app.lovableproject.com','beta.lovable.dev'])expect(refuseWorker(host,true,false,false)).toBe(true);expect(refuseWorker('justlator.com',false,false,false)).toBe(true);});
 test('custom domains work only outside iframe and with kill switch off',()=>{expect(refuseWorker('justlator.com',true,false,false)).toBe(false);expect(refuseWorker('justlator.com',true,true,false)).toBe(true);expect(refuseWorker('justlator.com',true,false,true)).toBe(true);expect(refuseWorker('preview-v2--shop.example.com',true,false,false)).toBe(false);});
});
