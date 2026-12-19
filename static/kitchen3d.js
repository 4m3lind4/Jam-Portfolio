// Real 3D food for the PeriodT kitchen: the strawberries, milk, egg and
// raspberries on the cutting board, and the steel mixing bowl they go into.
//
// kitchen.js still runs the show. Its scroll timelines move the drawn food
// (now invisible, see .k3d-on in kitchen.css), and every frame this module
// copies where each drawn piece is, and whether it has been cut yet, onto its
// 3D twin. So scrubbing back and forth just works, and with no WebGL the
// drawing is still there.
//
// Nobody gives away a sliced strawberry model, so the knife cuts the whole one
// here: each half is the same mesh clipped by a plane, and the stencil buffer
// fills the open side with a flesh-coloured cap (three.js's clipping-stencil
// technique).
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { MeshoptDecoder } from "./vendor/meshopt_decoder.module.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

const html = document.documentElement;
const MODELS = new URL("./kitchen/models/", import.meta.url);
// How far each piece leans back, so you see a little of its top.
const TILT = 0.3;
const BOWL_TILT = 0.32;
// Real sizes: stage units per metre, so the milk and the egg box are true to
// each other. (The strawberries stay larger than life, so you can see the cut.)
const REAL = 570;

start();

async function start() {
  if (!html.classList.contains("kitchen-on") || !window.gsap) return;
  const pick = (id) => document.querySelector(`#${id} .art--stack[data-produce="cake"]`);
  const board = pick("challenge"), bowl = pick("research"), oven = pick("development"), plate = pick("plated");
  if (!board && !bowl && !oven && !plate) return;
  if (!webgl()) return;
  let kit;
  try {
    kit = await loadKit();
  } catch (e) {
    console.warn("Kitchen 3D skipped:", e);
    return;
  }
  for (const [el, build] of [[board, boardScene], [bowl, bowlScene], [oven, ovenScene], [plate, plateScene]]) {
    if (!el) continue;
    try {
      build(el, kit);
    } catch (e) {
      console.warn("Kitchen 3D skipped:", e);
      el.classList.remove("k3d-on");
    }
  }
}

function webgl() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch (e) {
    return false;
  }
}

// ---------- Models ----------

async function loadKit() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [berry, milk, bowl, eggBox, oven, pan, cake] = await Promise.all(
    ["strawberry.glb", "milk.glb", "bowl.glb", "eggbox.glb", "oven.glb", "pan.glb", "cake.glb"].map((f) => loader.loadAsync(new URL(f, MODELS).href).then(meshes))
  ).then((all) => all.map((list, i) => (i < 5 ? list[0] : list)));

  // The strawberry: tip down, leaves up, 1 tall, centred on its middle.
  fit(berry.geometry, { height: 1, align: "center" });
  berry.geometry.deleteAttribute("normal");
  berry.geometry.computeVertexNormals();
  const berryMat = new THREE.MeshPhysicalMaterial({
    map: berry.material.map,
    roughness: 0.38,
    clearcoat: 0.8,
    clearcoatRoughness: 0.22,
  });

  // The milk: standing on its base, 1 tall.
  fit(milk.geometry, { height: 1, align: "base" });
  const milkMat = milk.material;
  milkMat.side = THREE.FrontSide;
  milkMat.roughness = 0.55;

  // The bowl: 1 across, with its rim at y = 0.
  fit(bowl.geometry, { width: 1, align: "top" });
  const bowlMat = bowl.material;
  // The scan is a dark, worn steel; lift it towards the brushed steel of the counter.
  bowlMat.color = new THREE.Color(2.1, 2.0, 2.05);
  bowlMat.roughness = 0.8;
  bowlMat.envMapIntensity = 2.2;

  // The egg box, in metres, standing on its base.
  fit(eggBox.geometry, { scale: 1, align: "base" });

  // The oven: 2 across, front towards -x. Its door is part of the one mesh,
  // so split it off: the door is the front slab below the control strip.
  const ovenParts = splitDoor(oven.geometry);
  oven.material.depthWrite = true;

  // The cheesecake pan: 1 across, on its base. Its ring is cut down to a
  // shallow tin so the phone in it stays in view.
  fitAll(pan.map((m) => m.geometry), { width: 1, align: "base" });

  // The cake: 1 across, on its base, without the plate it came on.
  const cakeBody = cake.reduce((a, m) => (vol(m.geometry) > vol(a.geometry) ? m : a));
  fit(cakeBody.geometry, { width: 1, align: "base" });
  const cakeMat = new THREE.MeshStandardMaterial({ map: cakeBody.material.map, roughness: 0.62 });

  return {
    berry: berry.geometry, berryMat, berryBox: box(berry.geometry),
    milk: milk.geometry, milkMat, bowl: bowl.geometry, bowlMat, bowlBox: box(bowl.geometry),
    eggBox: eggBox.geometry, eggBoxMat: eggBox.material,
    oven: ovenParts, ovenMat: oven.material,
    pan, cake: cakeBody.geometry, cakeMat, cakeBox: box(cakeBody.geometry),
  };
}

// Every mesh in a glTF, with its node transforms baked in.
function meshes(gltf) {
  const out = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = floatAttributes(o.geometry.clone());
    g.applyMatrix4(o.matrixWorld);
    out.push({ geometry: g, material: o.material, name: o.name });
  });
  if (!out.length) throw new Error("no mesh");
  return out;
}
function vol(g) {
  const s = box(g).getSize(new THREE.Vector3());
  return s.x * s.y * s.z;
}

