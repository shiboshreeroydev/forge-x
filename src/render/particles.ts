/** Pooled particle system — fixed-size arrays, no allocation while emitting/updating. */
export interface ParticleSpawn { x: number; y: number; vx: number; vy: number; life: number; size: number; color: string; gravity?: number; }
export class ParticleSystem {
  private x: Float32Array; private y: Float32Array; private vx: Float32Array; private vy: Float32Array;
  private life: Float32Array; private maxLife: Float32Array; private size: Float32Array; private grav: Float32Array;
  private colors: string[]; private alive = 0; private capacity: number;
  constructor(capacity = 2048) {
    this.capacity = capacity;
    this.x = new Float32Array(capacity); this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity); this.vy = new Float32Array(capacity);
    this.life = new Float32Array(capacity); this.maxLife = new Float32Array(capacity);
    this.size = new Float32Array(capacity); this.grav = new Float32Array(capacity);
    this.colors = new Array<string>(capacity).fill('#ffffff');
  }
  get count(): number { return this.alive; }
  emit(p: ParticleSpawn): boolean {
    if (this.alive >= this.capacity) return false;
    const i = this.alive++;
    this.x[i]=p.x; this.y[i]=p.y; this.vx[i]=p.vx; this.vy[i]=p.vy;
    this.life[i]=p.life; this.maxLife[i]=p.life; this.size[i]=p.size; this.grav[i]=p.gravity ?? 0; this.colors[i]=p.color;
    return true;
  }
  burst(x: number, y: number, n: number, color: string, speed: number, rng: () => number): void {
    for (let i = 0; i < n; i++) { const a = rng() * Math.PI * 2, s = speed * (0.3 + rng() * 0.7);
      this.emit({ x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s, life: 0.4 + rng()*0.5, size: 2 + rng()*4, color, gravity: 0 }); }
  }
  update(dt: number): void {
    let i = 0;
    while (i < this.alive) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { const last = --this.alive; if (i !== last) { this.x[i]=this.x[last]; this.y[i]=this.y[last]; this.vx[i]=this.vx[last]; this.vy[i]=this.vy[last]; this.life[i]=this.life[last]; this.maxLife[i]=this.maxLife[last]; this.size[i]=this.size[last]; this.grav[i]=this.grav[last]; this.colors[i]=this.colors[last]; } continue; }
      this.vy[i] += this.grav[i] * dt; this.x[i] += this.vx[i]*dt; this.y[i] += this.vy[i]*dt; i++;
    }
  }
  forEach(fn: (x: number, y: number, size: number, color: string, alpha: number) => void): void {
    for (let i = 0; i < this.alive; i++) fn(this.x[i], this.y[i], this.size[i], this.colors[i], Math.max(0, this.life[i]/this.maxLife[i]));
  }
  clear(): void { this.alive = 0; }
}
