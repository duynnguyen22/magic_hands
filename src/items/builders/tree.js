import * as THREE from 'three';
import { material, mesh } from '../parts.js';
import { starGeometry } from '../../scene/shapes.js';
import { pick } from '../../utils/math.js';

const GREENS = [0x1e6b35, 0x237a3c, 0x2a8a45, 0x33a050];
const ORNAMENT_COLORS = [0xff3b3b, 0xffd23f, 0x3bb8ff, 0xff7ae0, 0xffffff, 0xff9f1c];
const LAYER_HEIGHT = 1.05;

/** 🎄 Christmas tree with twinkling ornaments and a spinning star. */
export function buildTree() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.5, 8), material(0x6b3e1f), 0, 0.25, 0));

  const lights = [];
  GREENS.forEach((green, layer) => {
    const radius = 1.15 - layer * 0.24;
    const y = 0.85 + layer * 0.55;
    group.add(mesh(new THREE.ConeGeometry(radius, LAYER_HEIGHT, 9), material(green), 0, y, 0));
    lights.push(...addOrnaments(group, layer, radius, y));
  });

  const topper = mesh(
    starGeometry(0.32, 0.14, 0.1),
    material(0xffd23f, { emissive: 0xffc400, emissiveIntensity: 1, metalness: 0.5, roughness: 0.3 }),
    0, 3.22, 0,
  );
  group.add(topper);

  group.userData.tick = (t) => {
    lights.forEach((m, i) => { m.emissiveIntensity = 0.2 + 0.9 * (0.5 + 0.5 * Math.sin(t * 5 + i * 1.7)); });
    topper.rotation.y = t * 1.5;
  };
  return group;
}

/** Ornaments around the lower rim of one cone layer. Returns their materials for twinkling. */
function addOrnaments(group, layer, radius, y) {
  const count = 7 - layer;
  const materials = [];
  for (let k = 0; k < count; k++) {
    const angle = (k / count) * Math.PI * 2 + layer * 0.7 + Math.random() * 0.4;
    const localY = -0.38 + Math.random() * 0.15;
    const r = (radius * (LAYER_HEIGHT / 2 - localY)) / LAYER_HEIGHT + 0.02;
    const color = pick(ORNAMENT_COLORS);
    const mat = material(color, { emissive: color, emissiveIntensity: 0.5, flatShading: false, roughness: 0.25, metalness: 0.3 });
    group.add(mesh(new THREE.SphereGeometry(0.085, 12, 8), mat, Math.cos(angle) * r, y + localY, Math.sin(angle) * r));
    materials.push(mat);
  }
  return materials;
}
