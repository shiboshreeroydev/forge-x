# Shard Catcher — Mini Game

A mini game built on the Forge Engine, in **154 lines of game code** — proof
the engine is reusable and not tied to Ember Arena.

## How to play

Move the basket along the bottom and catch what falls from the sky.

- **Gold shards** (diamonds): catch one for **+10 × combo**. Catch shards in
  a row and the combo climbs — 10, 20, 30, 40… per shard.
- **Red cinders** (circles): catch one and you **lose a life and your combo
  resets**.
- **Missed shard**: letting a shard hit the floor also **resets the combo**.
- **60 seconds, 3 lives.** The game ends when the timer runs out or you
  lose your last life. Fall speed and spawn rate ramp up as time runs down.
- **High score**: top 5, stored locally and shown on the title and
  game-over screens.

### Controls

| Action | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Move basket | ← → or A / D | Drag, or the virtual stick | Left stick |
| Start / play again | Enter | START / Play again button | — |
| Back to Ember Arena | — | "Back to Ember Arena" button | — |

### Where to play it

```bash
npm run dev
# open http://localhost:5173/?mini=1
```

Or play Ember Arena first and click **▶ MINI GAME — Shard Catcher** on its
title screen. "Back to Ember Arena" on the mini game's title / game-over
screens returns to the plain URL. The `?demo=1` 10,000-sprite demo is
unaffected.

## How it uses the engine

The mini game invents **no** new engine systems. It is a thin layer on top
of modules that already exist:

| Engine module | What the mini game uses it for |
|---|---|
| `src/core/prng.ts` — `Sfc32`, `hashState` | Seeded RNG for spawns; `stateHash()` so a replay (seed + inputs) is deterministic |
| `src/core/loop.ts` — `FixedLoop` | The 60 Hz fixed loop in `src/main.ts`, same as Ember Arena |
| `src/render/renderer.ts` — `Renderer` | `drawRect` / `drawCircle` / `drawLine` — WebGL2 primary, Canvas2D fallback, no renderer code of its own |
| `src/render/particles.ts` — `ParticleSystem` | Pooled burst particles on catch and on cinder hits |
| `src/input/input.ts` — `InputManager` | `moveVector()` — keyboard (left/right actions), touch stick, and gamepad left stick, all through the one action map |
| `src/audio/audio.ts` — `AudioManager` | `pickup` (catch blip), `hit` (cinder buzz), `gameover` (end jingle) — all synthesized, no audio files |
| `src/save/save.ts` | Deliberately **not** used for scores (see below) |

### The two files

- **`src/mini/catcher.ts` — 68 lines, the sim.** `CatcherSim`: basket
  movement, spawning, catch/miss rules, combo, lives, 60-second timer,
  difficulty ramp, `stateHash()`. Pure logic — no `Math.random`, no `Date`,
  no DOM, no rendering. Same seed + same inputs → identical hash (tested).
- **`src/mini/mini.ts` — 86 lines, the runner.** `MiniGame`: reads input,
  steps the sim, plays SFX on score/life changes, bursts particles, draws
  the basket, falling items, time bar and HUD, and owns the title / play /
  game-over screens.

### Save choice

Scores are **not** stored in Ember Arena's `SaveManager` table. That table
is wave-based (top-10, with wave numbers) and shared with Ember Arena —
mixing mini-game scores into it would corrupt its meaning. Instead the mini
game keeps its own top-5 in localStorage under `forge-mini-highscore`
(`loadMiniHighScores` / `saveMiniHighScore` in `src/mini/mini.ts`).

## Make your own mini game from it

1. **Copy the sim** (`src/mini/catcher.ts`) and rename the class. Keep the
   shape: a constructor taking a seed, a `step(dt, input)` that only reads
   its input argument, and a `stateHash()`. Change the rules inside `step`
   — different falling things, different scoring, a different timer.
2. **Copy the runner** (`src/mini/mini.ts`) and point it at your sim.
   Change the drawing (the `Renderer` methods are the same) and the SFX
   names (any key from `SFX` in `src/audio/audio.ts`).
3. **Wire it in `src/main.ts`**: add a `?yourgame=1` branch next to the
   `?mini=1` branch, and a button on a title screen that goes to it.
4. **Copy the tests** (`tests/mini.test.ts`): a scoring test, a lose-a-life
   test, a timer test, and the determinism test (same seed + same inputs →
   same hash). A new sim that passes those four is already trustworthy.
5. **Document it** like this file: controls, rules, which engine modules
   it uses, and where its scores live.

A new mini game made this way is roughly one sim file — about 70 lines —
plus a runner you mostly copy. That is the whole point of the engine: the
game is the rules, everything else already exists.
