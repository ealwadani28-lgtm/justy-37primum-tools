export type SignaturePoint = { x: number; y: number };
type StrokeContext = Pick<CanvasRenderingContext2D, 'beginPath' | 'moveTo' | 'quadraticCurveTo' | 'lineTo' | 'stroke'>;

/** Commit measured points only; keep the uncommitted half-segment on a separate tip layer. */
export class SignatureStroke {
  private last: SignaturePoint;
  private mid: SignaturePoint;

  constructor(point: SignaturePoint) { this.last = point; this.mid = point; }

  append(ctx: StrokeContext, points: readonly SignaturePoint[]) {
    let changed = false;
    for (const point of points) {
      if (point.x === this.last.x && point.y === this.last.y) continue;
      if (!changed) { ctx.beginPath(); ctx.moveTo(this.mid.x, this.mid.y); changed = true; }
      const nextMid = { x: (this.last.x + point.x) / 2, y: (this.last.y + point.y) / 2 };
      ctx.quadraticCurveTo(this.last.x, this.last.y, nextMid.x, nextMid.y);
      this.last = point; this.mid = nextMid;
    }
    // One canvas submission per input batch, without dropping any measured point.
    if (changed) ctx.stroke();
  }

  tip(ctx: StrokeContext) {
    ctx.beginPath(); ctx.moveTo(this.mid.x, this.mid.y);
    ctx.lineTo(this.last.x, this.last.y); ctx.stroke();
  }
}