// The door: triangles whose corners are all on the front face and below the
// control strip. It comes back hinged at its bottom front edge.
function splitDoor(g) {
  const p = g.attributes.position, idx = g.index.array;
  const isDoor = (i) => p.getX(i) < -0.86 && p.getY(i) < 0.52;
  const body = [], door = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    (isDoor(a) && isDoor(b) && isDoor(c) ? door : body).push(a, b, c);
  }
  const part = (list) => {
    const out = g.clone();
    out.setIndex(list);
    return out;
  };
  const doorGeo = part(door);
  const hinge = new THREE.Vector3(-1, -0.99, 0);
  doorGeo.translate(-hinge.x, -hinge.y, -hinge.z);
  return { body: part(body), door: doorGeo, hinge };
}

// Quantized models store positions as small integers; bake them back to
// floats before moving them, or they'd clip at the edge of their range.
function floatAttributes(g) {
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name];
    if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) continue;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  return g;
}

function box(g) {
  g.computeBoundingBox();
  return g.boundingBox.clone();
}

function fitAll(list, opts) {
  const b = new THREE.Box3();
  for (const g of list) b.union(box(g));
  for (const g of list) fit(g, opts, b);
}

function fit(g, { height, width, scale, align }, b = box(g)) {
  const size = b.getSize(new THREE.Vector3());
  const s = scale || (height ? height / size.y : width / Math.max(size.x, size.z));
  const c = b.getCenter(new THREE.Vector3());
  const y = align === "base" ? b.min.y : align === "top" ? b.max.y : c.y;
  g.translate(-c.x, -y, -c.z);
  g.scale(s, s, s);
  g.computeBoundingBox();
  g.computeBoundingSphere();
}

// ---------- A canvas between the two layers of a drawing ----------

// The canvas spans stage x -80..880 and y -620..620 (see .k3d), and world
// units are the drawing's own: x = stage x, y = -stage y.
function makeStage(stack, build) {
  const artBox = stack.querySelector(".art-box");
  const canvas = document.createElement("canvas");
  canvas.className = "k3d";
  canvas.setAttribute("aria-hidden", "true");
  artBox.insertBefore(canvas, artBox.lastElementChild);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, stencil: true });
  renderer.localClippingEnabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.OrthographicCamera(-80, 880, 620, -620, 1, 4000);
  camera.position.z = 2000;

  // The pendant lamp is up and to the left; the burgundy room bounces up from below.
  scene.add(new THREE.HemisphereLight(0xfff1e0, 0x6a0c2e, 1.1));
  const key = new THREE.DirectionalLight(0xfff3d6, 2.6);
  key.position.set(-0.6, 1, 0.9);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff7fab, 1.4);
  rim.position.set(0.9, 0.35, -0.7);
  scene.add(rim);

  const pointer = { x: 0, y: 0, sx: 0 };
  const pin = stack.closest(".scene-pin") || stack;
  pin.addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  });

  // Build functions add hooks here that run once matrices are up to date.
  const st = { scene, afterMatrix: [] };
  const frame = build(st, pointer);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  let visible = false;
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
  }).observe(stack.closest(".scene") || stack);

  const clock = new THREE.Clock();
  let t = 0;
  (function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible) return;
    t += dt;
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-4 * dt));
    key.intensity = 2.6 + Math.sin(t * 0.7) * 0.08;
    frame(dt, t);
    scene.updateMatrixWorld();
    for (const fn of st.afterMatrix) fn();
    renderer.render(scene, camera);
  })();
  stack.classList.add("k3d-on");
  return st;
}

// ---------- Reading the drawing ----------

// Where a point of a drawn group's local space is on the stage now, with the
// group's turn (radians, clockwise on screen) and scale. GSAP writes SVG
// transforms as the element's transform attribute.
function placed(el, x, y) {
  const list = el.transform && el.transform.baseVal;
  const m = list && list.numberOfItems ? list.consolidate().matrix : null;
  if (!m) return { x, y, rot: 0, s: 1 };
  return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, rot: Math.atan2(m.b, m.a), s: Math.hypot(m.a, m.b) };
}
const hidden = (el) => !el || el.style.visibility === "hidden" || parseFloat(el.style.opacity) === 0;
const opacityOf = (el) => (el && el.style.opacity !== "" ? parseFloat(el.style.opacity) : 1);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// Watches a flag: true when it turns on, false when it turns off, else null.
// The first reading only sets the state, so a page opened mid-scroll is quiet.
function edge() {
  let last = null;
  return (v) => {
    const was = last;
    last = v;
    if (was === null || was === v) return null;
    return v;
  };
}

// ---------- Sounds, on the site's sound switch (static/talk.js) ----------
const SOUNDS = new URL("./kitchen/", import.meta.url);
const audio = {};
function sound(name, { volume = 1 } = {}) {
  if (window.JamTalk && !JamTalk.isOn()) return;
  const a = audio[name] || (audio[name] = new Audio(new URL(name + ".m4a", SOUNDS).href));
  clearInterval(a._fade);
  a.volume = volume;
  a.currentTime = 0;
  a.play().catch(() => {});
}
function hush(name) {
  const a = audio[name];
  if (!a || a.paused) return;
  clearInterval(a._fade);
  a._fade = setInterval(() => {
    a.volume = Math.max(0, a.volume - 0.08);
    if (a.volume <= 0) {
      clearInterval(a._fade);
      a.pause();
    }
  }, 30);
}
document.addEventListener("jam:sound", () => {
  if (window.JamTalk && !JamTalk.isOn()) Object.values(audio).forEach((a) => a.pause());
});

