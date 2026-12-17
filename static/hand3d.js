// A human hand for the 3D room, built from the same 21 joints a hand-tracking
// model reports (MediaPipe / handpose.js: the wrist; the thumb's CMC, MCP, IP
// and tip; then MCP, PIP, DIP and tip for the index, middle, ring and little
// fingers), at adult proportions. Like handy.js, a grip is a set of joint
// positions: the palm is placed by hand, and each finger curls until its
// tip reaches a spot on the thing it holds, without going through it.
//
// The hand frame: the wrist at the origin, the fingers along +Y, the palm
// facing +Z, the thumb on the +X side (a right hand; mirror it for a left).
import * as THREE from "./vendor/three.module.min.js";

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

// Light skin with a warm, slightly translucent look.
export function skinMaterials() {
  return {
    skin: new THREE.MeshPhysicalMaterial({
      color: 0xf0c3ad,
      roughness: 0.52,
      sheen: 0.7,
      sheenColor: new THREE.Color(0xff8f80),
      sheenRoughness: 0.45,
      clearcoat: 0.06,
      clearcoatRoughness: 0.7,
    }),
    nail: new THREE.MeshPhysicalMaterial({ color: 0xf5cfc4, roughness: 0.28, sheen: 0.3, sheenColor: new THREE.Color(0xffd9d0), clearcoat: 0.8, clearcoatRoughness: 0.2 }),
  };
}

// Knuckle (MCP) positions, bone lengths (proximal, middle, distal) and the
// finger's thickness at the MCP, PIP, DIP and tip, in metres.
const FINGERS = [
  { mcp: [0.03, 0.086, 0], len: [0.04, 0.024, 0.02], r: [0.0087, 0.0079, 0.0071, 0.0062] },
  { mcp: [0.01, 0.091, 0], len: [0.045, 0.028, 0.021], r: [0.009, 0.0082, 0.0074, 0.0065] },
  { mcp: [-0.01, 0.087, 0], len: [0.042, 0.027, 0.02], r: [0.0085, 0.0077, 0.007, 0.0061] },
  { mcp: [-0.028, 0.078, 0], len: [0.033, 0.019, 0.018], r: [0.0075, 0.0068, 0.0062, 0.0054] },
];
const THUMB_CMC = new THREE.Vector3(0.026, 0.024, 0.006);
const THUMB_R = [0.0122, 0.0102, 0.0092, 0.0081];

// One finger's joints, in the hand frame, for a spread and three bends.
function fingerJoints(f, spread, a1, a2, a3) {
  const q = new THREE.Quaternion().setFromAxisAngle(Z, spread);
  const lat = X.clone().applyQuaternion(q);
  const up = Y.clone().applyQuaternion(q);
  const pts = [new THREE.Vector3(...f.mcp)];
  let ang = 0;
  [a1, a2, a3].forEach((a, j) => {
    ang += a;
    pts.push(pts[j].clone().addScaledVector(up.clone().applyAxisAngle(lat, ang), f.len[j]));
  });
  return { pts, lat, ang };
}

// Where the hand frame sits: wrist position, the way the fingers point, and
// the way the palm faces, in the holder's space.
function frame(g) {
  const z = new THREE.Vector3(...g.palm).normalize();
  const y = new THREE.Vector3(...g.fingers).addScaledVector(z, -new THREE.Vector3(...g.fingers).dot(z)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...g.wrist);
}

// How far a point of radius r pokes into the box (0 when it doesn't).
function poke(p, r, box) {
  const dx = Math.min(p.x - (box.min[0] - r), box.max[0] + r - p.x);
  const dy = Math.min(p.y - (box.min[1] - r), box.max[1] + r - p.y);
  const dz = Math.min(p.z - (box.min[2] - r), box.max[2] + r - p.z);
  return dx > 0 && dy > 0 && dz > 0 ? Math.min(dx, dy, dz) : 0;
}

