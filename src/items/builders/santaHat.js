import * as THREE from 'three';
import { material, mesh } from '../parts.js';

const CONE_H = 1.5;

/** 🎅 Floppy Santa hat that sways. */
export function buildSantaHat() {
  const group = new THREE.Group();
  const fur = material(0xffffff, { roughness: 1, flatShading: false });
  const velvet = material(0xd62828, { flatShading: false, roughness: 0.7 });

  const brim = mesh(new THREE.TorusGeometry(0.55, 0.17, 12, 28), fur, 0, 0.17, 0);
  brim.rotation.x = Math.PI / 2;

  const floppy = new THREE.Group();
  floppy.position.y = 0.2;
  floppy.add(
    new THREE.Mesh(floppyConeGeometry(), velvet),
    mesh(new THREE.SphereGeometry(0.2, 16, 12), fur, 0.75, 1.15, 0), // pompom at the bent tip
  );
  group.add(brim, floppy);

  group.userData.tick = (t) => { floppy.rotation.z = Math.sin(t * 4) * 0.12; };
  return group;
}

/** Cone whose top bends over toward +x. */
function floppyConeGeometry() {
  const geometry = new THREE.ConeGeometry(0.58, CONE_H, 24, 8);
  geometry.translate(0, CONE_H / 2, 0);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const k = pos.getY(i) / CONE_H;
    pos.setX(i, pos.getX(i) + k * k * 0.75);
    pos.setY(i, pos.getY(i) - k * k * 0.35);
  }
  geometry.computeVertexNormals();
  return geometry;
}
