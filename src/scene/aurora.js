import * as THREE from 'three';
import { BACKDROP } from '../config.js';

/** Curtain bottom colour (green) and top colour (violet). */
const AURORA_LOW = 0x3cffb0;
const AURORA_HIGH = 0x9b5cff;
/** World units: how tall the sky strip is, and where it hangs (behind the moon, above the hills). */
const AURORA_HEIGHT = 14;
const AURORA_POSITION = Object.freeze({ x: 0, y: 12, z: -27 });
/** Scales BACKDROP.AURORA_SPEED into the shader's wave clock (rad/s ≈ 0.6). */
const WAVE_CLOCK = 10;

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/*
 * Three wavy bands. Each is sharp at its lower hem and fades slowly upward, like a
 * curtain's rays; vertical streaks break it into rays. Colour shifts green → violet
 * with height above the main band. No loops, no textures: a full-width quad stays cheap.
 */
const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uOpacity;
  uniform float uWaveClock;
  uniform vec3 uLow;
  uniform vec3 uHigh;
  varying vec2 vUv;

  float hemLine(float x, float t, float base, float freq) {
    return base + 0.12 * sin(x * freq + t) + 0.06 * sin(x * freq * 2.17 - t * 1.7);
  }

  float band(float y, float hem, float width) {
    float d = y - hem;
    float spread = d > 0.0 ? width * 2.5 : width;
    return exp(-(d * d) / (spread * spread));
  }

  float rays(float x, float t) {
    return 0.6 + 0.25 * sin(x * 80.0 + t * 3.0) + 0.15 * sin(x * 190.0 - t * 2.0);
  }

  void main() {
    float t = uTime * uSpeed * uWaveClock;
    float x = vUv.x;
    float y = vUv.y;
    float hem = hemLine(x, t, 0.4, 6.0);
    float glow = band(y, hem, 0.07) * rays(x, t);
    glow += 0.6 * band(y, hemLine(x + 0.37, t * 0.8 + 2.0, 0.52, 4.3), 0.06) * rays(x + 0.21, t * 1.3);
    glow += 0.4 * band(y, hemLine(x - 0.29, t * 0.6 + 4.0, 0.33, 8.1), 0.05) * rays(x * 1.4, t * 0.7);

    vec3 colour = mix(uLow, uHigh, smoothstep(0.0, 0.35, y - hem));
    float edges = smoothstep(0.0, 0.25, y) * (1.0 - smoothstep(0.75, 1.0, y))
      * smoothstep(0.0, 0.12, x) * (1.0 - smoothstep(0.88, 1.0, x));
    gl_FragColor = vec4(colour, clamp(glow, 0.0, 1.0) * edges * uOpacity);
  }
`;

/**
 * Northern lights: a wide sky strip of slowly drifting green-to-violet curtains.
 * The caller advances `time.value` (s); the shader reads that same object as `uTime`.
 * @param {object} opts
 * @param {{ value: number }} opts.time  shared shader clock (s)
 * @returns {THREE.Mesh} named 'aurora', not yet added to any scene
 */
export function createAurora({ time }) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: time,
      uSpeed: { value: BACKDROP.AURORA_SPEED },
      uOpacity: { value: BACKDROP.AURORA_OPACITY },
      uWaveClock: { value: WAVE_CLOCK },
      uLow: { value: new THREE.Color(AURORA_LOW) },
      uHigh: { value: new THREE.Color(AURORA_HIGH) },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(BACKDROP.HILL_WIDTH, AURORA_HEIGHT), material);
  mesh.position.set(AURORA_POSITION.x, AURORA_POSITION.y, AURORA_POSITION.z);
  mesh.name = 'aurora';
  return mesh;
}