// Curl a finger so its tip lands on `target` without passing through `box`.
function solveFinger(f, toObj, target, box) {
  const t = new THREE.Vector3(...target);
  const tmp = new THREE.Vector3();
  let best = null;
  for (let s = -0.3; s <= 0.301; s += 0.05) {
    for (let a1 = -0.1; a1 <= 1.35; a1 += 0.05) {
      for (let a2 = 0; a2 <= 1.9; a2 += 0.06) for (const k of [0.45, 0.75, 1.05]) {
        const a3 = a2 * k;
        const { pts } = fingerJoints(f, s, a1, a2, a3);
        const w = pts.map((p) => p.clone().applyMatrix4(toObj));
        let cost = w[3].distanceTo(t) + Math.abs(s) * 0.004 + a1 * 0.002;
        for (let j = 0; j < 3; j++) {
          for (let k = 0; k <= 4; k++) {
            tmp.lerpVectors(w[j], w[j + 1], k / 4);
            cost += poke(tmp, f.r[j] * 0.92, box) * 6;
          }
        }
        if (!best || cost < best.cost) best = { cost, s, a1, a2, a3 };
      }
    }
  }
  return best;
}

function ellipsoid(mat, pos, radii, rotZ = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), mat);
  m.position.copy(pos);
  m.scale.set(...radii);
  m.rotation.z = rotZ;
  return m;
}
const sphereGeo = new THREE.SphereGeometry(1, 20, 14);
function ball(mat, p, r) {
  const m = new THREE.Mesh(sphereGeo, mat);
  m.position.copy(p);
  m.scale.setScalar(r);
  return m;
}
function bone(mat, a, b, ra, rb) {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, len, 20, 1, true), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(Y, tmpDir.copy(b).sub(a).normalize());
  return m;
}
const tmpDir = new THREE.Vector3();
// A fingernail: a flattened cap on the back of the last bone, sunk into the
// finger so only a thin, flush shell shows, rounding off over the tip.
// ra and rb are the finger's thickness at either end of that bone.
function nail(mat, a, b, dorsal, ra, rb) {
  const d = b.clone().sub(a).normalize();
  const lat = new THREE.Vector3().crossVectors(d, dorsal).normalize();
  const n = new THREE.Vector3().crossVectors(lat, d);
  const len = a.distanceTo(b);
  const r = ra + (rb - ra) * 0.7;
  const m = new THREE.Mesh(nailGeo, mat);
  m.position.lerpVectors(a, b, 0.7).addScaledVector(n, r * 0.58);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(lat, d, n));
  m.scale.set(r * 0.8, len * 0.4, r * 0.46);
  return m;
}
const nailGeo = new THREE.SphereGeometry(1, 28, 18);

// The palm: a rounded slab, wider at the knuckles than at the wrist.
function palmGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.024, 0.002);
  s.lineTo(0.022, 0.002);
  s.quadraticCurveTo(0.036, 0.012, 0.039, 0.05);
  s.quadraticCurveTo(0.042, 0.082, 0.03, 0.088);
  s.lineTo(0.01, 0.093);
  s.lineTo(-0.01, 0.089);
  s.quadraticCurveTo(-0.036, 0.084, -0.037, 0.06);
  s.quadraticCurveTo(-0.036, 0.014, -0.024, 0.002);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.0085, bevelSize: 0.0075, bevelSegments: 5, curveSegments: 14 });
  g.translate(0, 0, -0.004);
  return g;
}

// A right hand holding something.
//   grip.wrist / grip.fingers / grip.palm: where the hand sits (see frame)
//   grip.tips: where each fingertip (index..little) should land
//   grip.thumb: the thumb's MCP, IP and tip; grip.nailUp: the way its nail faces
//   grip.box: the thing held, { min, max }, so the fingers wrap around it
// Returns the hand (a Group in the holder's space) and its 21 keypoints.
// Where every joint goes for a grip, in the hand frame, without drawing it:
// the thumb's four joints (CMC, MCP, IP, tip), the way its nail faces, and
// each finger's four (MCP, PIP, DIP, tip) with its sideways axis. `spec`
// swaps in another hand's knuckles and bone lengths (hand-scan.js).
export function poseHand(grip, spec = {}) {
  const fingers = spec.fingers || FINGERS;
  const toObj = frame(grip);
  const inv = toObj.clone().invert();
  const thumb = [(spec.thumbCMC || THUMB_CMC).clone(), ...grip.thumb.map((p) => new THREE.Vector3(...p).applyMatrix4(inv))];
  const nailUp = new THREE.Vector3(...(grip.nailUp || [0, 0, 1])).transformDirection(inv);
  const posed = fingers.map((f, i) => {
    const sol = solveFinger(f, toObj, grip.tips[i], grip.box);
    return fingerJoints(f, sol.s, sol.a1, sol.a2, sol.a3);
  });
  return { toObj, thumb, nailUp, fingers: posed };
}

