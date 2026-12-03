import * as THREE from 'three';
import { BACKDROP } from '../config.js';
import { getGlowTexture } from '../scene/textures.js';
import { puffState } from './smokePuff.js';

const SMOKE_COLOR = 0xb8c2d6;

/** A slow plume of soft grey puffs rising from a chimney, recycled from a fixed pool. */
export class ChimneySmoke {
  #parent;
  #origin = new THREE.Vector3();
  #lifeS;
  #rise;
  /** @type {{ sprite: THREE.Sprite, age: number }[]} */
  #puffs = [];
  #state = { dx: 0, dy: 0, scale: 0, opacity: 0 };

  /**
   * @param {THREE.Object3D} parent  the puffs are added here
   * @param {{ origin: THREE.Vector3, config?: typeof BACKDROP }} options
   *   origin: chimney top in `parent`'s space (copied)
   */
  constructor(parent, { origin, config = BACKDROP }) {
    this.#parent = parent;
    this.#origin.copy(origin);
    this.#lifeS = config.SMOKE_LIFE_S;
    this.#rise = config.SMOKE_RISE;
    const count = config.SMOKE_PUFFS;
    for (let i = 0; i < count; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: getGlowTexture(), color: SMOKE_COLOR, transparent: true, depthWrite: false,
      }));
      parent.add(sprite);
      // Evenly staggered ages make a full plume from the very first frame.
      this.#puffs.push({ sprite, age: (i * this.#lifeS) / count });
    }
    this.update(0);
  }

  /** @param {number} dt s */
  update(dt) {
    for (const puff of this.#puffs) {
      puff.age += dt;
      if (puff.age >= this.#lifeS) puff.age %= this.#lifeS; // respawn at the chimney
      this.#place(puff);
    }
  }

  /** Moves the plume (e.g. once the cabin has been placed). @param {THREE.Vector3} v copied */
  setOrigin(v) {
    this.#origin.copy(v);
    for (const puff of this.#puffs) this.#place(puff);
  }

  /** Removes the puffs and frees their materials (the glow texture is shared and kept). */
  dispose() {
    for (const { sprite } of this.#puffs) {
      this.#parent.remove(sprite);
      sprite.material.dispose();
    }
    this.#puffs.length = 0;
  }

  #place({ sprite, age }) {
    const s = puffState(age, this.#lifeS, this.#rise, this.#state);
    sprite.position.set(this.#origin.x + s.dx, this.#origin.y + s.dy, this.#origin.z);
    sprite.scale.set(s.scale, s.scale, 1);
    sprite.material.opacity = s.opacity;
  }
}
