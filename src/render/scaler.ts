/** Virtual-resolution letterbox scaler (1280x720 default), DPR aware. */
export interface Viewport { scale: number; offsetX: number; offsetY: number; width: number; height: number; }
export function computeViewport(screenW: number, screenH: number, vw = 1280, vh = 720): Viewport {
  const scale = Math.min(screenW / vw, screenH / vh);
  return { scale, offsetX: (screenW - vw * scale) / 2, offsetY: (screenH - vh * scale) / 2, width: vw * scale, height: vh * scale };
}
export function applyLetterbox(ctx: CanvasRenderingContext2D, vp: Viewport): void {
  ctx.setTransform(vp.scale, 0, 0, vp.scale, vp.offsetX, vp.offsetY);
}
