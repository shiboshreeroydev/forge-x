/** Camera: follow with deadzone, zoom, shake (reduced-motion aware), world bounds. */
import { clamp, Vec2 } from '../core/math.js';
export class Camera {
  x = 0; y = 0; zoom = 1; shakeMag = 0; shakeTime = 0;
  deadzoneW = 80; deadzoneH = 60;
  bounds: { minX: number; minY: number; maxX: number; maxY: number } | null = null;
  reducedMotion = false;
  private shakeX = 0; private shakeY = 0;
  follow(tx: number, ty: number, vw: number, vh: number, dt: number): void {
    const cx = this.x + vw / 2 / this.zoom, cy = this.y + vh / 2 / this.zoom;
    let dx = 0, dy = 0;
    if (tx < cx - this.deadzoneW / 2) dx = tx - (cx - this.deadzoneW / 2);
    else if (tx > cx + this.deadzoneW / 2) dx = tx - (cx + this.deadzoneW / 2);
    if (ty < cy - this.deadzoneH / 2) dy = ty - (cy - this.deadzoneH / 2);
    else if (ty > cy + this.deadzoneH / 2) dy = ty - (cy + this.deadzoneH / 2);
    const k = 1 - Math.exp(-8 * dt);
    this.x += dx * k; this.y += dy * k;
    this.clampToBounds(vw, vh);
  }
  centerOn(tx: number, ty: number, vw: number, vh: number): void { this.x = tx - vw / 2 / this.zoom; this.y = ty - vh / 2 / this.zoom; this.clampToBounds(vw, vh); }
  clampToBounds(vw: number, vh: number): void {
    if (!this.bounds) return;
    const w = vw / this.zoom, h = vh / this.zoom;
    this.x = clamp(this.x, this.bounds.minX, Math.max(this.bounds.minX, this.bounds.maxX - w));
    this.y = clamp(this.y, this.bounds.minY, Math.max(this.bounds.minY, this.bounds.maxY - h));
  }
  addShake(mag: number, time = 0.3): void { if (this.reducedMotion) return; this.shakeMag = Math.max(this.shakeMag, mag); this.shakeTime = Math.max(this.shakeTime, time); }
  update(dt: number, rng: () => number): void {
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const m = this.shakeMag * (this.shakeTime / 0.3);
      this.shakeX = (rng() * 2 - 1) * m; this.shakeY = (rng() * 2 - 1) * m;
      if (this.shakeTime <= 0) { this.shakeMag = 0; this.shakeX = 0; this.shakeY = 0; }
    }
  }
  worldToScreen(wx: number, wy: number, out: Vec2): Vec2 { out.x = (wx - this.x - this.shakeX) * this.zoom; out.y = (wy - this.y - this.shakeY) * this.zoom; return out; }
  screenToWorld(sx: number, sy: number, out: Vec2): Vec2 { out.x = sx / this.zoom + this.x + this.shakeX; out.y = sy / this.zoom + this.y + this.shakeY; return out; }
  get offsetX(): number { return this.x + this.shakeX; }
  get offsetY(): number { return this.y + this.shakeY; }
  /** Visible world rect, for culling. */
  visibleRect(vw: number, vh: number): { minX: number; minY: number; maxX: number; maxY: number } {
    return { minX: this.offsetX, minY: this.offsetY, maxX: this.offsetX + vw / this.zoom, maxY: this.offsetY + vh / this.zoom };
  }
}
