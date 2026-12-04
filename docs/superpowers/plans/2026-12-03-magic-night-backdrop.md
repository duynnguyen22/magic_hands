# Magic Night Backdrop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace free play's flat, static night yard with an upgraded "magical night" (aurora, twinkling and shooting stars, a warm cabin with chimney smoke, fairy-lit pines, layered hills) that wows a first-time visitor in 3 seconds.

**Architecture:** `scene/environment.js` keeps building the static backdrop Group, now delegating to focused builders (`hills`, `cabin`, `twinklePoints`, `aurora`). It also returns the two hooks the motion needs (a shared twinkle time uniform and the chimney top). A new `effects/AmbientSky` owns everything that moves (aurora drift, twinkle clock, smoke, shooting stars) and runs only in free play. A pure `app/ambientMode.isAmbientActive` decides when, from the card phase and the game state. Card Mode still hides the whole backdrop through `createCardHooks`, so it is unchanged.

**Tech Stack:** Plain ES modules, three.js (ShaderMaterial, InstancedMesh, Points, Sprite), Vitest. No new dependencies.

**Spec:** the confirmed Brief below (from the 2026-12-03 interview).

## Brief (confirmed)

- **Goal:** Replace the free-play backdrop with an upgraded magical night: aurora borealis, twinkling + shooting stars, a small warm cabin with chimney smoke, fairy-lit pines, and 2–3 layered hills with depth fog.
- **Why:** The current scene looks dull on first look. New visitors should be wowed in the first 3 seconds and stay to play.
- **Done when:** In free play, `npm run check` passes, the new sky moves gently, the yard items still stand out, there are no console errors, and it holds about 60 fps with the camera and MediaPipe on. Deadline: this session.
- **Scope:**
  - Must have: all four elements above.
  - Free play only: Gesture Rush hides the moving layer (aurora, shooting stars, smoke) and freezes the twinkle.
  - Card Mode is unchanged.
  - Out of scope: the sky reacting to gestures, a low-end fallback, sound.
- **Starting point:** `src/scene/environment.js` (74 lines) builds a static Group with flat ground, 46 cone trees, 500 stars and a moon. It's created once in `main.js` and shown or hidden by `createCardHooks.showView`.
- **Key decisions:**
  - The aurora is one shader plane.
  - Stars and fairy lights share one twinkle shader (one Points each).
  - Pines are a single InstancedMesh.
  - Tuning values go in a new `BACKDROP` block in `config.js`.
- **Constraints:** Average laptops with integrated graphics, with the backdrop using under 2 ms per frame and MediaPipe running. AGENTS.md rules apply.
- **Layout:** The cabin sits small on the far hill, left of center, behind the canes and snowman. The aurora fills the empty top band. The moon stays top-right.
- **Risks:** Frame drops with MediaPipe on (main risk), a scene that gets too busy, and the Rush and Card Mode toggles breaking.
- **First milestone:** Aurora plus twinkling stars live in free play, with fps checked in the browser (end of Task 2).
- **Plan type:** Build

## Global Constraints

- AGENTS.md:
  - Files ≤ 200 lines, functions ≤ 40 lines.
  - JSDoc on every export, `Object.freeze` on config.
  - No module-level mutable state except the texture cache.
  - Dispose nothing shared (the glow texture).
  - No per-frame allocation in `update` (reuse vectors and arrays).
- Imports go one way: `effects/` may import `scene/`, `utils/`, `config`; `scene/` imports only `utils/` and `config`; `app/` is pure here.
- Tuning numbers live in `BACKDROP` in `src/config.js`. Colours and builder geometry may stay inline as named constants.
- Every new per-frame module exposes `update(dt, t)` and is called from `tick()` in `main.js`, before `stage.render()`.
- Performance: the scene must hold ≥ 55 fps (rAF rate) in the browser while the camera and hand model run. Added draw calls ≤ 15 in total.
- Card Mode behaviour, the card export and Gesture Rush gameplay must not change. Rush only loses the moving layer.
- `npm run check` must pass at the end of every task.
- Branch: `feature/magic-night-backdrop`, cut from the current `HEAD` (`feature/challenge-link`, which has the latest code).

## Review Focus

