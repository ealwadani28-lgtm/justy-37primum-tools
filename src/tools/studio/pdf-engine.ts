import { PDFDocument, degrees } from 'pdf-lib';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy } from 'pdfjs-dist';
export type Mark = {id:string;kind:'text'|'signature'|'image'|'highlight'|'cover'|'redact';x:number;y:number;width:number;height:number;data?:string;text?:string;size?:number};
export type PagePlan = {id:string;source:number;rotation:number;marks:Mark[]};
export function clampMark(mark:Mark):Mark { const width=Math.min(1,Math.max(.01,mark.width)),height=Math.min(1,Math.max(.01,mark.height));return {...mark,width,height,x:Math.min(1-width,Math.max(0,mark.x)),y:Math.min(1-height,Math.max(0,mark.y))}; }
export async function openReader(bytes:Uint8Array) {
 const pdfjs=await import('pdfjs-dist');pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
 return pdfjs.getDocument({data:bytes.slice(),useSystemFonts:true}).promise;
}
export async function renderPage(doc:PDFDocumentProxy,page:number,rotation:number,scale=1.4) {
 const source=await doc.getPage(page+1); const viewport=source.getViewport({scale,rotation:(source.rotate+rotation)%360});
 const canvas=document.createElement('canvas');canvas.width=Math.round(viewport.width);canvas.height=Math.round(viewport.height);const context=canvas.getContext('2d');if(!context)throw new Error('تعذّر عرض الصفحة');
 await source.render({canvas,canvasContext:context,viewport}).promise;return canvas;
}
async function drawMark(ctx:CanvasRenderingContext2D,mark:Mark,width:number,height:number) {
 const x=mark.x*width,y=mark.y*height,w=mark.width*width,h=mark.height*height;
 if(mark.data){const img=new Image();img.src=mark.data;await img.decode();ctx.drawImage(img,x,y,w,h);return;}
 const tokens=getComputedStyle(document.documentElement);
 ctx.save();ctx.fillStyle=tokens.getPropertyValue(mark.kind==='highlight'?'--pdf-highlight':mark.kind==='redact'?'--pdf-ink':'--pdf-paper').trim();ctx.fillRect(x,y,w,h);ctx.restore();
}
/** Modified pages are flattened: visible covers/redactions cannot leave hidden original text. Untouched pages retain their original PDF vectors. */
export async function exportPdf(bytes:Uint8Array,reader:PDFDocumentProxy,plans:PagePlan[]) {
 if(!plans.length)throw new Error('يجب إبقاء صفحة واحدة على الأقل');
 const src=await PDFDocument.load(bytes),out=await PDFDocument.create();
 for(const plan of plans){
  if(!plan.marks.length){const [page]=await out.copyPages(src,[plan.source]);if(!page)throw new Error('صفحة غير موجودة');page.setRotation(degrees((page.getRotation().angle+plan.rotation)%360));out.addPage(page);continue;}
  const canvas=await renderPage(reader,plan.source,plan.rotation,2);const ctx=canvas.getContext('2d');if(!ctx)throw new Error('تعذّر التصدير');
  for(const mark of plan.marks)await drawMark(ctx,mark,canvas.width,canvas.height);
  const image=await out.embedPng(canvas.toDataURL('image/png'));const page=out.addPage([canvas.width/2,canvas.height/2]);page.drawImage(image,{x:0,y:0,width:canvas.width/2,height:canvas.height/2});
 }
 return out.save();
}
