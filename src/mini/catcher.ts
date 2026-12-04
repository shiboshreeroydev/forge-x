/**
 * Shard Catcher — deterministic mini-game simulation.
 * Pure logic: seeded sfc32 PRNG, no Math.random, no Date in sim. Same seed +
 * same inputs must give an identical stateHash(), like EmberSim.
 */
import { Sfc32, hashState } from '../core/prng.js';
export const MINI_W = 1280; export const MINI_H = 720;
export const MINI_SECONDS = 60;
export const BASKET_W = 140; export const BASKET_Y = 652; export const BASKET_SPEED = 520;
/** Neon, colorblind-safe palette matching Ember Arena. */
export const PALETTE_MINI = { bg: '#05070f', basket: '#00e5ff', shard: '#ffd60a', cinder: '#ff2d55' } as const;
export type FallingKind = 'shard' | 'cinder';
export interface FallingItem { id: number; kind: FallingKind; x: number; y: number; vy: number; drift: number; r: number; }
export interface CatcherInput { mx: number; }
export class CatcherSim {
  rng: Sfc32; seed: number;
  basketX = MINI_W / 2; score = 0; combo = 0; maxCombo = 0;
  lives = 3; timeLeft = MINI_SECONDS; elapsed = 0; tick = 0;
  gameOver = false; overReason: 'time' | 'lives' | null = null;
  items: FallingItem[] = []; spawnTimer = 0.6;
  caught = 0; missed = 0; cindersHit = 0; private nextId = 1;
  constructor(seed = 42) { this.seed = seed; this.rng = new Sfc32(seed); }
  /** 0 at start, 1 at the end of the 60 s — drives fall speed + spawn rate. */
  difficulty(): number { return Math.min(1, this.elapsed / MINI_SECONDS); }
  private spawn(): void {
    if (this.items.length >= 40) return;
    const d = this.difficulty();
    this.items.push({ id: this.nextId++, kind: this.rng.next() < 0.72 ? 'shard' : 'cinder',
      x: this.rng.range(24, MINI_W - 24), y: -20,
      vy: (200 + d * 280) * this.rng.range(0.85, 1.15),
      drift: this.rng.range(-30, 30), r: 12 });
    this.spawnTimer = (0.95 - d * 0.55) * this.rng.range(0.7, 1.3);
  }
  /** Test helper: place an item exactly where a test needs it. */
  spawnItem(kind: FallingKind, x: number, y: number, vy = 200): FallingItem {
    const it: FallingItem = { id: this.nextId++, kind, x, y, vy, drift: 0, r: 12 };
    this.items.push(it); return it;
  }
  /** One fixed 1/60 step. Input is the only external influence — hence replayable. */
  step(dt: number, input: CatcherInput): void {
    if (this.gameOver) return;
    this.tick++; this.elapsed += dt; this.timeLeft -= dt;
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.gameOver = true; this.overReason = 'time'; return; }
    const mx = Math.max(-1, Math.min(1, input.mx));
    this.basketX = Math.max(BASKET_W / 2, Math.min(MINI_W - BASKET_W / 2, this.basketX + mx * BASKET_SPEED * dt));
    this.spawnTimer -= dt; if (this.spawnTimer <= 0) this.spawn();
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i] as FallingItem;
      it.y += it.vy * dt; it.x += it.drift * dt;
      if (it.x < it.r) { it.x = it.r; it.drift = Math.abs(it.drift); }
      if (it.x > MINI_W - it.r) { it.x = MINI_W - it.r; it.drift = -Math.abs(it.drift); }
      const caught = it.y >= BASKET_Y - 6 && it.y <= BASKET_Y + 30 && Math.abs(it.x - this.basketX) <= BASKET_W / 2 + it.r;
      if (caught) {
        this.items.splice(i, 1);
        if (it.kind === 'shard') { this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); this.score += 10 * this.combo; this.caught++; }
        else { this.combo = 0; this.lives--; this.cindersHit++; if (this.lives <= 0) { this.lives = 0; this.gameOver = true; this.overReason = 'lives'; } }
        continue;
      }
      if (it.y > MINI_H + 20) { this.items.splice(i, 1); this.missed++; if (it.kind === 'shard') this.combo = 0; }
    }
  }
  /** Deterministic hash of all sim state. */
  stateHash(): number {
    const nums: number[] = [this.basketX, this.score, this.combo, this.lives, Math.round(this.timeLeft * 1000), this.tick, this.items.length];
    for (const it of this.items) nums.push(it.x, it.y, it.kind === 'shard' ? 1 : 2, it.id);
    return hashState(nums);
  }
}
