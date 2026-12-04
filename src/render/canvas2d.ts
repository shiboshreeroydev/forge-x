/** Canvas2D fallback backend — same Renderer interface, used when WebGL2 is unavailable. */
import type { Renderer, RenderStats, SpriteDraw } from './renderer.js';
export class Canvas2DRenderer implements Renderer {
  readonly kind = 'canvas2d' as const;
  private ctx: CanvasRenderingContext2D | null = null;
  private stats: RenderStats = { drawCalls: 0, sprites: 0, frameMs: 0, triangles: 0 };
  private frameStart = 0; private dpr = 1;
  init(canvas: HTMLCanvasElement): boolean { this.ctx = canvas.getContext('2d'); return this.ctx !== null; }
  resize(w: number, h: number, dpr: number): void { this.dpr = dpr; const c = this.ctx?.canvas; if (c) { c.width = Math.round(w*dpr); c.height = Math.round(h*dpr); } }
  beginFrame(): void { this.stats.drawCalls = 0; this.stats.sprites = 0; this.frameStart = performance.now(); const ctx = this.ctx; if (!ctx) return; ctx.setTransform(this.dpr,0,0,this.dpr,0,0); ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, ctx.canvas.width / this.dpr, ctx.canvas.height / this.dpr); }
  drawSprite(s: SpriteDraw): void { this.drawRect(s.x, s.y, s.w, s.h, s.color, s.rot); }
  drawRect(x: number, y: number, w: number, h: number, color: string, rot = 0): void {
    const ctx = this.ctx; if (!ctx) return; ctx.save(); ctx.translate(x + w/2, y + h/2); ctx.rotate(rot); ctx.fillStyle = color; ctx.fillRect(-w/2, -h/2, w, h); ctx.restore(); this.stats.sprites++;
  }
  drawCircle(x: number, y: number, r: number, color: string): void { const ctx = this.ctx; if (!ctx) return; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill(); this.stats.sprites++; }
  drawLine(x0: number, y0: number, x1: number, y1: number, color: string, width = 1): void { const ctx = this.ctx; if (!ctx) return; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke(); this.stats.sprites++; }
  endFrame(): void { this.stats.frameMs = performance.now() - this.frameStart; this.stats.drawCalls = 1; }
  getStats(): RenderStats { return { ...this.stats }; }
  dispose(): void { this.ctx = null; }
}
