import * as THREE from 'three';
import { getGlowTexture } from '../scene/textures.js';
import { randFloat } from '../utils/math.js';

const PARTICLES = 60;
const LIFE_S = 1.2;
const FALL = 6;
const DRAG = 0.96;

/** Short sparkle explosions. */
export class ParticleBursts {
  #scene;
  #bursts = [];

  /** @param {import('three').Scene} scene */
  constructor(scene) {
    this.#scene = scene;
  }

  /**
   * @param {import('three').Vector3} position
   * @param {number | string} color  hex number or CSS colour string (Card Mode passes template palettes)
   */
  spawn(position, color) {
    const positions = new Float32Array(PARTICLES * 3);
    const velocities = [];
    for (let i = 0; i < PARTICLES; i++) {
      positions.set([position.x, position.y, position.z], i * 3);
      velocities.push(new THREE.Vector3().randomDirection().multiplyScalar(randFloat(2, 6)));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
      size: 0.3, map: getGlowTexture(), color, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.#scene.add(points);
    this.#bursts.push({ points, velocities, life: 0 });
  }

  /** @param {number} dt s */
  update(dt) {
    for (let i = this.#bursts.length - 1; i >= 0; i--) {
      const burst = this.#bursts[i];
      burst.life += dt;
      const p = burst.points.geometry.attributes.position.array;
      burst.velocities.forEach((v, k) => {
        v.y -= FALL * dt;
        v.multiplyScalar(DRAG);
        p[k * 3] += v.x * dt;
        p[k * 3 + 1] += v.y * dt;
        p[k * 3 + 2] += v.z * dt;
      });
      burst.points.geometry.attributes.position.needsUpdate = true;
      burst.points.material.opacity = Math.max(0, 1 - burst.life / LIFE_S);
      if (burst.life > LIFE_S) this.#remove(i);
    }
  }

  #remove(index) {
    const [{ points }] = this.#bursts.splice(index, 1);
    this.#scene.remove(points);
    points.geometry.dispose();
    points.material.dispose();
  }
}