1. **Entering Rush mid-animation:** a shooting star or smoke puff is in flight when you press G. The moving layer hides at once, and leaving Rush resumes cleanly with no streak frozen mid-sky. (Task 1 test on `isAmbientActive`; Task 5 browser check)
2. **Card "Hide me" (H):** the backdrop shows during the card (static hills, cabin and stars), but the moving layer stays off, so the exported PNG has no half-drawn aurora or smoke. (Task 1 test: `cardPhase !== 'off'` means inactive)
3. **Portrait / narrow window:** the hills, aurora and ground still span the whole view, and the cabin never sits behind a yard item. (Task 3 test: the hill profile covers ±`HILL_WIDTH / 2`; Task 6 browser check at 390×844)
4. **Long session (hours open):** twinkle and aurora don't jitter from float precision. The time fed to shaders wraps at `BACKDROP.TIME_WRAP_S`. (Task 1 test on `wrapTime`)
5. **Frame rate with MediaPipe on:** no drop below 55 fps on the dev laptop. (Task 2 and Task 6 fps checks)

---

### Task 1: Config and the pure "is free play" switch

**Files:**
- Modify: `src/config.js` (add `BACKDROP`)
- Create: `src/app/ambientMode.js`, `src/app/ambientMode.test.js`

**Interfaces:**
- Produces:
  - `BACKDROP` (frozen) with: `STARS: 500`, `TWINKLE_SPEED: 1.6` (rad/s), `TWINKLE_MIN: 0.35` (dimmest brightness 0..1), `AURORA_OPACITY: 0.45`, `AURORA_SPEED: 0.06`, `SHOOTING_MIN_S: 8`, `SHOOTING_MAX_S: 15`, `SHOOTING_S: 0.9`, `SMOKE_PUFFS: 6`, `SMOKE_RISE: 0.5` (world units/s), `SMOKE_LIFE_S: 4`, `FAIRY_LIGHTS: 120`, `LIT_PINES: 5`, `PINES: 40`, `HILL_LAYERS: 3`, `HILL_WIDTH: 90`, `TIME_WRAP_S: 3600`. Each gets a short comment.
  - `isAmbientActive({ cardPhase: string, isGameActive: boolean }): boolean` is true only when `cardPhase === 'off' && !isGameActive`.
  - `wrapTime(t: number, periodS: number): number` returns `t % periodS`.

- [ ] **Step 1: Write the failing tests** in `src/app/ambientMode.test.js`:

```js
expect(isAmbientActive({ cardPhase: 'off', isGameActive: false })).toBe(true);
expect(isAmbientActive({ cardPhase: 'off', isGameActive: true })).toBe(false);
expect(isAmbientActive({ cardPhase: 'building', isGameActive: false })).toBe(false);
expect(isAmbientActive({ cardPhase: 'preview', isGameActive: false })).toBe(false);
expect(wrapTime(3601.5, 3600)).toBeCloseTo(1.5);
expect(wrapTime(12, 3600)).toBe(12);
```

- [ ] **Step 2: Run them and check they fail.** Run `npx vitest run src/app/ambientMode`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `src/app/ambientMode.js` and the `BACKDROP` block.
- [ ] **Step 4: Run them and check they pass.** Run `npx vitest run src/app/ambientMode`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/config.js src/app/ambientMode.js src/app/ambientMode.test.js
git commit -m "feat(app): backdrop tuning and the free-play-only ambient switch"
```

### Task 2: Twinkling stars + aurora + AmbientSky (first milestone)

**Files:**
- Create: `src/scene/twinklePoints.js`, `src/scene/aurora.js`, `src/effects/AmbientSky.js`
- Modify: `src/scene/environment.js` (stars use twinkle points, new return shape), `src/main.js` (destructure, construct, update)

**Interfaces:**
- Consumes: `BACKDROP`, `isAmbientActive`, `wrapTime` (Task 1); `getGlowTexture()`; `seededRng(seed)`.
- Produces:
  - `createTwinklePoints({ positions: Float32Array, colors: Float32Array, size: number, time: { value: number }, seed: number }): THREE.Points`
    - A `ShaderMaterial` that uses the glow texture as a round mask, with `transparent`, `depthWrite: false`, `fog: false` and `AdditiveBlending`.
    - Each point gets a `phase` attribute in `[0, 2π)` from `seededRng(seed)`.
    - Brightness is `mix(TWINKLE_MIN, 1.0, 0.5 + 0.5 * sin(time * TWINKLE_SPEED + phase))`.
    - Point size follows distance (`size * (300.0 / -mvPosition.z)`), so the stars keep today's look.
  - `createAurora({ time: { value: number } }): THREE.Mesh`
    - `PlaneGeometry(BACKDROP.HILL_WIDTH, 14)` at `(0, 15, -27)`.
    - A `ShaderMaterial` with `AdditiveBlending`, `transparent`, `depthWrite: false`, `fog: false` and `side: DoubleSide`.
    - Fragment: 2–3 layered `sin` curtains over `x + time * AURORA_SPEED`, coloured from green `#3cffb0` at the bottom of each curtain to violet `#9b5cff` at the top. The alpha fades to 0 at the top and bottom edges and is multiplied by `AURORA_OPACITY`.
    - It owns its own `uTime` uniform object, passed in.
  - `buildEnvironment(stage): { backdrop: THREE.Group, twinkleTime: { value: number }, chimneyTop: THREE.Vector3 }`
    - `chimneyTop` is `new THREE.Vector3()` until Task 4 sets it.
  - `class AmbientSky`
    - `constructor(parent: THREE.Object3D, { twinkleTime, chimneyTop, rng = Math.random, config = BACKDROP })`
    - It adds its own `layer` Group (holding the aurora for now) to `parent`.
    - `setActive(isActive: boolean)` sets `layer.visible` and stops advancing the clock while it's false.
    - `update(dt: number, t: number)` does nothing while inactive. Otherwise it sets `twinkleTime.value` and the aurora time to `wrapTime(t, config.TIME_WRAP_S)`.
  - In `main.js`:
    - `const { backdrop, twinkleTime, chimneyTop } = buildEnvironment(stage)`
    - `const ambient = new AmbientSky(backdrop, { twinkleTime, chimneyTop })`
    - In `tick()`, after `game.update(dt)`:
      - `ambient.setActive(isAmbientActive({ cardPhase: card.phase, isGameActive: game.isActive }))`
      - `ambient.update(dt, t)`