// A soft shadow under something sitting on the board.
let blobTex = null;
function blob(rx, ry) {
  if (!blobTex) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(27,2,9,0.6)");
    grad.addColorStop(0.55, "rgba(27,2,9,0.3)");
    grad.addColorStop(1, "rgba(27,2,9,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  m.scale.set(rx * 2, ry * 2, 1);
  m.position.z = -1500;
  m.renderOrder = -1;
  return m;
}

// ---------- The ingredients ----------
// Each is a group with its origin at the bottom middle, and an update(dt, t,
// cut) where cut eases between 0 (whole) and 1 (cut, cracked or poured).

let order = 10;

// The flesh on the cut face of a strawberry: white core, pink, a red rim with seeds.
let fleshTex = null;
function flesh() {
  if (fleshTex) return fleshTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 118, 4, 128, 128, 128);
  grad.addColorStop(0, "#ffe6ea");
  grad.addColorStop(0.16, "#ffb3c2");
  grad.addColorStop(0.4, "#ff5f80");
  grad.addColorStop(0.68, "#ea2445");
  grad.addColorStop(1, "#b80c2a");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  // Pale streaks running out from the core.
  g.strokeStyle = "rgba(255,240,240,0.35)";
  g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * 30, 128 + Math.sin(a) * 34);
    g.lineTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 104);
    g.stroke();
  }
  g.fillStyle = "#ffe27a";
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + 0.2;
    g.beginPath();
    g.ellipse(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112, 2.2, 3.4, a, 0, Math.PI * 2);
    g.fill();
  }
  fleshTex = new THREE.CanvasTexture(c);
  fleshTex.colorSpace = THREE.SRGBColorSpace;
  return fleshTex;
}

function strawberry(kit, H, stage) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(H);
  body.position.y = H / 2;
  root.add(body);
  const bb = kit.berryBox;
  const half = (bb.max.x - bb.min.x) / 2;

  const halves = [-1, 1].map((side) => {
    const g = new THREE.Group();
    body.add(g);
    const local = new THREE.Plane(new THREE.Vector3(side, 0, 0), 0);
    const plane = local.clone();
    const base = (order += 4);

    const stencil = (faces, op) => {
      const m = new THREE.Mesh(kit.berry, new THREE.MeshBasicMaterial({
        side: faces, clippingPlanes: [plane], colorWrite: false, depthWrite: false, depthTest: false,
        stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op,
      }));
      m.renderOrder = base;
      return m;
    };
    g.add(stencil(THREE.BackSide, THREE.IncrementWrapStencilOp), stencil(THREE.FrontSide, THREE.DecrementWrapStencilOp));

    // The cap: an ellipse in the cut plane, drawn only where the stencil says
    // we're looking into the fruit.
    const cap = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({
      map: flesh(), roughness: 0.45, envMapIntensity: 0.4, side: THREE.DoubleSide,
      stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc,
      stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp,
    }));
    cap.rotation.y = -side * Math.PI / 2;
    cap.scale.set((bb.max.z - bb.min.z) / 2, 0.47, 1);
    cap.position.y = -0.05;
    cap.renderOrder = base + 1;
    cap.onAfterRender = (r) => r.clearStencil();
    g.add(cap);

    const skin = kit.berryMat.clone();
    skin.clippingPlanes = [plane];
    const mesh = new THREE.Mesh(kit.berry, skin);
    mesh.renderOrder = base + 2;
    g.add(mesh);

    stage.afterMatrix.push(() => plane.copy(local).applyMatrix4(g.matrixWorld));
    return { g, side };
  });

  let c = 0;
  root.userData.h = H;
  root.userData.update = (dt, t, cut) => {
    c = damp(c, cut, 9, dt);
    for (const { g, side } of halves) {
      // The halves part and fall open, cut face to you.
      g.position.x = side * half * 0.85 * c;
      g.position.y = -0.06 * c;
      g.rotation.y = side * 0.95 * c;
      g.rotation.z = -side * 0.14 * c;
    }
  };
  return root;
}

// An egg turned on a lathe: rounder at the bottom. `from`..`to` (-1..1) picks a
// band of it, and `zig` saws the open edge into a crack.
function eggGeometry(W, H, from = -1, to = 1, zig = 0) {
  const pts = [];
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const u = from + (to - from) * (i / N);
    const r = (W / 2) * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.1 * u);
    pts.push(new THREE.Vector2(Math.max(r, 0.001), (u + 1) * H / 2));
  }
  const SEG = 32;
  const g = new THREE.LatheGeometry(pts, SEG);
  if (zig) {
    const p = g.attributes.position;
    const row = zig > 0 ? N : 0;
    for (let i = 0; i <= SEG; i++) {
      const k = i * (N + 1) + row;
      p.setY(k, p.getY(k) + ((i % SEG) % 2 ? Math.abs(zig) : -Math.abs(zig)));
    }
    g.computeVertexNormals();
  }
  return g;
}
const shellMat = () => new THREE.MeshStandardMaterial({ color: 0xf4e3c8, roughness: 0.55, side: THREE.DoubleSide });

function egg(W = 44, H = 56) {
  const root = new THREE.Group();
  root.add(new THREE.Mesh(eggGeometry(W, H), shellMat()));
  root.userData.h = H;
  root.userData.update = () => {};
  return root;
}

// A six-egg carton, true to size next to the milk, turned a little to show its side.
function eggBox(kit) {
  const root = new THREE.Group();
  const m = new THREE.Mesh(kit.eggBox, kit.eggBoxMat);
  m.scale.setScalar(REAL);
  m.rotation.y = 0.35;
  root.add(m);
  root.userData.h = 0.07 * REAL;
  root.userData.update = () => {};
  return root;
}

