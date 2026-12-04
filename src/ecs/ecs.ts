/**
 * ECS: generational entity ids, typed-array SoA numeric stores, cached queries,
 * command buffer for deferred create/destroy, ordered system stages.
 * Entity id layout: high 16 bits = generation, low 16 bits = index (capacity 65535).
 */
export type Entity = number;
export const STAGES = ['input', 'ai', 'physics', 'gameplay', 'animation', 'render-prep', 'render', 'audio'] as const;
export type Stage = (typeof STAGES)[number];
export type SystemFn = (world: World, dt: number) => void;

export interface SoAStore {
  readonly name: string;
  ensure(capacity: number): void;
  move(from: number, to: number): void;
  clearIndex(index: number): void;
}
/** Numeric SoA store: one Float32Array per field, indexed by entity index. */
export class NumericStore implements SoAStore {
  readonly name: string;
  private fields = new Map<string, Float32Array>();
  private fieldNames: string[];
  constructor(name: string, fieldNames: string[], capacity = 1024) {
    this.name = name; this.fieldNames = fieldNames; this.ensure(capacity);
  }
  ensure(capacity: number): void {
    for (const f of this.fieldNames) {
      const old = this.fields.get(f);
      if (!old || old.length < capacity) { const next = new Float32Array(capacity); if (old) next.set(old); this.fields.set(f, next); }
    }
  }
  field(name: string): Float32Array { const f = this.fields.get(name); if (!f) throw new Error(`No field ${name} in ${this.name}`); return f; }
  get(index: number, field: string): number { return this.field(field)[index] ?? 0; }
  set(index: number, field: string, v: number): void { this.field(field)[index] = v; }
  move(from: number, to: number): void { for (const f of this.fieldNames) { const a = this.field(f); a[to] = a[from]; } }
  clearIndex(index: number): void { for (const f of this.fieldNames) this.field(f)[index] = 0; }
}
/** Generic (non-numeric) component store backed by a dense array. */
export class ObjectStore<T> implements SoAStore {
  readonly name: string; private data: (T | undefined)[] = [];
  constructor(name: string) { this.name = name; }
  ensure(capacity: number): void { while (this.data.length < capacity) this.data.push(undefined); }
  get(index: number): T | undefined { return this.data[index]; }
  set(index: number, v: T): void { this.data[index] = v; }
  has(index: number): boolean { return this.data[index] !== undefined; }
  move(from: number, to: number): void { this.data[to] = this.data[from]; this.data[from] = undefined; }
  clearIndex(index: number): void { this.data[index] = undefined; }
}

export class World {
  private generations = new Uint16Array(1024);
  private alive = new Uint8Array(1024);
  private freeList: number[] = [];
  private nextIndex = 0;
  private stores = new Map<string, SoAStore>();
  /** entity index -> bitmask of component presence (up to 32 registered stores). */
  private masks = new Uint32Array(1024);
  private storeBits = new Map<string, number>();
  private queryCache = new Map<string, Entity[]>();
  private systems = new Map<Stage, SystemFn[]>();
  private pendingCreate: Entity[] = [];
  private pendingDestroy: Entity[] = [];
  private _entityCount = 0;
  get entityCount(): number { return this._entityCount; }
  get capacity(): number { return this.generations.length; }