- [ ] **Step 1: Implement `createTwinklePoints`** and switch `addSky` in `environment.js` to it: `BACKDROP.STARS` white points, size `0.18`, seed `1`.
- [ ] **Step 2: Implement `createAurora`** and `AmbientSky` (aurora only), and wire `main.js` as above.
- [ ] **Step 3: Run the checks.** Run `npm run check`. Expected: all tests PASS, build OK.
- [ ] **Step 4: Check it in the browser.** Run `npm run dev`, open http://localhost:5173 and use keyboard mode. Expected:
  - The stars pulse softly and the aurora drifts in the top band, above the trees and below the HUD buttons.
  - G hides the aurora and freezes the twinkle; Esc brings both back.
  - No console errors.
- [ ] **Step 5: Measure fps with the camera on.** Run in the page console:

```js
await new Promise(r => { let n = 0, s = performance.now(); (function f() { n++; performance.now() - s < 5000 ? requestAnimationFrame(f) : r(n / 5); })(); })
```

Expected: ≥ 55. If it's lower, drop the aurora's curtain layers to 2 and test again.

- [ ] **Step 6: Commit**

```bash
git add src/scene/twinklePoints.js src/scene/aurora.js src/effects/AmbientSky.js src/scene/environment.js src/main.js
git commit -m "feat(scene): twinkling stars and a drifting aurora in free play"
```

### Task 3: Layered hills with instanced pines

**Files:**
- Create: `src/scene/hillProfile.js`, `src/scene/hillProfile.test.js`, `src/scene/hills.js`
- Modify: `src/scene/environment.js` (replace `addForest` with hills + pines)

**Interfaces:**
- Consumes: `seededRng`, `BACKDROP.HILL_LAYERS`, `BACKDROP.HILL_WIDTH`, `BACKDROP.PINES`.
- Produces:
  - `hillProfile({ width: number, height: number, bumps: number, segments: number, rng: () => number }): Float32Array`
    - Pure. Returns `segments + 1` points as `[x0, y0, x1, y1, …]`, with x evenly spaced from `-width / 2` to `width / 2`.
    - y is a sum of `bumps` sines with rng-picked phases and amplitudes, scaled into `[0, height]`.
  - `heightAt(profile: Float32Array, x: number): number`
    - Pure. Linear interpolation; clamps outside the range.
  - `buildHills(parent: THREE.Object3D, groundY: number): Array<{ z: number, baseY: number, profile: Float32Array }>`
    - Builds `HILL_LAYERS` `ShapeGeometry` silhouettes from the profiles, back to front at z `-24, -18, -13`.
    - Colours are `0x10233f`, `0x16304f` and `0x1d3d5e`; scene fog adds the depth.
    - Each layer gets its own seed (`seededRng(10 + i)`), so the hills look the same on every load.
  - Pines:
    - One `InstancedMesh(ConeGeometry(0.9, 3, 6), material 0x173a52, BACKDROP.PINES)`.
    - Placed on the two front layers at `y = baseY + heightAt(profile, x)`, with scale `1–2.4`.
    - `environment.js` keeps the chosen pine transforms (as plain `{ x, y, z, s }` objects) so Task 4 can put lights on them.