// The egg over the bowl: the shell splits along a jagged crack and the yolk
// and white slide out between the halves.
function crackingEgg(W = 44, H = 56) {
  const root = new THREE.Group();
  const SPLIT = 0.12;
  const cup = new THREE.Mesh(eggGeometry(W, H, -1, SPLIT, 3), shellMat());
  const top = new THREE.Mesh(eggGeometry(W, H, SPLIT, 1, -3), shellMat());
  const crack = (SPLIT + 1) * H / 2;
  top.position.y = 0;
  const yolk = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0xffb21f, roughness: 0.2, clearcoat: 1 }));
  const white = new THREE.Mesh(new THREE.SphereGeometry(15, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0xfffaf0, roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.9 }));
  white.scale.set(1.3, 0.5, 1.3);
  const goo = new THREE.Group();
  goo.add(white, yolk);
  yolk.position.y = 4;
  root.add(cup, top, goo);
  let c = 0;
  root.userData.h = H;
  root.userData.update = (dt, t, cut) => {
    c = damp(c, cut, 10, dt);
    cup.position.set(10 * c, -6 * c, 0);
    cup.rotation.z = -0.5 * c;
    top.position.set(-16 * c, 10 * c, 0);
    top.rotation.z = 0.9 * c;
    // The top pivots at the crack, not at the egg's base.
    top.position.y += crack * (1 - Math.cos(0.9 * c)) * 0.6;
    goo.visible = c > 0.08;
    goo.position.set(0, crack - 34 * c, 0);
    goo.scale.setScalar(Math.min(1, c * 1.3));
  };
  return root;
}

function milk(kit, H = 92) {
  const root = new THREE.Group();
  const carton = new THREE.Mesh(kit.milk, kit.milkMat);
  carton.scale.setScalar(H);
  root.add(carton);
  root.userData.h = H;
  root.userData.update = () => {};
  return root;
}

// The carton tips over the bowl and pours a stream of milk.
function pouringMilk(kit, H = 80, stage) {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.position.y = H / 2;
  root.add(pivot);
  const carton = new THREE.Mesh(kit.milk, kit.milkMat);
  carton.scale.setScalar(H);
  carton.position.y = -H / 2;
  pivot.add(carton);
  const spout = new THREE.Object3D();
  spout.position.set(-0.025, 1, 0);
  carton.add(spout);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 1, 12), new THREE.MeshPhysicalMaterial({ color: 0xfffef9, roughness: 0.2, clearcoat: 1 }));
  stream.renderOrder = 1;
  stage.scene.add(stream);
  stream.visible = false;
  const at = new THREE.Vector3();
  let c = 0;
  root.userData.h = H;
  root.userData.update = (dt, t, cut) => {
    c = damp(c, cut, 10, dt);
    pivot.rotation.z = 1.25 * c;
  };
  // The stream hangs from the spout in world space, after things have moved.
  stage.afterMatrix.push(() => {
    const on = root.visible && c > 0.6 && root.parent && root.parent.visible;
    stream.visible = !!on;
    if (!on) return;
    spout.getWorldPosition(at);
    // Down to the top of the batter in the bowl (stage y 350).
    const len = Math.max(0, at.y + 350) * Math.min(1, (c - 0.6) / 0.3);
    stream.position.set(at.x, at.y - len / 2, at.z);
    stream.scale.set(1, len, 1);
    stream.updateMatrixWorld();
  });
  return root;
}

// Raspberries as clusters of glossy drupelets. Cut, they crumble into a heap.
function raspberries(scale = 1, spread = 34) {
  const root = new THREE.Group();
  const berries = [[-16, 11, 4], [16, 11, 2], [0, 26, -6]];
  const PER = 30;
  const count = berries.length * PER;
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(3.6, 10, 8), new THREE.MeshPhysicalMaterial({
    color: 0xb3134d, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.3, sheen: 1, sheenColor: new THREE.Color(0xff8fb8),
  }), count);
  root.add(mesh);
  const from = [], to = [];
  let n = 0;
  for (const [bx, by, bz] of berries) {
    for (let i = 0; i < PER; i++) {
      // Fibonacci points over a dome, leaving the very bottom open.
      const y = 1 - (i / (PER - 1)) * 1.7;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      from.push(new THREE.Vector3(bx + Math.cos(a) * r * 10, by + y * 12, bz + Math.sin(a) * r * 10));
      const rr = Math.sqrt(Math.random()) * spread, aa = Math.random() * Math.PI * 2;
      to.push(new THREE.Vector3(Math.cos(aa) * rr, 3 + Math.random() * 16 * (1 - rr / spread) ** 1.5, Math.sin(aa) * rr * 0.7));
      n++;
    }
  }
  root.scale.setScalar(scale);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
  let c = -1;
  root.userData.h = 40 * scale;
  root.userData.update = (dt, t, cut) => {
    const next = c < 0 ? cut : damp(c, cut, 8, dt);
    if (Math.abs(next - c) < 1e-4) return;
    c = next;
    for (let i = 0; i < n; i++) {
      const k = Math.min(1, Math.max(0, c * 1.4 - (i % PER) / PER * 0.4));
      p.lerpVectors(from[i], to[i], k);
      p.y += Math.sin(Math.PI * k) * 10;
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return root;
}

// What's left in the bowl once the egg and milk are in.
function puddle(rx, color = 0xfffdf6, yolk = false) {
  const root = new THREE.Group();
  const white = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, clearcoat: 1 }));
  white.scale.set(rx, 4, rx * 0.8);
  root.add(white);
  if (yolk) {
    const y = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0xffb21f, roughness: 0.2, clearcoat: 1 }));
    y.scale.y = 0.7;
    y.position.set(3, 3, 2);
    root.add(y);
  }
  root.userData.h = 8;
  root.userData.update = () => {};
  return root;
}

