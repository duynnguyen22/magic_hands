import { randFloat, easeOutBack } from '../utils/math.js';

/**
 * How items move after they spawn (strategy pattern). To add a new kind of
 * movement, add an entry here and reference it from the catalog; ItemManager
 * doesn't change.
 *
 * @typedef {object} ItemState  Runtime state kept on `object.userData.state`.
 * @property {string} motion  @property {number} age  @property {number} vx
 * @property {number} vy      @property {number} squash @property {number} seed
 * @property {number} rotY    @property {number} melt   @property {boolean} melting
 * @property {number} baseY   @property {number} size
 * @property {boolean} [pinned]  Held on a card spot: skips the lifetime melt.
 * @property {number} [lifetimeS]  Overrides the usual lifetime (short-lived game items).
 * @property {{x:number,y:number}} [from]  Fly start (world).
 * @property {() => {x:number,y:number}} [target]  Fly destination (world), re-read each frame.
 * @property {number} [flight]  Seconds spent flying.
 * @property {boolean} [landed]
 * @property {{age:number, from:{x:number,y:number,z:number}, to:{x:number,y:number,z:number},
 *   baseSize:number, restZ:number, peakSize:number, timing:{LUNGE_S:number,HOLD_S:number,RETURN_S:number}}} [lunge]
 *   A running lunge (card mode): out to `to` and big, hold, then back to the spot.
 *
 * @typedef {object} MotionWorld
 * @property {number} groundY  @property {number} halfWidth  @property {number} edgeMargin
 * @property {number} gravity  @property {number} wind
 * @property {number} [flyS]  Seconds a fly motion takes to reach its target.
 *
 * @typedef {object} Motion
 * @property {(scale: number) => number} minLift  Lowest spawn height above the ground.
 * @property {(state: ItemState) => void} [init]   Adjusts the starting state.
 * @property {(obj: import('three').Object3D, state: ItemState, dt: number, t: number, world: MotionWorld) => void} step
 */

const BOUNCE_DAMPING = 0.4;  // fraction of speed kept after a bounce
const REST_SPEED = 1;        // slower bounces than this stop
const HARD_LANDING = 2;      // landings faster than this squash the item
const FULL_SQUASH_SPEED = 12;
const WIND_PUSH = 0.4;
const FLY_ARC_HEIGHT = 1.5;   // world units the flight arcs above the straight line
const TUMBLE_SPEED_X = [5, 7]; // sideways launch speed range when tumbling off
const TUMBLE_LAUNCH_VY = 6;   // upward kick before a rejected item falls away
const TUMBLE_EXIT_DEPTH = 6;  // gone once this far below the ground

function fallWithGravity(obj, state, dt, world, onLand) {
  state.vy -= world.gravity * dt;
  obj.position.y += state.vy * dt;
  obj.position.x += (state.vx + world.wind * WIND_PUSH) * dt;

  const edge = world.halfWidth - world.edgeMargin;
  if (Math.abs(obj.position.x) > edge) {
    obj.position.x = Math.sign(obj.position.x) * edge;
    state.vx = -state.vx;
  }

  if (obj.position.y <= world.groundY) {
    obj.position.y = world.groundY;
    if (state.vy < -HARD_LANDING) state.squash = Math.min(1, -state.vy / FULL_SQUASH_SPEED);
    onLand(state);
  }
}

function settle(state) {
  state.vy = -state.vy * BOUNCE_DAMPING;
  if (state.vy < REST_SPEED) state.vy = 0;
}

function boing(state) {
  state.vy = randFloat(6, 9);
}

function flyStep(obj, state, dt, t, world) {
  state.flight += dt;
  const to = state.target();
  const k = Math.min(1, state.flight / world.flyS);
  obj.position.x = state.from.x + (to.x - state.from.x) * k;
  obj.position.y = state.from.y + (to.y - state.from.y) * k + Math.sin(Math.PI * k) * FLY_ARC_HEIGHT;
  if (k >= 1 && !state.landed) {
    state.landed = true;
    state.squash = 1;
  }
}

