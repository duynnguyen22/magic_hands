import * as THREE from 'three';

/** Five-point star, centred on the origin, facing +z. */
export function starGeometry(outer = 0.5, inner = 0.22, depth = 0.18) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2,
  });
  geometry.center();
  return geometry;
}

/** Puffy heart about 1 unit wide, centred on the origin, point facing down. */
export function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(5, 5);
  s.bezierCurveTo(5, 5, 4, 0, 0, 0);
  s.bezierCurveTo(-6, 0, -6, 7, -6, 7);
  s.bezierCurveTo(-6, 11, -3, 15.4, 5, 19);
  s.bezierCurveTo(12, 15.4, 16, 11, 16, 7);
  s.bezierCurveTo(16, 7, 16, 0, 10, 0);
  s.bezierCurveTo(7, 0, 5, 5, 5, 5);
  const geometry = new THREE.ExtrudeGeometry(s, {
    depth: 4, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 4, curveSegments: 24,
  });
  geometry.center();
  geometry.rotateZ(Math.PI); // the classic path is drawn upside down
  geometry.scale(1 / 20, 1 / 20, 1 / 20);
  return geometry;
}
