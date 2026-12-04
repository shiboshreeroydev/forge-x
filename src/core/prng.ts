/** Seeded deterministic PRNG (sfc32). Same seed + same call sequence = identical output. No Math.random. */
export class Sfc32 {
  private a: number; private b: number; private c: number; private d: number;
  constructor(seed = 1337) { this.a = seed >>> 0; this.b = 0x9E3779B9; this.c = 0x85EBCA6B; this.d = 0xC2B2AE35; this.warmup(); }
  private warmup(): void { for (let i = 0; i < 12; i++) this.nextUint(); }
  /** Next uint32. */
  nextUint(): number {
    let t = (this.a + this.b) | 0; this.a = this.b ^ (this.b >>> 9); this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11); this.d = (this.d + 1) | 0; t = (t + this.d) | 0;
    this.c = (this.c + t) | 0; return (t >>> 0);
  }
  /** Float in [0,1). */
  next(): number { return this.nextUint() / 4294967296; }
  /** Float in [min,max). */
  range(min: number, max: number): number { return min + this.next() * (max - min); }
  /** Integer in [min,max] inclusive. */
  int(min: number, max: number): number { return min + Math.floor(this.next() * (max - min + 1)); }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length)] as T; }
  /** Serialize state for save/replay. */
  save(): [number, number, number, number] { return [this.a, this.b, this.c, this.d]; }
  restore(s: [number, number, number, number]): void { [this.a, this.b, this.c, this.d] = s; }
}
/** FNV-1a 32-bit hash over numbers — used for deterministic state hashes. */
export function fnv1a(values: Iterable<number>): number {
  let h = 0x811c9dc5;
  for (const v of values) { const x = (v * 2654435761) >>> 0; h ^= x & 0xff; h = Math.imul(h, 0x01000193); h ^= (x >>> 8) & 0xff; h = Math.imul(h, 0x01000193); h ^= (x >>> 16) & 0xff; h = Math.imul(h, 0x01000193); h ^= (x >>> 24) & 0xff; h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
export function hashState(nums: readonly number[]): number { return fnv1a(nums.map((n) => Math.round(n * 1000))); }
