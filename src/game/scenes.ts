/** Ember Arena scenes: boot, title, gameplay, pause, game-over, settings. */
import type { Scene } from '../scenes/scene.js';
import { EmberSim, ARENA_W, ARENA_H, PALETTE, UPGRADES } from './ember.js';
import { ParticleSystem } from '../render/particles.js';
import { Camera } from '../render/camera.js';
import { ReplayRecorder } from './ember.js';
import type { InputManager } from '../input/input.js';
import type { AudioManager } from '../audio/audio.js';
import type { Renderer } from '../render/renderer.js';
import type { SaveManager, SaveData } from '../save/save.js';
import type { DebugOverlay } from '../debug/debug.js';
import { computeViewport } from '../render/scaler.js';

export interface GameContext {
  renderer: Renderer; input: InputManager; audio: AudioManager;
  saveMgr: SaveManager; save: SaveData; debug: DebugOverlay;
  canvas: HTMLCanvasElement;
  showScreen(name: string, data?: unknown): void;
  onGameOver(score: number, wave: number): void;
  setHud(text: string): void;
}
export class BootScene implements Scene {
  readonly name = 'boot'; private t = 0;
  constructor(private ctx: GameContext) {}
  enter(): void { this.ctx.showScreen('boot'); }
  exit(): void {} pause(): void {} resume(): void {}
  update(dt: number): void { this.t += dt; }
  render(): void { const r = this.ctx.renderer; r.beginFrame(); r.drawRect(0, 0, ARENA_W, ARENA_H, PALETTE.bg); r.endFrame(); }
}
export class TitleScene implements Scene {
  readonly name = 'title';
  constructor(private ctx: GameContext) {}
  enter(): void { this.ctx.showScreen('title'); this.ctx.audio.unlock(); }
  exit(): void {} pause(): void {} resume(): void { this.ctx.showScreen('title'); }
  update(): void { if (this.ctx.input.pressed('confirm')) this.ctx.showScreen('game'); }
  render(): void { const r = this.ctx.renderer; r.beginFrame(); r.drawRect(0, 0, ARENA_W, ARENA_H, PALETTE.bg); r.drawCircle(ARENA_W/2, ARENA_H/2, 120, '#0a1a2f'); r.endFrame(); }
}
export class GameplayScene implements Scene {
  readonly name = 'gameplay';
  sim = new EmberSim(1337);
  particles = new ParticleSystem(2048);
  camera = new Camera();
  recorder = new ReplayRecorder(1337);
  hashes = new Map<number, number>();
  private move = { x: 0, y: 0 };
  private lastEnemyCount = 0;
  upgradeOffer: string[] = [];
  constructor(private ctx: GameContext) { this.camera.bounds = { minX: 0, minY: 0, maxX: ARENA_W, maxY: ARENA_H }; }
  enter(_from: string | null, data?: unknown): void {
    const seed = typeof data === 'object' && data !== null && 'seed' in data ? (data as { seed: number }).seed : 1337;
    this.sim = new EmberSim(seed); this.recorder = new ReplayRecorder(seed); this.hashes = new Map(); this.particles.clear();
    this.sim.startWave(1); this.ctx.showScreen('game'); this.ctx.audio.startMusic();
  }
  exit(): void { this.ctx.audio.stopMusic(); }
  pause(): void {} resume(): void { this.ctx.showScreen('game'); }
  update(dt: number): void {
    const input = this.ctx.input;
    if (input.pressed('pause')) { this.ctx.showScreen('pause'); return; }
    input.moveVector(this.move);
    const simInput = { mx: this.move.x, my: this.move.y, dash: input.pressed('dash') || input.buffered('dash'), special: input.pressed('special') };
    if (input.pressed('dash')) this.ctx.audio.play('dash');
    if (input.pressed('special') && this.sim.specialCharge >= 100) this.ctx.audio.play('explosion');
    this.recorder.record(simInput);
    const beforeKills = this.sim.kills;
    this.sim.step(dt, simInput);
    if (this.sim.tick % 60 === 0) this.hashes.set(this.sim.tick, this.sim.stateHash());
    if (this.sim.kills > beforeKills) { this.ctx.audio.play('hit'); this.particles.burst(this.sim.px, this.sim.py, 6, PALETTE.shard, 120, () => this.sim.rng.next()); }
    if (this.sim.enemies.length < this.lastEnemyCount) this.camera.addShake(3);
    this.lastEnemyCount = this.sim.enemies.length;
    this.particles.update(dt);
    this.camera.centerOn(this.sim.px, this.sim.py, ARENA_W, ARENA_H);
    this.camera.update(dt, () => this.sim.rng.next());
    this.ctx.setHud(`WAVE ${this.sim.wave}  HP ${Math.ceil(this.sim.hp)}/${this.sim.maxHp}  SCORE ${this.sim.score}  SHARDS ${this.sim.shards}  CHAIN x${this.sim.chain}  SPECIAL ${Math.floor(this.sim.specialCharge)}%  DASH ${this.sim.dashCd <= 0 ? 'READY' : this.sim.dashCd.toFixed(1) + 's'}`);
    if (this.sim.betweenWaves && !this.sim.gameOver) {
      // Offer 3 upgrades; choice is made from the DOM upgrade panel (window event).
      if (this.upgradeOffer.length === 0) {
        const pool = [...UPGRADES]; const offer: string[] = [];
        for (let i = 0; i < 3; i++) { const idx = this.sim.rng.int(0, pool.length - 1); offer.push((pool.splice(idx, 1)[0] as { id: string }).id); }
        this.upgradeOffer = offer;
        this.ctx.showScreen('upgrade', { offer, wave: this.sim.wave });
      }
    }
    if (this.sim.gameOver) this.ctx.onGameOver(this.sim.score, this.sim.wave);
  }
  chooseUpgrade(id: string): void {
    if (this.sim.applyUpgrade(id)) { this.ctx.audio.play('upgrade'); this.upgradeOffer = []; this.sim.startWave(this.sim.wave + 1); this.ctx.audio.play('wave'); this.ctx.showScreen('game'); }
  }
  render(): void {
    const r = this.ctx.renderer; const sim = this.sim;
    r.beginFrame();
    r.drawRect(0, 0, ARENA_W, ARENA_H, PALETTE.bg);
    // Arena grid + border
    for (let x = 0; x <= ARENA_W; x += 80) r.drawLine(x, 0, x, ARENA_H, '#0d1526', 1);
    for (let y = 0; y <= ARENA_H; y += 80) r.drawLine(0, y, ARENA_W, y, '#0d1526', 1);
    r.drawRect(2, 2, ARENA_W - 4, 6, '#123', 0);
    for (const s of sim.shardsArr) r.drawCircle(s.x, s.y, 5, PALETTE.shard);
    for (const e of sim.enemies) {
      const col = e.kind === 'chaser' ? PALETTE.enemyChaser : e.kind === 'shooter' ? PALETTE.enemyShooter : e.kind === 'tank' ? PALETTE.enemyTank : e.kind === 'splitter' ? PALETTE.enemySplitter : PALETTE.boss;
      r.drawCircle(e.x, e.y, e.r, col);
      r.drawRect(e.x - e.r, e.y - e.r - 8, e.r * 2 * (e.hp / e.maxHp), 4, '#30d158');
      if (this.ctx.debug.showHitboxes) r.drawCircle(e.x, e.y, e.r, '#ffffff');
    }
    for (const b of sim.bullets) r.drawCircle(b.x, b.y, b.friendly ? 4 : 6, b.friendly ? PALETTE.bullet : '#ff9f0a');
    // Player: triangle-ish (drawn as rotated rect + circle core)
    const ang = Math.atan2(sim.pvy, sim.pvx);
    r.drawRect(sim.px - 14, sim.py - 14, 28, 28, PALETTE.player, sim.dashTime > 0 ? ang : 0);
    r.drawCircle(sim.px, sim.py, 8, '#ffffff');
    this.particles.forEach((x, y, size, color) => r.drawCircle(x, y, size, color));
    if (this.ctx.debug.showHitboxes) r.drawCircle(sim.px, sim.py, 16, '#ffffff');
    r.endFrame();
  }
}
export class PauseScene implements Scene {
  readonly name = 'pause';
  constructor(private ctx: GameContext) {}
  enter(): void { this.ctx.showScreen('pause'); }
  exit(): void {} pause(): void {} resume(): void {}
  update(): void { if (this.ctx.input.pressed('pause') || this.ctx.input.pressed('back')) this.ctx.showScreen('game'); }
  render(): void {}
}
export class GameOverScene implements Scene {
  readonly name = 'gameover';
  constructor(private ctx: GameContext) {}
  enter(_f: string | null, data?: unknown): void { this.ctx.showScreen('gameover', data); }
  exit(): void {} pause(): void {} resume(): void {}
  update(): void {}
  render(): void {}
}
export class SettingsScene implements Scene {
  readonly name = 'settings';
  constructor(private ctx: GameContext) {}
  enter(): void { this.ctx.showScreen('settings'); }
  exit(): void {} pause(): void {} resume(): void {}
  update(): void { if (this.ctx.input.pressed('back')) this.ctx.showScreen('title'); }
  render(): void {}
}
export { computeViewport };