export function buildHand(grip, mats) {
  const toObj = frame(grip);
  const group = new THREE.Group();
  const keys = [new THREE.Vector3(0, 0, 0)];
  const local = new THREE.Group();
  local.matrixAutoUpdate = false;
  local.matrix.copy(toObj);
  group.add(local);
  const { skin, nail: nailMat } = mats;

  // Palm, the thumb's ball and the heel of the hand, then wrist and forearm.
  const palm = new THREE.Mesh(palmGeometry(), skin);
  local.add(palm);
  local.add(ellipsoid(skin, new THREE.Vector3(0.021, 0.032, 0.007), [0.015, 0.027, 0.012], -0.45));
  local.add(ellipsoid(skin, new THREE.Vector3(-0.023, 0.034, 0.005), [0.012, 0.03, 0.01]));
  local.add(ellipsoid(skin, new THREE.Vector3(0, 0.004, 0), [0.029, 0.02, 0.018]));
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.034, 0.3, 24, 1, true), skin);
  arm.position.set(0, -0.15, -0.002);
  arm.scale.set(1.18, 1, 0.8);
  local.add(arm);

  // The thumb, from its base in the palm to where the grip puts it.
  const inv = toObj.clone().invert();
  const thumb = [THUMB_CMC.clone(), ...grip.thumb.map((p) => new THREE.Vector3(...p).applyMatrix4(inv))];
  keys.push(...thumb);
  for (let j = 0; j < 3; j++) {
    local.add(bone(skin, thumb[j], thumb[j + 1], THUMB_R[j], THUMB_R[j + 1]));
    local.add(ball(skin, thumb[j + 1], THUMB_R[j + 1]));
  }
  local.add(ball(skin, thumb[0], THUMB_R[0]));
  const nailUp = new THREE.Vector3(...(grip.nailUp || [0, 0, 1])).transformDirection(inv);
  local.add(nail(nailMat, thumb[2], thumb[3], nailUp, THUMB_R[2], THUMB_R[3]));

  // The four fingers, each curled onto its spot.
  FINGERS.forEach((f, i) => {
    const sol = solveFinger(f, toObj, grip.tips[i], grip.box);
    const { pts, lat, ang } = fingerJoints(f, sol.s, sol.a1, sol.a2, sol.a3);
    keys.push(...pts);
    for (let j = 0; j < 3; j++) {
      local.add(bone(skin, pts[j], pts[j + 1], f.r[j], f.r[j + 1]));
      local.add(ball(skin, pts[j + 1], f.r[j + 1]));
    }
    local.add(ball(skin, pts[0], f.r[0] * 1.02));
    const dorsal = Z.clone().negate().applyAxisAngle(lat, ang);
    local.add(nail(nailMat, pts[2], pts[3], dorsal, f.r[2], f.r[3]));
  });

  group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return { group, keypoints: keys.map((k) => k.clone().applyMatrix4(toObj)) };
}

// A grip on the bottom right corner of something flat: the corner is at the
// origin, the thing runs off to -X and up +Y, from z = back to z = front.
// Fingers spread behind it, the thumb pinches the front. Mirror it (scale x
// by -1) for the left hand on the left corner.
export function cornerGrip(back, front, depth = 0.5) {
  const zb = back - 0.0128;
  return {
    wrist: [0.03, -0.058, zb - 0.004],
    fingers: [-0.42, 0.91, 0.0],
    palm: [0.05, 0, 1],
    tips: [[-0.07, 0.07, back - 0.009], [-0.052, 0.085, back - 0.0095], [-0.032, 0.08, back - 0.009], [-0.014, 0.066, back - 0.008]],
    thumb: [[0.021, 0.0, front + 0.004], [0.002, 0.022, front + 0.0095], [-0.018, 0.04, front + 0.0092]],
    nailUp: [0.1, 0.1, 1],
    box: { min: [-depth, 0, back], max: [0, depth, front] },
    // Only the thumb comes round the front; the fingers stay behind.
    fingersBehind: true,
  };
}
