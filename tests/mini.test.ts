import { describe, it, expect } from 'vitest';
import { CatcherSim, MINI_W, MINI_H, BASKET_Y } from '../src/mini/catcher.js';
function idle() { return { mx: 0 }; }
function runSim(seed: number, ticks: number, inputFn: (i: number) => { mx: number }): CatcherSim {
  const sim = new CatcherSim(seed);
  for (let i = 0; i < ticks; i++) sim.step(1 / 60, inputFn(i));
  return sim;
}
describe('Shard Catcher', () => {
  it('catching a shard scores 10 and builds combo 1', () => {
    const sim = new CatcherSim(7);
    sim.spawnItem('shard', sim.basketX, BASKET_Y - 4, 200);
    sim.step(1 / 60, idle());
    expect(sim.caught).toBe(1); expect(sim.score).toBe(10); expect(sim.combo).toBe(1);
  });
  it('combo multiplies: second consecutive catch scores 20 (total 30)', () => {
    const sim = new CatcherSim(7);
    sim.spawnItem('shard', sim.basketX, BASKET_Y - 4, 200); sim.step(1 / 60, idle());
    sim.spawnItem('shard', sim.basketX, BASKET_Y - 4, 200); sim.step(1 / 60, idle());
    expect(sim.combo).toBe(2); expect(sim.score).toBe(30); expect(sim.maxCombo).toBe(2);
  });
  it('catching a cinder loses a life and resets the combo', () => {
    const sim = new CatcherSim(7);
    sim.spawnItem('shard', sim.basketX, BASKET_Y - 4, 200); sim.step(1 / 60, idle());
    expect(sim.combo).toBe(1);
    sim.spawnItem('cinder', sim.basketX, BASKET_Y - 4, 200); sim.step(1 / 60, idle());
    expect(sim.lives).toBe(2); expect(sim.combo).toBe(0); expect(sim.cindersHit).toBe(1);
  });
  it('three cinders end the game (lives)', () => {
    const sim = new CatcherSim(7);
    for (let n = 0; n < 3; n++) { sim.spawnItem('cinder', sim.basketX, BASKET_Y - 4, 200); sim.step(1 / 60, idle()); }
    expect(sim.lives).toBe(0); expect(sim.gameOver).toBe(true); expect(sim.overReason).toBe('lives');
  });
  it('timer ending ends the game (time)', () => {
    const sim = new CatcherSim(7); sim.timeLeft = 0.05;
    sim.step(1 / 60, idle()); sim.step(1 / 60, idle()); sim.step(1 / 60, idle()); sim.step(1 / 60, idle());
    expect(sim.gameOver).toBe(true); expect(sim.overReason).toBe('time'); expect(sim.timeLeft).toBe(0);
  });
  it('missing a shard resets the combo', () => {
    const sim = new CatcherSim(7);
    sim.spawnItem('shard', sim.basketX, BASKET_Y - 4, 200); sim.step(1 / 60, idle());
    expect(sim.combo).toBe(1);
    // Shard far from the basket, already below the catch line.
    sim.spawnItem('shard', 40, MINI_H - 5, 400);
    for (let i = 0; i < 30 && sim.missed === 0; i++) sim.step(1 / 60, idle());
    expect(sim.missed).toBe(1); expect(sim.combo).toBe(0);
  });
  it('same seed + same inputs = identical state hash (determinism)', () => {
    const fn = (i: number) => ({ mx: Math.sin(i / 30) });
    const a = runSim(99, 600, fn); const b = runSim(99, 600, fn);
    expect(a.stateHash()).toBe(b.stateHash()); expect(a.score).toBe(b.score);
    expect(runSim(100, 600, fn).stateHash()).not.toBe(a.stateHash());
  });
  it('no spawn is ever out of bounds', () => {
    const sim = runSim(1234, 3600, idle);
    for (const it of sim.items) { expect(it.x).toBeGreaterThanOrEqual(0); expect(it.x).toBeLessThanOrEqual(MINI_W); }
    // Spawned x is always inside the arena (spawn uses range 24..W-24).
    const fresh = new CatcherSim(5);
    for (let i = 0; i < 600; i++) { fresh.step(1 / 60, idle()); for (const it of fresh.items) { expect(it.x).toBeGreaterThanOrEqual(12); expect(it.x).toBeLessThanOrEqual(MINI_W - 12); expect(it.y).toBeLessThanOrEqual(MINI_H + 20); } }
  });
});
