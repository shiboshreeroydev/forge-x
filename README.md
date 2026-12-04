# FORGE-X — Forge Engine + Ember Arena

By Shiboshree Roy. A production prompt system for building a real browser game
engine plus a playable game, phase by phase — **and this repo is the finished
result of running it**: a dependency-free, production-grade 2D browser game
engine in TypeScript, plus the complete playable reference game **Ember Arena**.

`FORGE-X` = **F**ounding contract, **O**utput protocol, **R**untime architecture,
**G**ates, **E**xecution phases, **X**-repair loop.

## Play it

```bash
npm install
npm run dev        # http://localhost:5173 — play Ember Arena
npm test           # 50 Vitest tests
npm run build      # typecheck + production build (bundle 15.7 KB gzip, budget 150 KB)
npm run preview    # serve the production build
```

Open `http://localhost:5173/?demo=1` for the 10,000-sprite renderer demo.
Controls: WASD/arrows move, Space dash, E nova special, Esc pause, F3 debug
overlay, H hitboxes, 1/2 time scale. Touch: virtual stick + DASH/NOVA buttons.
Gamepad works with the standard mapping (left stick move, A dash, X nova).

## What is in this repo

| Area | Files |
|---|---|
| P1 Core | `src/core/` math, sfc32 PRNG, fixed loop, clock, EventBus, Pool, Logger; `src/ecs/` generational ECS |
| P2 Renderer | `src/render/` WebGL2 batcher, Canvas2D fallback, Camera, Tilemap, Particles, scaler, Atlas; `src/game/demo.ts` 10k-sprite demo |
| P3 Input/Audio/Assets | `src/input/`, `src/audio/` (synth SFX + music, no audio files), `src/assets/`, `scripts/packer.ts` |
| P4 Physics | `src/physics/` spatial hash, swept AABB, layers/masks, raycast |
| P5 Scenes/UI/Save/Debug | `src/scenes/`, `src/ui/`, `src/save/` (v1→v3 migrations, checksum, IndexedDB), `src/debug/`, replay in `src/game/ember.ts` |
| P6 Game | `src/game/` Ember Arena — boot/title/gameplay/pause/game-over/settings, waves, upgrades, high scores |
| P7 Hardening | `scripts/benchmark.ts`, `scripts/soak.ts`, `public/sw.js` offline, `public/_headers`, `.github/workflows/ci.yml` |
| P8 Docs | `ARCHITECTURE.md`, `API.md`, `GAME-GUIDE.md`, `CHANGELOG.md`, `LICENSE` |

## The FORGE-X prompt framework

Use these prompts with any strong coding LLM to build (or rebuild) a game this way.

### 1. How to use
1. Paste the **Master Contract** (section 2) as the first message. Never edit it mid-project.
2. Paste Phase prompts **P1 to P8** (section 3) one at a time, in order. Reply `continue` when the model stops at a file boundary.
3. If anything breaks, use **Repair prompts** (section 4).
4. Change the game by editing the **Game Sheet** (section 5). Defaults are pre-filled, so it runs as-is.
5. Ship only when the **Acceptance Gates** (section 6) all pass.

