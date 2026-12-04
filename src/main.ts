/** Forge Engine entry: wires renderer, loop, input, audio, scenes, save, debug, DOM UI. */
import { WebGLRenderer } from './render/webgl.js';
import { Canvas2DRenderer } from './render/canvas2d.js';
import type { Renderer } from './render/renderer.js';
import { FixedLoop } from './core/loop.js';
import { InputManager } from './input/input.js';
import { AudioManager } from './audio/audio.js';
import { SaveManager, freshSave } from './save/save.js';
import type { SaveData } from './save/save.js';
import { SceneManager } from './scenes/scene.js';
import { DebugOverlay } from './debug/debug.js';
import { BootScene, TitleScene, GameplayScene, PauseScene, GameOverScene, SettingsScene } from './game/scenes.js';
import type { GameContext } from './game/scenes.js';
import { UPGRADES } from './game/ember.js';
import { SpriteDemo } from './game/demo.js';
import { MiniGame, loadMiniHighScores } from './mini/mini.js';
import type { MiniScreen } from './mini/mini.js';
import { logger } from './core/logger.js';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const app = document.getElementById('app') as HTMLElement;

// --- DOM overlay (menus / HUD / touch controls), built once ---
app.insertAdjacentHTML('beforeend', `
<div id="hud" style="position:absolute;top:8px;left:10px;color:#e5f6ff;font:14px monospace;white-space:pre;text-shadow:0 1px 2px #000;pointer-events:none"></div>
<div id="debug" style="position:absolute;top:8px;right:10px;color:#7dff9e;font:12px monospace;white-space:pre;text-align:right;text-shadow:0 1px 2px #000;pointer-events:none"></div>
<div id="screen" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(3,6,15,.82);color:#eaf6ff;font-family:system-ui,sans-serif"></div>
<div id="touch" style="position:absolute;inset:auto 0 0 0;display:none;justify-content:space-between;padding:12px;pointer-events:none">
  <div id="stick" style="width:110px;height:110px;border:2px solid #00e5ff66;border-radius:50%;pointer-events:auto;touch-action:none"></div>
  <div style="display:flex;gap:10px;pointer-events:auto" id="touchButtons">
    <button id="btnDash" style="width:72px;height:72px;border-radius:50%;background:#00e5ff33;border:2px solid #00e5ff;color:#fff;font-weight:700">DASH</button>
    <button id="btnSpecial" style="width:72px;height:72px;border-radius:50%;background:#ffd60a33;border:2px solid #ffd60a;color:#fff;font-weight:700">NOVA</button>
  </div>
</div>`);
const hudEl = document.getElementById('hud') as HTMLElement;
const debugEl = document.getElementById('debug') as HTMLElement;
const screenEl = document.getElementById('screen') as HTMLElement;
const touchEl = document.getElementById('touch') as HTMLElement;

const input = new InputManager();
const audio = new AudioManager();
const saveMgr = new SaveManager();
const debug = new DebugOverlay();
const scenes = new SceneManager();
let save: SaveData = freshSave();

function esc(s: string): string { return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string)); }

let gameplay: GameplayScene | null = null;
let miniGame: MiniGame | null = null;

