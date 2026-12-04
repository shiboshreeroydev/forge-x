/** 2D math: Vec2, Mat3, AABB and scalar helpers. Zero allocation in hot paths via out-params. */
/** Mutable 2D vector backed by plain fields (pool-friendly). */
export class Vec2 {
  constructor(public x = 0, public y = 0) {}
  set(x: number, y: number): this { this.x = x; this.y = y; return this; }
  copy(v: Vec2): this { this.x = v.x; this.y = v.y; return this; }
  add(v: Vec2, out: Vec2): Vec2 { out.x = this.x + v.x; out.y = this.y + v.y; return out; }
  sub(v: Vec2, out: Vec2): Vec2 { out.x = this.x - v.x; out.y = this.y - v.y; return out; }
  scale(s: number, out: Vec2): Vec2 { out.x = this.x * s; out.y = this.y * s; return out; }
  length(): number { return Math.hypot(this.x, this.y); }
  lengthSq(): number { return this.x * this.x + this.y * this.y; }
  normalize(out: Vec2): Vec2 { const l = this.length() || 1; out.x = this.x / l; out.y = this.y / l; return out; }
  distanceTo(v: Vec2): number { return Math.hypot(this.x - v.x, this.y - v.y); }
  dot(v: Vec2): number { return this.x * v.x + this.y * v.y; }
  static add(a: Vec2, b: Vec2, out: Vec2): Vec2 { out.x = a.x + b.x; out.y = a.y + b.y; return out; }
  static sub(a: Vec2, b: Vec2, out: Vec2): Vec2 { out.x = a.x - b.x; out.y = a.y - b.y; return out; }
  static fromAngle(angle: number, len: number, out: Vec2): Vec2 { out.x = Math.cos(angle) * len; out.y = Math.sin(angle) * len; return out; }
}
/** 3x3 column-major matrix for 2D transforms. */
export class Mat3 {
  /** Column-major 9 elements. */
  readonly m: Float32Array = new Float32Array(9);
  constructor() { this.identity(); }
  identity(): this { const m = this.m; m[0]=1;m[1]=0;m[2]=0;m[3]=0;m[4]=1;m[5]=0;m[6]=0;m[7]=0;m[8]=1; return this; }
  /** Translation * rotation * scale. */
  compose(tx: number, ty: number, rot: number, sx: number, sy: number): this {
    const c = Math.cos(rot), s = Math.sin(rot), m = this.m;
    m[0]=c*sx; m[1]=s*sx; m[2]=0; m[3]=-s*sy; m[4]=c*sy; m[5]=0; m[6]=tx; m[7]=ty; m[8]=1; return this;
  }
  transformPoint(x: number, y: number, out: Vec2): Vec2 {
    const m = this.m; out.x = m[0]*x + m[3]*y + m[6]; out.y = m[1]*x + m[4]*y + m[7]; return out;
  }
}
/** Axis-aligned bounding box. */
export class AABB {
  constructor(public minX = 0, public minY = 0, public maxX = 0, public maxY = 0) {}
  static fromCenter(cx: number, cy: number, hw: number, hh: number): AABB { return new AABB(cx-hw, cy-hh, cx+hw, cy+hh); }
  width(): number { return this.maxX - this.minX; }
  height(): number { return this.maxY - this.minY; }
  overlaps(o: AABB): boolean { return this.minX < o.maxX && this.maxX > o.minX && this.minY < o.maxY && this.maxY > o.minY; }
  contains(x: number, y: number): boolean { return x >= this.minX && x <= this.maxX && y >= this.minY && y <= this.maxY; }
  expand(amount: number): this { this.minX-=amount; this.minY-=amount; this.maxX+=amount; this.maxY+=amount; return this; }
}
export const clamp = (v: number, lo: number, hi: number): number => v < lo ? lo : v > hi ? hi : v;
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const DEG2RAD = Math.PI / 180;
export function angleLerp(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
