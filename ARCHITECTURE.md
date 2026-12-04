# ARCHITECTURE.md

## Runtime data flow

```mermaid
flowchart TD
  RAF[requestAnimationFrame] --> Loop[FixedLoop 60Hz accumulator max 5 steps]
  Loop -->|update dt=1/60| Scenes[SceneManager current scene]
  Scenes --> Sim[EmberSim step: input, AI, physics, gameplay]
  Sim --> ECS[ECS World systems: input, ai, physics, gameplay, animation, render-prep, render, audio]
  Sim --> Parts[ParticleSystem]
  Loop -->|render alpha| Render[Renderer WebGL2 batcher / Canvas2D fallback]
  Render --> Canvas[canvas letterboxed 1280x720 DPR aware]
  Input[InputManager keyboard/pointer/touch/gamepad] --> Sim
  Audio[AudioManager WebAudio synth] --> Sim
  Save[SaveManager IndexedDB/localStorage] --> Scenes
```

## Loop
`FixedLoop` (src/core/loop.ts): accumulator, `STEP = 1/60`, `MAX_STEPS = 5`.
Excess backlog is dropped instead of spiralling. `visibilitychange` pauses the
clock so resuming a hidden tab causes no time jump. `render(alpha)` receives
the interpolation fraction.

## ECS
`World` (src/ecs/ecs.ts): entity id = `(generation << 16) | index`.
`NumericStore` keeps one `Float32Array` per field (SoA). Queries are cached by
component-set and invalidated on structural change. `destroyDeferred` +
`flush()` is the command buffer. Systems register per stage and run in the
fixed order `input, ai, physics, gameplay, animation, render-prep, render, audio`.

## Determinism
All simulation randomness comes from `Sfc32` (src/core/prng.ts). `EmberSim`
never calls `Math.random` or `Date`. `stateHash()` is an FNV-1a hash over
positions/hp/score/kills; `ReplayRecorder` re-runs the recorded seed + input
log and compares hashes every 60 ticks (test: `tests/game.test.ts`).

## Renderer
`Renderer` interface (src/render/renderer.ts). `WebGLRenderer` compiles one
shader pair, keeps a dynamic vertex buffer for up to 10,000 quads, and flushes
one draw call per texture. A 1×1 white texture lets coloured shapes batch with
atlas sprites. `Canvas2DRenderer` implements the same interface for fallback.
Context loss sets a flag and rebuilds GL state on restore. `Camera` adds
follow/deadzone/zoom/shake/bounds; `Tilemap` culls to the visible rect;
`ParticleSystem` is a fixed pool.

## Physics
`PhysicsWorld.step` integrates, rebuilds the `SpatialHash`, then resolves
candidate pairs inline (no pair-array allocation). Dedup uses an exact
triangular-index bitset for dense id ranges, with a `Set` fallback for sparse
ids. `sweptAABB` gives time-of-impact for fast bodies. Layers/masks gate
collisions; triggers emit events instead of resolving.

## Save
Schema v3, FNV checksum over the canonical JSON body, migrations v1→v2→v3
(`src/save/save.ts`). Corrupt or unknown data returns `null` from
`validateSave` and the manager falls back to a fresh save. Storage is
IndexedDB first, localStorage second.

## Verification (this VM, 2026-12-05)
- `npx tsc --noEmit` clean; `npm test` 50/50; `npm run build` OK, 14.2 KB gzip.
- `npm run bench`: 1.7 ms/step median (5,000 bodies, 4000×4000); `--dense` 2000×2000: ~3.5 ms/step on this throttled VM.
- `npm run soak`: heap +1.34% over 36,000 ticks (10-minute equivalent, GC forced).
- Serve smoke check: `npm run build && npx vite preview --port 4173`, `curl` the page and the hashed JS bundle — both 200.
- Not verified here (needs real hardware): 60 fps on a mid-range phone, physical gamepad, touch play-through, offline mode in a real browser.
