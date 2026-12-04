/**
 * Ember Arena — deterministic arena-survival simulation.
 * Pure logic: seeded sfc32 PRNG, no Math.random, no Date in sim. State hash
 * is computed from player/enemy/bullet/shard positions + hp + score, so a
 * replay (seed + input log) must reproduce it exactly.
 */
import { Sfc32, hashState } from '../core/prng.js';
export const ARENA_W = 1280; export const ARENA_H = 720;
export const PALETTE = { bg: '#05070f', player: '#00e5ff', enemyChaser: '#ff2d55', enemyShooter: '#ff9f0a', enemyTank: '#bf5af2', enemySplitter: '#30d158', shard: '#ffd60a', bullet: '#64d2ff', boss: '#ff375f' } as const;
export type EnemyKind = 'chaser' | 'shooter' | 'tank' | 'splitter' | 'boss';
export interface Enemy { id: number; kind: EnemyKind; x: number; y: number; vx: number; vy: number; hp: number; maxHp: number; r: number; speed: number; shootCd: number; }
export interface Bullet { x: number; y: number; vx: number; vy: number; pierce: number; friendly: boolean; life: number; }
export interface Shard { x: number; y: number; vx: number; vy: number; value: number; }
export interface SimInput { mx: number; my: number; dash: boolean; special: boolean; }
export interface UpgradeDef { id: string; name: string; desc: string; apply(s: EmberSim): void; }
export const UPGRADES: UpgradeDef[] = [
  { id: 'firerate', name: 'Rapid Fire', desc: '+25% fire rate', apply: (s) => { s.fireInterval *= 0.8; } },
  { id: 'speed', name: 'Swift Boots', desc: '+15% move speed', apply: (s) => { s.moveSpeed *= 1.15; } },
  { id: 'dash', name: 'Quick Dash', desc: '-30% dash cooldown', apply: (s) => { s.dashCooldownMax *= 0.7; } },
  { id: 'pierce', name: 'Piercing Shots', desc: '+1 shot pierce', apply: (s) => { s.pierce += 1; } },
  { id: 'magnet', name: 'Shard Magnet', desc: '+60% magnet radius', apply: (s) => { s.magnetRadius *= 1.6; } },
  { id: 'health', name: 'Reinforced Hull', desc: '+25 max HP and heal 25', apply: (s) => { s.maxHp += 25; s.hp = Math.min(s.maxHp, s.hp + 25); } },
];
export class EmberSim {
  rng: Sfc32; seed: number;
  px = ARENA_W / 2; py = ARENA_H / 2; pvx = 0; pvy = 0;
  hp = 100; maxHp = 100; shards = 0; score = 0; wave = 0; kills = 0; chain = 0; chainTimer = 0;
  moveSpeed = 260; fireInterval = 0.28; fireCd = 0; pierce = 0; magnetRadius = 90;
  dashCd = 0; dashCooldownMax = 2.2; dashTime = 0; specialCharge = 0; specialReady = false;
  enemies: Enemy[] = []; bullets: Bullet[] = []; shardsArr: Shard[] = [];
  waveActive = false; spawnQueue: EnemyKind[] = []; spawnTimer = 0; betweenWaves = true;
  gameOver = false; tick = 0; private nextId = 1;
  constructor(seed = 1337) { this.seed = seed; this.rng = new Sfc32(seed); }
  startWave(n: number): void {
    this.wave = n; this.waveActive = true; this.betweenWaves = false; this.spawnQueue = [];
    const count = 4 + n * 3;
    for (let i = 0; i < count; i++) {
      const roll = this.rng.next();
      this.spawnQueue.push(n >= 5 && i === 0 ? 'boss' : roll < 0.45 ? 'chaser' : roll < 0.7 ? 'shooter' : roll < 0.85 ? 'tank' : 'splitter');
    }
    this.spawnTimer = 0.5;
  }
  private spawnEnemy(kind: EnemyKind): void {
    const margin = 40; const side = this.rng.int(0, 3);
    let x = margin, y = margin;
    if (side === 0) { x = this.rng.range(margin, ARENA_W - margin); y = margin; }
    else if (side === 1) { x = this.rng.range(margin, ARENA_W - margin); y = ARENA_H - margin; }
    else if (side === 2) { x = margin; y = this.rng.range(margin, ARENA_H - margin); }
    else { x = ARENA_W - margin; y = this.rng.range(margin, ARENA_H - margin); }
    const base = { chaser: { hp: 20, r: 14, speed: 150 }, shooter: { hp: 25, r: 14, speed: 95 }, tank: { hp: 90, r: 22, speed: 55 }, splitter: { hp: 30, r: 16, speed: 110 }, boss: { hp: 400, r: 36, speed: 70 } }[kind];
    const hpScale = 1 + (this.wave - 1) * 0.12;
    this.enemies.push({ id: this.nextId++, kind, x, y, vx: 0, vy: 0, hp: Math.round(base.hp * hpScale), maxHp: Math.round(base.hp * hpScale), r: base.r, speed: base.speed, shootCd: this.rng.range(1, 2) });
  }
  private nearestEnemy(): Enemy | null {
    let best: Enemy | null = null; let bd = Infinity;
    for (const e of this.enemies) { const d = (e.x - this.px) ** 2 + (e.y - this.py) ** 2; if (d < bd) { bd = d; best = e; } }
    return best;
  }
  applyUpgrade(id: string): boolean { const u = UPGRADES.find((x) => x.id === id); if (!u) return false; u.apply(this); return true; }
  /** One fixed 1/60 step. Input is the only external influence — hence replayable. */
  step(dt: number, input: SimInput): void {
    if (this.gameOver) return;
    this.tick++;
    this.chainTimer -= dt; if (this.chainTimer <= 0) this.chain = 0;
    this.fireCd -= dt; this.dashCd -= dt;
    // Dash
    if (input.dash && this.dashCd <= 0 && (input.mx !== 0 || input.my !== 0)) { this.dashCd = this.dashCooldownMax; this.dashTime = 0.16; }
    const speed = this.dashTime > 0 ? this.moveSpeed * 2.6 : this.moveSpeed;
    if (this.dashTime > 0) this.dashTime -= dt;
    this.pvx = input.mx * speed; this.pvy = input.my * speed;
    this.px = Math.max(20, Math.min(ARENA_W - 20, this.px + this.pvx * dt));
    this.py = Math.max(20, Math.min(ARENA_H - 20, this.py + this.pvy * dt));
    // Special: nova blast when charged
    this.specialCharge = Math.min(100, this.specialCharge + dt * 4);
    if (input.special && this.specialCharge >= 100) {
      this.specialCharge = 0;
      for (const e of [...this.enemies]) this.damageEnemy(e, 60);
    }
    // Auto-aim fire
    if (this.fireCd <= 0) {
      const target = this.nearestEnemy();
      if (target) {
        const dx = target.x - this.px, dy = target.y - this.py; const len = Math.hypot(dx, dy) || 1;
        this.bullets.push({ x: this.px, y: this.py, vx: (dx / len) * 620, vy: (dy / len) * 620, pierce: this.pierce, friendly: true, life: 1.2 });
        this.fireCd = this.fireInterval;
      }
    }
    // Spawning
    if (this.waveActive) {
      this.spawnTimer -= dt;
      if (this.spawnQueue.length > 0 && this.spawnTimer <= 0) { const k = this.spawnQueue.shift() as EnemyKind; this.spawnEnemy(k); this.spawnTimer = 0.35; }
      if (this.spawnQueue.length === 0 && this.enemies.length === 0) { this.waveActive = false; this.betweenWaves = true; }
    }
    // Enemies: chase / keep distance / shoot
    for (const e of this.enemies) {
      const dx = this.px - e.x, dy = this.py - e.y; const d = Math.hypot(dx, dy) || 1;
      let mx = dx / d, my = dy / d;
      if (e.kind === 'shooter') { const want = 260; if (d < want - 40) { mx = -mx; my = -my; } else if (d > want + 40) { /* approach */ } else { mx = 0; my = 0; }
        e.shootCd -= dt; if (e.shootCd <= 0 && d < 520) { this.bullets.push({ x: e.x, y: e.y, vx: (dx / d) * 260, vy: (dy / d) * 260, pierce: 0, friendly: false, life: 2 }); e.shootCd = 1.6; } }
      e.vx = mx * e.speed; e.vy = my * e.speed;
      e.x += e.vx * dt; e.y += e.vy * dt;
      e.x = Math.max(e.r, Math.min(ARENA_W - e.r, e.x)); e.y = Math.max(e.r, Math.min(ARENA_H - e.r, e.y));
      if (d < e.r + 16) { this.hp -= e.kind === 'boss' ? 20 : 8; this.chain = 0; const push = 220; this.px = Math.max(20, Math.min(ARENA_W - 20, this.px + (dx / d) * -push * dt * 10)); if (this.hp <= 0) { this.hp = 0; this.gameOver = true; } }
    }
    // Bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i] as Bullet; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let dead = b.life <= 0 || b.x < 0 || b.x > ARENA_W || b.y < 0 || b.y > ARENA_H;
      if (!dead && b.friendly) {
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 4) { this.damageEnemy(e, 12); if (b.pierce > 0) b.pierce--; else { dead = true; } break; }
        }
      } else if (!dead && !b.friendly) {
        if (Math.hypot(this.px - b.x, this.py - b.y) < 18) { this.hp -= 6; if (this.hp <= 0) { this.hp = 0; this.gameOver = true; } dead = true; }
      }
      if (dead) this.bullets.splice(i, 1);
    }
    // Shards: magnet + pickup
    for (let i = this.shardsArr.length - 1; i >= 0; i--) {
      const s = this.shardsArr[i] as Shard;
      const dx = this.px - s.x, dy = this.py - s.y; const d = Math.hypot(dx, dy) || 1;
      if (d < this.magnetRadius) { s.vx = (dx / d) * 320; s.vy = (dy / d) * 320; } else { s.vx *= 0.95; s.vy *= 0.95; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (d < 24) { this.shards += s.value; this.shardsArr.splice(i, 1); }
    }
  }
  private damageEnemy(e: Enemy, dmg: number): void {
    e.hp -= dmg;
    if (e.hp <= 0) {
      this.enemies = this.enemies.filter((x) => x.id !== e.id);
      this.kills++; this.chain++; this.chainTimer = 3;
      const mult = 1 + Math.min(9, this.chain - 1) * 0.1;
      this.score += Math.round((e.kind === 'boss' ? 500 : e.kind === 'tank' ? 50 : 25) * mult);
      const n = e.kind === 'boss' ? 10 : e.kind === 'tank' ? 3 : 1;
      for (let i = 0; i < n; i++) this.shardsArr.push({ x: e.x + this.rng.range(-12, 12), y: e.y + this.rng.range(-12, 12), vx: 0, vy: 0, value: 1 });
      if (e.kind === 'splitter') for (let i = 0; i < 2; i++) this.enemies.push({ id: this.nextId++, kind: 'chaser', x: e.x + (i === 0 ? -18 : 18), y: e.y, vx: 0, vy: 0, hp: 12, maxHp: 12, r: 11, speed: 170, shootCd: 1 });
    }
  }
  /** Deterministic hash of all sim state. */
  stateHash(): number {
    const nums: number[] = [this.px, this.py, this.hp, this.score, this.wave, this.kills, this.shards, this.enemies.length, this.bullets.length];
    for (const e of this.enemies) nums.push(e.x, e.y, e.hp, e.id);
    for (const b of this.bullets) nums.push(b.x, b.y);
    return hashState(nums);
  }
}
/** Replay: record seed + per-tick inputs, then re-simulate and compare hashes. */
export class ReplayRecorder {
  inputs: SimInput[] = []; seed: number;
  constructor(seed: number) { this.seed = seed; }
  record(input: SimInput): void { this.inputs.push({ ...input }); }
  /** Re-run the recorded inputs on a fresh sim; returns true when every 60-tick hash matches. */
  verify(referenceHashes: Map<number, number>): boolean {
    const sim = new EmberSim(this.seed);
    sim.startWave(1);
    for (let i = 0; i < this.inputs.length; i++) {
      sim.step(1 / 60, this.inputs[i] as SimInput);
      if ((i + 1) % 60 === 0) { const expected = referenceHashes.get(i + 1); if (expected !== undefined && expected !== sim.stateHash()) return false; }
    }
    return true;
  }
}
