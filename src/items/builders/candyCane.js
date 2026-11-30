import * as THREE from 'three';
import { material, mesh } from '../parts.js';
import { getStripeTexture } from '../../scene/textures.js';

const TUBE_R = 0.13;
const SHAFT = 2.2;
const HOOK_R = 0.45;

/** 🍬 Striped candy cane. Its pogo bouncing comes from the 'pogo' motion, not from here. */
export function buildCandyCane() {
  const points = [];
  for (let i = 0; i <= 10; i++) points.push(new THREE.Vector3(0, (i / 10) * SHAFT, 0));
  for (let i = 1; i <= 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI;
    points.push(new THREE.Vector3(HOOK_R + Math.cos(a) * HOOK_R, SHAFT + Math.sin(a) * HOOK_R, 0));
  }
  const tip = new THREE.Vector3(HOOK_R * 2, SHAFT - 0.25, 0);
  points.push(tip);

  const cane = new THREE.Group();
  cane.position.set(-HOOK_R, TUBE_R, 0); // centre the hook, rest on the ground
  const candy = new THREE.MeshStandardMaterial({ map: getStripeTexture(), roughness: 0.25, metalness: 0.05 });
  cane.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 120, TUBE_R, 16, false), candy));

  const cap = new THREE.SphereGeometry(TUBE_R, 16, 12);
  cane.add(mesh(cap, material(0xffffff, { flatShading: false })));
  cane.add(mesh(cap, material(0xe11d2a, { flatShading: false }), tip.x, tip.y, 0));

  const group = new THREE.Group();
  group.add(cane);
  return group;
}
