# Changelog

## 1.1.0 — 2026-12-05
- New mini game: **Shard Catcher** (`src/mini/`, `?mini=1`) — 60-second basket catcher, shards +10 × combo, cinders cost a life, 3 lives, difficulty ramp, deterministic sim with state hash, top-5 local high scores. 154 lines of game code (68-line sim + 86-line runner) reusing the engine's renderer, input, audio, and particles. 8 new tests (58 total).
- Ember Arena title screen now has a "▶ MINI GAME — Shard Catcher" button; the mini game has "Back to Ember Arena" on its title / game-over screens. `?demo=1` still works.
- Vercel-ready: added `vercel.json` (Vite build, output `dist`, SPA fallback to `/index.html` so `?mini=1` / `?demo=1` deep links work, security + cache headers) and a Deploy to Vercel section in the README.
- Docs: added `MINI-GAME.md` (how to play, engine modules used, how to make your own mini game).

## 1.0.1 — 2026-12-05
- Professional README: logo at the top, badges, quickstart, controls, features, scripts, project structure, and verified performance. The full prompt framework was moved out of the README into `FORGE-X.md`.
- Added `logo.png` (512×512, anvil with ember flame, neon orange/teal on dark) — shown centered at the top of the README.

## 1.0.0 — 2026-12-05
- Initial release: Forge Engine (P1–P5) + Ember Arena reference game (P6), hardening (P7), docs (P8).
- Core: fixed 60 Hz loop, sfc32 PRNG, generational ECS with typed-array SoA stores, EventBus, Pool, Logger.
- Renderer: WebGL2 sprite batcher + Canvas2D fallback, Camera, chunked Tilemap, pooled Particles, letterbox scaler, context-loss recovery.
- Input/Audio/Assets: action maps + persisted rebinding, virtual stick/buttons, gamepad deadzones, WebAudio synth SFX + looping music, manifest loader with retry, MaxRects atlas packer.
- Physics: spatial-hash broadphase (bitset-deduped candidate pairs), swept AABB, layers/masks, triggers, raycast/overlap.
- Scenes/UI/Save/Debug: scene stack, immediate-mode UI, versioned saves (v1→v3 migrations, checksum, IndexedDB + localStorage fallback), F3 debug overlay, replay recorder with state-hash verification.
- Game: Ember Arena — 5 enemy types, boss every 5th wave, dash, auto-aim, nova special, 6 upgrades, shards, kill-chain multiplier, top-10 high scores.
- Hardening: production build (14 KB gzip), service worker offline, CSP headers, CI (typecheck, tests, build, size check), soak + benchmark scripts.
- Benchmark (this VM): physics 5,000 bodies median 1.7 ms/step in the standard 4000×4000 scenario; dense 2000×2000 stress case ~3.5 ms/step on the throttled CI VM (see scripts/benchmark.ts).
