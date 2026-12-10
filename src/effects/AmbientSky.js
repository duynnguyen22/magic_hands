import * as THREE from 'three';
import { BACKDROP, FLOW } from '../config.js';
import { createAurora } from '../scene/aurora.js';
import { ChimneySmoke } from './ChimneySmoke.js';
import { ShootingStar } from './ShootingStar.js';

/** Below this flow level the aurora counts as off in Gesture Rush (no draw call for an invisible quad). */
const FLOW_VISIBLE_MIN = 0.01;

/**
 * Everything in the backdrop that moves: the aurora, chimney smoke, shooting stars and
 * the twinkle clock shared by stars and fairy lights. Runs fully only while active (free play);
 * inactive, the moving layer hides and the twinkle freezes, so Gesture Rush gets a calm sky, except
 * that a streak's flow level (setFlow) brings the aurora back, brighter and faster per multiplier tier.
 */
export class AmbientSky {
  #layer = new THREE.Group();   // smoke and shooting stars: free play only
  #auroraLayer = new THREE.Group();
  #aurora;
  #twinkleTime;
  #auroraTime = { value: 0 };
  #smoke;
  #star;
  #flowConfig;
  #isActive = true;
  #flowTarget = 0;  // 0..1, what the streak asks for
  #flow = 0;        // 0..1, eased toward the target
  #flowClockS = 0;  // the aurora/twinkle clock in Gesture Rush, sped up by the flow

  /**
   * @param {THREE.Object3D} parent  the backdrop group (Card Mode hides it as a whole)
   * @param {object} deps
   * @param {{ value: number }} deps.twinkleTime  uniform shared by every twinkling Points
   * @param {THREE.Vector3} deps.chimneyTop  world point the smoke rises from
   * @param {() => number} [deps.rng]
   * @param {typeof BACKDROP} [deps.config]
   * @param {typeof FLOW} [deps.flowConfig]
   */
  constructor(parent, { twinkleTime, chimneyTop, rng = Math.random, config = BACKDROP, flowConfig = FLOW }) {
    this.#twinkleTime = twinkleTime;
    this.#flowConfig = flowConfig;
    this.#layer.name = 'ambient';
    this.#aurora = createAurora({ time: this.#auroraTime });
    this.#auroraLayer.add(this.#aurora);
    this.#smoke = new ChimneySmoke(this.#layer, { origin: chimneyTop, config });
    this.#star = new ShootingStar(this.#layer, { rng, config });
    parent.add(this.#auroraLayer, this.#layer);
  }

  /** @param {boolean} isActive  true only in free play (see app/ambientMode) */
  setActive(isActive) {
    if (isActive === this.#isActive) return;
    this.#isActive = isActive;
    this.#layer.visible = isActive;
    this.#auroraLayer.visible = isActive;
    // A streak caught mid-flight must not reappear frozen when free play resumes.
    if (!isActive) this.#star.reset();
  }

  /** How far into the flow state a Rush streak is: 0 (x1, calm) … 1 (the top multiplier). @param {number} level */
  setFlow(level) {
    this.#flowTarget = level;
  }

  /** A long streak just broke: the aurora cuts out at once instead of fading. */
  breakFlow() {
    this.#flow = 0;
    this.#flowTarget = 0;
  }

  /**
   * @param {number} dt  seconds
   * @param {number} t   shader clock in seconds, already wrapped (main.js: wrapTime) so it stays precise
   */
  update(dt, t) {
    if (!this.#isActive) {
      this.#updateFlow(dt);
      return;
    }
    this.#setAuroraOpacity(BACKDROP.AURORA_OPACITY);
    this.#twinkleTime.value = t;
    this.#auroraTime.value = t;
    this.#smoke.update(dt);
    this.#star.update(dt);
  }

  /** Gesture Rush: only the aurora, as bright and as quick as the streak's flow. */
  #updateFlow(dt) {
    const { EASE, AURORA_OPACITY, AURORA_SPEED_UP } = this.#flowConfig;
    this.#flow += (this.#flowTarget - this.#flow) * Math.min(1, dt * EASE);
    const isVisible = this.#flow > FLOW_VISIBLE_MIN;
    this.#auroraLayer.visible = isVisible;
    if (!isVisible) return;
    this.#flowClockS = (this.#flowClockS + dt * (1 + (AURORA_SPEED_UP - 1) * this.#flow)) % BACKDROP.TIME_WRAP_S;
    this.#setAuroraOpacity(AURORA_OPACITY * this.#flow);
    this.#auroraTime.value = this.#flowClockS;
    this.#twinkleTime.value = this.#flowClockS;
  }

  #setAuroraOpacity(opacity) {
    this.#aurora.material.uniforms.uOpacity.value = opacity;
  }
}
