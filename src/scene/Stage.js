import * as THREE from 'three';
import { cardToScreen, coverToView, fitRect } from '../card/cardGeometry.js';

const FOV = 50;
const CAMERA_Z = 12;
const GROUND_OFFSET = 1.1; // ground sits this far above the bottom edge of the view at z=0
const FOG = { color: 0x0b1026, near: 16, far: 34 };

/**
 * Owns the renderer, scene, camera and lights, and converts between camera
 * image coordinates and world coordinates. Knows nothing about items or input.
 */
export class Stage {
  /** @type {{ videoWidth: number, videoHeight: number } | null} camera shown full-screen behind the scene */
  #coverSource = null;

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
   * Without a cover source the whole camera image spans the whole view (free play);
   * with one, the point lands where the full-screen camera actually shows it.
   * @param {import('../types.js').NormPoint} p
   */
  toWorld(p) {
    const { w, h } = this.viewSize(0);
    const cover = this.#coverLayout();
    if (!cover) return new THREE.Vector3((0.5 - p.x) * w, (0.5 - p.y) * h, 0);
    const v = coverToView(p, cover);
    return new THREE.Vector3((v.x - 0.5) * w, (0.5 - v.y) * h, 0);
  }

  /**
   * The camera video shown full-screen (`object-fit: cover`, mirrored) behind the
   * scene, or null when none is. Its size is read on every toWorld call, so it can
   * be set before the video has loaded its first frame.
   * @param {{ videoWidth: number, videoHeight: number } | null} source e.g. the Card Mode background video
   */
  setCoverSource(source) {
    this.#coverSource = source;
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

  /**
   * Yard spot → world point on z = 0: screen x (0..1, as seen) and a lift above the ground.
   * @param {{ x: number, lift: number }} spot lift in world units
   */
  groundToWorld({ x, lift }) {
    const { w } = this.viewSize(0);
    return new THREE.Vector3((x - 0.5) * w, this.groundY + lift, 0);
  }

  /**
   * Yard spot → CSS px, for the hint.
   * @param {{ x: number, lift: number }} spot lift in world units
   */
  groundToScreen({ x, lift }) {
    const { h } = this.viewSize(0);
    const y = 0.5 - (this.groundY + lift) / h;
    return { x: x * innerWidth, y: y * innerHeight };
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  /** Cover-fit inputs for coverToView, or null to use the plain whole-image mapping. */
  #coverLayout() {
    const { videoWidth, videoHeight } = this.#coverSource ?? {};
    if (!videoWidth || !videoHeight) return null; // no cover video, or no frame yet
    return { videoW: videoWidth, videoH: videoHeight, viewW: innerWidth, viewH: innerHeight };
  }

  #addLights() {
    this.scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x1a2340, 1.3));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(4, 8, 6);
    const warm = new THREE.PointLight(0xffaa55, 30, 30);
    warm.position.set(-5, 2, 6);
    this.scene.add(sun, warm);
  }

  /**
   * Renders at most `cap` device pixels per CSS pixel: slow laptops trade sharpness for frame rate.
   * @param {number} cap
   */
  setMaxPixelRatio(cap) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap));
    this.renderer.setSize(innerWidth, innerHeight);
  }

  #resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }
}
