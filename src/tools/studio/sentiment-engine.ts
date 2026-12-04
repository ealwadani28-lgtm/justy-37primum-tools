const positive=new Set(['رائع','ممتاز','جميل','مذهل','احب','سعيد','جيد','ممتازة','شكرا','مفيد','موثوق','good','great','love','excellent','helpful','happy']);
const negative=new Set(['سيء','كره','اسوء','فظيع','حزين','مشكلة','سيئ','سيئة','رديء','مزعج','bad','hate','terrible','awful','poor','broken']);
export function analyzeSentiment(text:string) {
 const tokens=text.toLowerCase().normalize('NFKC').replace(/[\u064B-\u065F]/g,'').replace(/[أإآ]/g,'ا').match(/[\p{L}]+/gu)??[];
 const matches:{word:string;score:number}[]=[];
 tokens.forEach((original,i)=>{const word=original.startsWith('و')&&(positive.has(original.slice(1))||negative.has(original.slice(1)))?original.slice(1):original;let score=positive.has(word)?1:negative.has(word)?-1:0; if(['لا','ليس','not','never'].includes(tokens[i-1]??'')||['لا','ليس','not','never'].includes(tokens[i-2]??''))score=-score;if(score)matches.push({word:original,score});});
 const score=matches.reduce((sum,m)=>sum+m.score,0);
 return {score,label:!matches.length?'غير محسوم':score>0?'إيجابي':score<0?'سلبي':'متوازن',matches};
}