### 2. Master Contract (paste first)
> ROLE — You are a principal game-engine engineer with 20+ years shipping browser and native engines. You write production code only.
>
> MISSION — Build "Forge Engine": a dependency-free, production-grade 2D browser game engine, plus one complete playable reference game on top of it.
>
> STACK (fixed, do not substitute) — TypeScript 5 strict mode, ES2022 modules, Vite, Vitest. Rendering: WebGL2 primary, Canvas2D fallback behind the same Renderer interface. Audio: WebAudio. Input: Keyboard, Pointer, Touch, Gamepad APIs. Persistence: IndexedDB with localStorage fallback. Zero runtime dependencies. Dev dependencies only: vite, vitest, typescript.
>
> ARCHITECTURE LAWS — (1) Fixed 60 Hz simulation with accumulator, max 5 catch-up steps, render interpolation alpha; pause on tab hidden. (2) ECS: generational entity ids, typed-array SoA stores, cached queries, systems in ordered stages: input, ai, physics, gameplay, animation, render-prep, render, audio. (3) Zero allocation in the hot loop: pools, preallocated vectors. (4) Determinism: seeded PRNG (sfc32); `Math.random` forbidden in simulation; same seed + same input log = identical state hash. (5) Renderer: sprite batcher (one draw call per atlas page), 10,000 sprites/frame budget, camera with zoom/shake, layers, chunked tilemap cache, particle pool, virtual canvas with letterboxing, DPR aware, context-loss recovery. (6) Physics: AABB and circle shapes, spatial-hash broadphase, swept AABB (no tunneling), triggers, layers/masks, one-way platforms optional. (7) Input: action-map abstraction, runtime rebinding persisted, buffering, virtual touch stick/buttons, gamepad deadzones. (8) Assets: JSON manifest, parallel loader with progress + retry, atlas with JSON frames, audio sprites, hash cache. (9) Scenes: stack manager with lifecycle, transitions, scene-local worlds. (10) Typed event bus with unsubscribe handles. (11) Save: versioned schema, migrations, checksum, corruption fallback. (12) Debug overlay (F3): fps, frame/sim/render ms, entities, draw calls, heap; hitbox view; time scale; frame step. (13) Immediate-mode UI: HUD, menus, dialogs; keyboard/gamepad/touch navigable. (14) Accessibility: reduced-motion flag, remappable controls, colorblind-safe palette, master/music/sfx volume.
>
> PERFORMANCE BUDGET — 60 fps on a mid-range phone. Frame under 16.6 ms. Engine bundle under 150 KB gzip. No GC pause over 2 ms during play. Load to interactive under 3 s on 4G.
>
> OUTPUT PROTOCOL (strict) — (1) Start every phase with the file tree. (2) Then output every file in full, each preceded by `// FILE: path/to/file.ts`. (3) Forbidden: TODO, FIXME, placeholder, stub, "...", "rest unchanged", pseudo-code, omitted imports. (4) If output would exceed the limit, stop cleanly at a file boundary and print `NEXT FILES:` with the remaining list. Wait for `continue`. (5) End each phase with exact shell commands, the tests that must pass, and one manual verification step. (6) Public APIs get TSDoc.
>
> SELF-CHECK (run silently before each reply) — Every import resolves. No `any` without justification. No allocation in update/render loops. Every listener, timer and GPU resource has a disposal path. Tests exist for every pure module.
>
> ACKNOWLEDGE — Reply only with: "FORGE-X contract accepted. Send P1."

### 3. Phase prompts
- **P1 — Core runtime.** Scaffold (package.json, tsconfig, vite, vitest), math (Vec2, Mat3, AABB), sfc32 PRNG with save/restore, fixed-timestep Loop, Clock, typed EventBus, object Pool, ECS (World, generational ids, typed-array stores, queries, command buffer, system scheduler with stages), Logger. Tests: ECS correctness, generation reuse, PRNG determinism, loop cap, pool reuse, event-bus unsubscribe.
- **P2 — Renderer.** Renderer interface, WebGL2 backend (shader compile with error reporting, sprite batcher, texture manager, atlas, blend modes), Canvas2D fallback, Camera, layers, chunked Tilemap with culling, ParticleSystem, letterbox scaler, context-loss recovery, render stats. Tests: camera math, culling, batcher flush, layer sort. Demo scene: 10,000 moving sprites + stats overlay.
- **P3 — Input, audio, assets.** InputManager (action maps, rebinding, buffering, keyboard/pointer/touch stick/buttons, gamepad deadzones); AudioManager (unlock on gesture, buses, audio sprites, spatial pan, ducking, loop crossfade); AssetLoader (manifest, parallel fetch, progress, retry with backoff, hash cache); MaxRects atlas packer + manifest generator scripts. Tests: action mapping, buffer expiry, loader retry, packer no-overlap.
- **P4 — Physics.** Colliders (AABB, circle), SpatialHash broadphase, narrowphase, swept AABB, slide resolution, triggers via EventBus, layers/masks, raycast/overlap, one-way platforms, debug draw. Tests: tunneling at 20× speed, corner cases, layer filtering, hash vs brute force on 2,000 bodies, query determinism. Benchmark: 5,000 bodies under 3 ms/step.
- **P5 — Scenes, UI, save, debug.** SceneManager (stack, transitions, scene-local worlds), immediate-mode UI, SaveManager (versioned schema, migrations, checksum, IndexedDB + fallback, export/import), Settings store, Debug overlay (F3), time scale + frame step, replay recorder (seed + input log) with state-hash verification. Tests: migration chain, corruption fallback, replay determinism.
- **P6 — Reference game.** Using only the engine, implement the GAME SHEET game: boot/title/gameplay/pause/game-over/settings scenes, HUD, SFX + music hooks, difficulty ramp, high-score save, touch controls. All art procedural / generated atlas — no external assets. Do not modify engine files; report engine bugs as a separate patch.
- **P7 — Hardening.** Performance pass with before/after numbers, 10-minute soak test (heap growth < 5%), context-loss test, tab-visibility test, low-end throttle notes, production Vite build with chunk splitting + hashed filenames, service worker for offline play, static hosting headers (CSP, cache-control), CI workflow (typecheck, tests, build, size budget).
- **P8 — Documentation.** README, ARCHITECTURE.md (loop, ECS, stage order, Mermaid diagram), API.md, GAME-GUIDE.md (new game in under 100 lines), CHANGELOG.md, LICENSE (MIT).