function showMiniScreen(name: MiniScreen, data?: unknown): void {
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  touchEl.style.display = name === 'game' && isTouch ? 'flex' : 'none';
  const tb = document.getElementById('touchButtons') as HTMLElement | null;
  if (tb) tb.style.display = 'none'; // mini game uses the stick only — no DASH/NOVA
  if (name === 'game') { screenEl.style.display = 'none'; return; }
  screenEl.style.display = 'flex';
  if (name === 'title') {
    const d = data as { highScores?: { score: number }[] } | undefined;
    const hs = (d?.highScores ?? loadMiniHighScores()).slice(0, 5).map((h, i) => `<div>${i + 1}. ${h.score} pts</div>`).join('') || '<div>No scores yet — be the first.</div>';
    screenEl.innerHTML = `<div style="text-align:center;max-width:560px"><h1 style="color:#ffd60a;font-size:44px;margin:0">SHARD CATCHER</h1><p>Catch the gold shards. Dodge the red cinders. 60 seconds, 3 lives.</p><p>← → / A D to move · touch drag or stick · gamepad left stick · Enter to start</p><p>Shard = +10 × combo · Cinder = lose a life · Missed shard resets combo</p><button data-act="mini-start" style="padding:12px 28px;font-size:18px;background:#ffd60a;border:0;border-radius:8px;cursor:pointer">▶ START CATCHING</button> <button data-act="mini-back" style="padding:12px 20px;font-size:16px;background:#223;border:1px solid #ffd60a55;color:#fff;border-radius:8px;cursor:pointer">Back to Ember Arena</button><h3>Best catches</h3>${hs}</div>`;
  } else if (name === 'gameover') {
    const d = data as { score: number; caught: number; maxCombo: number; reason: string | null; highScores: { score: number }[] } | undefined;
    const hs = (d?.highScores ?? []).slice(0, 5).map((h, i) => `<div>${i + 1}. ${h.score} pts</div>`).join('') || '';
    screenEl.innerHTML = `<div style="text-align:center"><h1 style="color:#ffd60a">TIME UP — GAME OVER</h1><p>Score ${d?.score ?? 0} · Caught ${d?.caught ?? 0} shards · Best combo x${d?.maxCombo ?? 0} · ${d?.reason === 'lives' ? 'Out of lives' : 'Timer finished'}</p>${hs ? `<h3>Best catches</h3>${hs}` : ''}<p><button data-act="mini-restart" style="padding:12px 28px;font-size:18px;background:#ffd60a;border:0;border-radius:8px;cursor:pointer">Play again</button> <button data-act="mini-back" style="padding:12px 20px;background:#223;color:#fff;border:1px solid #fff3;border-radius:8px;cursor:pointer">Back to Ember Arena</button></p></div>`;
  }
}

