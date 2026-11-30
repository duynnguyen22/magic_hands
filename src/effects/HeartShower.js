import * as THREE from 'three';
import { ITEMS } from '../config.js';
import { heartGeometry } from '../scene/shapes.js';
import { clamp, easeOutBack, pick, randFloat } from '../utils/math.js';

const COLORS = [0xff2d6f, 0xff4d8d, 0xff7ab0, 0xe0115f, 0xff99c8];
const BIG_COLOR = 0xff2d6f;
const SWARM = 26;      // little hearts flying out of the big one
const RISERS = 18;     // hearts rising from the snow across the screen
const POP_S = 0.5;
const FADE_FROM = 0.65; // fraction of life after which a heart fades out
const BEATS_PER_S = 1.3;

/**
 * 💖 One big beating heart plus a swarm of little ones.
 * Each heart is a short-lived mesh; all share one geometry.
 */
export class HeartShower {
  #stage;
  #scale;
  #geometry = heartGeometry();
  #hearts = [];

  /** @param {import('../scene/Stage.js').Stage} stage */
  constructor(stage, { scale = ITEMS.SCALE } = {}) {
    this.#stage = stage;
    this.#scale = scale;
  }

  /**
   * Starts a shower around a world position. Returns where the big heart is.
   * @param {THREE.Vector3} at
   */
  show(at) {
    const { w } = this.#stage.viewSize(0);
    const ground = this.#stage.groundY;
    const center = new THREE.Vector3(clamp(at.x, -w / 2 + 2, w / 2 - 2), clamp(at.y, ground + 2, 3), 1);

    this.#add(center, { big: true, color: BIG_COLOR, size: 2 * this.#scale, life: 2.8, vel: new THREE.Vector3(0, 0.3, 0) });

    for (let i = 0; i < SWARM; i++) {
      const dir = new THREE.Vector3().randomDirection();
      this.#add(center.clone().addScaledVector(dir, 0.4), {
        size: randFloat(0.25, 0.6) * this.#scale,
        life: randFloat(2.5, 3.8),
        vel: new THREE.Vector3(dir.x * 3, Math.abs(dir.y) * 2 + randFloat(1.5, 3), dir.z),
        spin: randFloat(-3, 3),
        delay: randFloat(0, 0.3),
      });
    }

    for (let i = 0; i < RISERS; i++) {
      this.#add(new THREE.Vector3(randFloat(-w / 2, w / 2), ground, randFloat(-3, 2)), {
        size: randFloat(0.3, 0.7) * this.#scale,
        life: randFloat(3, 4.5),
        vel: new THREE.Vector3(0, randFloat(1.5, 3), 0),
        spin: randFloat(-2, 2),
        delay: randFloat(0.2, 1.2),
      });
    }
    return center;
  }

  /** @param {number} dt s  @param {number} t s */
  update(dt, t) {
    for (let i = this.#hearts.length - 1; i >= 0; i--) {
      const h = this.#hearts[i];
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.age += dt;
      const progress = h.age / h.life;
      const pop = h.age < POP_S ? Math.max(0.001, easeOutBack(h.age / POP_S)) : 1;
      let s = h.size * pop;

      if (h.big) {
        s *= 1 + 0.12 * Math.pow(Math.max(0, Math.sin(h.age * Math.PI * 2 * BEATS_PER_S)), 6); // ba-dum
        h.mesh.rotation.y = Math.sin(t * 1.5) * 0.35;
      } else {
        h.vel.x *= 0.97;
        h.mesh.rotation.y += h.spin * dt;
        h.mesh.position.x += Math.sin(t * 3 + h.sway) * 0.6 * dt;
      }
      h.mesh.position.addScaledVector(h.vel, dt);
      h.mesh.scale.setScalar(s);
      h.mesh.material.opacity = progress > FADE_FROM ? Math.max(0, 1 - (progress - FADE_FROM) / (1 - FADE_FROM)) : 1;

      if (progress >= 1) this.#remove(i);
    }
  }

  #add(position, { big = false, color = pick(COLORS), size, life, vel, spin = 0, delay = 0 }) {
    const mesh = new THREE.Mesh(this.#geometry, new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.1, transparent: true,
    }));
    mesh.position.copy(position);
    mesh.scale.setScalar(0.001);
    this.#stage.scene.add(mesh);
    this.#hearts.push({ mesh, big, size, life, vel, spin, delay, age: 0, sway: Math.random() * 6 });
  }

  #remove(index) {
    const [{ mesh }] = this.#hearts.splice(index, 1);
    this.#stage.scene.remove(mesh);
    mesh.material.dispose(); // geometry is shared
  }
}
