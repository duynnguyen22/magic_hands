import * as THREE from 'three';
import { FLOW, WEATHER } from '../config.js';
import { getGlowTexture } from '../scene/textures.js';
import { randFloat } from '../utils/math.js';

const BOX = { minX: -16, maxX: 16, wrapX: 18, top: 9, bottom: -7, minZ: -12, maxZ: 8 };
const BOOST_EASE = 2;   // how quickly snow speeds up / calms down
const WIND_DRIFT = 1.8; // sideways speed per unit of extra boost

/** Falling snow that can whip into a sideways blizzard. */
export class Snowfall {
  #geometry;
  #speeds;
  #boost = 1;
  #flowSpeed = 1;       // Gesture Rush streak: snow falls faster (not sideways: wind is the blizzard's)
  #flowSpeedTarget = 1;
  #blizzardUntil = 0;
  #config;
  #active; // flakes drawn and moved; fewer on slow laptops

  /** @param {import('three').Scene} scene */
  constructor(scene, config = WEATHER) {
    this.#config = config;
    const count = config.SNOWFLAKES;
    const positions = new Float32Array(count * 3);
    this.#speeds = new Float32Array(count);
    this.#active = count;
    for (let i = 0; i < count; i++) {
      positions.set([randFloat(BOX.minX, BOX.maxX), randFloat(BOX.bottom, BOX.top), randFloat(BOX.minZ, BOX.maxZ)], i * 3);
      this.#speeds[i] = randFloat(0.6, 1.6);
    }
    this.#geometry = new THREE.BufferGeometry();
    this.#geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    scene.add(new THREE.Points(this.#geometry, new THREE.PointsMaterial({
      size: 0.14, map: getGlowTexture(), transparent: true, depthWrite: false,
    })));
  }

  /** 0 when calm, rising toward BLIZZARD_BOOST - 1 during a blizzard. */
  get wind() {
    return this.#boost - 1;
  }

  /** Draws and moves only this share of the flakes. @param {number} share 0..1 */
  setDensity(share) {
    this.#active = Math.round(this.#speeds.length * share);
    this.#geometry.setDrawRange(0, this.#active);
  }

  /** A Rush streak's flow level, 0 (calm) … 1 (top multiplier): the snow quickens. @param {number} level */
  setFlow(level) {
    this.#flowSpeedTarget = 1 + (FLOW.SNOW_SPEED_UP - 1) * level;
  }

  /** @param {number} now  ms timestamp (performance.now()) */
  startBlizzard(now, durationMs = this.#config.BLIZZARD_MS) {
    this.#blizzardUntil = now + durationMs;
  }

  /** @param {number} dt s  @param {number} t s  @param {number} now ms */
  update(dt, t, now) {
    const target = now < this.#blizzardUntil ? this.#config.BLIZZARD_BOOST : 1;
    this.#boost += (target - this.#boost) * Math.min(1, dt * BOOST_EASE);
    this.#flowSpeed += (this.#flowSpeedTarget - this.#flowSpeed) * Math.min(1, dt * FLOW.EASE);
    const fall = dt * this.#boost * this.#flowSpeed;

    const p = this.#geometry.attributes.position.array;
    for (let i = 0; i < this.#active; i++) {
      const k = i * 3;
      p[k + 1] -= this.#speeds[i] * fall;
      p[k] += (Math.sin(t * 0.8 + i) * 0.3 + this.wind * WIND_DRIFT) * dt;
      if (p[k + 1] < BOX.bottom) {
        p[k + 1] = BOX.top;
        p[k] = randFloat(BOX.minX, BOX.maxX);
      }
      if (p[k] > BOX.wrapX) p[k] = -BOX.wrapX;
    }
    this.#geometry.attributes.position.needsUpdate = true;
  }
}
