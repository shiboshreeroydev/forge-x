import { describe, it, expect } from 'vitest';
import { Camera } from '../src/render/camera.js';
import { Vec2 } from '../src/core/math.js';
import { Tilemap } from '../src/render/tilemap.js';
import { ParticleSystem } from '../src/render/particles.js';
import { computeViewport } from '../src/render/scaler.js';
import { Atlas } from '../src/render/atlas.js';
describe('camera', () => {
  it('world<->screen round trip', () => { const c = new Camera(); c.x = 100; c.y = 50; c.zoom = 2; const v = c.worldToScreen(150, 100, new Vec2()); expect(v).toBeDefined(); const back = c.screenToWorld(100, 100, new Vec2()); expect(back.x).toBeCloseTo(150); expect(back.y).toBeCloseTo(100); });
  it('follow respects deadzone (no move inside)', () => { const c = new Camera(); c.centerOn(640, 360, 1280, 720); const x0 = c.x; c.follow(640, 360, 1280, 720, 1 / 60); expect(c.x).toBeCloseTo(x0); });
  it('clamps to bounds', () => { const c = new Camera(); c.bounds = { minX: 0, minY: 0, maxX: 1280, maxY: 720 }; c.centerOn(10000, 10000, 1280, 720); expect(c.x).toBeLessThanOrEqual(0); });
  it('reduced motion disables shake', () => { const c = new Camera(); c.reducedMotion = true; c.addShake(10); expect(c.shakeMag).toBe(0); });
});
describe('tilemap culling', () => {
  it('only returns tiles inside the view', () => { const tm = Tilemap.empty(40, 30); for (let i = 0; i < 40; i++) for (let j = 0; j < 30; j++) tm.set(i, j, 1); const vis = tm.visibleTiles({ minX: 0, minY: 0, maxX: 64, maxY: 64 }); expect(vis.length).toBeLessThan(40 * 30); expect(vis.length).toBe(9); });
  it('chunk count', () => { expect(Tilemap.empty(32, 32).chunkCount()).toBe(4); });
});
describe('particles', () => {
  it('pooled emit/update, dead particles recycled without allocation growth', () => { const p = new ParticleSystem(10); expect(p.emit({ x: 0, y: 0, vx: 0, vy: 0, life: 0.1, size: 2, color: '#fff' })).toBe(true); p.update(0.2); expect(p.count).toBe(0); for (let i = 0; i < 11; i++) p.emit({ x: 0, y: 0, vx: 0, vy: 0, life: 1, size: 2, color: '#fff' }); expect(p.count).toBe(10); });
});
describe('scaler', () => {
  it('letterboxes 1920x1080 into 1280x720 exactly', () => { const v = computeViewport(1920, 1080); expect(v.scale).toBeCloseTo(1.5); expect(v.offsetX).toBeCloseTo(0); });
  it('letterboxes portrait with side bars', () => { const v = computeViewport(800, 1200); expect(v.offsetX).toBeCloseTo(0); expect(v.offsetY).toBeGreaterThan(0); });
});
describe('atlas', () => {
  it('uv lookup', () => { const a = new Atlas({ image: 'a.png', width: 100, height: 100, frames: { hero: { x: 0, y: 0, w: 50, h: 50 } } }); expect(a.uv('hero')).toEqual({ u0: 0, v0: 0, u1: 0.5, v1: 0.5 }); expect(a.uv('missing')).toBeNull(); });
});