// ---------- 2. The cutting board ----------

function boardScene(stack, kit) {
  makeStage(stack, (stage, pointer) => {
    const scene = stage.scene;
    const slices = [...stack.querySelectorAll(".slice")];
    // Bottom middle of each drawn ingredient, on the board.
    const BASE = 478;
    const items = slices.map((slice, i) => {
      const kind = i % 5;
      const thing = kind === 0 ? eggBox(kit) : kind === 1 ? milk(kit, 0.254 * REAL) : kind === 3 ? raspberries(1.2, 30) : strawberry(kit, 72, stage);
      const tilt = new THREE.Group();
      tilt.rotation.x = TILT;
      const spin = new THREE.Group();
      spin.add(thing);
      tilt.add(spin);
      const holder = new THREE.Group();
      holder.add(tilt);
      const shadow = blob(kind === 1 ? 30 : kind === 0 ? 52 : 34, 7);
      holder.add(shadow);
      shadow.position.y = 2;
      scene.add(holder);
      return { slice, whole: slice.querySelector(".whole"), cx: 130 + i * 110 + 40, holder, spin, thing, phase: i * 1.7 };
    });
    return function frame(dt, t) {
      for (const it of items) {
        const at = placed(it.slice, it.cx, BASE);
        it.holder.position.set(at.x, -at.y, 0);
        // Alive: a slow sway, turning to look at the pointer, and a little
        // spin when you point at it (kitchen.js lifts the hovered slice).
        const lift = Math.max(0, BASE - at.y) / 8;
        it.spin.rotation.y = Math.sin(t * 0.6 + it.phase) * 0.14 + pointer.sx * 0.35 + lift * Math.sin(t * 4) * 0.3;
        it.thing.userData.update(dt, t, hidden(it.whole) ? 1 : 0);
      }
    };
  });
}

// ---------- 3. The mixing bowl ----------

function bowlScene(stack, kit) {
  makeStage(stack, (stage, pointer) => {
    const scene = stage.scene;
    // The steel bowl, sized and placed over the drawn one: rim 428 across,
    // centred at (400, 340).
    const bowl = new THREE.Group();
    bowl.position.set(400, -338, 0);
    bowl.rotation.x = BOWL_TILT;
    const D = 418;
    const shell = new THREE.Mesh(kit.bowl, kit.bowlMat);
    shell.scale.setScalar(D);
    bowl.add(shell);
    scene.add(bowl);
    const depth = (kit.bowlBox.max.y - kit.bowlBox.min.y) * D;

    // The batter: a pink pool that fills as the whisk turns.
    const FILL = -depth * 0.32;
    const batterMat = new THREE.MeshPhysicalMaterial({ color: 0xff5a96, roughness: 0.3, clearcoat: 0.6, transparent: true, opacity: 0, map: swirlTexture() });
    const batter = new THREE.Mesh(new THREE.CircleGeometry(D * 0.43, 64), batterMat);
    batter.rotation.x = -Math.PI / 2;
    batter.position.y = FILL;
    batter.renderOrder = 2;
    bowl.add(batter);

    // What's in the bowl before mixing, on the pool's surface.
    const SPOTS = [[-70, 10], [70, -6], [0, 24], [40, 30], [-45, 32]];
    const ins = [puddle(26, 0xfffdf6, true), puddle(38, 0xfffef9), strawberry(kit, 44, stage), raspberries(0.75, 24), strawberry(kit, 44, stage)];
    ins.forEach((it, i) => {
      it.position.set(SPOTS[i][0], FILL, SPOTS[i][1]);
      it.rotation.x = -BOWL_TILT * 0.5;
      it.visible = false;
      bowl.add(it);
    });

    // The ingredients falling in. Their centres follow the drawn chips.
    const chips = [...stack.querySelectorAll(".chip")];
    const inside = [...stack.querySelectorAll(".bowl-in .in")];
    const falling = chips.map((chip, i) => {
      const kind = i % 5;
      const thing = kind === 0 ? crackingEgg(48, 62) : kind === 1 ? pouringMilk(kit, 0.254 * REAL, stage) : kind === 3 ? raspberries(1.05) : strawberry(kit, 56, stage);
      const tilt = new THREE.Group();
      tilt.rotation.x = TILT;
      tilt.add(thing);
      // The milk is tall, so it stands on top of its label rather than over it.
      const standing = kind === 1;
      thing.position.y = standing ? 0 : -thing.userData.h / 2;
      const spin = new THREE.Group();
      spin.add(tilt);
      scene.add(spin);
      const x = +chip.dataset.x, y = +chip.dataset.y;
      return { chip, whole: chip.querySelector(".whole"), x, y: standing ? y - 18 : y - 44, spin, thing, phase: i, kind };
    });
    const crack = edge(), pour = edge();

    const batterEl = stack.querySelector(".batter");
    const swirlEl = stack.querySelector(".swirl");
    return function frame(dt, t) {
      for (const f of falling) {
        const show = !hidden(f.chip);
        f.spin.visible = show;
        if (!show) continue;
        const at = placed(f.chip, f.x, f.y);
        f.spin.position.set(at.x, -at.y, 0);
        f.spin.rotation.z = -at.rot;
        f.spin.rotation.y = Math.sin(t * 0.8 + f.phase) * 0.2 + pointer.sx * 0.3;
        f.spin.scale.setScalar(at.s);
        const cut = !!f.whole && hidden(f.whole);
        f.thing.userData.update(dt, t, cut ? 1 : 0);
        if (f.kind === 0 && crack(cut)) sound("crack");
        if (f.kind === 1) {
          const p = pour(cut);
          if (p) sound("pour", { volume: 0.7 });
          else if (p === false) hush("pour");
        }
      }
      ins.forEach((it, i) => {
        const op = opacityOf(inside[i]);
        it.visible = op > 0.02;
        if (!it.visible) return;
        // As the batter comes in, each one sinks into it.
        it.position.y = FILL - (1 - op) * 10;
        it.scale.setScalar(0.6 + 0.4 * op);
        it.userData.update(dt, t, i === 2 || i === 4 || i === 3 ? 1 : 0);
      });
      batterMat.opacity = Math.min(1, opacityOf(batterEl));
      batter.visible = batterMat.opacity > 0.01;
      // The pool turns while the whisk is in, and keeps drifting after.
      batter.rotation.z += dt * (0.15 + 2.2 * opacityOf(swirlEl) * (batterMat.opacity < 0.98 ? 1 : 0.2));
    };
  });
}

