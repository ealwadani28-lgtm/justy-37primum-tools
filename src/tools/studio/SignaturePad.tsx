import { useEffect, useRef, type MutableRefObject } from 'react';
import { SignatureStroke, type SignaturePoint } from './signature-stroke';

/** Freehand signature canvas: native pointer listeners, cached geometry and context,
 *  device-pixel sizing and every coalesced point, so strokes follow the hand without lag. */
export function SignaturePad({ canvasRef, inkRef }: { canvasRef: MutableRefObject<HTMLCanvasElement | null>; inkRef: MutableRefObject<boolean> }) {
  const local = useRef<HTMLCanvasElement | null>(null);
  const tipCanvas = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = local.current, tip = tipCanvas.current; if (!c || !tip) return;
    canvasRef.current = c;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const r0 = c.getBoundingClientRect();
    c.width = Math.round(r0.width * dpr); c.height = Math.round(r0.height * dpr);
    tip.width = c.width; tip.height = c.height;
    const ctx = c.getContext('2d', { desynchronized: true });
    const tipCtx = tip.getContext('2d', { desynchronized: true }); if (!ctx || !tipCtx) return;
    const ink = getComputedStyle(document.documentElement).getPropertyValue('--pdf-ink').trim();
    const setup = () => { for (const context of [ctx, tipCtx]) { context.strokeStyle = ink; context.fillStyle = ink; context.lineCap = 'round'; context.lineJoin = 'round'; context.lineWidth = 2.6 * dpr; } };
    setup();
    let rect = r0, active = -1, stroke: SignatureStroke | null = null;
    const pt = (e: PointerEvent): SignaturePoint => ({ x: (e.clientX - rect.left) * c.width / rect.width, y: (e.clientY - rect.top) * c.height / rect.height });
    const clearTip = () => tipCtx.clearRect(0, 0, tip.width, tip.height);
    const down = (e: PointerEvent) => {
      if (active !== -1) return;
      e.preventDefault(); active = e.pointerId; c.setPointerCapture(e.pointerId);
      rect = c.getBoundingClientRect(); setup();
      const p = pt(e); stroke = new SignatureStroke(p); inkRef.current = true;
      ctx.beginPath(); ctx.arc(p.x, p.y, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== active || !stroke) return;
      if (e.cancelable) e.preventDefault();
      const list = e.getCoalescedEvents?.() ?? [];
      stroke.append(ctx, (list.length ? list : [e]).map(pt));
      clearTip(); stroke.tip(tipCtx);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== active) return;
      if (stroke) {
        if (e.type === 'pointerup') stroke.append(ctx, [pt(e)]);
        stroke.tip(ctx);
      }
      clearTip(); active = -1; stroke = null;
      if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
    };
    const opts = { passive: false } as AddEventListenerOptions;
    // Raw updates avoid frame-aligned pointermove delays. Never subscribe to both:
    // the same physical samples would otherwise be rendered twice.
    const moveEvent = 'onpointerrawupdate' in c && window.isSecureContext ? 'pointerrawupdate' : 'pointermove';
    const onMove: EventListener = (event) => { if (event instanceof PointerEvent) move(event); };
    c.addEventListener('pointerdown', down, opts); c.addEventListener(moveEvent, onMove, opts);
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('lostpointercapture', up);
    const stopTouch = (e: TouchEvent) => e.preventDefault();
    c.addEventListener('touchstart', stopTouch, opts); c.addEventListener('touchmove', stopTouch, opts);
    return () => {
      c.removeEventListener('pointerdown', down); c.removeEventListener(moveEvent, onMove);
      c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); c.removeEventListener('lostpointercapture', up);
      c.removeEventListener('touchstart', stopTouch); c.removeEventListener('touchmove', stopTouch);
    };
  }, [canvasRef, inkRef]);
  return <div className="relative w-full h-48 bg-paper rounded-md border border-border overflow-hidden">
    <canvas ref={local} aria-label="لوحة التوقيع" className="block w-full h-full touch-none cursor-crosshair" />
    <canvas ref={tipCanvas} aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none" />
  </div>;
}

/** PNG of the drawn ink cropped to its bounds (with a small margin), so the placed box hugs the signature. */
export function trimmedSignature(c: HTMLCanvasElement): string {
  const ctx = c.getContext('2d'); if (!ctx) return c.toDataURL('image/png');
  const { width: w, height: h } = c, d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return c.toDataURL('image/png');
  const pad = Math.round(Math.max(w, h) * 0.02);
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d')?.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}
