/** Monotonic clock with time-scale support (debug slow-motion / frame step). */
export class Clock {
  private last = 0; timeScale = 1; paused = false;
  now(): number { return performance.now() / 1000; }
  /** Scaled delta since last call, seconds. First call returns 0. */
  tick(): number {
    const n = this.now(); if (this.last === 0) { this.last = n; return 0; }
    const dt = Math.min((n - this.last) * this.timeScale, 0.25); this.last = n;
    return this.paused ? 0 : dt;
  }
  reset(): void { this.last = 0; }
}
