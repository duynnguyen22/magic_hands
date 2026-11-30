import * as THREE from 'three';

/** Building blocks shared by the item builders. */

/** Cartoony standard material: flat shaded by default, override anything via `extra`. */
export const material = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, flatShading: true, ...extra });

/** Mesh positioned at (x, y, z). */
export function mesh(geometry, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  return m;
}

/** z of the front surface of a sphere of radius r at (x, y): handy for sticking eyes/buttons on. */
export const surfaceZ = (r, x, y) => Math.sqrt(Math.max(0, r * r - x * x - y * y));