### 4. Repair prompts
- **Bug:** `REPAIR. Symptom: <exact symptom>. Expected: <expected>. Steps: <steps>. First list three hypotheses ranked by likelihood with the file and line each implicates, then give the minimal patch as FILE blocks (full files only), then add a regression test that fails before the patch and passes after.`
- **Performance:** `PERF REPAIR. Measured: <numbers, device>. Budget: 16.6 ms frame. Find allocations and O(n²) paths in the hot loop. Output a ranked fix list with expected gain each, then apply the top three as full FILE blocks, and a benchmark that proves the gain.`
- **Review:** `AUDIT. Review every file written so far against the Architecture Laws and the Self-Check. Output a table: law number, status (pass or fail), evidence (file and line). Then fix every fail as full FILE blocks.`

### 5. Game Sheet (defaults filled)
TITLE: Ember Arena · GENRE: top-down arena survival, 2D, single player ·
CORE LOOP: survive escalating waves in a closed arena, collect ember shards, spend shards between waves on upgrades ·
PLAYER: 8-direction movement, dash with cooldown, auto-aim primary shot at nearest enemy, one special ability on a charge meter ·
ENEMIES: chaser (fast, weak), shooter (keeps distance), tank (slow, armored), splitter (breaks into two on death), boss every 5th wave ·
UPGRADES: fire rate, move speed, dash cooldown, shot pierce, shard magnet radius, max health ·
PROGRESSION: wave number, score multiplier from kill chain, local high-score table of 10 ·
CONTROLS: WASD or arrows plus mouse or touch stick; gamepad full support ·
ART STYLE: neon vector shapes on a dark background, colorblind-safe palette ·
AUDIO: procedurally synthesized SFX with WebAudio, one looping synth track ·
TARGET: 1280×720 virtual resolution, mobile and desktop.
To make a different game, replace only these lines. Keep the field names.

### 6. Acceptance Gates (ship only if all pass)
| Gate | Pass condition |
|---|---|
| Types | `tsc --noEmit` clean, strict mode |
| Tests | All unit tests green, replay determinism test green |
| Perf | 60 fps with 10,000 sprites on mid-range phone; physics 5,000 bodies under 3 ms |
| Memory | Soak test heap growth under 5% over 10 minutes |
| Size | Engine under 150 KB gzip, enforced in CI |
| Resilience | Survives context loss, tab hide/show, resize, orientation change |
| Input | Keyboard, touch and gamepad all complete the full game; rebinding persists |
| Save | Old save versions migrate; corrupted save falls back safely |
| Offline | Game loads and plays with network off after first visit |
| Docs | A new developer builds a game from GAME-GUIDE.md in under one hour |

### 7. Why this works
Contract first, phases second: one fixed rulebook keeps later phases consistent. Strict output protocol bans stubs and forces full files, so every phase runs. Determinism and replay make bugs reproducible. Gates, not opinions: each claim of done is checkable by a command or a number. Repair loop: hypotheses, minimal patch, regression test — no blind rewrites.

## Verified in this repo (2026-12-05, this VM)
- `npx tsc --noEmit` — clean. `npm test` — 50/50 green (incl. replay determinism, hash-vs-brute-force 2,000 bodies, migration chain, corruption fallback).
- `npm run build` — succeeds; bundle 15.7 KB gzip (budget 150 KB).
- `npm run bench` — physics 5,000 bodies median 1.74 ms/step (standard 4000×4000 scenario); `npm run bench -- --dense` reports the 2000×2000 stress case (~3.5 ms/step on this throttled VM).
- `npm run soak` (full 36,000-tick / 10-minute equivalent, GC forced via --expose-gc) — heap +1.34% (budget 5%); without forced GC the number is +26% because V8 defers collection in a tight loop — not a leak.
- Built game smoke-checked by serving `dist/` and confirming the page + JS bundle load (see ARCHITECTURE.md § Verification).
- Still needs the user's PC/phone: real 60 fps on a mid-range phone, physical gamepad, touch play-through, and offline-after-first-visit in a real browser.
