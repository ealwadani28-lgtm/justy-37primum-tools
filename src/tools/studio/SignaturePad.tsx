import { useEffect, useRef, type MutableRefObject } from 'react';

type P = { x: number; y: number };

/** Freehand signature canvas: native pointer listeners, cached geometry and context,
 *  device-pixel sizing and every coalesced point, so strokes follow the hand without lag. */
export function SignaturePad({ canvasRef, inkRef }: { canvasRef: MutableRefObject<HTMLCanvasElement | null>; inkRef: MutableRefObject<boolean> }) {
  const local = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = local.current; if (!c) return;
    canvasRef.current = c;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const r0 = c.getBoundingClientRect();
    c.width = Math.round(r0.width * dpr); c.height = Math.round(r0.height * dpr);
    const ctx = c.getContext('2d', { desynchronized: true }) as CanvasRenderingContext2D | null; if (!ctx) return;
    const ink = getComputedStyle(document.documentElement).getPropertyValue('--pdf-ink').trim() || '#111';
    const setup = () => { ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 2.6 * dpr; };
    setup();
    let rect = r0, active = -1, last: P | null = null, mid: P | null = null;
    const pt = (e: PointerEvent): P => ({ x: (e.clientX - rect.left) * dpr, y: (e.clientY - rect.top) * dpr });
    const to = (p: P) => {
      if (!last || !mid) return;
      const m = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
      ctx.beginPath(); ctx.moveTo(mid.x, mid.y); ctx.quadraticCurveTo(last.x, last.y, m.x, m.y); ctx.stroke();
      last = p; mid = m;
    };
    const down = (e: PointerEvent) => {
      if (active !== -1) return;
      e.preventDefault(); active = e.pointerId; c.setPointerCapture(e.pointerId);
      rect = c.getBoundingClientRect(); setup();
      const p = pt(e); last = mid = p; inkRef.current = true;
      ctx.beginPath(); ctx.arc(p.x, p.y, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== active) return;
      e.preventDefault();
      const list = e.getCoalescedEvents?.() ?? [];
      for (const ev of list.length ? list : [e]) to(pt(ev));
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== active) return;
      if (last && mid) { ctx.beginPath(); ctx.moveTo(mid.x, mid.y); ctx.lineTo(last.x, last.y); ctx.stroke(); }
      active = -1; last = mid = null;
    };
    const opts = { passive: false } as AddEventListenerOptions;
    c.addEventListener('pointerdown', down, opts); c.addEventListener('pointermove', move, opts);
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('lostpointercapture', up);
    const stopTouch = (e: TouchEvent) => e.preventDefault();
    c.addEventListener('touchstart', stopTouch, opts); c.addEventListener('touchmove', stopTouch, opts);
    return () => {
      c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); c.removeEventListener('lostpointercapture', up);
      c.removeEventListener('touchstart', stopTouch); c.removeEventListener('touchmove', stopTouch);
    };
  }, [canvasRef, inkRef]);
  return <canvas ref={local} aria-label="لوحة التوقيع" className="w-full h-48 bg-paper rounded-md border border-border touch-none cursor-crosshair" />;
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