// The batter's surface: pink with paler swirls folded through it.
function swirlTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, "#ffd0e0");
  grad.addColorStop(0.6, "#ff8fb6");
  grad.addColorStop(1, "#ff5a96");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(255,230,238,0.7)";
  g.lineCap = "round";
  for (let k = 0; k < 3; k++) {
    g.lineWidth = 7 - k * 2;
    g.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.05) {
      const r = 10 + a * 7 + k * 6;
      const x = 128 + Math.cos(a + k * 2.1) * r, y = 128 + Math.sin(a + k * 2.1) * r;
      a ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- 4. The oven ----------
// The Beko oven stands where the drawn one was. Its display shows the stage
// (LOW-FI, MID-FI, FINAL), its knobs carry the drawn dials' marks, and it
// glows while it bakes. The phone goes in standing in a shallow cheesecake
// pan of the pink batter from the bowl, turns from low-fi to mid-fi, then
// melts into the batter as it rises into the strawberry cake.

const OVEN = { x: 470, y: 322, size: 200, yaw: -0.2, pitch: 0.1 };
// Where things are on the oven's front, in its own units (front is x = -1).
const DISPLAY = { y: 0.775, z: 0, w: 0.4, h: 0.2 };
const KNOBS = [-0.29, 0.29];

function ovenScene(stack, kit) {
  const doorEl = stack.querySelector(".door");
  const trayEl = stack.querySelector(".tray");
  const stages = ["lo", "mid", "hi"].map((k) => stack.querySelector(".stage-" + k));
  const heatEl = stack.querySelector(".oven-heat");
  const lampEl = stack.querySelector(".oven-lamp");
  const dials = [...stack.querySelectorAll(".dial")];
  const marks = dials.map((d) => d.querySelector(".dial-mark"));
  const loEl = trayEl.querySelector(".ph-lo"), midEl = trayEl.querySelector(".ph-mid");
  const href = (el) => el && el.querySelector("image") && el.querySelector("image").getAttribute("href");

  makeStage(stack, (stage) => {
    const scene = stage.scene;
    const root = new THREE.Group();
    root.position.set(OVEN.x, -OVEN.y, 0);
    root.rotation.set(OVEN.pitch, OVEN.yaw, 0);
    scene.add(root);
    // The model's front is -x; turn it to face you.
    const oven = new THREE.Group();
    oven.rotation.y = Math.PI / 2;
    oven.scale.setScalar(OVEN.size);
    root.add(oven);
    oven.add(new THREE.Mesh(kit.oven.body, kit.ovenMat));
    const door = new THREE.Group();
    door.position.copy(kit.oven.hinge);
    door.add(new THREE.Mesh(kit.oven.door, kit.ovenMat));
    oven.add(door);

    // The display, over the model's own clock.
    const disp = displayTexture();
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(DISPLAY.w, DISPLAY.h), new THREE.MeshBasicMaterial({ map: disp.tex, toneMapped: false }));
    screen.rotation.y = -Math.PI / 2;
    screen.position.set(-1.006, DISPLAY.y, DISPLAY.z);
    oven.add(screen);

    // A mark on each knob, turned as the drawn dial marks are.
    const knobs = KNOBS.map((z) => {
      const k = new THREE.Group();
      k.position.set(-1.004, DISPLAY.y, z);
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.045, 0.012), new THREE.MeshBasicMaterial({ color: 0xff2d6f }));
      tick.position.y = 0.035;
      k.add(tick);
      oven.add(k);
      return k;
    });

    // Inside: the heat (an orange glow and light) and the lamp.
    const inside = new THREE.Vector3(-0.2, -0.3, 0);
    const heatLight = new THREE.PointLight(0xff7a3c, 0, 0, 0);
    const lampLight = new THREE.PointLight(0xfff0c4, 0, 0, 0);
    heatLight.position.copy(inside);
    lampLight.position.set(0.2, 0.35, 0);
    oven.add(heatLight, lampLight);
    // The glow sits just behind the door glass. The oven is one see-through
    // mesh, so the glow skips the depth test and is drawn last, over the window.
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.05), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
    glow.rotation.y = -Math.PI / 2;
    glow.position.set(-0.8, -0.22, 0);
    glow.renderOrder = 50;
    oven.add(glow);

    // The pan, the batter, the phone and the cake that comes out of it.
    const pan = cakePan(kit, href(loEl), href(midEl) || href(loEl));
    scene.add(pan.group);
    const start = new THREE.Vector3(150, -470, 330);
    const front = new THREE.Vector3(OVEN.x, -470, 330);
    const end = new THREE.Vector3();

    const ding = edge();
    let dialsMoved = false;
    let lastStage = "";
    return function frame(dt, t) {
      // The door: the drawn one flips from scaleY 1 (shut) to -0.2 (open).
      const sy = gsap.getProperty(doorEl, "scaleY");
      door.rotation.z = THREE.MathUtils.clamp((1 - sy) / 1.2, 0, 1) * 1.45;

      // Which stage the display shows.
      const ops = stages.map(opacityOf);
      const now = ["LOW-FI", "MID-FI", "FINAL"][ops.indexOf(Math.max(...ops))];
      if (now !== lastStage) disp.draw((lastStage = now));
      if (ding(ops[2] > 0.5)) sound("ding", { volume: 0.6 });

      marks.forEach((m, i) => m && (knobs[i].rotation.x = THREE.MathUtils.degToRad(gsap.getProperty(m, "rotation"))));
      const heat = opacityOf(heatEl), lamp = opacityOf(lampEl);
      heatLight.intensity = heat * 3.5 * (1 + Math.sin(t * 9) * 0.06);
      lampLight.intensity = lamp * 9;
      glow.material.opacity = heat * 0.55 * (1 + Math.sin(t * 7) * 0.05) + lamp * 0.3;
      glow.visible = glow.material.opacity > 0.01;

      // The tray: from the counter on the left (x 60) into the oven (x 410).
      const p = THREE.MathUtils.clamp((gsap.getProperty(trayEl, "x") - 60) / 350, 0, 1);
      oven.localToWorld(end.copy(inside).setY(-0.62));
      if (p < 0.6) pan.group.position.lerpVectors(start, front, p / 0.6);
      else pan.group.position.lerpVectors(front, end, (p - 0.6) / 0.4);
      pan.group.scale.setScalar(1 - 0.15 * Math.max(0, (p - 0.6) / 0.4));

      // Low-fi gives way to mid-fi, then mid-fi melts into the cake.
      const lo = opacityOf(loEl), mid = opacityOf(midEl);
      pan.update(dt, t, 1 - lo, lo < 0.02 ? 1 - mid : 0);

      // The drawn dials stay the click targets: move them onto the knobs.
      if (!dialsMoved) {
        dialsMoved = true;
        root.updateMatrixWorld(true);
        const w = new THREE.Vector3();
        dials.forEach((d, i) => {
          knobs[i].getWorldPosition(w);
          const c = i ? 640 : 300;
          d.setAttribute("transform", `translate(${(w.x - c).toFixed(1)} ${(-w.y - 153).toFixed(1)})`);
        });
      }
    };
  });
}