function showScreen(name: string, data?: unknown): void {
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  touchEl.style.display = name === 'game' && isTouch ? 'flex' : 'none';
  if (name === 'game') { screenEl.style.display = 'none'; return; }
  screenEl.style.display = 'flex';
  if (name === 'boot') screenEl.innerHTML = `<div style="text-align:center"><h1 style="color:#00e5ff">EMBER ARENA</h1><p>Forge Engine loading…</p></div>`;
  else if (name === 'title') {
    const hs = save.highScores.slice(0, 5).map((h, i) => `<div>${i + 1}. ${esc(h.name)} — ${h.score} (wave ${h.wave})</div>`).join('') || '<div>No scores yet — be the first.</div>';
    screenEl.innerHTML = `<div style="text-align:center;max-width:560px"><h1 style="color:#00e5ff;font-size:44px;margin:0">EMBER ARENA</h1><p>Survive the waves. Collect ember shards. Spend them on upgrades.</p><p>WASD / arrows to move · Space dash · E nova · F3 debug · touch stick on mobile</p><button data-act="start" style="padding:12px 28px;font-size:18px;background:#00e5ff;border:0;border-radius:8px;cursor:pointer">▶ START GAME</button> <button data-act="settings" style="padding:12px 20px;font-size:16px;background:#223;border:1px solid #00e5ff55;color:#fff;border-radius:8px;cursor:pointer">Settings</button> <button data-act="mini" style="padding:12px 20px;font-size:16px;background:#ffd60a;border:0;border-radius:8px;cursor:pointer">▶ MINI GAME — Shard Catcher</button><h3>High scores</h3>${hs}</div>`;
  } else if (name === 'pause') {
    screenEl.innerHTML = `<div style="text-align:center"><h1>PAUSED</h1><button data-act="resume" style="padding:12px 28px;font-size:18px;background:#00e5ff;border:0;border-radius:8px;cursor:pointer">Resume</button> <button data-act="quit" style="padding:12px 20px;background:#223;color:#fff;border:1px solid #fff3;border-radius:8px;cursor:pointer">Quit to title</button></div>`;
  } else if (name === 'gameover') {
    const d = data as { score: number; wave: number } | undefined;
    screenEl.innerHTML = `<div style="text-align:center"><h1 style="color:#ff2d55">GAME OVER</h1><p>Score ${d?.score ?? 0} · Wave ${d?.wave ?? 0}</p><p>Score saved to the top-10 table.</p><button data-act="restart" style="padding:12px 28px;font-size:18px;background:#00e5ff;border:0;border-radius:8px;cursor:pointer">Play again</button> <button data-act="quit" style="padding:12px 20px;background:#223;color:#fff;border:1px solid #fff3;border-radius:8px;cursor:pointer">Title</button></div>`;
  } else if (name === 'settings') {
    screenEl.innerHTML = `<div style="text-align:center;max-width:520px"><h1>SETTINGS</h1>
      <p>Master <input id="volMaster" type="range" min="0" max="1" step="0.05" value="${save.settings.master}"> Music <input id="volMusic" type="range" min="0" max="1" step="0.05" value="${save.settings.music}"> SFX <input id="volSfx" type="range" min="0" max="1" step="0.05" value="${save.settings.sfx}"></p>
      <p><label><input id="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}> Reduced motion</label></p>
      <p>Controls: WASD/arrows move, Space dash, E nova, Esc pause. Rebind: click a binding then press a key.</p>
      <div id="bindings">${Object.entries(input.bindings).map(([a, keys]) => `<div>${a}: <button data-bind="${a}">${esc((keys as string[])[0] ?? '')}</button></div>`).join('')}</div>
      <p><button data-act="back-title" style="padding:10px 22px;background:#00e5ff;border:0;border-radius:8px;cursor:pointer">Back</button></p></div>`;
    const bind = (id: string, fn: (v: number) => void) => { const el = document.getElementById(id) as HTMLInputElement | null; el?.addEventListener('input', () => fn(parseFloat(el.value))); };
    bind('volMaster', (v) => { save.settings.master = v; audio.setVolumes(save.settings.master, save.settings.music, save.settings.sfx); void saveMgr.save(save); });
    bind('volMusic', (v) => { save.settings.music = v; audio.setVolumes(save.settings.master, save.settings.music, save.settings.sfx); void saveMgr.save(save); });
    bind('volSfx', (v) => { save.settings.sfx = v; audio.setVolumes(save.settings.master, save.settings.music, save.settings.sfx); void saveMgr.save(save); });
    (document.getElementById('reducedMotion') as HTMLInputElement | null)?.addEventListener('change', (e) => { save.settings.reducedMotion = (e.target as HTMLInputElement).checked; if (gameplay) gameplay.camera.reducedMotion = save.settings.reducedMotion; void saveMgr.save(save); });
  } else if (name === 'upgrade') {
    const d = data as { offer: string[]; wave: number };
    const cards = d.offer.map((id) => { const u = UPGRADES.find((x) => x.id === id); return `<button data-upgrade="${id}" style="display:block;width:100%;margin:8px 0;padding:14px;background:#0d2137;border:1px solid #00e5ff66;color:#fff;border-radius:8px;cursor:pointer;text-align:left"><b>${esc(u?.name ?? id)}</b><br><span style="opacity:.8">${esc(u?.desc ?? '')}</span></button>`; }).join('');
    screenEl.innerHTML = `<div style="max-width:480px"><h1 style="color:#ffd60a">WAVE ${d.wave} CLEARED</h1><p>Choose an upgrade (shards: ${gameplay?.sim.shards ?? 0})</p>${cards}</div>`;
  }
}
screenEl.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest('[data-act],[data-upgrade],[data-bind]') as HTMLElement | null; if (!t) return;
  audio.unlock();
  const act = t.dataset.act;
  if (act === 'start' || act === 'restart') { scenes.replace('gameplay', { seed: (Date.now() % 100000) | 0 }); }
  else if (act === 'mini') { location.assign('?mini=1'); }
  else if (act === 'mini-start' || act === 'mini-restart') { audio.unlock(); miniGame?.start((Date.now() % 100000) | 0); }
  else if (act === 'mini-back') { location.assign(location.pathname); }
  else if (act === 'settings') scenes.push('settings');
  else if (act === 'resume') { scenes.pop(); showScreen('game'); }
  else if (act === 'quit') scenes.replace('title');
  else if (act === 'back-title') { scenes.pop(); }
  else if (t.dataset.upgrade) gameplay?.chooseUpgrade(t.dataset.upgrade);
  else if (t.dataset.bind) {
    t.textContent = 'press key…';
    const handler = (ev: KeyboardEvent) => { input.rebind(t.dataset.bind as never, ev.code); window.removeEventListener('keydown', handler, true); showScreen('settings'); };
    window.addEventListener('keydown', handler, true);
  }
});
// Touch stick + buttons
const stickEl = document.getElementById('stick') as HTMLElement;
let stickId: number | null = null;
stickEl.addEventListener('pointerdown', (e) => { stickId = e.pointerId; stickEl.setPointerCapture(e.pointerId); });
stickEl.addEventListener('pointermove', (e) => { if (e.pointerId !== stickId) return; const r = stickEl.getBoundingClientRect(); input.setStick(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1); });
const stickEnd = (e: PointerEvent) => { if (e.pointerId === stickId) { stickId = null; input.setStick(0, 0); } };
stickEl.addEventListener('pointerup', stickEnd); stickEl.addEventListener('pointercancel', stickEnd);
(document.getElementById('btnDash') as HTMLElement).addEventListener('pointerdown', () => input.pressAction('dash'));
(document.getElementById('btnSpecial') as HTMLElement).addEventListener('pointerdown', () => input.pressAction('special'));

