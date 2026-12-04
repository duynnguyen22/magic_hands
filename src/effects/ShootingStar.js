import * as THREE from 'three';
import { BACKDROP } from '../config.js';
import { getGlowTexture } from '../scene/textures.js';
import { nextShootingDelayS, shootingStarAt } from './shootingStarPath.js';

// Where a streak may start: the upper-left of the sky band at the stars' depth (world units)
const START_X = Object.freeze({ min: -22, max: 4 });
const START_Y = Object.freeze({ min: 13, max: 18 });
const START_Z = -26;
// How far one flight travels (down and to the right), with a little jitter per streak
const TRAVEL_X = Object.freeze({ min: 8.5, max: 11.5 });
const TRAVEL_Y = Object.freeze({ min: -6, max: -4 });
const HEAD_SIZE = 0.7;      // world units across the glowing head
const TAIL_LENGTH = 2.5;    // world units of fading trail behind the head
const TAIL_WIDTH = 0.12;
const TAIL_OPACITY = 0.8;   // the trail is a touch dimmer than the head
const TAIL_TEXTURE_W = 128; // px of the trail's gradient canvas
const TAIL_TEXTURE_H = 16;

/** A rare shooting star: waits a random while, streaks across the upper sky, waits again. */
export class ShootingStar {
  #parent;
  #rng;
  #config;
  #group = new THREE.Group();
  #head;
  #tail;
  #isFlying = false;
  #timerS = 0;
  #start = { x: 0, y: 0, z: 0 };
  #end = { x: 0, y: 0, z: 0 };
  #out = { x: 0, y: 0, z: 0, alpha: 0 };

  /**
   * @param {import('three').Object3D} parent  the streak is added here
   * @param {{ rng?: () => number, config?: typeof BACKDROP }} [options]
   */
  constructor(parent, { rng = Math.random, config = BACKDROP } = {}) {
    this.#parent = parent;
    this.#rng = rng;
    this.#config = config;
    this.#head = createHead();
    this.#tail = createTail();
    this.#group.add(this.#tail, this.#head);
    parent.add(this.#group);
    this.reset();
  }

  /** @param {number} dt s */
  update(dt) {
    this.#timerS += this.#isFlying ? dt : -dt;
    if (!this.#isFlying) {
      if (this.#timerS <= 0) this.#launch();
      return;
    }
    const progress = this.#timerS / this.#config.SHOOTING_S;
    const p = shootingStarAt(progress, this.#start, this.#end, this.#out);
    this.#group.position.set(p.x, p.y, p.z);
    this.#head.material.opacity = p.alpha;
    this.#tail.material.opacity = p.alpha * TAIL_OPACITY;
    if (progress >= 1) this.reset();
  }

  /** Hides the streak and waits a fresh random delay (so it is never left frozen mid-sky). */
  reset() {
    this.#isFlying = false;
    this.#group.visible = false;
    this.#timerS = nextShootingDelayS(this.#rng, this.#config.SHOOTING_MIN_S, this.#config.SHOOTING_MAX_S);
  }

  /** Removes the streak and frees what it created (the shared glow texture stays). */
  dispose() {
    this.#parent.remove(this.#group);
    this.#head.material.dispose();
    this.#tail.geometry.dispose();
    this.#tail.material.map.dispose();
    this.#tail.material.dispose();
  }

  #launch() {
    this.#start.x = this.#rand(START_X.min, START_X.max);
    this.#start.y = this.#rand(START_Y.min, START_Y.max);
    this.#start.z = START_Z;
    this.#end.x = this.#start.x + this.#rand(TRAVEL_X.min, TRAVEL_X.max);
    this.#end.y = this.#start.y + this.#rand(TRAVEL_Y.min, TRAVEL_Y.max);
    this.#end.z = START_Z;
    // The trail points back along the flight, which is straight, so aim it once per launch
    this.#tail.rotation.z = Math.atan2(this.#end.y - this.#start.y, this.#end.x - this.#start.x);
    this.#head.material.opacity = 0;
    this.#tail.material.opacity = 0;
    this.#group.position.set(this.#start.x, this.#start.y, this.#start.z);
    this.#group.visible = true;
    this.#isFlying = true;
    this.#timerS = 0;
  }

  #rand(min, max) {
    return min + this.#rng() * (max - min);
  }
}

function createHead() {
  const head = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowTexture(), color: 0xffffff, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  head.scale.setScalar(HEAD_SIZE);
  return head;
}

/** A thin quad whose right end sits on the head and whose left end fades to nothing. */
function createTail() {
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.translate(-0.5, 0, 0);
  geometry.scale(TAIL_LENGTH, TAIL_WIDTH, 1);
  const material = new THREE.MeshBasicMaterial({
    map: createTailTexture(), color: 0xffffff, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geometry, material);
}

function createTailTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = TAIL_TEXTURE_W;
  canvas.height = TAIL_TEXTURE_H;
  const ctx = canvas.getContext('2d');
  const along = ctx.createLinearGradient(0, 0, TAIL_TEXTURE_W, 0);
  along.addColorStop(0, 'rgba(255,255,255,0)');
  along.addColorStop(0.7, 'rgba(220,235,255,0.5)');
  along.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.fillStyle = along;
  ctx.fillRect(0, 0, TAIL_TEXTURE_W, TAIL_TEXTURE_H);
  // Soften the long edges so the trail reads as a glow, not a ribbon
  const across = ctx.createLinearGradient(0, 0, 0, TAIL_TEXTURE_H);
  across.addColorStop(0, 'rgba(0,0,0,0)');
  across.addColorStop(0.5, 'rgba(0,0,0,1)');
  across.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, TAIL_TEXTURE_W, TAIL_TEXTURE_H);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
