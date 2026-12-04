import * as THREE from 'three';
import { BACKDROP } from '../config.js';
import { createAurora } from '../scene/aurora.js';
import { ChimneySmoke } from './ChimneySmoke.js';
import { ShootingStar } from './ShootingStar.js';

/**
 * Everything in the backdrop that moves: the aurora, chimney smoke, shooting stars and
 * the twinkle clock shared by stars and fairy lights. Runs only while active (free play);
 * inactive, the moving layer hides and the twinkle freezes, so Gesture Rush gets a calm sky.
 */
export class AmbientSky {
  #layer = new THREE.Group();
  #twinkleTime;
  #auroraTime = { value: 0 };
  #smoke;
  #star;
  #isActive = true;

  /**
   * @param {THREE.Object3D} parent  the backdrop group (Card Mode hides it as a whole)
   * @param {object} deps
   * @param {{ value: number }} deps.twinkleTime  uniform shared by every twinkling Points
   * @param {THREE.Vector3} deps.chimneyTop  world point the smoke rises from
   * @param {() => number} [deps.rng]
   * @param {typeof BACKDROP} [deps.config]
   */
  constructor(parent, { twinkleTime, chimneyTop, rng = Math.random, config = BACKDROP }) {
    this.#twinkleTime = twinkleTime;
    this.#layer.name = 'ambient';
    this.#layer.add(createAurora({ time: this.#auroraTime }));
    this.#smoke = new ChimneySmoke(this.#layer, { origin: chimneyTop, config });
    this.#star = new ShootingStar(this.#layer, { rng, config });
    parent.add(this.#layer);
  }

  /** @param {boolean} isActive  true only in free play (see app/ambientMode) */
  setActive(isActive) {
    if (isActive === this.#isActive) return;
    this.#isActive = isActive;
    this.#layer.visible = isActive;
    // A streak caught mid-flight must not reappear frozen when free play resumes.
    if (!isActive) this.#star.reset();
  }

  /**
   * @param {number} dt  seconds
   * @param {number} t   shader clock in seconds, already wrapped (main.js: wrapTime) so it stays precise
   */
  update(dt, t) {
    if (!this.#isActive) return;
    this.#twinkleTime.value = t;
    this.#auroraTime.value = t;
    this.#smoke.update(dt);
    this.#star.update(dt);
  }
}
