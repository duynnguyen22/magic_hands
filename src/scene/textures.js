import * as THREE from 'three';

/*
 * Shared canvas textures, created lazily on first use and reused everywhere.
 * Never dispose these when removing an object; they are shared.
 */

let glow = null;
let stripes = null;

/** Soft round dot, used for snow, sparkles, halos and cursors. */
export function getGlowTexture() {
  glow ??= createGlowTexture();
  return glow;
}

/** Diagonal red/white stripes that tile seamlessly (candy cane). */
export function getStripeTexture() {
  stripes ??= createStripeTexture();
  return stripes;
}

function createGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createStripeTexture() {
  const size = 128;
  const period = 32; // must divide size for a seamless tile
  const width = 14;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#e11d2a';
  for (let i = -size; i < size * 2; i += period) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + width, 0);
    ctx.lineTo(i + width + size, size);
    ctx.lineTo(i + size, size);
    ctx.closePath();
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(7, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
