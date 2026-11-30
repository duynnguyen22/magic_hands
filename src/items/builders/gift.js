import * as THREE from 'three';
import { material, mesh } from '../parts.js';
import { pick } from '../../utils/math.js';

const WRAPPING = [0xe63946, 0x2a9d8f, 0x3a86ff, 0x8338ec, 0xff006e];
const HOP_EVERY_S = 2.6;
const HOP_S = 0.7;
const LID_Y = 1;
const ELF_Y = 0.75;

/** 🎁 Gift box whose lid hops now and then, letting a hidden elf peek out. */
export function buildGift() {
  const group = new THREE.Group();
  const paper = material(pick(WRAPPING), { flatShading: false, roughness: 0.5 });
  const ribbon = material(0xffd23f, { metalness: 0.4, roughness: 0.3, flatShading: false });
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  group.add(
    mesh(box(1.1, 1, 1.1), paper, 0, 0.5, 0),
    mesh(box(1.12, 1.01, 0.2), ribbon, 0, 0.5, 0),
    mesh(box(0.2, 1.01, 1.12), ribbon, 0, 0.5, 0),
  );

  const elf = buildElf();
  const lid = buildLid(paper, ribbon, box);
  group.add(elf, lid);

  const offset = Math.random() * 3;
  group.userData.tick = (t) => {
    const phase = (t + offset) % HOP_EVERY_S;
    const k = phase < HOP_S ? Math.sin((phase / HOP_S) * Math.PI) : 0;
    lid.position.y = LID_Y + k * 0.55;
    lid.rotation.z = Math.sin(phase * 30) * 0.15 * k;
    elf.position.y = ELF_Y + k * 0.5;
  };
  return group;
}

function buildElf() {
  const elf = new THREE.Group();
  elf.position.y = ELF_Y;
  elf.add(mesh(new THREE.SphereGeometry(0.24, 16, 12), material(0xffd1a8, { flatShading: false })));
  for (const side of [-1, 1]) {
    elf.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), material(0x111111), side * 0.08, 0.04, 0.22));
  }
  elf.add(mesh(new THREE.ConeGeometry(0.22, 0.45, 12), material(0x2a9d4a), 0, 0.35, 0));
  return elf;
}

function buildLid(paper, ribbon, box) {
  const lid = new THREE.Group();
  lid.position.y = LID_Y;
  lid.add(
    mesh(box(1.24, 0.22, 1.24), paper, 0, 0.11, 0),
    mesh(box(1.26, 0.23, 0.22), ribbon, 0, 0.11, 0),
    mesh(box(0.22, 0.23, 1.26), ribbon, 0, 0.11, 0),
  );
  for (const side of [-1, 1]) {
    const loop = mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 20), ribbon, side * 0.2, 0.38, 0);
    loop.rotation.z = side * 0.6;
    lid.add(loop);
  }
  return lid;
}
