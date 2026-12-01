import * as THREE from 'three';
import { cardToScreen, fitRect } from '../card/cardGeometry.js';

const FOV = 50;
const CAMERA_Z = 12;
const GROUND_OFFSET = 1.1; // ground sits this far above the bottom edge of the view at z=0
const FOG = { color: 0x0b1026, near: 16, far: 34 };

/**
 * Owns the renderer, scene, camera and lights, and converts between camera
 * image coordinates and world coordinates. Knows nothing about items or input.
 */
export class Stage {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(innerWidth, innerHeight);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(FOG.color, FOG.near, FOG.far);

    this.camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.1, 100);
    this.camera.position.set(0, 0, CAMERA_Z);

    this.#addLights();

    /** World y of the snowy ground. Constant: only the width changes on resize. */
    this.groundY = -this.viewSize().h / 2 + GROUND_OFFSET;

    window.addEventListener('resize', () => this.#resize());
  }

  /** Visible width/height in world units at depth z. */
  viewSize(z = 0) {
    const distance = this.camera.position.z - z;
    const h = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * distance;
    return { w: h * this.camera.aspect, h };
  }

  /**
   * Camera-image point → world point on the z=0 plane, mirrored like a selfie.
   * @param {import('../types.js').NormPoint} p
   */
  toWorld(p) {
    const { w, h } = this.viewSize(0);
    return new THREE.Vector3((0.5 - p.x) * w, (0.5 - p.y) * h, 0);
  }

  /** Viewport size in CSS px and the renderer's pixel ratio (canvas px per CSS px). */
  viewport() {
    return { w: innerWidth, h: innerHeight, dpr: this.renderer.getPixelRatio() };
  }

  /** Card frame rect in CSS px. */
  cardRect() {
    return fitRect(innerWidth, innerHeight);
  }

  /**
   * Card-space point (0..1, as seen on screen) → world point on z=0. Not mirrored.
   * @param {{x:number,y:number}} p
   */
  cardToWorld(p) {
    const px = cardToScreen(p, this.cardRect());
    const { w, h } = this.viewSize(0);
    return new THREE.Vector3((px.x / innerWidth - 0.5) * w, (0.5 - px.y / innerHeight) * h, 0);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  #addLights() {
    this.scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x1a2340, 1.3));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(4, 8, 6);
    const warm = new THREE.PointLight(0xffaa55, 30, 30);
    warm.position.set(-5, 2, 6);
    this.scene.add(sun, warm);
  }

  #resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }
}
