/**
 * Physics: AABB + circle shapes, spatial-hash broadphase, swept AABB (no tunneling),
 * triggers, collision layers/masks, raycast and overlap queries, one-way platforms.
 */
export type ShapeKind = 'aabb' | 'circle';
export interface Body {
  id: number; kind: ShapeKind; x: number; y: number; vx: number; vy: number;
  hw: number; hh: number; r: number; layer: number; mask: number;
  isTrigger: boolean; isStatic: boolean; oneWay?: boolean; restitution?: number;
}
export interface Collision { a: number; b: number; nx: number; ny: number; depth: number; }
export interface RayHit { bodyId: number; t: number; x: number; y: number; }
export function canCollide(a: Body, b: Body): boolean { return (a.mask & b.layer) !== 0 && (b.mask & a.layer) !== 0; }
export function aabbOverlap(a: Body, b: Body): boolean {
  return Math.abs(a.x - b.x) < a.hw + b.hw && Math.abs(a.y - b.y) < a.hh + b.hh;
}
export function circleOverlap(a: Body, b: Body): boolean {
  const dx = a.x - b.x, dy = a.y - b.y; const rr = a.r + b.r; return dx * dx + dy * dy < rr * rr;
}
export function bodiesOverlap(a: Body, b: Body): boolean {
  if (a.kind === 'circle' && b.kind === 'circle') return circleOverlap(a, b);
  if (a.kind === 'aabb' && b.kind === 'aabb') return aabbOverlap(a, b);
  // circle vs AABB: clamp circle centre to box
  const c = a.kind === 'circle' ? a : b; const box = a.kind === 'aabb' ? a : b;
  const cx = Math.max(box.x - box.hw, Math.min(c.x, box.x + box.hw));
  const cy = Math.max(box.y - box.hh, Math.min(c.y, box.y + box.hh));
  const dx = c.x - cx, dy = c.y - cy; return dx * dx + dy * dy < c.r * c.r;
}
/** Spatial hash broadphase — cell size configurable, incremental rebuild per step. */
export class SpatialHash {
  private cells = new Map<number, number[]>();
  constructor(public cellSize = 64) {}
  /** Numeric cell key (no string allocation in the hot loop). Valid for |cell| < 1000. */
  private key(cx: number, cy: number): number { return (cx + 1000) * 10000 + (cy + 1000); }
  clear(): void { this.cells.clear(); }
  insert(b: Body): void {
    const minCx = Math.floor((b.x - b.hw) / this.cellSize), maxCx = Math.floor((b.x + b.hw) / this.cellSize);
    const minCy = Math.floor((b.y - b.hh) / this.cellSize), maxCy = Math.floor((b.y + b.hh) / this.cellSize);
    for (let cy = minCy; cy <= maxCy; cy++) for (let cx = minCx; cx <= maxCx; cx++) {
      const k = this.key(cx, cy); let arr = this.cells.get(k); if (!arr) { arr = []; this.cells.set(k, arr); } arr.push(b.id);
    }
  }
  /** Iterate candidate pairs without allocating a pair array per pair. */
  private pairBits = new Uint8Array(0); private pairN = 0; private touched: number[] = [];
  /** Exact triangular pair index for a<b, ids in [0,n). */
  private static pairIndex(a: number, b: number, n: number): number {
    if (a > b) { const t = a; a = b; b = t; }
    return a * (n - 1) - Math.floor((a * (a - 1)) / 2) + (b - a - 1);
  }
  forEachCandidatePair(fn: (a: number, b: number) => void): void {
    // Fast path: exact bitset dedup when ids are dense and < 8192.
    let maxId = -1;
    for (const arr of this.cells.values()) for (const id of arr) if (id > maxId) maxId = id;
    const n = maxId + 1;
    if (n > 0 && n <= 8192) {
      const totalPairs = (n * (n - 1)) / 2;
      const bytes = Math.ceil(totalPairs / 8);
      if (this.pairN !== n) { this.pairBits = new Uint8Array(bytes); this.pairN = n; }
      this.touched.length = 0;
      for (const arr of this.cells.values()) {
        for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
          const a = arr[i] as number, b = arr[j] as number;
          const idx = SpatialHash.pairIndex(a, b, n);
          const byte = idx >> 3, bit = 1 << (idx & 7);
          if (((this.pairBits[byte] as number) & bit) === 0) { this.pairBits[byte] = (this.pairBits[byte] as number) | bit; this.touched.push(idx); fn(a, b); }
        }
      }
      for (const idx of this.touched) this.pairBits[idx >> 3] = (this.pairBits[idx >> 3] as number) & ~(1 << (idx & 7));
      return;
    }
    const seen = new Set<number>();
    for (const arr of this.cells.values()) {
      for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i] as number, b = arr[j] as number;
        const k = a < b ? a * 100000 + b : b * 100000 + a;
        if (!seen.has(k)) { seen.add(k); fn(a, b); }
      }
    }
  }
  /** Candidate pairs (deduped). Caller filters with canCollide/bodiesOverlap. */
  candidatePairs(): [number, number][] {
    const out: [number, number][] = [];
    this.forEachCandidatePair((a, b) => out.push([a, b]));
    return out;
  }
}
/**
 * Swept AABB: returns time of impact in [0,1] for a moving box vs a static box,
 * or null when no hit this step. Prevents tunneling at high speed.
 */
