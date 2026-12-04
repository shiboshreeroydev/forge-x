/** Renderer interface — WebGL2 and Canvas2D backends share this contract. */
export interface SpriteDraw { x: number; y: number; w: number; h: number; rot: number; color: string; u0?: number; v0?: number; u1?: number; v1?: number; layer?: number; }
export interface RenderStats { drawCalls: number; sprites: number; frameMs: number; triangles: number; }
export interface Renderer {
  readonly kind: 'webgl2' | 'canvas2d';
  init(canvas: HTMLCanvasElement): boolean;
  resize(width: number, height: number, dpr: number): void;
  beginFrame(): void;
  drawSprite(s: SpriteDraw): void;
  drawRect(x: number, y: number, w: number, h: number, color: string, rot?: number): void;
  drawCircle(x: number, y: number, r: number, color: string): void;
  drawLine(x0: number, y0: number, x1: number, y1: number, color: string, width?: number): void;
  endFrame(): void;
  getStats(): RenderStats;
  dispose(): void;
}
export const MAX_SPRITES_PER_FRAME = 10000;
