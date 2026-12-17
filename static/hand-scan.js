// A real hand for the 3D room: "Female hand" by deep3dstudio (Sketchfab,
// CC BY-NC 4.0), a photo-scanned right hand. The scan comes without a
// skeleton, so this file gives it one: the 21 joints a hand-tracking model
// uses (the same as hand3d.js), placed on the scan by hand, with every vertex
// bound to the bones near it. For each grip, hand3d.js's solver works out
// where the joints go (fingers curled until their tips land, without going
// through the thing held) and the scan's skin is bent to match, once, when
// the room starts.
//
// Files (static/about/room/hand/): hand.bin is the scan's glTF buffer as
// downloaded; skin.jpg and normal.jpg are its textures, made smaller for the
// web. The full download is in fixtures/objects/female_hand.
import * as THREE from "./vendor/three.module.min.js";
import { poseHand } from "./hand3d.js";

// Where the scan's data sits in hand.bin (from its scene.gltf).
const COUNT = 4390;
const LAYOUT = { index: [0, 24246], uv: 96984, position: 132104, normal: 132104 + 52680 };

// The joints on the scan, in its own units (about 1.05 cm), standing up: the
// fingers along +y, the palm facing +z, the thumb out to +x.
const REST = {
  wrist: [-0.98, 8.69, 2.16],
  // CMC, MCP, IP, tip
  thumb: [[2.6, 10.8, 2.4], [4.4, 13.5, 2.6], [5.7, 15.6, 2.5], [6.65, 17.0, 2.3]],
  // MCP, PIP, DIP, tip: index, middle, ring, little
  fingers: [
    [[2.98, 17.33, 0.12], [2.95, 20.77, 0.72], [3.08, 22.12, 1.83], [3.49, 23.55, 2.94]],
    [[0.37, 16.9, -0.28], [0.03, 20.74, 0.37], [0.27, 22.92, 2.04], [0.52, 24.37, 3.73]],
    [[-1.75, 16.85, 0.37], [-1.63, 20.32, 1.69], [-1.76, 21.71, 3.75], [-1.59, 22.77, 5.48]],
    [[-3.68, 16.07, 1.05], [-3.97, 18.91, 2.25], [-3.96, 19.85, 3.64], [-3.79, 20.33, 5.21]],
  ],
  // The way the thumbnail faces.
  thumbNail: [1, 0, 0.35],
};
// Finger thickness (MCP, PIP, DIP, tip) for the solver, in metres.
const RADII = [
  [0.0087, 0.0079, 0.0071, 0.0062],
  [0.009, 0.0082, 0.0074, 0.0065],
  [0.0085, 0.0077, 0.007, 0.0061],
  [0.0075, 0.0068, 0.0062, 0.0054],
];

const V = (a) => new THREE.Vector3(...a);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// A bone's frame: along it, and a reference across it.
function basis(dir, ref) {
  const d = dir.clone().normalize();
  const r = ref.clone().addScaledVector(d, -ref.dot(d)).normalize();
  return new THREE.Matrix4().makeBasis(d, r, new THREE.Vector3().crossVectors(d, r));
}
// Nearest point on a segment: how far along (0..1, unclamped) and how far off.
function onSegment(p, a, b) {
  const ab = b.clone().sub(a);
  const t = p.clone().sub(a).dot(ab) / ab.lengthSq();
  const c = a.clone().addScaledVector(ab, Math.min(1, Math.max(0, t)));
  return { t, d: p.distanceTo(c) };
}

function loadTexture(src, color) {
  return new Promise((res, rej) => {
    new THREE.TextureLoader().load(src, (t) => {
      t.flipY = false; // glTF UVs
      t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 4;
      res(t);
    }, undefined, rej);
  });
}

