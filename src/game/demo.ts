/** P2 demo scene: 10,000 moving sprites driven by the ECS, with stats overlay data. */
import { World, createStandardStores } from '../ecs/ecs.js';
import { Sfc32 } from '../core/prng.js';
import type { Renderer } from '../render/renderer.js';
export class SpriteDemo {
  world = new World();
  private rng = new Sfc32(42);
  private transform; private velocity;
  constructor(private renderer: Renderer) {
    const s = createStandardStores(this.world); this.transform = s.transform; this.velocity = s.velocity;
    for (let i = 0; i < 10000; i++) {
      const e = this.world.create();
      this.world.addNumeric(e, 'transform', { x: this.rng.range(0, 1280), y: this.rng.range(0, 720), rot: 0, scaleX: 1, scaleY: 1 });
      this.world.addNumeric(e, 'velocity', { vx: this.rng.range(-80, 80), vy: this.rng.range(-80, 80) });
    }
  }
  update(dt: number): void {
    const t = this.transform, v = this.velocity;
    const ents = this.world.query('transform', 'velocity');
    for (const e of ents) {
      const i = e & 0xffff;
      let x = t.get(i, 'x') + v.get(i, 'vx') * dt; let y = t.get(i, 'y') + v.get(i, 'vy') * dt;
      if (x < 0) x += 1280; if (x > 1280) x -= 1280; if (y < 0) y += 720; if (y > 720) y -= 720;
      t.set(i, 'x', x); t.set(i, 'y', y);
    }
  }
  render(): void {
    const r = this.renderer; r.beginFrame(); r.drawRect(0, 0, 1280, 720, '#05070f');
    const t = this.transform; const ents = this.world.query('transform', 'velocity');
    const colors = ['#00e5ff', '#ff2d55', '#ffd60a', '#30d158'];
    for (let k = 0; k < ents.length; k++) { const i = (ents[k] as number) & 0xffff; r.drawRect(t.get(i, 'x'), t.get(i, 'y'), 6, 6, colors[k % 4] as string); }
    r.endFrame();
  }
}