async function boot(): Promise<void> {
  save = await saveMgr.load();
  audio.setVolumes(save.settings.master, save.settings.music, save.settings.sfx);
  const webgl = new WebGLRenderer();
  let renderer: Renderer = webgl;
  if (!webgl.init(canvas)) { logger.warn('WebGL2 unavailable, using Canvas2D fallback'); renderer = new Canvas2DRenderer(); renderer.init(canvas); }
  const resize = () => { const dpr = Math.min(window.devicePixelRatio || 1, 2); canvas.style.width = '100vw'; canvas.style.height = '100vh'; renderer.resize(window.innerWidth, window.innerHeight, dpr); };
  window.addEventListener('resize', resize); resize();
  input.attach(window);
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'F3') { e.preventDefault(); debug.toggle(); }
    if (e.code === 'KeyH') debug.showHitboxes = !debug.showHitboxes;
    if (e.code === 'Digit1') debug.timeScale = 0.5; if (e.code === 'Digit2') debug.timeScale = 1;
  });
  const ctx: GameContext = {
    renderer, input, audio, saveMgr, save, debug, canvas,
    showScreen,
    onGameOver: (score, wave) => { save = saveMgr.addHighScore(save, 'YOU', score, wave); void saveMgr.save(save); scenes.replace('gameover', { score, wave }); },
    setHud: (t) => { hudEl.textContent = t; },
  };
  gameplay = new GameplayScene(ctx);
  // --- Shard Catcher mini game (?mini=1): its own loop, Ember Arena untouched ---
  if (new URLSearchParams(location.search).has('mini')) {
    miniGame = new MiniGame({ renderer, input, audio, showScreen: showMiniScreen, setHud: (t) => { hudEl.textContent = t; } });
    miniGame.showTitle();
    let mSimMs = 0, mRenderMs = 0;
    const miniLoop = new FixedLoop({
      update: (dt) => { const t0 = performance.now(); miniGame?.update(dt * debug.timeScale); mSimMs = performance.now() - t0; input.endFrame(dt); },
      render: () => { const t0 = performance.now(); miniGame?.render(); mRenderMs = performance.now() - t0; debug.frame(1 / 60, mSimMs + mRenderMs, mSimMs, mRenderMs, miniGame?.sim.items.length ?? 0, renderer.getStats().drawCalls); if (debug.visible) debugEl.textContent = debug.lines().join('\n'); else debugEl.textContent = ''; },
    });
    miniLoop.start();
    if ('serviceWorker' in navigator) { try { await navigator.serviceWorker.register('/sw.js'); } catch { /* offline support optional */ } }
    logger.info('Shard Catcher booted, renderer:', renderer.kind);
    return;
  }
  scenes.register(new BootScene(ctx)); scenes.register(new TitleScene(ctx));
  scenes.register(gameplay); scenes.register(new PauseScene(ctx));
  scenes.register(new GameOverScene(ctx)); scenes.register(new SettingsScene(ctx));
  scenes.push('boot');
  setTimeout(() => scenes.replace('title'), 600);
  let simMs = 0, renderMs = 0;
  if (new URLSearchParams(location.search).has('demo')) {
    const demo = new SpriteDemo(renderer);
    const demoLoop = new FixedLoop({ update: (dt) => demo.update(dt), render: () => { demo.render(); const s = renderer.getStats(); debugEl.textContent = `DEMO 10,000 sprites  drawCalls ${s.drawCalls}  frame ${s.frameMs.toFixed(2)}ms`; } });
    demoLoop.start(); return;
  }
  const loop = new FixedLoop({
    update: (dt) => { const t0 = performance.now(); scenes.update(dt * debug.timeScale); simMs = performance.now() - t0; input.endFrame(dt); },
    render: (alpha) => { const t0 = performance.now(); scenes.render(alpha); renderMs = performance.now() - t0; debug.frame(1 / 60, simMs + renderMs, simMs, renderMs, gameplay?.sim.enemies.length ?? 0, renderer.getStats().drawCalls); if (debug.visible) debugEl.textContent = debug.lines().join('\n'); else debugEl.textContent = ''; },
  });
  loop.start();
  if ('serviceWorker' in navigator) { try { await navigator.serviceWorker.register('/sw.js'); } catch { /* offline support optional */ } }
  logger.info('Forge Engine booted, renderer:', renderer.kind);
}
void boot();
