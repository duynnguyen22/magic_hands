import * as THREE from 'three';
import { getGlowTexture } from '../scene/textures.js';

const FOLLOW = 0.5; // 0..1, how quickly a cursor catches up with the hand

/**
 * Glowing dots that follow the hands on screen and swell while a gesture is
 * being held (progress 0 → 1).
 */
export class HandCursors {
  /** @type {THREE.Sprite[]} */
  #sprites;

  /** @param {THREE.Scene} scene  @param {number[]} colors  One colour per hand. */
  constructor(scene, colors) {
    this.#sprites = colors.map((color) => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: getGlowTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      sprite.visible = false;
      sprite.userData.progress = 0;
      scene.add(sprite);
      return sprite;
    });
  }

  /**
   * Shows one cursor per entry; hides the rest.
   * @param {{ position: THREE.Vector3, progress: number }[]} states
   */
  set(states) {
    this.#sprites.forEach((sprite, i) => {
      const state = states[i];
      if (!state) {
        sprite.visible = false;
        return;
      }
      if (!sprite.visible) sprite.position.copy(state.position);
      sprite.visible = true;
      sprite.position.lerp(state.position, FOLLOW);
      sprite.userData.progress = state.progress;
    });
  }

  /** @param {number} t s */
  update(t) {
    for (const sprite of this.#sprites) {
      if (sprite.visible) sprite.scale.setScalar(0.9 + sprite.userData.progress * 1.1 + Math.sin(t * 10) * 0.08);
    }
  }
}
