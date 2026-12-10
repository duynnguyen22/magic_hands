import * as THREE from 'three';
import { getGlowTexture } from '../scene/textures.js';

const FOLLOW = 0.5; // 0..1, how quickly a cursor catches up with the hand
const RING_SIZE = 1.6; // world units across the hold-charge ring
const RING_SHOW_FROM = 0.02; // a hold this far along shows the ring (0 = no pose held)
const RING_RENDER_ORDER = 10; // drawn after the scene: the ring is UI, never hidden behind an item

const RING_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/*
 * A thin circle with a faint track; the arc from 12 o'clock clockwise to `uProgress` is lit in the cursor's colour,
 * and the whole ring flashes white as the hold completes, so lock-in timing is unmistakable.
 */
const RING_FRAGMENT = /* glsl */ `
  uniform float uProgress;
  uniform vec3 uColor;
  varying vec2 vUv;
  const float TAU = 6.2831853;
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    float band = smoothstep(0.76, 0.8, r) * (1.0 - smoothstep(0.93, 0.97, r));
    float angle = atan(p.x, p.y);
    float turn = (angle < 0.0 ? angle + TAU : angle) / TAU;
    float lit = step(turn, uProgress);
    float done = step(0.999, uProgress);
    vec3 colour = mix(uColor, vec3(1.0), done * 0.7);
    gl_FragColor = vec4(colour, band * mix(0.2, 1.0, lit));
  }
`;

/**
 * Glowing dots that follow the hands on screen and swell while a gesture is being held (progress 0 → 1),
 * each with a charge ring that fills clockwise as the hold nears lock-in.
 */
export class HandCursors {
  /** @type {THREE.Sprite[]} */
  #sprites;
  /** @type {THREE.Mesh[]} */
  #rings;

  /** @param {THREE.Scene} scene  @param {number[]} colors  One colour per hand. */
  constructor(scene, colors) {
    const ringGeometry = new THREE.PlaneGeometry(RING_SIZE, RING_SIZE); // shared by every ring; lives as long as the page
    this.#sprites = colors.map((color) => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: getGlowTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      sprite.visible = false;
      sprite.userData.progress = 0;
      scene.add(sprite);
      return sprite;
    });
    this.#rings = colors.map((color) => {
      const ring = new THREE.Mesh(ringGeometry, new THREE.ShaderMaterial({
        uniforms: { uProgress: { value: 0 }, uColor: { value: new THREE.Color(color) } },
        vertexShader: RING_VERTEX, fragmentShader: RING_FRAGMENT,
        transparent: true, depthTest: false, depthWrite: false,
      }));
      ring.visible = false;
      ring.renderOrder = RING_RENDER_ORDER;
      scene.add(ring);
      return ring;
    });
  }

  /**
   * Shows one cursor per entry; hides the rest.
   * @param {({ position: THREE.Vector3, progress: number } | undefined)[]} states
   */
  set(states) {
    this.#sprites.forEach((sprite, i) => {
      const state = states[i];
      const ring = this.#rings[i];
      if (!state) {
        sprite.visible = false;
        ring.visible = false;
        return;
      }
      if (!sprite.visible) sprite.position.copy(state.position);
      sprite.visible = true;
      sprite.position.lerp(state.position, FOLLOW);
      sprite.userData.progress = state.progress;
      ring.visible = state.progress > RING_SHOW_FROM;
      ring.position.copy(sprite.position);
      ring.material.uniforms.uProgress.value = state.progress;
    });
  }

  /** @param {number} t s */
  update(t) {
    for (const sprite of this.#sprites) {
      if (sprite.visible) sprite.scale.setScalar(0.9 + sprite.userData.progress * 1.1 + Math.sin(t * 10) * 0.08);
    }
  }
}