// The pan with its batter and the phone standing in it. `update(dt, t, mix,
// melt)`: mix runs low-fi to mid-fi; melt runs mid-fi into the cake.
function cakePan(kit, loHref, midHref) {
  const D = 200, WALL = 0.3;
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.rotation.x = 0.32;
  group.add(tilt);
  const tin = new THREE.Group();
  tin.scale.set(D, D, D);
  for (const { geometry, material } of kit.pan) tin.add(new THREE.Mesh(geometry, material));
  tin.scale.y = D * WALL;
  tilt.add(tin);
  const rim = box(kit.pan[0].geometry).max.y * D * WALL;
  const inner = D * 0.47;

  // The batter, poured nearly to the top.
  const batterMat = new THREE.MeshPhysicalMaterial({ color: 0xff9cbf, map: swirlTexture(), roughness: 0.28, clearcoat: 0.7 });
  const batter = new THREE.Mesh(new THREE.CircleGeometry(inner, 64), batterMat);
  batter.rotation.x = -Math.PI / 2;
  batter.position.y = rim * 0.78;
  tilt.add(batter);

  // The phone, standing in the batter.
  const PW = 88, PH = 180;
  const loader = new THREE.TextureLoader();
  const tex = (h) => {
    const t = loader.load(h, () => (phoneMat.uniforms[t === loTex ? "aspLo" : "aspMid"].value = t.image.width / t.image.height));
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const phoneMat = new THREE.ShaderMaterial({
    uniforms: {
      lo: { value: null }, mid: { value: null }, aspLo: { value: 0.5 }, aspMid: { value: 0.5 },
      mixv: { value: 0 }, melt: { value: 0 }, size: { value: new THREE.Vector2(PW, PH) },
    },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D lo, mid; uniform float aspLo, aspMid, mixv, melt; uniform vec2 size; varying vec2 vUv;
      vec2 cover(vec2 uv, float asp) {
        float plane = size.x / size.y;
        return asp > plane ? vec2(0.5 + (uv.x - 0.5) * plane / asp, uv.y) : vec2(uv.x, 0.5 + (uv.y - 0.5) * asp / plane);
      }
      void main() {
        vec2 p = (vUv - 0.5) * size;
        float r = 13.0;
        vec2 q = abs(p) - (size * 0.5 - r);
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
        if (d > 0.0) discard;
        // Melting from the bottom up, in drips.
        float drip = 0.05 * sin(vUv.x * 31.0) + 0.04 * sin(vUv.x * 13.0 + 1.7);
        float line = melt * 1.2 - 0.08 + drip * melt;
        if (vUv.y < line) discard;
        vec3 a = texture2D(lo, cover(vUv, aspLo)).rgb;
        vec3 b = texture2D(mid, cover(vUv, aspMid)).rgb;
        vec3 col = mix(a, b, mixv);
        col = mix(col, vec3(0.012, 0.006, 0.009), smoothstep(-5.0, -3.5, d));
        col = mix(col, vec3(1.0, 0.33, 0.55), smoothstep(line + 0.14, line, vUv.y) * step(0.001, melt));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const loTex = tex(loHref), midTex = tex(midHref);
  phoneMat.uniforms.lo.value = loTex;
  phoneMat.uniforms.mid.value = midTex;
  const phone = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), phoneMat);
  tilt.add(phone);
  const standY = batter.position.y + PH / 2 - 14;

  // The cake that rises out of the batter as the phone melts in.
  const cake = new THREE.Mesh(kit.cake, kit.cakeMat);
  cake.scale.setScalar(inner * 2);
  cake.position.y = rim * 0.2;
  cake.visible = false;
  tilt.add(cake);

  function update(dt, t, mix, melt) {
    phoneMat.uniforms.mixv.value = mix;
    phoneMat.uniforms.melt.value = melt;
    phone.position.y = standY - melt * PH * 0.35;
    phone.visible = melt < 0.98;
    const rise = THREE.MathUtils.smoothstep(melt, 0.25, 1);
    cake.visible = rise > 0.01;
    cake.scale.y = inner * 2 * Math.max(0.02, rise);
    batter.visible = rise < 0.9;
    batter.rotation.z += dt * 0.25;
  }
  return { group, update };
}

function displayTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const font = getComputedStyle(document.body).fontFamily;
  return {
    tex,
    draw(text) {
      g.fillStyle = "#120308";
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = "#ff7ea8";
      g.font = `700 52px ${font}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, 128, 68);
      tex.needsUpdate = true;
    },
  };
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 76, 4, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,210,122,1)");
  grad.addColorStop(0.5, "rgba(255,92,110,0.55)");
  grad.addColorStop(1, "rgba(122,15,51,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// ---------- 5. The finished cake, sliced on the plate ----------
// The same strawberry cake, cut down the middle: each half is the cake
// clipped by a plane, with a face of sponge, cream and strawberry over the
// cut. The halves follow the drawn ones off to the sides, and the app is
// underneath.

function plateScene(stack, kit) {
  const halvesEl = [stack.querySelector(".cake--left"), stack.querySelector(".cake--right")];
  const seam = stack.querySelector(".seam");
  makeStage(stack, (stage) => {
    const scene = stage.scene;
    const D = 390;
    const h = (kit.cakeBox.max.y - kit.cakeBox.min.y);
    const face = spongeTexture();
    const halves = [-1, 1].map((side, k) => {
      const holder = new THREE.Group();
      scene.add(holder);
      const tilt = new THREE.Group();
      tilt.rotation.x = 0.78;
      holder.add(tilt);
      const half = new THREE.Group();
      half.scale.setScalar(D);
      tilt.add(half);
      const body = new THREE.Group();
      body.position.y = -h / 2;
      half.add(body);
      const local = new THREE.Plane(new THREE.Vector3(side, 0, 0), 0);
      const plane = local.clone();
      const mat = kit.cakeMat.clone();
      mat.clippingPlanes = [plane];
      body.add(new THREE.Mesh(kit.cake, mat));
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(0.985, h * 0.84), new THREE.MeshStandardMaterial({ map: face, roughness: 0.7 }));
      cap.rotation.y = -side * Math.PI / 2;
      cap.position.y = h * 0.42;
      body.add(cap);
      stage.afterMatrix.push(() => plane.copy(local).applyMatrix4(body.matrixWorld));
      return { holder, half, side, el: halvesEl[k] };
    });
    let c = 0;
    return function frame(dt) {
      c = damp(c, opacityOf(seam) > 0.5 ? 1 : 0, 8, dt);
      for (const { holder, half, side, el } of halves) {
        if (!el) continue;
        const at = placed(el, 400, 285);
        holder.position.set(at.x, -at.y, 0);
        holder.rotation.z = -at.rot;
        holder.scale.setScalar(at.s);
        // Once cut, each half turns its cut face a little towards you.
        half.position.x = side * 0.01 * D * c;
        half.rotation.y = side * 0.32 * c;
      }
    };
  });
}

// A slice through the cake: sponge, cream and strawberry layers.
function spongeTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  const bands = [[0, 0.3, "#f2cf96"], [0.3, 0.4, "#fff6f1"], [0.4, 0.52, "#ff7aa0"], [0.52, 0.62, "#fff6f1"], [0.62, 0.92, "#f5d6a2"], [0.92, 1, "#fff3f6"]];
  for (const [a, b, col] of bands) {
    g.fillStyle = col;
    g.fillRect(0, 128 * (1 - b), 256, 128 * (b - a) + 1);
  }
  // Air in the sponge, and strawberry pieces in the jam layer.
  for (let i = 0; i < 260; i++) {
    const y = Math.random() * 128;
    const band = 1 - y / 128;
    if ((band > 0.3 && band < 0.62) || band > 0.92) continue;
    g.fillStyle = "rgba(190,140,80,0.35)";
    g.beginPath();
    g.arc(Math.random() * 256, y, 0.8 + Math.random() * 1.4, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#d8173f";
  for (let i = 0; i < 18; i++) {
    g.beginPath();
    g.ellipse(8 + i * 14 + Math.random() * 4, 128 * (1 - 0.46), 5, 4, 0, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
