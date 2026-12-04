<p align="center">
  <img src="logo.png" width="128" height="128" alt="FORGE-X logo — an anvil with an ember flame">
</p>

<h1 align="center">Forge Engine</h1>

<p align="center">
  <strong>A dependency-free, production-grade 2D browser game engine — plus Ember Arena, a complete playable game built on it.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white" alt="Vite 5">
  <img src="https://img.shields.io/badge/Vitest-2-6E9F18?logo=vitest&logoColor=white" alt="Vitest 2">
  <img src="https://img.shields.io/badge/runtime%20dependencies-0-brightgreen" alt="Zero runtime dependencies">
  <img src="https://img.shields.io/badge/bundle-18.0%20KB%20gzip-blue" alt="18.0 KB gzip bundle">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license">
</p>

<p align="center">
  <a href="https://forge-x-g3g0.netlify.app/"><strong>▶ Play live — Ember Arena</strong></a> ·
  <a href="https://forge-x-g3g0.netlify.app/?mini=1">Shard Catcher mini game</a> ·
  <a href="https://forge-x-g3g0.netlify.app/?demo=1">10,000-sprite demo</a>
</p>

<p align="center">
  <a href="#quickstart">Quickstart</a> ·
  <a href="#ember-arena">Ember Arena</a> ·
  <a href="#shard-catcher--mini-game">Mini game</a> ·
  <a href="#features">Features</a> ·
  <a href="#deploy-to-vercel">Deploy to Vercel</a> ·
  <a href="ARCHITECTURE.md">Architecture</a> ·
  <a href="API.md">API</a> ·
  <a href="GAME-GUIDE.md">Make a game</a> ·
  <a href="FORGE-X.md">FORGE-X prompt framework</a>
</p>

---

## What this is

**Forge Engine** is a real 2D game engine for the browser, written in strict
TypeScript with **zero runtime dependencies**. It is not a demo or a tutorial
skeleton: it has a fixed-timestep simulation loop, a generational ECS, a WebGL2
renderer with a Canvas2D fallback, swept-AABB physics, an action-map input
system, procedural WebAudio, versioned saves, scene management, and a debug
overlay — all tested, benchmarked, and shipped with a playable game.

**Ember Arena** is the reference game built on the engine alone. Survive
escalating waves in a closed arena, collect ember shards, and spend them on
upgrades between waves. No external art or audio files are needed: all visuals
are procedural neon vector shapes and all sound is synthesized with WebAudio.

The engine and game were built with the **FORGE-X** prompt framework — a
contract-first, phase-by-phase system for building a game engine with a coding
LLM. That framework lives in [`FORGE-X.md`](FORGE-X.md), separate from this
README.

## Ember Arena

| | |
|---|---|
| **Genre** | Top-down arena survival, 2D, single player |
| **Core loop** | Survive waves → collect ember shards → buy upgrades → survive harder waves |
| **Player** | 8-direction movement, dash with cooldown, auto-aim shot at the nearest enemy, Nova special on a charge meter |
| **Enemies** | Chaser (fast, weak), Shooter (keeps distance), Tank (slow, armored), Splitter (breaks into two on death), Boss every 5th wave |
| **Upgrades** | Fire rate, move speed, dash cooldown, shot pierce, shard magnet radius, max health |
| **Progression** | Wave number, score multiplier from kill chains, local top-10 high-score table |
| **Target** | 1280×720 virtual resolution, desktop and mobile |

## Shard Catcher — mini game

A second, smaller game built on the same engine — proof that the engine is
reusable, not tied to Ember Arena. See [`MINI-GAME.md`](MINI-GAME.md).

Move the basket, catch gold shards, dodge red cinders. **60 seconds, 3 lives.**
A shard scores **+10 × combo** (consecutive catches raise the multiplier);
a cinder costs a life and resets the combo; a missed shard also resets it.
Fall speed and spawn rate ramp up as the timer runs down.

