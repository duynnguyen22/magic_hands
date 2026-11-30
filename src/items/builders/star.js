import * as THREE from 'three';
import { material, mesh } from '../parts.js';
import { starGeometry } from '../../scene/shapes.js';
import { getGlowTexture } from '../../scene/textures.js';

/** ⭐ Glowing gold star that spins. Floating comes from the 'float' motion. */
export function buildStar() {
  const group = new THREE.Group();
  const star = mesh(
    starGeometry(0.8, 0.35, 0.25),
    material(0xffd23f, { emissive: 0xffb700, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.3 }),
  );
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowTexture(), color: 0xffe066, transparent: true, opacity: 0.7,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.setScalar(3.2);
  group.add(star, halo);

  group.userData.tick = (t) => {
    star.rotation.y = t * 2.5;
    halo.material.opacity = 0.45 + Math.sin(t * 6) * 0.25;
  };
  return group;
}
