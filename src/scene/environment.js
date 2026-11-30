import * as THREE from 'three';
import { getGlowTexture } from './textures.js';
import { randFloat } from '../utils/math.js';

/**
 * Static backdrop: snowy ground, forest silhouettes, stars and the moon.
 * Built once; nothing here animates.
 * @param {import('./Stage.js').Stage} stage
 */
export function buildEnvironment(stage) {
  addGround(stage.scene, stage.groundY);
  addForest(stage.scene, stage.groundY);
  addSky(stage.scene);
}

function addGround(scene, groundY) {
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
  scene.add(ground);
}

function addForest(scene, groundY) {
  const material = new THREE.MeshStandardMaterial({ color: 0x173a52, flatShading: true });
  const trees = 46;
  for (let i = 0; i < trees; i++) {
    const s = randFloat(1, 2.8);
    const tree = new THREE.Mesh(new THREE.ConeGeometry(0.9 * s, 3 * s, 6), material);
    tree.position.set(-32 + i * 1.4 + Math.random(), groundY + 1.5 * s - 0.2, randFloat(-15, -10));
    scene.add(tree);
  }
}

function addSky(scene) {
  const glow = getGlowTexture();

  const count = 500;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions.set([randFloat(-45, 45), randFloat(1, 24), randFloat(-30, -26)], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.18, map: glow, transparent: true, depthWrite: false, fog: false,
  })));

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
  scene.add(moon, halo);
}
