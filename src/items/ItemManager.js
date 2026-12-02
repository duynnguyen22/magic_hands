import { CARD, ITEMS } from '../config.js';
import { ITEM_CATALOG } from './catalog.js';
import { MOTIONS } from './motions.js';
import { clamp, easeOutBack, randFloat } from '../utils/math.js';

const SPAWN_HOP = 3;          // small upward kick when an item appears
const SPAWN_MARGIN = 1.2;     // keep spawns this far from the screen edge (× scale)
const EDGE_MARGIN = 0.8;      // moving items bounce off this margin (× scale)
const DEPTH_RANGE = [-1.5, 1];
const SPAWN_DEPTH_Z = 0;      // card items sit on the z = 0 plane the card is mapped to
const SQUASH_RECOVERY = 3;    // squash fades out at this rate per second

/**
 * Owns the lifecycle of spawned items: create, move, animate, melt, dispose.
 * What an item looks like lives in the catalog; how it moves lives in MOTIONS.
 * Feedback (sound, toasts, sparkles) is NOT done here; see createActionHandler.
 */
export class ItemManager {
  /** @type {import('three').Object3D[]} */
  #items = [];
  #stage;
  #catalog;
  #config;
  #motions;

  /**
   * @param {object} deps
   * @param {import('../scene/Stage.js').Stage} deps.stage
   * @param {typeof ITEM_CATALOG} [deps.catalog]
   * @param {typeof ITEMS} [deps.config]
   * @param {typeof MOTIONS} [deps.motions]
   */
  constructor({ stage, catalog = ITEM_CATALOG, config = ITEMS, motions = MOTIONS }) {
    this.#stage = stage;
    this.#catalog = catalog;
    this.#config = config;
    this.#motions = motions;
  }

