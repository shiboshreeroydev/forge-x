/** Debug overlay (F3): fps, frame/sim/render ms, entities, draw calls, heap estimate; time scale + frame step. */
export interface DebugStats { fps: number; frameMs: number; simMs: number; renderMs: number; entities: number; drawCalls: number; heapMB: number; }
export class DebugOverlay {
  visible = false; showHitboxes = false; timeScale = 1; stepOnce = false;
  private frames = 0; private acc = 0; private fps = 0;
  stats: DebugStats = { fps: 0, frameMs: 0, simMs: 0, renderMs: 0, entities: 0, drawCalls: 0, heapMB: 0 };
  toggle(): void { this.visible = !this.visible; }
  frame(dt: number, frameMs: number, simMs: number, renderMs: number, entities: number, drawCalls: number): void {
    this.frames++; this.acc += dt;
    if (this.acc >= 0.5) { this.fps = Math.round(this.frames / this.acc); this.frames = 0; this.acc = 0; }
    const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
    this.stats = { fps: this.fps, frameMs, simMs, renderMs, entities, drawCalls, heapMB: heap ? heap / 1048576 : 0 };
  }
  lines(): string[] {
    const s = this.stats;
    return [`FPS ${s.fps}  frame ${s.frameMs.toFixed(2)}ms  sim ${s.simMs.toFixed(2)}ms  render ${s.renderMs.toFixed(2)}ms`,
      `entities ${s.entities}  drawCalls ${s.drawCalls}  heap ${s.heapMB.toFixed(1)}MB  timescale ${this.timeScale}x`,
      `hitboxes ${this.showHitboxes ? 'ON' : 'OFF'}  [F3 overlay] [H hitbox] [1/2 timescale] [. step]`];
  }
}
