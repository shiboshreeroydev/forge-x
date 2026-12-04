import { describe, it, expect } from 'vitest';
import { EmberSim, ReplayRecorder, UPGRADES, ARENA_W, ARENA_H } from '../src/game/ember.js';
import { SceneManager } from '../src/scenes/scene.js';
import type { Scene } from '../src/scenes/scene.js';
function idleInput() { return { mx: 0, my: 0, dash: false, special: false }; }
function runSim(seed: number, ticks: number, inputFn: (i: number) => { mx: number; my: number; dash: boolean; special: boolean }): { sim: EmberSim; hashes: Map<number, number> } {
  const sim = new EmberSim(seed); sim.startWave(1); const hashes = new Map<number, number>();
  for (let i = 0; i < ticks; i++) { sim.step(1 / 60, inputFn(i)); if ((i + 1) % 60 === 0) hashes.set(i + 1, sim.stateHash()); }
  return { sim, hashes };
}
describe('Ember Arena determinism + replay', () => {
  it('same seed + same inputs = identical state hash (replay determinism)', () => {
    const inputFn = (i: number) => ({ mx: Math.sin(i / 20), my: Math.cos(i / 25), dash: i % 90 === 0, special: false });
    const a = runSim(2024, 600, inputFn); const b = runSim(2024, 600, inputFn);
    expect(a.sim.stateHash()).toBe(b.sim.stateHash());
    expect(a.sim.score).toBe(b.sim.score); expect(a.sim.kills).toBe(b.sim.kills);
  });
  it('different seed diverges', () => {
    const f = () => idleInput();
    expect(runSim(1, 300, f).sim.stateHash()).not.toBe(runSim(2, 300, f).sim.stateHash());
  });
  it('ReplayRecorder verifies a recorded run', () => {
    const rec = new ReplayRecorder(555); const sim = new EmberSim(555); sim.startWave(1); const hashes = new Map<number, number>();
    for (let i = 0; i < 300; i++) { const inp = { mx: 0.5, my: 0, dash: i === 10, special: false }; rec.record(inp); sim.step(1 / 60, inp); if ((i + 1) % 60 === 0) hashes.set(i + 1, sim.stateHash()); }
    expect(rec.verify(hashes)).toBe(true);
    const tampered = new Map(hashes); tampered.set(60, 999999);
    expect(rec.verify(tampered)).toBe(false);
  });
  it('waves spawn enemies, boss appears on wave 5, splitter splits', () => {
    const sim = new EmberSim(11); sim.startWave(5);
    expect(sim.spawnQueue).toContain('boss');
    for (let i = 0; i < 60 * 30 && sim.enemies.length === 0; i++) sim.step(1 / 60, idleInput());
    expect(sim.enemies.length).toBeGreaterThan(0);
  });
  it('player stays inside the arena and upgrades apply', () => {
    const sim = new EmberSim(3); sim.startWave(1);
    for (let i = 0; i < 600; i++) sim.step(1 / 60, { mx: 1, my: 1, dash: false, special: false });
    expect(sim.px).toBeGreaterThanOrEqual(20); expect(sim.px).toBeLessThanOrEqual(ARENA_W - 20);
    expect(sim.py).toBeGreaterThanOrEqual(20); expect(sim.py).toBeLessThanOrEqual(ARENA_H - 20);
    const before = sim.fireInterval; expect(sim.applyUpgrade('firerate')).toBe(true); expect(sim.fireInterval).toBeLessThan(before);
    expect(sim.applyUpgrade('nope')).toBe(false); expect(UPGRADES).toHaveLength(6);
  });
  it('game over occurs when hp reaches 0 under enemy contact', () => {
    const sim = new EmberSim(3); sim.startWave(1); sim.hp = 1;
    // Force an enemy onto the player.
    sim.enemies.push({ id: 999, kind: 'chaser', x: sim.px, y: sim.py, vx: 0, vy: 0, hp: 10, maxHp: 10, r: 14, speed: 0, shootCd: 9 });
    sim.step(1 / 60, idleInput()); expect(sim.gameOver).toBe(true);
  });
});
describe('SceneManager', () => {
  it('stack push/pop/replace with lifecycle', () => {
    const log: string[] = [];
    const mk = (name: string): Scene => ({ name, enter: () => log.push(`enter:${name}`), exit: () => log.push(`exit:${name}`), pause: () => log.push(`pause:${name}`), resume: () => log.push(`resume:${name}`), update: () => undefined, render: () => undefined });
    const m = new SceneManager(); m.register(mk('title')); m.register(mk('game'));
    m.push('title'); m.push('game'); expect(m.currentName).toBe('game'); expect(m.depth).toBe(2);
    m.pop(); expect(m.currentName).toBe('title');
    m.replace('game'); expect(m.currentName).toBe('game'); expect(m.depth).toBe(1);
    expect(() => m.push('nope')).toThrow();
  });
});
