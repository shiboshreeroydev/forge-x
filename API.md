# API.md — Forge Engine public modules

## Core — `src/core/`
- `Vec2`, `Mat3`, `AABB`, `clamp`, `lerp` (`math.ts`) — 2D math with out-params to avoid allocation.
- `Sfc32` (`prng.ts`) — `new Sfc32(seed)`, `next()`, `range(min,max)`, `int(min,max)`, `save()`/`restore()`. `hashState(nums)` — FNV-1a state hash.
- `FixedLoop` (`loop.ts`) — `new FixedLoop({update, render})`, `start()`, `stop()`, `stepForTest(dt)` (headless/replay).
- `Clock` (`clock.ts`) — scaled delta time, `timeScale`, `paused`.
- `EventBus<Events>` (`eventbus.ts`) — `on(type, fn): unsubscribe`, `once`, `emit`, `listenerCount`.
- `Pool<T>` (`pool.ts`) — `obtain()`, `release(o)`, `freeCount`, `totalCreated`.
- `Logger` / `logger` (`logger.ts`) — `debug/info/warn/error`, `setLevel`.

## ECS — `src/ecs/ecs.ts`
- `World` — `create()`, `destroy(e)`, `destroyDeferred(e)`, `flush()`, `isAlive(e)`, `addNumeric(e, store, values)`, `addObject(e, store, value)`, `has/remove`, `query(...stores)` (cached), `addSystem(stage, fn)`, `runSystems(dt)`, `registerStore(store)`.
- `NumericStore` — SoA `Float32Array` per field: `field(name)`, `get/set(index, field, v)`.
- `ObjectStore<T>` — dense array store for non-numeric components.
- `createStandardStores(world)` — `transform {x,y,rot,scaleX,scaleY}`, `velocity {vx,vy}`, `health {hp,maxHp}`.
- `STAGES` — `['input','ai','physics','gameplay','animation','render-prep','render','audio']`.

## Renderer — `src/render/`
- `Renderer` (`renderer.ts`) — `init(canvas)`, `resize(w,h,dpr)`, `beginFrame()`, `drawSprite/drawRect/drawCircle/drawLine`, `endFrame()`, `getStats()`, `dispose()`. `MAX_SPRITES_PER_FRAME = 10000`.
- `WebGLRenderer` (`webgl.ts`) — WebGL2 batcher; `setAtlasImage(img)`, `contextLost`.
- `Canvas2DRenderer` (`canvas2d.ts`) — same interface, no WebGL required.
- `Camera` (`camera.ts`) — `follow/centerOn`, `addShake`, `worldToScreen/screenToWorld`, `visibleRect`, `reducedMotion`.
- `Tilemap` (`tilemap.ts`) — `get/set`, `visibleTiles(view)` (culling), `chunkCount()`.
- `ParticleSystem` (`particles.ts`) — `emit`, `burst`, `update`, `forEach`, `clear`.
- `computeViewport(sw, sh, vw=1280, vh=720)` (`scaler.ts`) — letterbox scale/offsets.
- `Atlas` (`atlas.ts`) — `frame(name)`, `uv(name)`, `fromJSON(json)`.

## Input — `src/input/input.ts`
- `InputManager` — `bindings` (persisted to localStorage), `rebind(action, code)`, `resetBindings()`, `attach()`, `isHeld/pressed/buffered/consumeBuffer`, `moveVector(out)`, `setStick(x,y)`, `pollGamepad()`, `endFrame(dt)`. `bufferWindow = 0.15`. Actions: `up down left right dash special pause confirm back`.

## Audio — `src/audio/audio.ts`
- `AudioManager` — `unlock()` (call from a gesture), `play(name, pan?)`, `setVolumes(master,music,sfx)`, `startMusic()/stopMusic()`, `duck(amount, ms)`, `dispose()`. `SFX` — named synth patches (`shoot, hit, explosion, pickup, dash, wave, upgrade, gameover`).

## Assets — `src/assets/loader.ts`
- `AssetLoader` — `loadManifest(url)`, `loadAll(manifest, onProgress?)`, `loadOne(name, entry)`, `fetchWithRetry` (3 retries, exponential backoff), `cacheSize`, `clear()`.

## Physics — `src/physics/physics.ts`
- `PhysicsWorld` — `add/remove/clear`, `step(dt)`, `sweptMove(body, dt)`, `raycast(x0,y0,x1,y1,mask?)`, `overlapCircle(x,y,r,mask?)`, `collisions`, `triggerEvents`.
- `SpatialHash` — `insert`, `candidatePairs()`, `forEachCandidatePair(fn)`.
- `sweptAABB(moving, solid, dt)` — `{t, nx, ny} | null`. `bodiesOverlap(a,b)`, `canCollide(a,b)`.
- `Body` — `{id, kind: 'aabb'|'circle', x,y,vx,vy, hw,hh,r, layer, mask, isTrigger, isStatic, oneWay?}`.

## Scenes / UI / Save / Debug
- `SceneManager` (`src/scenes/scene.ts`) — `register`, `push/pop/replace`, `replaceWithTransition`, `update/render`, `transitionAlpha()`. `Scene` — `enter/exit/pause/resume/update/render`.
- `ImmediateUI` (`src/ui/ui.ts`) — `begin/end`, `button(ctx,label,x,y,w,h)`, `label`, `slider`, `toggle`, `list`.
- `SaveManager` (`src/save/save.ts`) — `save(data)`, `load()` (falls back to fresh on corruption), `exportToString/importFromString`, `addHighScore`. `freshSave()`, `migrate(raw)`, `validateSave(raw)`, `checksum(s)`, `SAVE_VERSION = 3`.
- `DebugOverlay` (`src/debug/debug.ts`) — `visible`, `showHitboxes`, `timeScale`, `stepOnce`, `frame(...)`, `lines()`.

## Game — `src/game/ember.ts`
- `EmberSim` — `new EmberSim(seed)`, `startWave(n)`, `step(dt, input)`, `applyUpgrade(id)`, `stateHash()`. Fields: `px/py/hp/maxHp/shards/score/wave/kills/chain/enemies/bullets/shardsArr/gameOver/betweenWaves`.
- `ReplayRecorder` — `record(input)`, `verify(referenceHashes)`.
- `UPGRADES` — six upgrades (`firerate, speed, dash, pierce, magnet, health`). `PALETTE`, `ARENA_W/ARENA_H = 1280/720`.