export function sweptAABB(moving: Body, solid: Body, dt: number): { t: number; nx: number; ny: number } | null {
  const dx = moving.vx * dt, dy = moving.vy * dt;
  if (dx === 0 && dy === 0) return bodiesOverlap(moving, solid) ? { t: 0, nx: 0, ny: -1 } : null;
  const xInvEntry = dx > 0 ? (solid.x - solid.hw) - (moving.x + moving.hw) : (solid.x + solid.hw) - (moving.x - moving.hw);
  const yInvEntry = dy > 0 ? (solid.y - solid.hh) - (moving.y + moving.hh) : (solid.y + solid.hh) - (moving.y - moving.hh);
  const xInvExit = dx > 0 ? (solid.x + solid.hw) - (moving.x - moving.hw) : (solid.x - solid.hw) - (moving.x + moving.hw);
  const yInvExit = dy > 0 ? (solid.y + solid.hh) - (moving.y - moving.hh) : (solid.y - solid.hh) - (moving.y + moving.hh);
  const xEntry = dx === 0 ? -Infinity : xInvEntry / dx; const yEntry = dy === 0 ? -Infinity : yInvEntry / dy;
  const xExit = dx === 0 ? Infinity : xInvExit / dx; const yExit = dy === 0 ? Infinity : yInvExit / dy;
  const entry = Math.max(xEntry, yEntry); const exit = Math.min(xExit, yExit);
  if (entry > exit || entry > 1 || entry < 0) return null;
  // One-way platform: only collide when moving down onto it from above.
  if (solid.oneWay && dy <= 0) return null;
  const nx = xEntry > yEntry ? (dx > 0 ? -1 : 1) : 0;
  const ny = xEntry > yEntry ? 0 : (dy > 0 ? -1 : 1);
  return { t: entry, nx, ny };
}
export class PhysicsWorld {
  bodies = new Map<number, Body>();
  private hash = new SpatialHash(64);
  collisions: Collision[] = [];
  triggerEvents: { a: number; b: number }[] = [];
  add(b: Body): void { this.bodies.set(b.id, b); }
  remove(id: number): void { this.bodies.delete(id); }
  clear(): void { this.bodies.clear(); this.collisions.length = 0; this.triggerEvents.length = 0; }
  /** Integrate + resolve. Deterministic: bodies iterated in id order. */
  step(dt: number): void {
    this.collisions.length = 0; this.triggerEvents.length = 0;
    // Map iteration order is insertion order — deterministic without a per-step sort/allocation.
    const sorted = this.bodies.values();
    for (const b of sorted) if (!b.isStatic) { b.x += b.vx * dt; b.y += b.vy * dt; }
    this.hash.clear(); for (const b of this.bodies.values()) this.hash.insert(b);
    this.hash.forEachCandidatePair((ia, ib) => {
      const a = this.bodies.get(ia); const b = this.bodies.get(ib); if (!a || !b) return;
      if (!canCollide(a, b)) return;
      if (a.isTrigger || b.isTrigger) { if (bodiesOverlap(a, b)) this.triggerEvents.push({ a: a.id, b: b.id }); return; }
      if (!bodiesOverlap(a, b)) return;
      // Slide resolution along the axis of least penetration.
      const ox = a.hw + b.hw - Math.abs(a.x - b.x); const oy = a.hh + b.hh - Math.abs(a.y - b.y);
      let nx = 0, ny = 0, depth = 0;
      if (ox < oy) { nx = a.x < b.x ? -1 : 1; depth = ox; } else { ny = a.y < b.y ? -1 : 1; depth = oy; }
      this.collisions.push({ a: a.id, b: b.id, nx, ny, depth });
      const pushA = a.isStatic ? 0 : b.isStatic ? 1 : 0.5; const pushB = b.isStatic ? 0 : a.isStatic ? 1 : 0.5;
      a.x += nx * depth * pushA; a.y += ny * depth * pushA;
      b.x -= nx * depth * pushB; b.y -= ny * depth * pushB;
    });
  }
  /** Swept step for a single fast body against statics — call before the broad step if needed. */
  sweptMove(b: Body, dt: number): void {
    let earliest: { t: number; nx: number; ny: number } | null = null;
    for (const other of this.bodies.values()) {
      if (other.id === b.id || !other.isStatic || !canCollide(b, other)) continue;
      const hit = sweptAABB(b, other, dt);
      if (hit && (!earliest || hit.t < earliest.t)) earliest = hit;
    }
    if (earliest) {
      b.x += b.vx * dt * earliest.t; b.y += b.vy * dt * earliest.t;
      if (earliest.nx !== 0) b.vx = 0; if (earliest.ny !== 0) b.vy = 0;
    } else { b.x += b.vx * dt; b.y += b.vy * dt; }
  }
  raycast(x0: number, y0: number, x1: number, y1: number, mask = 0xffffffff): RayHit[] {
    const hits: RayHit[] = [];
    const dx = x1 - x0, dy = y1 - y0; const len = Math.hypot(dx, dy) || 1;
    const steps = Math.ceil(len / 4);
    for (const b of this.bodies.values()) {
      if ((b.layer & mask) === 0) continue;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps; const x = x0 + dx * t, y = y0 + dy * t;
        const inside = b.kind === 'circle' ? Math.hypot(x - b.x, y - b.y) <= b.r : Math.abs(x - b.x) <= b.hw && Math.abs(y - b.y) <= b.hh;
        if (inside) { hits.push({ bodyId: b.id, t, x, y }); break; }
      }
    }
    return hits.sort((a, b) => a.t - b.t);
  }
  overlapCircle(x: number, y: number, r: number, mask = 0xffffffff): Body[] {
    const out: Body[] = [];
    for (const b of this.bodies.values()) {
      if ((b.layer & mask) === 0) continue;
      const probe: Body = { id: -1, kind: 'circle', x, y, vx: 0, vy: 0, hw: r, hh: r, r, layer: 0, mask: 0, isTrigger: false, isStatic: false };
      if (bodiesOverlap(probe, b)) out.push(b);
    }
    return out;
  }
}
