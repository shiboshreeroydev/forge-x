import { describe, it, expect } from 'vitest';
import { Vec2, Mat3, AABB, clamp, lerp } from '../src/core/math.js';
import { Sfc32, hashState } from '../src/core/prng.js';
import { Pool } from '../src/core/pool.js';
import { EventBus } from '../src/core/eventbus.js';
import { FixedLoop } from '../src/core/loop.js';

describe('math', () => {
  it('Vec2 add/sub/normalize', () => { const a = new Vec2(3, 4); expect(a.length()).toBe(5); const out = new Vec2(); a.normalize(out); expect(out.x).toBeCloseTo(0.6); expect(out.y).toBeCloseTo(0.8); });
  it('Mat3 compose transforms a point', () => { const m = new Mat3().compose(10, 20, 0, 2, 2); const o = new Vec2(); m.transformPoint(1, 1, o); expect(o.x).toBeCloseTo(12); expect(o.y).toBeCloseTo(22); });
  it('AABB overlaps/contains', () => { const a = new AABB(0, 0, 10, 10); expect(a.overlaps(new AABB(5, 5, 15, 15))).toBe(true); expect(a.overlaps(new AABB(11, 0, 20, 10))).toBe(false); expect(a.contains(5, 5)).toBe(true); });
  it('clamp/lerp', () => { expect(clamp(5, 0, 3)).toBe(3); expect(lerp(0, 10, 0.25)).toBe(2.5); });
});
describe('PRNG determinism', () => {
  it('same seed gives identical sequence and save/restore reproduces it', () => {
    const a = new Sfc32(42), b = new Sfc32(42);
    const seqA = Array.from({ length: 100 }, () => a.next());
    const seqB = Array.from({ length: 100 }, () => b.next());
    expect(seqA).toEqual(seqB);
    const c = new Sfc32(7); const first = Array.from({ length: 10 }, () => c.next());
    const saved = c.save(); const second = Array.from({ length: 10 }, () => c.next());
    c.restore(saved); const replay = Array.from({ length: 10 }, () => c.next());
    expect(replay).toEqual(second); expect(first).not.toEqual(second);
  });
  it('hashState is stable', () => { expect(hashState([1, 2, 3])).toBe(hashState([1, 2, 3])); expect(hashState([1, 2, 4])).not.toBe(hashState([1, 2, 3])); });
});
describe('Pool', () => {
  it('reuses released objects', () => { let n = 0; const p = new Pool(() => ({ id: ++n }), (o) => { o.id = 0; }); const a = p.obtain(); p.release(a); const b = p.obtain(); expect(b).toBe(a); expect(p.totalCreated).toBe(1); });
});
describe('EventBus', () => {
  it('emit, unsubscribe, once', () => {
    const bus = new EventBus<{ hit: { dmg: number } }>(); let total = 0;
    const off = bus.on('hit', (p) => { total += p.dmg; }); bus.emit('hit', { dmg: 5 }); expect(total).toBe(5);
    off(); bus.emit('hit', { dmg: 5 }); expect(total).toBe(5);
    bus.once('hit', (p) => { total += p.dmg; }); bus.emit('hit', { dmg: 2 }); bus.emit('hit', { dmg: 2 }); expect(total).toBe(7);
  });
});
describe('FixedLoop catch-up cap', () => {
  it('caps at 5 steps for a huge dt', () => { let steps = 0; const loop = new FixedLoop({ update: () => steps++, render: () => undefined }); expect(loop.stepForTest(1)).toBe(5); expect(steps).toBe(5); });
  it('accumulates small dt correctly', () => { let steps = 0; const loop = new FixedLoop({ update: () => steps++, render: () => undefined }); loop.stepForTest(1 / 120); expect(steps).toBe(0); loop.stepForTest(1 / 120); expect(steps).toBe(1); });
});