function tumbleStep(obj, state, dt, t, world) {
  state.vy -= world.gravity * dt;
  obj.position.x += state.vx * dt;
  obj.position.y += state.vy * dt;
  if (obj.position.y < world.groundY - TUMBLE_EXIT_DEPTH) state.melt = 1;
}

const lerp = (a, b, k) => a + (b - a) * k;
const smoothstep = (k) => k * k * (3 - 2 * k); // eases the return without overshooting the spot

/**
 * Starts a lunge on a pinned item: it jumps toward `to`, grows, holds, then returns to its spot.
 * @param {ItemState} state
 * @param {{ from: {x:number,y:number,z:number}, to: {x:number,y:number,z:number}, peakScale: number,
 *   timing: {LUNGE_S:number,HOLD_S:number,RETURN_S:number} }} opts
 */
export function startLunge(state, { from, to, peakScale, timing }) {
  // A restart keeps the size the item had before the first lunge, so sizes never compound.
  const baseSize = state.lunge ? state.lunge.baseSize : state.size;
  // Same for the pinned depth: a restart's `from.z` may be mid-lunge, and fly never resets z.
  const restZ = state.lunge ? state.lunge.restZ : from.z;
  state.motion = 'lunge';
  state.lunge = {
    age: 0,
    from: { x: from.x, y: from.y, z: from.z },
    to: { x: to.x, y: to.y, z: to.z },
    baseSize,
    restZ,
    peakSize: baseSize * peakScale,
    timing,
  };
}

function lungeStep(obj, state, dt, t, world) {
  const L = state.lunge;
  L.age += dt;
  const { LUNGE_S, HOLD_S, RETURN_S } = L.timing;
  const goOut = Math.min(1, L.age / LUNGE_S);
  const back = Math.min(1, Math.max(0, (L.age - LUNGE_S - HOLD_S) / RETURN_S));
  if (back === 0) {
    const k = easeOutBack(goOut);
    obj.position.x = lerp(L.from.x, L.to.x, k);
    obj.position.y = lerp(L.from.y, L.to.y, k);
    obj.position.z = lerp(L.from.z, L.to.z, k);
    state.size = lerp(L.baseSize, L.peakSize, k);
    return;
  }
  const spot = state.target();
  const k = smoothstep(back);
  obj.position.x = lerp(L.to.x, spot.x, k);
  obj.position.y = lerp(L.to.y, spot.y, k);
  obj.position.z = lerp(L.to.z, L.restZ, k);
  state.size = lerp(L.peakSize, L.baseSize, k);
  if (back >= 1) {
    state.motion = 'fly';
    state.landed = true;
    state.flight = world.flyS;
    delete state.lunge;
  }
}

/** @type {Readonly<Record<string, Motion>>} */
export const MOTIONS = Object.freeze({
  /** Drops, bounces a little, settles. */
  fall: {
    minLift: () => 0.5,
    step: (obj, state, dt, t, world) => fallWithGravity(obj, state, dt, world, settle),
  },
  /** Bounces forever like a pogo stick, drifting sideways. */
  pogo: {
    minLift: () => 0.5,
    init: (state) => { state.vx = randFloat(-1.8, 1.8); },
    step: (obj, state, dt, t, world) => fallWithGravity(obj, state, dt, world, boing),
  },
  /** Arcs from `from` to `target()` and stays pinned there (card mode). */
  fly: {
    minLift: () => 0,
    step: flyStep,
  },
  /** Pinned card item lunges at the camera, holds big, returns (see startLunge). */
  lunge: {
    minLift: () => 0,
    step: lungeStep,
  },
  /** Flung sideways and down off-screen, then removed (card mode, no free spot). */
  tumble: {
    minLift: () => 0,
    init: (state) => {
      state.vx = (Math.random() < 0.5 ? -1 : 1) * randFloat(...TUMBLE_SPEED_X);
      state.vy = TUMBLE_LAUNCH_VY;
    },
    step: tumbleStep,
  },
  /** Hovers and bobs where it appeared. */
  float: {
    minLift: (scale) => 1.6 * scale,
    step: (obj, state, dt, t) => { obj.position.y = state.baseY + Math.sin(t * 2 + state.seed) * 0.25; },
  },
});
