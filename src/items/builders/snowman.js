import * as THREE from 'three';
import { material, mesh, surfaceZ } from '../parts.js';

const HEAD_R = 0.38;
const ANGRY_ARM_ROT = 1.0; // raised-overhead arm angle when angry (rad)
const ANGRY_BROW_ROT = 0.38; // inward-down brow tilt when angry (rad)

/**
 * ⛄ Snowman with googly eyes, a top hat, a scarf and a waving stick arm.
 * Exposes `userData.setAngry(isAngry)` to toggle an angry scowl and raised arms.
 * @returns {THREE.Group}
 */
export function buildSnowman() {
  const group = new THREE.Group();
  const snow = material(0xffffff, { roughness: 0.9, flatShading: false });
  const black = material(0x111111, { flatShading: false, roughness: 0.3 });

  group.add(mesh(new THREE.SphereGeometry(0.72, 24, 16), snow, 0, 0.66, 0));
  group.add(mesh(new THREE.SphereGeometry(0.52, 24, 16), snow, 0, 1.6, 0));
  for (const y of [1.45, 1.62, 1.79]) {
    group.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), black, 0, y, surfaceZ(0.52, 0, y - 1.6)));
  }

  const head = new THREE.Group();
  head.position.y = 2.28;
  head.add(mesh(new THREE.SphereGeometry(HEAD_R, 24, 16), snow));
  const { pupils, smile } = addFace(head, black);
  const { brows, frown } = addAngryParts(head, black);
  head.add(buildTopHat());
  group.add(head, ...buildScarf());

  const arms = addArms(group);
  attachBehavior(group, { head, arms, pupils, smile, frown, brows });
  return group;
}

/** Wires `userData.setAngry` and `userData.tick` (allocation-free) onto the snowman group. */
function attachBehavior(group, { head, arms, pupils, smile, frown, brows }) {
  let angry = false;

  group.userData.setAngry = (isAngry) => {
    angry = Boolean(isAngry);
    for (let i = 0; i < smile.length; i++) smile[i].visible = !angry;
    for (let i = 0; i < frown.length; i++) frown[i].visible = angry;
    for (let i = 0; i < brows.length; i++) brows[i].visible = angry;
  };

  group.userData.tick = (t) => {
    if (angry) {
      arms[0].rotation.z = -ANGRY_ARM_ROT;
      arms[1].rotation.z = ANGRY_ARM_ROT;
      head.rotation.z = 0;
      for (let i = 0; i < pupils.length; i++) {
        pupils[i].position.x = pupils[i].userData.base.x;
        pupils[i].position.y = pupils[i].userData.base.y;
      }
      return;
    }
    arms[1].rotation.z = Math.sin(t * 7) * 0.4; // enthusiastic wave
    arms[0].rotation.z = Math.sin(t * 2) * 0.12;
    head.rotation.z = Math.sin(t * 2.2) * 0.12;
    for (let i = 0; i < pupils.length; i++) {
      const p = pupils[i];
      p.position.x = p.userData.base.x + Math.sin(t * 9 + i * 2) * 0.035;
      p.position.y = p.userData.base.y + Math.cos(t * 11 + i) * 0.035;
    }
  };
}

/** Googly eyes, carrot nose and coal smile. Returns pupils and smile dots for animation/toggling. */
function addFace(head, black) {
  const pupils = [];
  for (const side of [-1, 1]) {
    const x = side * 0.13;
    const y = 0.08;
    const z = surfaceZ(HEAD_R, x, y);
    const eye = mesh(new THREE.SphereGeometry(0.1, 16, 12), material(0xffffff, { flatShading: false, roughness: 0.2 }), x, y, z);
    eye.scale.z = 0.5;
    const pupil = mesh(new THREE.SphereGeometry(0.05, 12, 8), black, x, y, z + 0.05);
    pupil.userData.base = pupil.position.clone();
    head.add(eye, pupil);
    pupils.push(pupil);
  }

  const nose = mesh(new THREE.ConeGeometry(0.06, 0.42, 10), material(0xff7f11), 0, 0, HEAD_R + 0.17);
  nose.rotation.x = Math.PI / 2;
  head.add(nose);

  const smile = [];
  for (let i = 0; i < 5; i++) {
    const a = -1 + i * 0.5;
    const x = Math.sin(a) * 0.17;
    const y = -0.1 - 0.06 * Math.cos(a);
    const dot = mesh(new THREE.SphereGeometry(0.028, 8, 6), black, x, y, surfaceZ(HEAD_R, x, y));
    head.add(dot);
    smile.push(dot);
  }
  return { pupils, smile };
}

/** Slanted angry brows and flipped coal frown, hidden until `setAngry(true)`. */
function addAngryParts(head, black) {
  const brows = [];
  for (const side of [-1, 1]) {
    const x = side * 0.13;
    const y = 0.2;
    const z = surfaceZ(HEAD_R, x, y) + 0.03;
    const brow = mesh(new THREE.BoxGeometry(0.18, 0.035, 0.04), black, x, y, z);
    brow.rotation.z = side * ANGRY_BROW_ROT;
    brow.visible = false;
    head.add(brow);
    brows.push(brow);
  }

  const frown = [];
  for (let i = 0; i < 5; i++) {
    const a = -1 + i * 0.5;
    const x = Math.sin(a) * 0.17;
    const y = -0.2 + 0.06 * Math.cos(a);
    const dot = mesh(new THREE.SphereGeometry(0.028, 8, 6), black, x, y, surfaceZ(HEAD_R, x, y));
    dot.visible = false;
    head.add(dot);
    frown.push(dot);
  }
  return { brows, frown };
}

function buildTopHat() {
  const hat = new THREE.Group();
  hat.position.set(0, 0.3, 0);
  hat.rotation.z = -0.15;
  const felt = material(0x1b1b1b, { flatShading: false });
  hat.add(
    mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 24), felt),
    mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.48, 24), felt, 0, 0.26, 0),
    mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.09, 24), material(0xd62828), 0, 0.07, 0),
  );
  return hat;
}

function buildScarf() {
  const wool = material(0xd62828, { flatShading: false });
  const loop = mesh(new THREE.TorusGeometry(0.34, 0.09, 10, 24), wool, 0, 1.98, 0);
  loop.rotation.x = Math.PI / 2;
  const tail = mesh(new THREE.BoxGeometry(0.16, 0.45, 0.06), wool, 0.2, 1.78, 0.42);
  tail.rotation.z = 0.2;
  return [loop, tail];
}

/** Stick arms on pivots at the shoulders. Returns [left, right] pivots. */
function addArms(group) {
  const wood = material(0x5a3a1e);
  return [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.45, 1.75, 0);
    const arm = mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.9, 6), wood, side * 0.4, 0.15, 0);
    arm.rotation.z = -side * 1.15;
    const finger = mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.25, 5), wood, side * 0.78, 0.4, 0);
    finger.rotation.z = -side * 0.3;
    pivot.add(arm, finger);
    group.add(pivot);
    return pivot;
  });
}