| | |
|---|---|
| **Play** | `npm run dev`, then open `http://localhost:5173/?mini=1` — or click **▶ MINI GAME — Shard Catcher** on the Ember Arena title screen |
| **Move** | ← → / A D · touch drag or virtual stick · gamepad left stick |
| **Start** | Enter, or the on-screen button |
| **Back** | "Back to Ember Arena" on the title / game-over screens |
| **High score** | Top 5, stored locally (`forge-mini-highscore`) — separate from Ember Arena's top-10 table |

The whole mini game is 154 lines: a 68-line deterministic sim
(`src/mini/catcher.ts`, seeded `sfc32`, state hash) plus an 86-line runner
(`src/mini/mini.ts`) that reuses the engine's renderer, input, audio, and
particles. It is the template for making your own game — see
[`MINI-GAME.md`](MINI-GAME.md).

## Play live

No install needed — the game is hosted on Netlify and auto-deploys from
`main` on every push:

- **Ember Arena:** https://forge-x-g3g0.netlify.app/
- **Shard Catcher mini game:** https://forge-x-g3g0.netlify.app/?mini=1
- **10,000-sprite demo:** https://forge-x-g3g0.netlify.app/?demo=1

## Quickstart

**Requirements:** Node.js 18+ and npm. No other tools, accounts, or API keys.

```bash
git clone https://github.com/shiboshreeroydev/forge-x.git
cd forge-x
npm install
npm run dev        # open http://localhost:5173 — play Ember Arena
```

Open `http://localhost:5173/?demo=1` for the 10,000-sprite renderer demo, or
`http://localhost:5173/?mini=1` for the Shard Catcher mini game.

### Controls

| Action | Keyboard / Mouse | Touch | Gamepad |
|---|---|---|---|
| Move | WASD / arrows | Virtual stick | Left stick |
| Dash | Space | DASH button | A |
| Nova special | E | NOVA button | X |
| Pause | Esc | Pause button | Start |
| Debug overlay | F3 | — | — |
| Hitboxes | H | — | — |
| Time scale | 1 / 2 | — | — |

Controls are remappable in Settings, and bindings persist between sessions.

## Features

- **Fixed 60 Hz simulation** — accumulator loop, max 5 catch-up steps, render interpolation, pause on tab hidden with no time jump.
- **Generational ECS** — typed-array SoA component stores, cached queries, deferred create/destroy via command buffer, systems in explicit ordered stages.
- **Deterministic** — seeded `sfc32` PRNG, no `Math.random` in simulation code, replay recorder (seed + input log) with state-hash verification.
- **Renderer** — WebGL2 primary with a sprite batcher (one draw call per atlas page), Canvas2D fallback behind the same interface, camera with follow/deadzone/zoom/shake, layers, chunked tilemap with culling, pooled particles, letterboxed virtual resolution, DPR-aware, context-loss recovery.
- **Physics** — AABB and circle colliders, spatial-hash broadphase, swept AABB (no tunneling), triggers, collision layers and masks, raycast and overlap queries, one-way platforms.
- **Input** — action maps (actions, not keys), runtime rebinding persisted to storage, input buffering, virtual touch stick and buttons, gamepad deadzones.
- **Audio** — WebAudio, unlock on first gesture, master/music/SFX buses, audio sprites, spatial pan, ducking, procedurally synthesized SFX and a looping synth track — no audio files.
- **Assets** — JSON manifest, parallel loader with progress and retry with backoff, texture atlas with JSON frames, cache by content hash, MaxRects atlas packer script.
- **Scenes & UI** — stack-based scene manager with fade/slide transitions and scene-local worlds; immediate-mode UI (button, slider, toggle, list, modal) navigable by keyboard, gamepad, and touch.
- **Save** — versioned schema with v1→v3 migrations, checksum, IndexedDB with localStorage fallback, export/import, corruption fallback.
- **Debug** — F3 overlay: fps, frame/sim/render ms, entity count, draw calls, heap estimate; hitbox view, time-scale slider, frame step.
- **Accessibility** — reduced-motion flag, remappable controls, colorblind-safe palette, master/music/SFX volume.
- **Offline** — service worker with versioned cache, plus static hosting headers (CSP, cache-control).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm test` | Run the Vitest suite (58 tests) |
| `npm run build` | Typecheck (`tsc --noEmit`) + production build |
| `npm run preview` | Serve the production build |
| `npm run bench` | Physics benchmark — 5,000 bodies per step |
| `npm run soak` | 10-minute soak test (heap growth check) |
| `npm run size` | Check the bundle against the 150 KB gzip budget |
| `npm run pack-atlas` | Run the MaxRects atlas packer |
| `npm run gen-manifest` | Generate the asset manifest |

## Project structure

```
src/
  core/     math, sfc32 PRNG, fixed loop, clock, EventBus, Pool, Logger
  ecs/      generational ECS — World, typed-array stores, queries, stages
  render/   Renderer interface, WebGL2 + Canvas2D, Camera, Tilemap, Particles
  input/    action maps, rebinding, buffering, touch stick, gamepad
  audio/    WebAudio synth SFX + music, buses, ducking
  assets/   manifest loader with progress, retry, hash cache
  physics/  spatial hash, swept AABB, layers/masks, raycast
  scenes/   stack-based scene manager with transitions
  ui/       immediate-mode UI
  save/     versioned saves, migrations, checksum, IndexedDB fallback
  debug/    F3 overlay, hitboxes, time scale, frame step
  game/     Ember Arena — deterministic sim, scenes, 10k-sprite demo
  mini/     Shard Catcher mini game — deterministic sim + runner (154 lines)