- [ ] **Step 1: Write the failing tests** in `src/scene/hillProfile.test.js`:

```js
const p = hillProfile({ width: 90, height: 4, bumps: 3, segments: 60, rng: seededRng(7) });
expect(p.length).toBe(61 * 2);
expect(p[0]).toBe(-45); expect(p[p.length - 2]).toBe(45);
for (let i = 1; i < p.length; i += 2) { expect(p[i]).toBeGreaterThanOrEqual(0); expect(p[i]).toBeLessThanOrEqual(4); }
expect(hillProfile({ width: 90, height: 4, bumps: 3, segments: 60, rng: seededRng(7) })).toEqual(p);
expect(heightAt(new Float32Array([0, 0, 10, 2]), 5)).toBeCloseTo(1);
expect(heightAt(new Float32Array([0, 0, 10, 2]), 99)).toBe(2);
```

- [ ] **Step 2: Run them and check they fail.** Run `npx vitest run src/scene/hillProfile`. Expected: FAIL.
- [ ] **Step 3: Implement** `hillProfile` and `heightAt`, then `buildHills` and the instanced pines. Delete `addForest`.
- [ ] **Step 4: Run the checks.** Run `npx vitest run src/scene/hillProfile && npm run check`. Expected: PASS.
- [ ] **Step 5: Check it in the browser.** Expected:
  - Three hill layers fade into the fog, and pines sit on the ridges, not floating.
  - Yard items (white snowman, red canes, blue gift, green tree) stay clearly readable against the hills.
- [ ] **Step 6: Commit**

```bash
git add src/scene/hillProfile.js src/scene/hillProfile.test.js src/scene/hills.js src/scene/environment.js
git commit -m "feat(scene): layered snowy hills with instanced pines"
```

### Task 4: Warm cabin, fairy-lit pines, chimney smoke

**Files:**
- Create: `src/scene/cabin.js`
- Modify: `src/scene/environment.js` (place the cabin, fairy lights, set `chimneyTop`), `src/effects/AmbientSky.js` (smoke pool)

**Interfaces:**
- Consumes: `createTwinklePoints` (Task 2), the pine transforms and the hill layers (Task 3), `getGlowTexture`.
- Produces:
  - `buildCabin(): { group: THREE.Group, chimneyTop: THREE.Vector3 }`
    - Base at y = 0, about 1.6 wide (local units).
    - Box body in `0x5a3a24` with a prism roof and a white snow cap.
    - Two windows in `MeshBasicMaterial 0xffc46b` (unlit, so they glow), plus one warm glow `Sprite` (opacity 0.6, additive).
    - A chimney box. `chimneyTop` is its top centre in local space.
  - Placement in `environment.js`:
    - The cabin goes on the middle hill layer at screen x about 0.35 of the view width (left of centre), scale 1.2, standing on `heightAt`.
    - `chimneyTop` is turned into world space (`group.localToWorld`) and returned.
  - Fairy lights:
    - `BACKDROP.FAIRY_LIGHTS` points spiralled up the cones of `BACKDROP.LIT_PINES` pines nearest the cabin.
    - Colours cycle through warm white `0xfff1c1`, red `0xff5a5a`, gold `0xffc83d` and teal `0x5affd2`.
    - One `createTwinklePoints` call (size `0.12`, seed `2`) sharing `twinkleTime`.
  - `AmbientSky` smoke:
    - A pool of `SMOKE_PUFFS` grey sprites (glow texture, colour `0xb8c2d6`), started at evenly staggered ages.
    - Each frame a puff rises `SMOKE_RISE * dt`, drifts slightly in x, grows, and fades out over `SMOKE_LIFE_S`, then respawns at `chimneyTop`.
    - The puffs live in `layer`, so Rush hides them.
    - No allocation in `update`.

- [ ] **Step 1: Implement `buildCabin`** and place it, plus the fairy lights.
- [ ] **Step 2: Implement the smoke pool** in `AmbientSky`.
- [ ] **Step 3: Run the checks.** Run `npm run check`. Expected: PASS, and `AmbientSky.js` ≤ 200 lines (`wc -l`).
- [ ] **Step 4: Check it in the browser.** Expected:
  - A small glowing cabin on the far hill, left of centre and not behind any yard spot. Check with the yard complete (keys 1–6).
  - Smoke curls up, and 5 pines twinkle.
  - G hides the smoke and freezes the lights; Esc resumes both.