  /**
   * Spawns an item near a world position. Returns the new object.
   * @param {string} kind  Key in the catalog.
   * @param {import('three').Vector3} at
   * @param {{ lifetimeS?: number }} [opts]  lifetimeS: melt sooner than usual (game items).
   */
  spawn(kind, at, { lifetimeS } = {}) {
    const def = this.#def(kind);
    const motion = this.#motions[def.motion];
    const { SCALE } = this.#config;

    const halfWidth = this.#stage.viewSize(0).w / 2;
    const margin = SPAWN_MARGIN * SCALE;
    const x = clamp(at.x, -halfWidth + margin, halfWidth - margin);
    const y = Math.max(at.y, this.#stage.groundY + motion.minLift(SCALE));

    const obj = this.#create(def, def.motion, {
      x, y, z: randFloat(...DEPTH_RANGE), size: randFloat(...def.size) * SCALE,
    });
    if (lifetimeS !== undefined) obj.userData.state.lifetimeS = lifetimeS;
    this.#enforceLimit();
    return obj;
  }

  /**
   * Flies an item from a world point to a card spot and pins it there.
   * @param {string} kind  Key in the catalog.
   * @param {import('three').Vector3} from
   * @param {() => import('three').Vector3} target  Re-read every frame so resizes are followed.
   * @param {number} sizeFactor  Spot size multiplier on the base item scale.
   */
  place(kind, from, target, sizeFactor) {
    const def = this.#def(kind);
    const size = this.worldScale(kind, sizeFactor);
    const obj = this.#create(def, 'fly', { x: from.x, y: from.y, z: SPAWN_DEPTH_Z, size });
    Object.assign(obj.userData.state, {
      pinned: true, from: { x: from.x, y: from.y }, target: () => target(), flight: 0,
    });
    return obj;
  }

  /**
   * World scale of a placed item: builder units × this = world units.
   * @param {string} kind  Key in the catalog.
   * @param {number} sizeFactor  Spot size multiplier on the base item scale.
   */
  worldScale(kind, sizeFactor) {
    const [minSize, maxSize] = this.#def(kind).size;
    return sizeFactor * this.#config.SCALE * ((minSize + maxSize) / 2);
  }

  /**
   * Tosses an item off-screen when the card has no free spot for it.
   * @param {string} kind  Key in the catalog.
   * @param {import('three').Vector3} from
   */
  reject(kind, from) {
    const def = this.#def(kind);
    const size = randFloat(...def.size) * this.#config.SCALE;
    return this.#create(def, 'tumble', { x: from.x, y: from.y, z: SPAWN_DEPTH_Z, size });
  }

  #def(kind) {
    const def = this.#catalog[kind];
    if (!def) throw new Error(`Unknown item "${kind}"`);
    return def;
  }

  /** Builds the mesh and its runtime state for any motion, and adds it to the scene. */
  #create(def, motionName, { x, y, z, size }) {
    const obj = def.build();
    obj.position.set(x, y, z);
    obj.scale.setScalar(0.001);
    /** @type {import('./motions.js').ItemState} */
    const state = {
      motion: motionName,
      age: 0,
      vx: 0,
      vy: SPAWN_HOP,
      squash: 0,
      seed: Math.random() * 10,
      rotY: randFloat(-0.4, 0.4),
      melt: 0,
      melting: false,
      baseY: y,
      size,
    };
    this.#motions[motionName].init?.(state);
    obj.userData.state = state;
    this.#stage.scene.add(obj);
    this.#items.push(obj);
    return obj;
  }

  /** Starts melting every item. Returns how many started melting. */
  meltAll() {
    const alive = this.#alive();
    alive.forEach((obj) => { obj.userData.state.melting = true; });
    return alive.length;
  }

  /**
   * @param {number} dt    Seconds since last frame.
   * @param {number} t     Seconds since start.
   * @param {number} wind  0 when calm; higher during a blizzard.
   */
  update(dt, t, wind = 0) {
    const { SCALE, GRAVITY } = this.#config;
    /** @type {import('./motions.js').MotionWorld} */
    const world = {
      groundY: this.#stage.groundY,
      halfWidth: this.#stage.viewSize(0).w / 2,
      edgeMargin: EDGE_MARGIN * SCALE,
      gravity: GRAVITY,
      wind,
      flyS: CARD.FLY_S,
    };

    for (let i = this.#items.length - 1; i >= 0; i--) {
      const obj = this.#items[i];
      const state = obj.userData.state;
      state.age += dt;
      if (!state.pinned && state.age > (state.lifetimeS ?? this.#config.LIFETIME_S)) state.melting = true;

      const motion = state.melting ? this.#motions.fall : this.#motions[state.motion];
      motion.step(obj, state, dt, t, world);
      this.#applyLook(obj, state, dt, t, wind);
      obj.userData.tick?.(t, dt);

      if (state.melt >= 1) this.#remove(i);
    }
  }

  /** Pop-in, landing squash, melting and idle wobble. */
  #applyLook(obj, state, dt, t, wind) {
    const { POP_S, MELT_RATE } = this.#config;
    state.squash = Math.max(0, state.squash - dt * SQUASH_RECOVERY);

    const pop = state.age < POP_S ? Math.max(0.001, easeOutBack(state.age / POP_S)) : 1;
    let sx = 1 + state.squash * 0.35;
    let sy = 1 - state.squash * 0.4;
    if (state.melting) {
      state.melt = Math.min(1, state.melt + dt * MELT_RATE);
      sy *= 1 - state.melt * 0.97;
      sx *= 1 + state.melt * 0.7;
    }
    const s = state.size * pop;
    obj.scale.set(s * sx, s * sy, s * sx);
    obj.rotation.y = state.rotY + Math.sin(t * 1.3 + state.seed) * 0.3;
    obj.rotation.z = Math.sin(t * (2.6 + wind * 3) + state.seed) * (0.04 + wind * 0.05);
  }

  #alive() {
    return this.#items.filter((obj) => !obj.userData.state.melting);
  }

  #enforceLimit() {
    const alive = this.#alive().filter((obj) => !obj.userData.state.pinned);
    if (alive.length > this.#config.MAX) alive[0].userData.state.melting = true;
  }

  #remove(index) {
    const [obj] = this.#items.splice(index, 1);
    this.#stage.scene.remove(obj);
    obj.traverse((child) => {
      child.geometry?.dispose();
      child.material?.dispose(); // shared textures (scene/textures.js) are kept
    });
  }
}