scripts/    packer, manifest generator, benchmark, soak, size check
tests/      58 Vitest tests across core, ECS, render, input/assets,
            physics, save, the game, and the mini game
public/     service worker, hosting headers, atlas, manifest
.github/    CI — typecheck, tests, build, size budget
vercel.json Vercel config — Vite build, output dist, SPA fallback
MINI-GAME.md  Shard Catcher guide — play it, and make your own mini game
```

## Verified performance

Measured in this repo on 2026-12-05 (see `ARCHITECTURE.md` for the full
verification notes):

| Check | Result |
|---|---|
| Typecheck | `tsc --noEmit` clean, strict mode |
| Tests | 58/58 green, including replay determinism, spatial hash vs brute force on 2,000 bodies, migration chain, corruption fallback, and 8 Shard Catcher tests |
| Bundle | 18.0 KB gzip (budget: 150 KB) |
| Physics | 5,000 bodies, median **1.74 ms/step** |
| Memory | 10-minute soak, heap **+1.35%** (budget: 5%) |

Still to confirm on a real phone: 60 fps with 10,000 sprites, physical gamepad
and touch play-throughs, and offline-after-first-visit in a real browser.

## Deploy to Vercel

The repo is Vercel-ready — no code changes or environment variables needed.
`vercel.json` at the root sets the Vite build, `dist` output, and an SPA
fallback rewrite to `/index.html` so `?mini=1` and `?demo=1` deep links work,
plus the same security and cache headers as `public/_headers`.

1. Open [vercel.com/new](https://vercel.com/new) and **Import** the GitHub
   repository `shiboshreeroydev/forge-x`.
2. **Framework Preset:** Vite (auto-detected).
3. **Build Command:** `npm run build`
4. **Output Directory:** `dist`
5. **Environment Variables:** none needed.
6. Click **Deploy**. Vercel builds and hosts the game; every push to `main`
   redeploys automatically.

## Documentation

- [`MINI-GAME.md`](MINI-GAME.md) — Shard Catcher: how to play, how it uses the engine, and how to make your own mini game.
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — loop, ECS, stage order, data flow, verification notes.
- [`API.md`](API.md) — every public module, with examples.
- [`GAME-GUIDE.md`](GAME-GUIDE.md) — build a new game from the engine in under 100 lines.
- [`FORGE-X.md`](FORGE-X.md) — the prompt framework that built this repo: Master Contract, phases P1–P8, repair prompts, Game Sheet, Acceptance Gates.
- [`CHANGELOG.md`](CHANGELOG.md) — release history.

## License

MIT — see [`LICENSE`](LICENSE). Created by **Shiboshree Roy**.