  registerStore(store: SoAStore): void {
    if (this.storeBits.has(store.name)) return;
    const bit = 1 << this.storeBits.size;
    this.storeBits.set(store.name, bit); this.stores.set(store.name, store);
  }
  store(name: string): SoAStore { const s = this.stores.get(name); if (!s) throw new Error(`Store not registered: ${name}`); return s; }
  private grow(): void {
    const n = this.generations.length * 2;
    const g = new Uint16Array(n); g.set(this.generations); this.generations = g;
    const a = new Uint8Array(n); a.set(this.alive); this.alive = a;
    const m = new Uint32Array(n); m.set(this.masks); this.masks = m;
    for (const s of this.stores.values()) s.ensure(n);
  }
  private indexOf(e: Entity): number { return e & 0xffff; }
  private genOf(e: Entity): number { return (e >>> 16) & 0xffff; }
  create(): Entity {
    let idx: number;
    if (this.freeList.length > 0) idx = this.freeList.pop() as number;
    else { idx = this.nextIndex++; if (idx >= this.capacity) this.grow(); }
    this.alive[idx] = 1; this.masks[idx] = 0; this._entityCount++;
    return ((this.generations[idx] & 0xffff) << 16) | idx;
  }
  /** Deferred create — applied on flush(). */
  createDeferred(): Entity { const e = this.create(); this.pendingCreate.push(e); return e; }
  isAlive(e: Entity): boolean { const i = this.indexOf(e); return i < this.capacity && this.alive[i] === 1 && this.genOf(e) === this.generations[i]; }
  /** Immediate destroy (safe inside systems only via destroyDeferred). */
  destroy(e: Entity): void {
    if (!this.isAlive(e)) return; const i = this.indexOf(e);
    this.alive[i] = 0; this.masks[i] = 0; this.generations[i] = (this.generations[i] + 1) & 0xffff;
    for (const s of this.stores.values()) s.clearIndex(i);
    this.freeList.push(i); this._entityCount--; this.queryCache.clear();
  }
  destroyDeferred(e: Entity): void { this.pendingDestroy.push(e); }
  flush(): void {
    const d = this.pendingDestroy; this.pendingDestroy = [];
    for (const e of d) this.destroy(e);
    this.pendingCreate = [];
  }
  addNumeric(e: Entity, storeName: string, values: Record<string, number>): void {
    const i = this.indexOf(e); const s = this.store(storeName) as NumericStore;
    for (const [k, v] of Object.entries(values)) s.set(i, k, v);
    this.masks[i] |= this.storeBits.get(storeName) as number; this.queryCache.clear();
  }
  addObject<T>(e: Entity, storeName: string, value: T): void {
    const i = this.indexOf(e); (this.store(storeName) as ObjectStore<T>).set(i, value);
    this.masks[i] |= this.storeBits.get(storeName) as number; this.queryCache.clear();
  }
  has(e: Entity, storeName: string): boolean { return (this.masks[this.indexOf(e)] & (this.storeBits.get(storeName) ?? 0)) !== 0; }
  remove(e: Entity, storeName: string): void {
    const i = this.indexOf(e); this.store(storeName).clearIndex(i);
    this.masks[i] &= ~(this.storeBits.get(storeName) ?? 0); this.queryCache.clear();
  }
  /** Cached query: entities having all named components. Cache invalidated on structural change. */
  query(...storeNames: string[]): Entity[] {
    const key = storeNames.slice().sort().join('|');
    const cached = this.queryCache.get(key); if (cached) return cached;
    let mask = 0; for (const n of storeNames) mask |= this.storeBits.get(n) ?? 0;
    const out: Entity[] = [];
    for (let i = 0; i < this.nextIndex; i++) {
      if (this.alive[i] === 1 && (this.masks[i] & mask) === mask) out.push(((this.generations[i] & 0xffff) << 16) | i);
    }
    this.queryCache.set(key, out); return out;
  }
  addSystem(stage: Stage, fn: SystemFn): void {
    const arr = this.systems.get(stage) ?? []; arr.push(fn); this.systems.set(stage, arr);
  }
  runSystems(dt: number): void {
    for (const stage of STAGES) { const arr = this.systems.get(stage); if (arr) for (const fn of arr) fn(this, dt); }
    this.flush();
  }
  clear(): void {
    for (let i = 0; i < this.nextIndex; i++) if (this.alive[i]) this.destroy(((this.generations[i]) << 16) | i);
    this.freeList = []; this.nextIndex = 0; this._entityCount = 0; this.queryCache.clear();
  }
}
/** Standard numeric stores every game gets. */
export function createStandardStores(world: World): { transform: NumericStore; velocity: NumericStore; health: NumericStore } {
  const transform = new NumericStore('transform', ['x', 'y', 'rot', 'scaleX', 'scaleY']);
  const velocity = new NumericStore('velocity', ['vx', 'vy']);
  const health = new NumericStore('health', ['hp', 'maxHp']);
  world.registerStore(transform); world.registerStore(velocity); world.registerStore(health);
  return { transform, velocity, health };
}
