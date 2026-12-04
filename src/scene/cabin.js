import * as THREE from 'three';
import { getGlowTexture } from './textures.js';

const LOG_COLOR = 0x5a3a24;
const LOG_LINE_COLOR = 0x462c1a;  // the darker seams between logs
const ROOF_COLOR = 0x3b2416;
const SNOW_COLOR = 0xf4f8ff;
const WINDOW_COLOR = 0xffc46b;
const FRAME_COLOR = 0x2e1c10;     // window crosses and the door
const CHIMNEY_COLOR = 0x6b5a52;
const GLOW_COLOR = 0xffb347;
const GLOW_OPACITY = 0.6;
const GLOW_SCALE = 2.2;

// Builder geometry (local units, base at y = 0).
const BODY_W = 1.6;
const BODY_H = 1;
const BODY_D = 1.2;
const ROOF_HALF_W = 0.95;  // eaves overhang the walls a little
const ROOF_H = 0.7;
const ROOF_D = 1.4;
const CHIMNEY_X = 0.45;
const CHIMNEY_TOP = BODY_H + 0.85;

const matte = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });

function place(geometry, material, x, y, z) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

/**
 * 🏠 A small snowy log cabin with warm, glowing windows and a chimney, for the far hills.
 * Base at y = 0, about 1.6 wide. Dispose its geometries and materials when removing it,
 * but not the glow sprite's texture (shared, from `getGlowTexture`).
 * @returns {{ group: THREE.Group, chimneyTop: THREE.Vector3 }} chimneyTop in the group's local space
 */
export function buildCabin() {
  const group = new THREE.Group();
  group.name = 'cabin';
  group.add(buildWalls(), buildRoof(), buildChimney(), buildFront(), buildGlow());
  return { group, chimneyTop: new THREE.Vector3(CHIMNEY_X, CHIMNEY_TOP, 0) };
}

function buildWalls() {
  const walls = new THREE.Group();
  walls.add(place(new THREE.BoxGeometry(BODY_W, BODY_H, BODY_D), matte(LOG_COLOR), 0, BODY_H / 2, 0));
  const seam = new THREE.BoxGeometry(BODY_W + 0.02, 0.03, BODY_D + 0.02);
  const seamMat = matte(LOG_LINE_COLOR);
  for (let y = 0.2; y < BODY_H; y += 0.2) walls.add(place(seam, seamMat, 0, y, 0));
  return walls;
}

function buildRoof() {
  const roof = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-ROOF_HALF_W, 0);
  shape.lineTo(ROOF_HALF_W, 0);
  shape.lineTo(0, ROOF_H);
  shape.closePath();
  const prism = new THREE.ExtrudeGeometry(shape, { depth: ROOF_D, bevelEnabled: false });
  prism.translate(0, 0, -ROOF_D / 2);
  roof.add(place(prism, matte(ROOF_COLOR), 0, BODY_H, 0));

  // A snow blanket lying on each slope.
  const slope = Math.atan2(ROOF_H, ROOF_HALF_W);
  const length = Math.hypot(ROOF_H, ROOF_HALF_W);
  const lift = 0.04;
  const snowGeo = new THREE.BoxGeometry(length + 0.04, 0.08, ROOF_D + 0.04);
  const snowMat = matte(SNOW_COLOR);
  for (const side of [-1, 1]) {
    const x = side * (ROOF_HALF_W / 2 + lift * Math.sin(slope));
    const y = BODY_H + ROOF_H / 2 + lift * Math.cos(slope);
    const snow = place(snowGeo, snowMat, x, y, 0);
    snow.rotation.z = -side * slope;
    roof.add(snow);
  }
  return roof;
}

function buildChimney() {
  const chimney = new THREE.Group();
  const height = 0.6;
  chimney.add(
    place(new THREE.BoxGeometry(0.22, height, 0.22), matte(CHIMNEY_COLOR), CHIMNEY_X, CHIMNEY_TOP - height / 2, 0),
    place(new THREE.BoxGeometry(0.26, 0.06, 0.26), matte(SNOW_COLOR), CHIMNEY_X, CHIMNEY_TOP, 0),
  );
  return chimney;
}

function buildFront() {
  const front = new THREE.Group();
  const z = BODY_D / 2 + 0.01;
  // Unlit and fog-free so the windows stay bright gold from across the valley.
  const light = new THREE.MeshBasicMaterial({ color: WINDOW_COLOR, fog: false });
  const frame = matte(FRAME_COLOR);
  const pane = new THREE.PlaneGeometry(0.32, 0.3);
  const bar = new THREE.BoxGeometry(0.32, 0.03, 0.02);
  const post = new THREE.BoxGeometry(0.03, 0.3, 0.02);
  for (const x of [-0.52, 0.52]) {
    front.add(place(pane, light, x, 0.58, z), place(bar, frame, x, 0.58, z + 0.01), place(post, frame, x, 0.58, z + 0.01));
  }
  front.add(place(new THREE.BoxGeometry(0.3, 0.6, 0.04), frame, 0, 0.3, z));
  return front;
}

function buildGlow() {
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowTexture(), color: GLOW_COLOR, opacity: GLOW_OPACITY, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  glow.position.set(0, 0.55, BODY_D / 2 + 0.3);
  glow.scale.set(GLOW_SCALE, GLOW_SCALE, 1);
  return glow;
}
