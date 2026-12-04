/**
 * Shard Catcher — rendering + wiring on top of the Forge Engine.
 * Reuses: Renderer interface (WebGL2 / Canvas2D), FixedLoop (via main.ts),
 * InputManager.moveVector (keys + touch stick + gamepad), AudioManager SFX
 * (pickup = catch blip, hit = cinder buzz, gameover = end jingle), and the
 * pooled ParticleSystem. No new input, audio, or save system is invented.
 *
 * Save choice: a separate localStorage top-5 (`forge-mini-highscore`).
 * Ember Arena's SaveManager high-score table is wave-based (top-10, with
 * wave numbers) and shared with that game — mixing mini-game scores into it
 * would corrupt its meaning, so the mini game keeps its own small table.
 */
import { CatcherSim, MINI_W, MINI_H, BASKET_W, BASKET_Y, PALETTE_MINI } from './catcher.js';
import { ParticleSystem } from '../render/particles.js';
import type { Renderer } from '../render/renderer.js';
import type { InputManager } from '../input/input.js';
import type { AudioManager } from '../audio/audio.js';
export { MINI_W, MINI_H };
export const MINI_HIGH_KEY = 'forge-mini-highscore';
export interface MiniScore { score: number; date: number; }
export function loadMiniHighScores(): MiniScore[] {
  try { const raw = localStorage.getItem(MINI_HIGH_KEY); const arr = raw ? JSON.parse(raw) as MiniScore[] : []; return Array.isArray(arr) ? arr.filter((s) => typeof s.score === 'number').slice(0, 5) : []; } catch { return []; }
}
export function saveMiniHighScore(score: number): MiniScore[] {
  const list = [...loadMiniHighScores(), { score, date: Date.now() }].sort((a, b) => b.score - a.score).slice(0, 5);
  try { localStorage.setItem(MINI_HIGH_KEY, JSON.stringify(list)); } catch { /* storage unavailable */ }
  return list;
}
export type MiniScreen = 'title' | 'game' | 'gameover';
export interface MiniContext {
  renderer: Renderer; input: InputManager; audio: AudioManager;
  showScreen(name: MiniScreen, data?: unknown): void;
  setHud(text: string): void;
}
export class MiniGame {
  sim = new CatcherSim(42);
  particles = new ParticleSystem(512);
  screen: MiniScreen = 'title';
  highScores: MiniScore[] = loadMiniHighScores();
  private move = { x: 0, y: 0 };
  private lastScore = 0; private lastLives = 3; private ended = false;
  constructor(private ctx: MiniContext) {}
  start(seed: number): void {
    this.sim = new CatcherSim(seed); this.particles.clear();
    this.lastScore = 0; this.lastLives = 3; this.ended = false;
    this.screen = 'game'; this.ctx.showScreen('game');
  }
  showTitle(): void { this.screen = 'title'; this.highScores = loadMiniHighScores(); this.ctx.showScreen('title', { highScores: this.highScores }); }
  update(dt: number): void {
    const input = this.ctx.input;
    if (this.screen === 'title') { if (input.pressed('confirm')) this.start((Date.now() % 100000) | 0); return; }
    if (this.screen === 'gameover') { if (input.pressed('confirm')) this.start((Date.now() % 100000) | 0); return; }
    input.moveVector(this.move);
    this.sim.step(dt, { mx: this.move.x });
    if (this.sim.score > this.lastScore) { this.ctx.audio.play('pickup'); this.particles.burst(this.sim.basketX, BASKET_Y - 10, 10, PALETTE_MINI.shard, 160, () => this.sim.rng.next()); }
    if (this.sim.lives < this.lastLives) { this.ctx.audio.play('hit'); this.particles.burst(this.sim.basketX, BASKET_Y - 10, 12, PALETTE_MINI.cinder, 180, () => this.sim.rng.next()); }
    this.lastScore = this.sim.score; this.lastLives = this.sim.lives;
    this.particles.update(dt);
    const best = this.highScores[0]?.score ?? 0;
    this.ctx.setHud(`SHARD CATCHER   SCORE ${this.sim.score}  COMBO x${this.sim.combo}  LIVES ${this.sim.lives}  TIME ${Math.ceil(this.sim.timeLeft)}s  BEST ${Math.max(best, this.sim.score)}`);
    if (this.sim.gameOver && !this.ended) {
      this.ended = true; this.ctx.audio.play('gameover');
      this.highScores = saveMiniHighScore(this.sim.score);
      this.screen = 'gameover';
      this.ctx.showScreen('gameover', { score: this.sim.score, caught: this.sim.caught, maxCombo: this.sim.maxCombo, reason: this.sim.overReason, highScores: this.highScores });
    }
  }
  render(): void {
    const r = this.ctx.renderer; const sim = this.sim;
    r.beginFrame();
    r.drawRect(0, 0, MINI_W, MINI_H, PALETTE_MINI.bg);
    for (let x = 0; x <= MINI_W; x += 80) r.drawLine(x, 0, x, MINI_H, '#0d1526', 1);
    r.drawRect(0, BASKET_Y + 26, MINI_W, 4, '#123', 0);
    // Time bar (top): gold shrinks as the 60 s run out.
    r.drawRect(20, 16, (MINI_W - 40) * (sim.timeLeft / 60), 8, PALETTE_MINI.shard, 0);
    for (const it of sim.items) {
      if (it.kind === 'shard') r.drawRect(it.x - 9, it.y - 9, 18, 18, PALETTE_MINI.shard, Math.PI / 4);
      else { r.drawCircle(it.x, it.y, it.r, PALETTE_MINI.cinder); r.drawCircle(it.x, it.y, 5, '#ffffff'); }
    }
    // Basket: teal tray + rim, neon style matching Ember Arena.
    r.drawRect(sim.basketX - BASKET_W / 2, BASKET_Y, BASKET_W, 22, PALETTE_MINI.basket, 0);
    r.drawRect(sim.basketX - BASKET_W / 2, BASKET_Y, BASKET_W, 5, '#ffffff', 0);
    this.particles.forEach((x, y, size, color) => r.drawCircle(x, y, size, color));
    r.endFrame();
  }
}