export async function loadScanHand(base) {
  const [bin, map, normalMap] = await Promise.all([
    fetch(base + "hand.bin").then((r) => { if (!r.ok) throw new Error("hand.bin " + r.status); return r.arrayBuffer(); }),
    loadTexture(base + "skin.jpg", true),
    loadTexture(base + "normal.jpg", false),
  ]);
  const index = new Uint32Array(bin, LAYOUT.index[0], LAYOUT.index[1]);
  const uv = new Float32Array(bin, LAYOUT.uv, COUNT * 2);
  const rawP = new Float32Array(bin, LAYOUT.position, COUNT * 3);
  const rawN = new Float32Array(bin, LAYOUT.normal, COUNT * 3);

  // The scan's frame -> the hand frame of hand3d.js: wrist at the origin,
  // fingers up +Y, palm facing +Z, in metres.
  const wrist = V(REST.wrist);
  const up = V(REST.fingers[1][0]).sub(wrist);
  const scale = 0.091 / up.length();
  const across = V(REST.fingers[0][0]).sub(V(REST.fingers[3][0]));
  const toHand = basis(up, across); // columns: y-ish, x-ish, z
  // basis() puts the bone along its first column; turn that into x = across,
  // y = up, z = palm.
  const y = new THREE.Vector3().setFromMatrixColumn(toHand, 0);
  const x = new THREE.Vector3().setFromMatrixColumn(toHand, 1);
  const z = new THREE.Vector3().crossVectors(x, y);
  const R = new THREE.Matrix4().makeBasis(x, y, z).invert(); // scan -> hand rotation
  // The scan's joints sit towards the back of its hand: centre it front to
  // back, as the solver's hand is (palm about 12 mm either side of z = 0).
  const DEPTH = new THREE.Vector3(0, 0, 0.007);
  const toLocal = (p) => p.clone().sub(wrist).applyMatrix4(R).multiplyScalar(scale).sub(DEPTH);

  // The scan, upright (its glTF turns it -90 degrees about x), in the hand
  // frame. The forearm is cut short about 6 cm past the wrist, so grow the
  // rest of it from there: about 25 cm down to the elbow, filling out from
  // the narrow wrist (about 6 x 5 cm) to the muscle below the elbow, and
  // rounder there, as forearms are.
  const CUT = 2.5, BOTTOM = -0.23, ARM = 23.5; // scan units (about 1.05 cm)
  const AXIS = [-1.1, 0.25]; // the arm's middle (x, z) at the cut
  const rest = new Float32Array(COUNT * 3), restN = new Float32Array(COUNT * 3);
  const tmp = new THREE.Vector3();
  for (let i = 0; i < COUNT; i++) {
    let x = rawP[i * 3], y = rawP[i * 3 + 2], z = -rawP[i * 3 + 1];
    if (y < CUT) {
      const t = (CUT - y) / (CUT - BOTTOM); // 0 at the cut, 1 at the elbow end
      const belly = smooth(0, 0.75, t);
      y = CUT - t * ARM;
      x = AXIS[0] + (x - AXIS[0]) * (1 + 0.22 * belly);
      // Deeper as it fills out, and drifting a little towards the back of
      // the arm, in line with the back of the hand.
      z = AXIS[1] - t * 1.2 + (z - AXIS[1]) * (1 + 0.42 * belly);
    }
    tmp.set(x, y, z);
    const p = toLocal(tmp);
    rest.set([p.x, p.y, p.z], i * 3);
    tmp.set(rawN[i * 3], rawN[i * 3 + 2], -rawN[i * 3 + 1]).applyMatrix4(R).normalize();
    restN.set([tmp.x, tmp.y, tmp.z], i * 3);
  }

  // The skeleton, in the hand frame. Bone 0 is the palm; then three for the
  // thumb and three for each finger.
  const thumbJ = REST.thumb.map((p) => toLocal(V(p)));
  const fingerJ = REST.fingers.map((f) => f.map((p) => toLocal(V(p))));
  const X = new THREE.Vector3(1, 0, 0);
  const thumbNail = V(REST.thumbNail).applyMatrix4(R).normalize();
  const chains = [thumbJ, ...fingerJ];
  const bones = [{ chain: -1 }];
  chains.forEach((J, c) => {
    for (let k = 0; k < 3; k++) {
      bones.push({ chain: c, k, a: J[k], b: J[k + 1], len: J[k].distanceTo(J[k + 1]),
        rest: basis(J[k + 1].clone().sub(J[k]), c === 0 ? thumbNail : X) });
    }
  });
  const boneOf = (c, k) => 1 + c * 3 + k;

  // Skin weights: each vertex to its nearest finger (or the thumb), blended
  // across the knuckles; the palm and arm stay with bone 0.
  const weights = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < COUNT; i++) {
    p.fromArray(rest, i * 3);
    let best = null;
    chains.forEach((J, c) => {
      let d = Infinity;
      for (let k = 0; k < 3; k++) d = Math.min(d, onSegment(p, J[k], J[k + 1]).d);
      if (!best || d < best.d) best = { c, d };
    });
    const J = chains[best.c];
    const thumb = best.c === 0;
    const reach = thumb ? 0.03 : 0.026;
    // How far past the chain's base the vertex is, along its first bone.
    const d0 = J[1].clone().sub(J[0]).normalize();
    const along = p.clone().sub(J[0]).dot(d0);
    const soft = thumb ? 0.012 : 0.006;
    let w = (1 - smooth(reach * 0.75, reach, best.d)) * smooth(-soft, soft, along);
    if (thumb) w *= 0.85 + 0.15 * smooth(0, 0.02, along); // the thenar moves a little less
    const list = [];
    if (w > 0.001) {
      // Which of the chain's three bones, blended over each joint.
      const steps = [1, 2].map((k) => {
        const n = J[k].clone().sub(J[k - 1]).normalize().add(J[k + 1].clone().sub(J[k]).normalize()).normalize();
        return smooth(-0.004, 0.004, p.clone().sub(J[k]).dot(n));
      });
      const wb = [1 - steps[0], steps[0] * (1 - steps[1]), steps[0] * steps[1]];
      wb.forEach((v, k) => { if (v * w > 0.001) list.push([boneOf(best.c, k), v * w]); });
    }
    if (1 - w > 0.001) list.push([0, 1 - w]);
    weights.push(list);
  }

  const material = new THREE.MeshPhysicalMaterial({
    map,
    normalMap,
    roughness: 0.58,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xff9a8a),
    sheenRoughness: 0.5,
    side: THREE.DoubleSide,
  });
  // A gripping hand flattens its knuckles: the scan's relaxed hand is cupped,
  // with the outer knuckles nearer the palm than the middle one.
  const archZ = fingerJ.reduce((a, J) => a + J[0].z, 0) / 4;
  const knuckles = fingerJ.map((J) => new THREE.Vector3(J[0].x, J[0].y, archZ + (J[0].z - archZ) * 0.15));
  // The solver needs the scan's knuckles and bone lengths.
  const spec = {
    thumbCMC: thumbJ[0].clone(),
    fingers: fingerJ.map((J, i) => ({
      mcp: knuckles[i].toArray(),
      len: [0, 1, 2].map((k) => J[k].distanceTo(J[k + 1])),
      r: RADII[i],
    })),
  };

  // The hand, posed for a grip: a Group in the holder's space, like
  // hand3d.js's buildHand().
  function build(grip) {
    const pose = poseHand(grip, spec);
    // Each bone's move: rotate it from where it points on the scan to where
    // the pose points it, chained from the base so the lengths stay the
    // scan's own.
    const moves = [new THREE.Matrix4()];
    const rots = [new THREE.Matrix4()];
    const posedChains = [pose.thumb, ...pose.fingers.map((f) => f.pts)];
    posedChains.forEach((P, c) => {
      const ref = c === 0 ? pose.nailUp : pose.fingers[c - 1].lat;
      let at = c === 0 ? chains[0][0].clone() : knuckles[c - 1].clone();
      for (let k = 0; k < 3; k++) {
        const b = bones[boneOf(c, k)];
        const dir = P[k + 1].clone().sub(P[k]);
        const rot = basis(dir, ref).multiply(b.rest.clone().transpose()); // rest -> posed
        const m = new THREE.Matrix4().makeTranslation(at.x, at.y, at.z).multiply(rot)
          .multiply(new THREE.Matrix4().makeTranslation(-b.a.x, -b.a.y, -b.a.z));
        moves.push(m);
        rots.push(rot);
        at = at.clone().addScaledVector(dir.normalize(), b.len);
      }
    });
    // Skin that ends up inside the thing held presses flat against it, out
    // through the nearest face on the hand's side: the back the palm rests
    // on, or the edges the fingers curl round. Never out through the front,
    // where it would smear over the screen.
    const toHand = pose.toObj.clone().invert();
    const box = grip.box, o = new THREE.Vector3();
    // Fingers that only just reach round the front are taken back in too (the
    // thumb rests on the front, so it keeps its place).
    function squash(v, thumb) {
      if (!box) return;
      o.copy(v).applyMatrix4(pose.toObj);
      // Held by a corner (the file, the pamphlet): a finger that strays in
      // front of the sheet goes back behind it.
      if (grip.fingersBehind && !thumb && o.z > box.min[2] - 0.0008 &&
          o.x > box.min[0] && o.x < box.max[0] + 0.001 && o.y > box.min[1] && o.y < box.max[1]) {
        o.z = box.min[2] - 0.0008;
        v.copy(o).applyMatrix4(toHand);
        return;
      }
      let best = Infinity, axis = -1, to = 0;
      for (let a = 0; a < 3; a++) {
        const lo = o.getComponent(a) - box.min[a];
        const hi = box.max[a] + (a === 2 && !thumb ? 0.0025 : 0) - o.getComponent(a);
        if (lo <= 0 || hi <= 0) return;
        if (lo < best) { best = lo; axis = a; to = box.min[a] - 0.0004; }
        if (a < 2 && hi < best) { best = hi; axis = a; to = box.max[a] + 0.0004; }
      }
      o.setComponent(axis, to);
      v.copy(o).applyMatrix4(toHand);
    }
    const pos = new Float32Array(COUNT * 3), nrm = new Float32Array(COUNT * 3);
    const q = new THREE.Vector3(), n = new THREE.Vector3(), acc = new THREE.Vector3(), accN = new THREE.Vector3();
    for (let i = 0; i < COUNT; i++) {
      acc.set(0, 0, 0); accN.set(0, 0, 0);
      for (const [bi, w] of weights[i]) {
        q.fromArray(rest, i * 3).applyMatrix4(moves[bi]);
        acc.addScaledVector(q, w);
        n.fromArray(restN, i * 3).applyMatrix4(rots[bi]);
        accN.addScaledVector(n, w);
      }
      accN.normalize();
      squash(acc, weights[i].some(([b, w]) => b >= 1 && b <= 3 && w > 0.3));
      pos.set([acc.x, acc.y, acc.z], i * 3);
      nrm.set([accN.x, accN.y, accN.z], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;
    const local = new THREE.Group();
    local.matrixAutoUpdate = false;
    local.matrix.copy(pose.toObj);
    local.add(mesh);
    const group = new THREE.Group();
    group.add(local);
    return { group };
  }
  return { build };
}
