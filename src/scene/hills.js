import * as THREE from 'three';
import { BACKDROP } from '../config.js';
import { seededRng } from '../utils/seededRng.js';
import { hillProfile, heightAt } from './hillProfile.js';

/**
 * Hill layers, back to front. The back is darkest and tallest; fog thins it further, so the
 * rows read as distance. All stay far darker than the white ground so the yard items pop.
 */
const LAYERS = Object.freeze([
  Object.freeze({ z: -24, height: 7, color: 0x10233f }),
  Object.freeze({ z: -18, height: 5, color: 0x16304f }),
  Object.freeze({ z: -13, height: 3.5, color: 0x1d3d5e }),
]);
const PINE_COLOR = 0x173a52;
/** Waves summed into one ridge, and the points along it. */
const RIDGE_BUMPS = 3;
const RIDGE_SEGMENTS = 80;
/** Layer i's ridge comes from seededRng(RIDGE_SEED + i): the same hills every visit. */
const RIDGE_SEED = 10;
/** Hills rise from this far below the ground line, so no gap shows where they meet it. */
const BASE_DROP = 0.5;
/** Each hill's shape reaches this far below its base, well under the ground plane. */
const SKIRT_DEPTH = 6;
/** Pines stand within ±this x: the view at the pines' depth spans about ±19–22 at 16:10, ±26 on ultrawide. */
const PINE_SPAN = 26;
const PINE_SCALE_MIN = 1;
const PINE_SCALE_MAX = 2.4;
/** Pines stand up to this far in front of their hill (toward the camera), so none clip into it. */
const PINE_Z_JITTER = 0.5;
/** The pine cone's radius, height and sides at scale 1. */
const PINE_RADIUS = 0.9;
const PINE_HEIGHT = 3;
const PINE_SIDES = 6;
/** Pines sink this far into the ridge so their base never floats over a dip. */
const PINE_SINK = 0.2;
/** The front layers that carry pines. */
const PINE_LAYERS = 2;

/** @typedef {{ z: number, baseY: number, profile: Float32Array }} HillLayer */
/** @typedef {{ x: number, y: number, z: number, s: number }} PineTransform  y is the cone's centre */

/**
 * Rolling hill silhouettes behind the yard, BACKDROP.HILL_LAYERS rows deep.
 * @param {THREE.Object3D} parent  receives the meshes ('hill-0' at the back …)
 * @param {number} groundY  world y of the snowy ground
 * @returns {HillLayer[]}  back to front, so callers can stand things on a ridge with heightAt
 */
export function buildHills(parent, groundY) {
  if (BACKDROP.HILL_LAYERS > LAYERS.length) {
    throw new Error(`buildHills: only ${LAYERS.length} hill layers are defined`);
  }
  const baseY = groundY - BASE_DROP;
  const layers = [];
  for (let i = 0; i < BACKDROP.HILL_LAYERS; i++) {
    const { z, height, color } = LAYERS[i];
    const profile = hillProfile({
      width: BACKDROP.HILL_WIDTH, height, bumps: RIDGE_BUMPS, segments: RIDGE_SEGMENTS,
      rng: seededRng(RIDGE_SEED + i),
    });
    const mesh = new THREE.Mesh(
      new THREE.ShapeGeometry(ridgeShape(profile, baseY)),
      new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }),
    );
    mesh.name = `hill-${i}`;
    mesh.position.z = z;
    parent.add(mesh);
    layers.push({ z, baseY, profile });
  }
  return layers;
}

/** The ridge on top, closed down to a flat bottom well below the ground. */
function ridgeShape(profile, baseY) {
  const bottom = baseY - SKIRT_DEPTH;
  const shape = new THREE.Shape();
  shape.moveTo(profile[0], bottom);
  for (let i = 0; i < profile.length; i += 2) shape.lineTo(profile[i], baseY + profile[i + 1]);
  shape.lineTo(profile[profile.length - 2], bottom);
  shape.closePath();
  return shape;
}

/**
 * BACKDROP.PINES pines, one instanced mesh ('pines'), standing on the ridges of the front layers.
 * @param {THREE.Object3D} parent
 * @param {HillLayer[]} layers  from {@link buildHills}
 * @param {() => number} rng  0 ≤ value < 1 (seed it for a repeatable forest)
 * @returns {PineTransform[]}  where each pine stands, e.g. to hang fairy lights on some
 */
export function buildPines(parent, layers, rng) {
  const hosts = layers.slice(-PINE_LAYERS);
  const pines = new THREE.InstancedMesh(
    new THREE.ConeGeometry(PINE_RADIUS, PINE_HEIGHT, PINE_SIDES),
    new THREE.MeshStandardMaterial({ color: PINE_COLOR, flatShading: true }),
    BACKDROP.PINES,
  );
  pines.name = 'pines';
  const dummy = new THREE.Object3D();
  const transforms = [];
  for (let i = 0; i < BACKDROP.PINES; i++) {
    const pine = placePine(hosts[i % hosts.length], rng);
    dummy.position.set(pine.x, pine.y, pine.z);
    dummy.scale.setScalar(pine.s);
    dummy.updateMatrix();
    pines.setMatrixAt(i, dummy.matrix);
    transforms.push(pine);
  }
  pines.instanceMatrix.needsUpdate = true;
  parent.add(pines);
  return transforms;
}

/** One pine on a layer's ridge: random x and size, base sunk a little into the ridge. */
function placePine(layer, rng) {
  const x = (rng() * 2 - 1) * PINE_SPAN;
  const s = PINE_SCALE_MIN + rng() * (PINE_SCALE_MAX - PINE_SCALE_MIN);
  const y = layer.baseY + heightAt(layer.profile, x) + (PINE_HEIGHT / 2) * s - PINE_SINK;
  return { x, y, z: layer.z + rng() * PINE_Z_JITTER, s };
}