- [ ] **Step 5: Commit**

```bash
git add src/scene/cabin.js src/scene/environment.js src/effects/AmbientSky.js
git commit -m "feat(scene): warm cabin with chimney smoke and fairy-lit pines"
```

### Task 5: Shooting stars

**Files:**
- Create: `src/effects/shootingStarPath.js`, `src/effects/shootingStarPath.test.js`
- Modify: `src/effects/AmbientSky.js`

**Interfaces:**
- Consumes: `BACKDROP.SHOOTING_MIN_S`, `SHOOTING_MAX_S`, `SHOOTING_S`.
- Produces:
  - `nextShootingDelayS(rng: () => number, minS: number, maxS: number): number` returns `minS + rng() * (maxS - minS)`.
  - `shootingStarAt(progress: number, start: {x,y,z}, end: {x,y,z}, out: {x,y,z,alpha}): typeof out`
    - Writes into `out` (no allocation): a linear position, plus `alpha = sin(π · clamp(progress, 0, 1))`.
  - `AmbientSky` streak:
    - One `Sprite` stretched along its path (glow texture, white, additive).
    - It waits `nextShootingDelayS`, then flies for `SHOOTING_S` from a random point in the upper-left sky band (y 12–18, z -26) down-right by about 10 units, then waits again.
    - `setActive(false)` hides it and resets it to "waiting", so leaving Rush never shows a frozen streak.

- [ ] **Step 1: Write the failing tests** in `src/effects/shootingStarPath.test.js`:

```js
expect(nextShootingDelayS(() => 0, 8, 15)).toBe(8);
expect(nextShootingDelayS(() => 0.999, 8, 15)).toBeLessThan(15);
const out = { x: 0, y: 0, z: 0, alpha: 0 };
const a = { x: 0, y: 10, z: -26 }, b = { x: 10, y: 4, z: -26 };
expect(shootingStarAt(0, a, b, out)).toMatchObject({ x: 0, y: 10, alpha: 0 });
expect(shootingStarAt(0.5, a, b, out).x).toBeCloseTo(5);
expect(shootingStarAt(0.5, a, b, out).alpha).toBeCloseTo(1);
expect(shootingStarAt(1.4, a, b, out).alpha).toBeCloseTo(0);
expect(shootingStarAt(0.5, a, b, out)).toBe(out);
```

- [ ] **Step 2: Run them and check they fail.** Run `npx vitest run src/effects/shootingStarPath`. Expected: FAIL.
- [ ] **Step 3: Implement** the pure helpers, then the streak in `AmbientSky`.
- [ ] **Step 4: Run the checks.** Run `npx vitest run src/effects/shootingStarPath && npm run check`. Expected: PASS.
- [ ] **Step 5: Check it in the browser.** Watch for 30 s. Expected:
  - 2–3 streaks fade in and out, upper sky only.
  - Pressing G during a streak hides it at once; Esc never shows it frozen.
- [ ] **Step 6: Commit**

```bash
git add src/effects/shootingStarPath.js src/effects/shootingStarPath.test.js src/effects/AmbientSky.js
git commit -m "feat(effects): occasional shooting stars over the yard"
```

### Task 6: Full verification and docs

**Files:**
- Modify: `AGENTS.md`:
  - Architecture tree: `scene/` gains hills, hillProfile, cabin, twinklePoints and aurora; `effects/` gains AmbientSky and shootingStarPath; `app/` gains ambientMode.
  - Frame order: add `ambient.update` after `game.update`.
  - Rule 20 test list: add `ambientMode`, `hillProfile`, `shootingStarPath`.
- Modify: `src/style.css:20` only if the body gradient now clashes at the horizon. Keep its colours in the same navy family.

- [ ] **Step 1: Run the checks.** Run `npm run check`. Expected: PASS.
- [ ] **Step 2: Check every mode in the browser with the real camera.** Expected:
  - **Free play:** everything moves, and fps ≥ 55 (use the Task 2 snippet).
  - **Rush (G):** no aurora, smoke or streak, the twinkle is frozen, and targets are readable.
  - **Card (C):** the camera background looks the same as before.
  - **Card + H:** the static backdrop shows with no aurora or smoke. Export a PNG and look at it.
  - **No console errors anywhere.**
- [ ] **Step 3: Check the window sizes.** Resize to 1440×900 and 390×844 (portrait). Expected: the hills and aurora span the full width, and the cabin is not behind a yard item.
- [ ] **Step 4: Commit**

```bash
git add AGENTS.md src/style.css
git commit -m "docs: magic night backdrop in the architecture and frame order"
```
