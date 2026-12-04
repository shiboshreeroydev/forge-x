# GAME-GUIDE.md — Make a new game from Forge Engine in under 100 lines

The whole pattern is: a seeded sim class + a scene that renders it. Copy this
skeleton (it is a complete, runnable game — a "collect the dots" game):

```ts
// src/game/dots.ts — under 100 lines
import { Sfc32, hashState } from '../core/prng.js';
import type { SimInput } from './ember.js';

export class DotsSim {
  rng = new Sfc32(1);
  px = 640; py = 360; score = 0; tick = 0;
  dots: { x: number; y: number }[] = [];
  constructor(seed = 1) { this.rng = new Sfc32(seed); for (let i = 0; i < 8; i++) this.spawnDot(); }
  private spawnDot(): void { this.dots.push({ x: this.rng.range(40, 1240), y: this.rng.range(40, 680) }); }
  step(dt: number, input: SimInput): void {
    this.tick++;
    this.px = Math.max(16, Math.min(1264, this.px + input.mx * 300 * dt));
    this.py = Math.max(16, Math.min(704, this.py + input.my * 300 * dt));
    for (let i = this.dots.length - 1; i >= 0; i--) {
      const d = this.dots[i] as { x: number; y: number };
      if (Math.hypot(d.x - this.px, d.y - this.py) < 28) { this.dots.splice(i, 1); this.score += 10; this.spawnDot(); }
    }
  }
  stateHash(): number { return hashState([this.px, this.py, this.score, ...this.dots.flatMap((d) => [d.x, d.y])]); }
}
```

Then a scene (see `src/game/scenes.ts` `GameplayScene` for the full pattern):
register it in `src/main.ts` with `scenes.register(...)`, render the player and
dots with `renderer.drawCircle`, read movement with `input.moveVector(out)`,
play a sound with `audio.play('pickup')`, and save the score with
`saveMgr.addHighScore(save, 'YOU', score, 1)`.

Checklist for your game:
1. Sim uses only `Sfc32` — never `Math.random` — so replays stay deterministic.
2. All mutable state lives in the sim; the scene only renders it.
3. Add a test like `tests/game.test.ts`: same seed + same inputs ⇒ same `stateHash()`.
4. Add waves/upgrades by copying `UPGRADES`/`startWave` from `src/game/ember.ts`.
5. Ship: `npm run typecheck && npm test && npm run build`.
