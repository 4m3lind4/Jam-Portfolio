// Jam's phone in 3D, shared by the living room (room3d.js) and the phone in
// the corner of the menu (menu-phone.js): a real-sized phone in metres, pink
// metal, with its screen as a texture you draw yourself.
import * as THREE from "./vendor/three.module.min.js";

export const PHONE = { sw: 0.0712, sh: 0.149, bezel: 0.0022, depth: 0.0078 };
PHONE.w = PHONE.sw + PHONE.bezel * 2;
PHONE.h = PHONE.sh + PHONE.bezel * 2;
// The screen in CSS pixels (the Figma phone), for HTML pinned onto it.
export const SCREEN_PX = [322.956, 675.95];

export function roundedShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// A flat rounded rectangle whose UVs run 0..1 across it.
export function roundedPlane(w, h, r) {
  const g = new THREE.ShapeGeometry(roundedShape(w, h, r), 10);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
  return g;
}
// A rounded slab, centred, `d` thick along z.
export function roundedSlab(w, h, r, d, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(roundedShape(w - bevel * 2, h - bevel * 2, Math.max(0.0005, r - bevel)), {
    depth: d - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  g.translate(0, 0, -(d - bevel * 2) / 2);
  return g;
}

function part(geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

// The phone, centred, screen towards +z. `screenTex` is what's on it.
export function buildPhone(screenTex) {
  const phone = new THREE.Group();
  const body = part(roundedSlab(PHONE.w, PHONE.h, 0.0108, PHONE.depth, 0.0016),
    new THREE.MeshStandardMaterial({ color: 0xe9b3c3, roughness: 0.3, metalness: 0.55 }));
  const glass = part(roundedPlane(PHONE.w - 0.0008, PHONE.h - 0.0008, 0.0102),
    new THREE.MeshStandardMaterial({ color: 0x0d0a0f, roughness: 0.12, metalness: 0.1 }), false);
  glass.position.z = PHONE.depth / 2 + 0.0001;
  const screen = part(roundedPlane(PHONE.sw, PHONE.sh, 0.00728),
    new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), false);
  screen.receiveShadow = false;
  screen.position.z = PHONE.depth / 2 + 0.0002;
  const cam = part(new THREE.CylinderGeometry(0.006, 0.006, 0.002, 20),
    new THREE.MeshStandardMaterial({ color: 0xd9a0b2, roughness: 0.25, metalness: 0.7 }));
  cam.rotation.x = Math.PI / 2;
  cam.position.set(-0.02, 0.058, -PHONE.depth / 2 - 0.0008);
  phone.add(body, glass, screen, cam);
  return phone;
}

// The four corners of the screen (TL, TR, BL, BR), in the phone's own space.
export const SCREEN_CORNERS = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, y]) =>
  new THREE.Vector3((x * PHONE.sw) / 2, (y * PHONE.sh) / 2, PHONE.depth / 2 + 0.0002));

// A CSS matrix3d that maps a w x h element onto four points (TL, TR, BL, BR).
function adj(m) {
  return [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
}
function mm(a, b) {
  const c = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    let s = 0;
    for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j];
    c[3 * i + j] = s;
  }
  return c;
}
function mv(m, v) {
  return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
}
function basis(p) {
  const m = [p[0], p[2], p[4], p[1], p[3], p[5], 1, 1, 1];
  const v = mv(adj(m), [p[6], p[7], 1]);
  return mm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]);
}
export function quadMatrix(w, h, d) {
  const t = mm(basis(d), adj(basis([0, 0, w, 0, 0, h, w, h])));
  for (let i = 0; i < 9; i++) t[i] /= t[8];
  return `matrix3d(${[t[0], t[3], 0, t[6], t[1], t[4], 0, t[7], 0, 0, 1, 0, t[2], t[5], 0, t[8]].map((n) => n.toFixed(8)).join(",")})`;
}
