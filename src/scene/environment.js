import * as THREE from 'three';
import { BACKDROP } from '../config.js';
import { getGlowTexture } from './textures.js';
import { randFloat } from '../utils/math.js';
import { seededRng } from '../utils/seededRng.js';
import { buildHills, buildPines } from './hills.js';
import { heightAt } from './hillProfile.js';
import { buildCabin } from './cabin.js';
import { createTwinklePoints } from './twinklePoints.js';
import { fairyLightPositions, nearestPines } from './fairyLights.js';

const PINE_SEED = 3;          // the same forest every visit
const STAR_SEED = 1;          // twinkle phases
const LIGHT_SEED = 2;
const STAR_SIZE = 0.18;
const LIGHT_SIZE = 1.2;       // much bigger than stars: at this distance smaller bulbs vanish (checked in the browser)
const CABIN_LAYER = 2;        // the front hill row: a row behind it can dip out of sight behind this one
const CABIN_SCREEN_X = 0.84;  // as seen (0..1): right of the tree (0.62), above the legend; nothing of the yard covers it
const CABIN_SCALE = 1;
const CABIN_FORWARD = 0.6;    // in front of its hill's pines, so none cut through it
/** Fairy-light colours: warm white, red, gold, teal. */
const LIGHT_COLORS = Object.freeze([0xfff1c1, 0xff5a5a, 0xffc83d, 0x5affd2].map((c) => new THREE.Color(c)));

/**
 * Static backdrop: snowy ground, layered hills with pines, a warm cabin, fairy lights, stars
 * and the moon. Everything sits in one Group so the caller can hide the whole backdrop
 * (Card Mode shows the camera instead). What moves is driven by effects/AmbientSky through
 * the returned hooks.
 * @param {import('./Stage.js').Stage} stage
 * @returns {{ backdrop: THREE.Group, twinkleTime: { value: number }, chimneyTop: THREE.Vector3 }}
 *   the backdrop (already added to the scene), the clock shared by stars and fairy lights,
 *   and the chimney top in backdrop space (where the smoke rises)
 */
export function buildEnvironment(stage) {
  const backdrop = new THREE.Group();
  backdrop.name = 'backdrop';
  const twinkleTime = { value: 0 };
  addGround(backdrop, stage.groundY);
  const layers = buildHills(backdrop, stage.groundY);
  const pines = buildPines(backdrop, layers, seededRng(PINE_SEED));
  const cabin = addCabin(backdrop, layers[CABIN_LAYER], stage);
  // Only the cabin's own hill row: a nearer row's pine at the same x shows up elsewhere on screen.
  const neighbours = pines.filter((p) => Math.abs(p.z - layers[CABIN_LAYER].z) <= CABIN_FORWARD);
  addFairyLights(backdrop, nearestPines(neighbours, cabin.x, BACKDROP.LIT_PINES), twinkleTime);
  addSky(backdrop, twinkleTime);
  stage.scene.add(backdrop);
  return { backdrop, twinkleTime, chimneyTop: cabin.chimneyTop };
}

function addGround(parent, groundY) {
  const geometry = new THREE.PlaneGeometry(80, 30, 160, 60);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, Math.sin(x * 0.6) * 0.12 + Math.cos(y * 0.9 + x * 0.3) * 0.1); // gentle bumps
  }
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0xeef4ff, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, groundY - 0.08, -6);
  parent.add(ground);
}

/** The cabin stands on its hill's ridge; returns its x and the chimney top in backdrop space. */
function addCabin(parent, layer, stage) {
  const { group, chimneyTop } = buildCabin();
  const z = layer.z + CABIN_FORWARD;
  // Placed for the view at load time, like the rest of the backdrop.
  const x = (CABIN_SCREEN_X - 0.5) * stage.viewSize(z).w;
  group.position.set(x, layer.baseY + heightAt(layer.profile, x), z);
  group.scale.setScalar(CABIN_SCALE);
  group.updateMatrix();
  parent.add(group);
  return { x, chimneyTop: chimneyTop.clone().applyMatrix4(group.matrix) };
}

function addFairyLights(parent, pines, time) {
  const positions = fairyLightPositions(pines, BACKDROP.FAIRY_LIGHTS);
  const colors = new Float32Array(positions.length);
  for (let i = 0; i < BACKDROP.FAIRY_LIGHTS; i++) {
    const c = LIGHT_COLORS[i % LIGHT_COLORS.length];
    colors.set([c.r, c.g, c.b], i * 3);
  }
  parent.add(createTwinklePoints({ positions, colors, size: LIGHT_SIZE, time, seed: LIGHT_SEED }));
}

function addSky(parent, time) {
  const positions = new Float32Array(BACKDROP.STARS * 3);
  for (let i = 0; i < BACKDROP.STARS; i++) {
    positions.set([randFloat(-45, 45), randFloat(1, 24), randFloat(-30, -26)], i * 3);
  }
  const colors = new Float32Array(positions.length).fill(1);
  parent.add(createTwinklePoints({ positions, colors, size: STAR_SIZE, time, seed: STAR_SEED }));
  addMoon(parent);
}

function addMoon(parent) {
  const glow = getGlowTexture();
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }),
  );
  moon.position.set(12, 11, -28);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glow, color: 0xfff2b0, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  halo.scale.setScalar(9);
  halo.position.copy(moon.position);
  parent.add(moon, halo);
}
