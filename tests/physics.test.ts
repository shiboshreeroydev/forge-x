import { describe, it, expect } from 'vitest';
import { PhysicsWorld, SpatialHash, sweptAABB, bodiesOverlap } from '../src/physics/physics.js';
import type { Body } from '../src/physics/physics.js';
function body(id: number, x: number, y: number, vx = 0, vy = 0, hw = 10, hh = 10): Body {
  return { id, kind: 'aabb', x, y, vx, vy, hw, hh, r: 10, layer: 1, mask: 1, isTrigger: false, isStatic: false };
}
describe('physics', () => {
  it('no tunneling: swept AABB catches a 20x-speed body', () => {
    const fast = body(1, 0, 0, 2000, 0); const wall = { ...body(2, 30, 0), isStatic: true };
    const hit = sweptAABB(fast, wall, 1 / 60);
    expect(hit).not.toBeNull(); expect(hit?.t).toBeGreaterThanOrEqual(0); expect(hit?.t).toBeLessThanOrEqual(1); expect(hit?.nx).toBe(-1);
  });
  it('swept returns null when passing beside the wall', () => {
    const fast = body(1, 0, 100, 2000, 0); const wall = { ...body(2, 100, 0), isStatic: true };
    expect(sweptAABB(fast, wall, 1 / 60)).toBeNull();
  });
  it('layer filtering blocks collisions', () => {
    const w = new PhysicsWorld();
    const a = body(1, 0, 0); a.layer = 1; a.mask = 2;
    const b = body(2, 5, 0); b.layer = 4; b.mask = 8;
    w.add(a); w.add(b); w.step(1 / 60); expect(w.collisions).toHaveLength(0);
    b.layer = 2; b.mask = 1; w.step(1 / 60); expect(w.collisions).toHaveLength(1);
  });
  it('overlap resolution separates bodies and triggers fire', () => {
    const w = new PhysicsWorld();
    w.add(body(1, 0, 0)); w.add(body(2, 5, 0));
    const trig = body(3, 0, 0); trig.isTrigger = true; w.add(trig);
    w.step(1 / 60); expect(w.collisions.length).toBeGreaterThan(0); expect(w.triggerEvents.length).toBeGreaterThan(0);
  });
  it('spatial hash matches brute force on 2000 random bodies', () => {
    let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const bodies: Body[] = [];
    for (let i = 0; i < 2000; i++) bodies.push(body(i, rnd() * 2000, rnd() * 2000));
    const hash = new SpatialHash(64); for (const b of bodies) hash.insert(b);
    const hashPairs = new Set(hash.candidatePairs().map(([a, b]) => `${Math.min(a, b)}:${Math.max(a, b)}`));
    // Every truly-overlapping pair must appear among hash candidates.
    let brute = 0, missed = 0;
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      if (bodiesOverlap(bodies[i] as Body, bodies[j] as Body)) { brute++; if (!hashPairs.has(`${i}:${j}`)) missed++; }
    }
    expect(brute).toBeGreaterThan(0); expect(missed).toBe(0);
  });
  it('raycast hits the nearest body first and overlap query works', () => {
    const w = new PhysicsWorld(); w.add(body(1, 50, 0)); w.add(body(2, 100, 0));
    const hits = w.raycast(0, 0, 200, 0); expect(hits[0]?.bodyId).toBe(1);
    expect(w.overlapCircle(50, 0, 20)).toHaveLength(1);
  });
  it('one-way platform ignored from below', () => {
    const moving = body(1, 0, 100, 0, -500); const plat = { ...body(2, 0, 50), isStatic: true, oneWay: true };
    expect(sweptAABB(moving, plat, 1 / 60)).toBeNull();
  });
});
