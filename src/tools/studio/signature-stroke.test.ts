import { describe, expect, test } from 'vitest';
import { SignatureStroke } from './signature-stroke';

function recorder() {
  const calls: Array<{ op: string; values: number[] }> = [];
  return { calls, ctx: {
    beginPath: () => { calls.push({ op: 'begin', values: [] }); },
    moveTo: (x: number, y: number) => { calls.push({ op: 'move', values: [x, y] }); },
    quadraticCurveTo: (a: number, b: number, x: number, y: number) => { calls.push({ op: 'curve', values: [a, b, x, y] }); },
    lineTo: (x: number, y: number) => { calls.push({ op: 'line', values: [x, y] }); },
    stroke: () => { calls.push({ op: 'stroke', values: [] }); },
  } };
}

describe('signature follows measured mouse and touch positions', () => {
  test('visible tip reaches the latest input before release instead of stopping at the midpoint', () => {
    const committed = recorder(), live = recorder();
    const stroke = new SignatureStroke({ x: 20, y: 80 });
    stroke.append(committed.ctx, [{ x: 80, y: 80 }, { x: 200, y: 80 }]);
    stroke.tip(live.ctx);
    expect(live.calls.find(c => c.op === 'move')?.values).toEqual([140, 80]);
    expect(live.calls.find(c => c.op === 'line')?.values).toEqual([200, 80]);
  });
  test('all coalesced samples retain their geometry with just one stroke submission', () => {
    const { calls, ctx } = recorder();
    const stroke = new SignatureStroke({ x: 0, y: 0 });
    stroke.append(ctx, [{ x: 10, y: 20 }, { x: 30, y: 40 }, { x: 50, y: 10 }]);
    expect(calls.filter(c => c.op === 'curve').map(c => c.values)).toEqual([
      [0, 0, 5, 10], [10, 20, 20, 30], [30, 40, 40, 25],
    ]);
    expect(calls.filter(c => c.op === 'stroke')).toHaveLength(1);
  });
  test('release retains the final measured position for export and duplicate samples add no ink', () => {
    const { calls, ctx } = recorder();
    const stroke = new SignatureStroke({ x: 4, y: 8 });
    stroke.append(ctx, [{ x: 4, y: 8 }]);
    expect(calls).toHaveLength(0);
    stroke.append(ctx, [{ x: 20, y: 12 }]);
    stroke.tip(ctx);
    expect(calls.find(c => c.op === 'line')?.values).toEqual([20, 12]);
  });
});