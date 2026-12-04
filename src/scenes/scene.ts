/** Stack-based scene manager with lifecycle and fade/slide transitions. */
export interface Scene {
  readonly name: string;
  enter(from: string | null, data?: unknown): void;
  exit(): void;
  pause(): void;
  resume(): void;
  update(dt: number): void;
  render(alpha: number): void;
}
export type TransitionKind = 'fade' | 'slide' | 'none';
export class SceneManager {
  private stack: Scene[] = [];
  private scenes = new Map<string, Scene>();
  transition: TransitionKind = 'fade';
  transitionT = 0; transitionDur = 0.25; private pending: { name: string; data?: unknown } | null = null;
  register(s: Scene): void { this.scenes.set(s.name, s); }
  get current(): Scene | null { return this.stack[this.stack.length - 1] ?? null; }
  get currentName(): string | null { return this.current?.name ?? null; }
  get depth(): number { return this.stack.length; }
  push(name: string, data?: unknown): void {
    const s = this.scenes.get(name); if (!s) throw new Error(`Unknown scene: ${name}`);
    const cur = this.current; cur?.pause();
    this.stack.push(s); s.enter(cur?.name ?? null, data);
  }
  pop(): void { const s = this.stack.pop(); s?.exit(); this.current?.resume(); }
  replace(name: string, data?: unknown): void {
    const s = this.scenes.get(name); if (!s) throw new Error(`Unknown scene: ${name}`);
    const old = this.stack.pop(); old?.exit();
    this.stack.push(s); s.enter(old?.name ?? null, data);
  }
  /** Begin a transition; the scene swaps halfway through. Used by the game for fade. */
  replaceWithTransition(name: string, kind: TransitionKind = 'fade', data?: unknown): void {
    this.transition = kind; this.transitionT = 0; this.pending = { name, data };
  }
  update(dt: number): void {
    if (this.pending) {
      this.transitionT += dt;
      if (this.transitionT >= this.transitionDur / 2) { const p = this.pending; this.pending = null; this.replace(p.name, p.data); }
    } else if (this.transitionT > 0) this.transitionT = Math.max(0, this.transitionT - dt);
    this.current?.update(dt);
  }
  render(alpha: number): void { this.current?.render(alpha); }
  /** 0..1 black overlay amount during a transition (for the renderer to draw). */
  transitionAlpha(): number {
    if (!this.pending && this.transitionT <= 0) return 0;
    const half = this.transitionDur / 2;
    return this.pending ? this.transitionT / half : 1 - this.transitionT / half;
  }
}
