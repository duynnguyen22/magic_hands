import * as THREE from 'three';
import { BACKDROP } from '../config.js';
import { seededRng } from '../utils/seededRng.js';
import { getGlowTexture } from './textures.js';

/** One full turn of the brightness wave (rad). */
const TAU = Math.PI * 2;

/*
 * Size attenuation matches PointsMaterial's sizeAttenuation (scale / depth),
 * so a twinkling star at a given `size` looks like the old static ones.
 */
const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uSpeed;
  uniform float uMin;
  attribute vec3 color;
  attribute float phase;
  varying vec3 vColor;
  varying float vBrightness;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uSize * (300.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
    vColor = color;
    vBrightness = mix(uMin, 1.0, 0.5 + 0.5 * sin(uTime * uSpeed + phase));
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  varying vec3 vColor;
  varying float vBrightness;

  void main() {
    vec4 mask = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vColor * vBrightness, mask.a * vBrightness);
  }
`;

/**
 * Repeatable per-point phases for the twinkle wave, so the same seed twinkles the same way.
 * @param {number} count  how many points
 * @param {number} seed   any number (read as an unsigned 32-bit integer)
 * @returns {Float32Array} `count` phases, each in [0, 2π)
 */
export function twinklePhases(count, seed) {
  const rng = seededRng(seed);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const phase = rng() * TAU;
    // Float32 rounding can push a value just under 2π up to 2π: the same angle as 0.
    phases[i] = Math.fround(phase) < TAU ? phase : 0;
  }
  return phases;
}

/**
 * Glowing points whose brightness each pulses on its own phase (stars, fairy lights).
 * The caller advances `time.value` (s); the shader reads that same object as `uTime`.
 * @param {object} opts
 * @param {Float32Array} opts.positions  xyz per point (world units)
 * @param {Float32Array} opts.colors     rgb per point (0..1)
 * @param {number} opts.size             point size, as PointsMaterial's `size`
 * @param {{ value: number }} opts.time  shared shader clock (s)
 * @param {number} opts.seed             seeds the per-point phases
 * @returns {THREE.Points}
 */
export function createTwinklePoints({ positions, colors, size, time, seed }) {
  const count = positions.length / 3;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('phase', new THREE.BufferAttribute(twinklePhases(count, seed), 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: time,
      uMap: { value: getGlowTexture() },
      uSize: { value: size },
      uSpeed: { value: BACKDROP.TWINKLE_SPEED },
      uMin: { value: BACKDROP.TWINKLE_MIN },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  return new THREE.Points(geometry, material);
}
