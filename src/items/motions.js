import { randFloat } from '../utils/math.js';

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
 *
 * @typedef {object} MotionWorld
 * @property {number} groundY  @property {number} halfWidth  @property {number} edgeMargin
 * @property {number} gravity  @property {number} wind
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
  /** Hovers and bobs where it appeared. */
  float: {
    minLift: (scale) => 1.6 * scale,
    step: (obj, state, dt, t) => { obj.position.y = state.baseY + Math.sin(t * 2 + state.seed) * 0.25; },
  },
});
