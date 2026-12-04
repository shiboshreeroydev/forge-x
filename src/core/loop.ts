/**
 * Fixed-timestep loop: 60 Hz simulation with accumulator, max 5 catch-up steps,
 * render interpolation alpha. Pauses when the tab is hidden (no time jump on resume).
 */
export interface LoopCallbacks { update(step: number): void; render(alpha: number): void; }
export class FixedLoop {
  static readonly STEP = 1 / 60;
  static readonly MAX_STEPS = 5;
  private acc = 0; private last = 0; private raf = 0; private running = false;
  private hiddenHandler: (() => void) | null = null;
  constructor(private cb: LoopCallbacks) {}
  start(): void {
    if (this.running) return; this.running = true; this.last = performance.now();
    if (typeof document !== 'undefined') {
      this.hiddenHandler = () => { if (!document.hidden) this.last = performance.now(); };
      document.addEventListener('visibilitychange', this.hiddenHandler);
    }
    const frame = (t: number) => {
      if (!this.running) return;
      let dt = (t - this.last) / 1000; this.last = t;
      if (typeof document !== 'undefined' && document.hidden) { this.raf = requestAnimationFrame(frame); return; }
      if (dt > 0.25) dt = 0.25;
      this.acc += dt;
      let steps = 0;
      while (this.acc >= FixedLoop.STEP && steps < FixedLoop.MAX_STEPS) { this.cb.update(FixedLoop.STEP); this.acc -= FixedLoop.STEP; steps++; }
      if (steps === FixedLoop.MAX_STEPS) this.acc = 0; // drop backlog instead of spiral of death
      this.cb.render(this.acc / FixedLoop.STEP);
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }
  stop(): void { this.running = false; cancelAnimationFrame(this.raf); if (this.hiddenHandler && typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.hiddenHandler); }
  /** Deterministic, headless stepping used by tests and the replay verifier. Returns steps taken. */
  stepForTest(dt: number): number {
    this.acc += dt; let steps = 0;
    while (this.acc >= FixedLoop.STEP && steps < FixedLoop.MAX_STEPS) { this.cb.update(FixedLoop.STEP); this.acc -= FixedLoop.STEP; steps++; }
    if (steps === FixedLoop.MAX_STEPS) this.acc = 0;
    return steps;
  }
  get alpha(): number { return this.acc / FixedLoop.STEP; }
}
