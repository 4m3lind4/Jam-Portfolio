// The living room in 3D (three.js). A real-sized phone on a stand, Jam's
// file and her tri-fold pamphlet sit on a coffee table in front of the room
// illustration, lit by the lamp and the window. Picking something up lifts
// it off the table into your hands; putting it down sets it back.
//
// The HTML from the 2D page does the talking: the phone's screen (with its
// green answer button), the open file and the open pamphlet are pinned onto
// their 3D objects every frame with a CSS matrix3d, so they stay crisp,
// clickable and readable. static/about.js still decides which view is on;
// this file only draws it. Without WebGL, on small screens and with reduced
// motion, the page keeps the flat 2D room.
import * as THREE from "./vendor/three.module.min.js";
import { buildHand, cornerGrip, skinMaterials } from "./hand3d.js";
import { loadScanHand } from "./hand-scan.js";
import { paintHTML } from "./paint-html.js";
import { PHONE, buildPhone, roundedPlane, roundedSlab, quadMatrix } from "./phone3d.js";

const room = document.querySelector(".room");
const JR = window.JamRoom;
const NARROW = matchMedia("(max-width: 820px), (max-aspect-ratio: 1/1)");
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)");

function canRun() {
  if (!room || !JR || NARROW.matches || REDUCED.matches) return false;
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch (e) {
    return false;
  }
}


// ---------------------------------------------------------------- helpers
const BASE = new URL(".", import.meta.url).href;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smooth = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };

function loadImage(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
}
function texture(img, raw) {
  const t = new THREE.Texture(img);
  t.colorSpace = raw ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function mesh(geo, mat, opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.receive !== false;
  return m;
}
function setLayer(obj, layer) {
  obj.traverse((o) => { o.layers.set(layer); });
}
function enableLayer(obj, layer, on) {
  obj.traverse((o) => { if (on) o.layers.enable(layer); else o.layers.disable(layer); });
}

// ---------------------------------------------------------------- sizes
// Metres. The phone is a real phone; everything else is to scale with it.
const TABLE = { w: 0.74, d: 0.42, top: 0.42, t: 0.034 };
const FILE_H = 0.24;
const FU = FILE_H / 466; // one Figma pixel of the file
const PAMPH_H = 0.2; // a DL tri-fold, folded
const PAMPH_PX = [575.6, 505.4]; // the pamphlet in Figma (Open three-panel pamphlet)
const PU = PAMPH_H / PAMPH_PX[1]; // one Figma pixel of the pamphlet
const PANEL_W = (PAMPH_PX[0] / 3) * PU;

// Where each thing goes when held, in Figma frame pixels (the panels beside
// it are laid out on that frame).
const TARGET = {
  phone: { x: 181, y: 155, w: 322.956, h: 675.95 },
  file: { x: 342, y: 160, w: 828, h: 466 },
  // Up close, 1.35x the Figma pamphlet, to read it properly.
  pamphlet: { x: 367.47, y: 158, w: 777.06, h: 682.29 },
};

// ---------------------------------------------------------------- start
async function start() {
  room.classList.add("room-3d");
  JR.fit();

  const ROOM = BASE + "about/room/";
  const carSrc = room.querySelector(".ride-car img")?.src || BASE + "about/car.webp";
  const [roomImg, rideImg, carImg, posterImg, avatarImg, answerImg, endImg, signalImg, batteryImg] = await Promise.all([
    loadImage(ROOM + "room.webp"),
    loadImage(ROOM + "ride-view.webp"),
    loadImage(carSrc),
    loadImage(ROOM + "caller-poster.png"),
    loadImage(ROOM + "caller-avatar.png"),
    loadImage(ROOM + "handset-answer.svg"),
    loadImage(ROOM + "handset-end.svg"),
    loadImage(ROOM + "status-signal.svg"),
    loadImage(ROOM + "status-battery.svg"),
  ]);
  await Promise.all(["600 30px Inter", "500 30px Inter", "51px Allura"].map((f) => document.fonts.load(f).catch(() => {})));

  // ---- renderer, camera
  const canvas = document.createElement("canvas");
  canvas.className = "room-canvas";
  canvas.setAttribute("aria-hidden", "true");
  room.prepend(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  renderer.setClearColor(0x2b1a22, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 30);
  const CAM = { pos: new THREE.Vector3(0, 1.02, 1.34), target: new THREE.Vector3(0, 0.37, 0.0) };
  const lookAt = new THREE.Vector3();
  const lookOff = new THREE.Vector3();
  scene.add(camera);

  // ---- the room picture, filling the window, with living light on it
  const backdropMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uRoom: { value: texture(roomImg, true) },
      uRide: { value: texture(rideImg, true) },
      uCar: { value: texture(carImg, true) },
      uView: { value: new THREE.Vector2(1, 1) },
      uDpr: { value: 1 },
      uScale: { value: 1 },
      uOff: { value: new THREE.Vector2() },
      uTime: { value: 0 },
      uShade: { value: 0 },
      uDusk: { value: 0 },
      uRideMix: { value: 0 },
      uCarX: { value: -540 },
      uCarY: { value: 0 },
      uCarHover: { value: 0 },
    },
    vertexShader: `void main() { gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uRoom, uRide, uCar;
      uniform vec2 uView, uOff;
      uniform float uDpr, uScale, uTime, uShade, uDusk, uRideMix, uCarX, uCarY, uCarHover;
      float carA(vec2 cu) {
        if (cu.x < 0.0 || cu.x > 1.0 || cu.y < 0.0 || cu.y > 1.0) return 0.0;
        return texture2D(uCar, vec2(cu.x, 1.0 - cu.y)).a;
      }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(float x) { float i = floor(x); float f = fract(x); return mix(hash(vec2(i, 1.7)), hash(vec2(i + 1.0, 1.7)), f * f * (3.0 - 2.0 * f)); }
      void main() {
        vec2 v = gl_FragCoord.xy / uDpr;
        v.y = uView.y - v.y;
        vec2 st = (v - uOff) / uScale;                      // Figma frame pixels
        vec2 uv = clamp(st / vec2(1512.0, 982.0), 0.0, 1.0);
        vec3 col = texture2D(uRoom, vec2(uv.x, 1.0 - uv.y)).rgb;

        // The street through the window, and the car on it.
        vec2 wu = (st - vec2(926.0, 66.0)) / vec2(505.0, 389.0);
        if (uRideMix > 0.001 && wu.x >= 0.0 && wu.x <= 1.0 && wu.y >= 0.0 && wu.y <= 1.0) {
          vec3 rv = texture2D(uRide, vec2(wu.x, 1.0 - wu.y)).rgb;
          vec2 sh = (st - vec2(959.0 + uCarX + 205.5, 429.5)) / vec2(205.5, 9.5);
          rv *= 1.0 - 0.35 * smoothstep(1.0, 0.2, length(sh));
          vec2 cu = (st - vec2(940.0 + uCarX, 243.0 + uCarY)) / vec2(470.0, 181.89);
          // Hovered: the room's outline round the car (#FFC2D6 on #330D1B).
          if (uCarHover > 0.001) {
            float r3 = 0.0, r5 = 0.0;
            for (int i = 0; i < 16; i++) {
              float a = float(i) * 0.3927;
              vec2 d = vec2(cos(a), sin(a)) / vec2(470.0, 181.89);
              r3 = max(r3, carA(cu + d * 2.75));
              r5 = max(r5, carA(cu + d * 5.0));
            }
            vec3 ol = mix(vec3(0.2, 0.051, 0.106), vec3(1.0, 0.761, 0.839), smoothstep(0.3, 0.7, r3));
            rv = mix(rv, ol, smoothstep(0.3, 0.7, max(r3, r5)) * uCarHover);
          }
          if (cu.x >= 0.0 && cu.x <= 1.0 && cu.y >= 0.0 && cu.y <= 1.0) {
            vec4 c = texture2D(uCar, vec2(cu.x, 1.0 - cu.y));
            rv = mix(rv, c.rgb, c.a);
          }
          col = mix(col, rv, uRideMix);
        }

        // The lamp: a warm glow that breathes, with the odd flicker.
        vec2 lp = (st - vec2(118.0, 240.0)) / vec2(250.0, 330.0);
        float lamp = exp(-dot(lp, lp) * 2.2);
        float flick = 0.9 + 0.07 * sin(uTime * 1.3) + 0.05 * (noise(uTime * 9.0) - 0.5);
        col += vec3(1.0, 0.74, 0.45) * lamp * 0.11 * flick;

        // Afternoon sun through the window, falling across the floor.
        vec2 dir = normalize(vec2(-0.62, 1.0));
        vec2 rel = st - vec2(1230.0, 250.0);
        float along = dot(rel, dir);
        float across = dot(rel, vec2(dir.y, -dir.x));
        float beam = smoothstep(0.0, 160.0, along) * smoothstep(1050.0, 380.0, along) * smoothstep(300.0, 40.0, abs(across + along * 0.12));
        float drift = 0.65 + 0.35 * sin(across * 0.022 + uTime * 0.35) * sin(along * 0.008 - uTime * 0.21);
        col += vec3(1.0, 0.85, 0.6) * beam * drift * 0.085 * (1.0 - uDusk);

        // A slow sky shimmer in the window glass.
        vec2 gu = (st - vec2(926.0, 66.0)) / vec2(505.0, 389.0);
        if (gu.x > 0.0 && gu.x < 1.0 && gu.y > 0.0 && gu.y < 1.0) col += vec3(1.0, 0.95, 0.85) * 0.03 * (0.5 + 0.5 * sin(uTime * 0.5 + gu.x * 3.0));

        // Close-ups: the room dims (Figma: Warm room shade, #210f1b at 31%).
        col = mix(col, vec3(0.129, 0.059, 0.106), uShade * 0.31);
        // The pick-up: dusk gathers at the bottom (Figma: Rectangle 11).
        col = mix(col, vec3(0.2, 0.129, 0.176), uDusk * smoothstep(489.0, 986.0, st.y));

        vec2 q = v / uView - 0.5;
        col *= 1.0 - dot(q, q) * 0.5;
        col += (hash(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.018;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backdropMat);
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -10;
  scene.add(backdrop);

  // Stage pixel -> window pixel for the backdrop (it fills the window).
  const bd = { scale: 1, x: 0, y: 0 };
  function stageToView(x, y) { return [bd.x + x * bd.scale, bd.y + y * bd.scale]; }

  // ---- lights
  const hemi = new THREE.HemisphereLight(0xffe9d6, 0x5a3b30, 1.25);
  const sun = new THREE.DirectionalLight(0xffdcb4, 2.3);
  sun.position.set(1.4, 2.1, -0.9);
  sun.target.position.set(0, TABLE.top, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -0.7, right: 0.7, top: 0.7, bottom: -0.7, near: 0.5, far: 5 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.01;
  sun.shadow.radius = 5;
  const lamp = new THREE.PointLight(0xffc183, 1.6, 5, 1.4);
  lamp.position.set(-1.3, 1.35, -0.7);
  const fill = new THREE.DirectionalLight(0xffeef4, 0.55);
  fill.position.set(-0.3, 0.9, 1.6);
  [hemi, sun, sun.target, lamp, fill].forEach((l) => { l.layers.enableAll(); scene.add(l); });

  // The floor only catches the table's shadow, on top of the picture's rug.
  const floor = mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShadowMaterial({ opacity: 0.3 }), { cast: false });
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // ---- the coffee table
  const wood = (() => {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#9a6844"); grad.addColorStop(1, "#865636");
    g.fillStyle = grad; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 90; i++) {
      const y = Math.random() * 512;
      g.strokeStyle = `rgba(${Math.random() < 0.5 ? "60,32,18" : "190,140,100"},${0.05 + Math.random() * 0.1})`;
      g.lineWidth = 1 + Math.random() * 3;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x * 0.006 + i) * 6 + (Math.random() - 0.5) * 2);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  })();
  const table = new THREE.Group();
  const topGeo = roundedSlab(TABLE.w, TABLE.d, 0.06, TABLE.t, 0.008);
  { // planar UVs across the top
    const p = topGeo.attributes.position, uv = topGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / TABLE.w + 0.5, p.getY(i) / TABLE.d + 0.5);
  }
  const top = mesh(topGeo, new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0.02 }));
  top.rotation.x = -Math.PI / 2;
  top.position.y = TABLE.top - TABLE.t / 2;
  table.add(top);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x6b4128, roughness: 0.6 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = mesh(new THREE.CylinderGeometry(0.017, 0.011, TABLE.top - TABLE.t, 14), legMat);
    leg.position.set(x * (TABLE.w / 2 - 0.075), (TABLE.top - TABLE.t) / 2, z * (TABLE.d / 2 - 0.07));
    leg.rotation.z = x * 0.07;
    leg.rotation.x = -z * 0.07;
    table.add(leg);
  }
  scene.add(table);


  // ---- the phone
  function phoneScreenCanvas() {
    const c = document.createElement("canvas");
    c.width = 646; c.height = 1352;
    return c;
  }
  // The call buttons' icons (as on the phone in your hand), 24-unit boxes.
  const ICON = {
    speaker: [["M4 9.5h3.5L12 5.5v13l-4.5-4H4z", "fill"], ["M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11", "stroke"]],
    mute: [["M4 9.5h3.5L12 5.5v13l-4.5-4H4z", "fill"], ["M16 9.5l5 5m0-5l-5 5", "stroke"]],
    skip: [["M5 6.5l7.5 5.5L5 17.5zM12.5 6.5L20 12l-7.5 5.5z", "fill"]],
  };
  function drawIcon(g, name, x, y, size, color) {
    g.save();
    g.translate(x - size / 2, y - size / 2);
    g.scale(size / 24, size / 24);
    g.fillStyle = g.strokeStyle = color;
    g.lineWidth = 1.8;
    g.lineCap = "round";
    for (const [d, how] of ICON[name]) { const p = new Path2D(d); if (how === "fill") g.fill(p); else g.stroke(p); }
    g.restore();
  }
  // Wrap text to a width, at most `max` lines (the last one cut with …).
  function wrap(g, text, width, max) {
    const words = text.split(/\s+/), lines = [];
    let line = "";
    for (const w of words) {
      const t = line ? line + " " + w : w;
      if (g.measureText(t).width > width && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    if (lines.length > max) {
      lines.length = max;
      let last = lines[max - 1];
      while (last && g.measureText(last + "…").width > width) last = last.replace(/\s*\S+$/, "");
      lines[max - 1] = last + "…";
    }
    return lines;
  }
  // talk: the line Jam's on ({ heading, text, speaking, speaker }), shown in
  // her bubble just as on the phone in your hand.
  function drawPhone(c, answered, talk) {
    const g = c.getContext("2d");
    const k = 2;
    g.clearRect(0, 0, c.width, c.height);
    g.save();
    roundRect(g, 0, 0, c.width, c.height, 33.047 * k);
    g.clip();
    const bg = g.createLinearGradient(0, 0, 0, c.height);
    if (answered) { bg.addColorStop(0, "#533448"); bg.addColorStop(0.49, "#342337"); bg.addColorStop(1, "#1c1522"); }
    else { bg.addColorStop(0, "#613b52"); bg.addColorStop(0.53, "#3e2338"); bg.addColorStop(1, "#1d141e"); }
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    const top0 = 49.57 * k;
    g.textBaseline = "top";
    g.textAlign = "center";
    if (!answered) {
      const halo = g.createLinearGradient(0, top0 + 94.63 * k, 0, top0 + (94.63 + 351.5) * k);
      halo.addColorStop(0, "#e7a0b94f"); halo.addColorStop(1, "#b6649000");
      g.fillStyle = halo;
      roundRect(g, 21.78 * k, top0 + 94.63 * k, 279.39 * k, 351.5 * k, 139.7 * k); g.fill();
      g.drawImage(posterImg, 6.01 * k, top0 + 82.62 * k, 310.94 * k, 468.66 * k);
      const fade = g.createLinearGradient(0, top0 + 360.51 * k, 0, top0 + (360.51 + 217.81) * k);
      fade.addColorStop(0, "#1d141e00"); fade.addColorStop(0.67, "#1d141e"); fade.addColorStop(1, "#1d141e");
      g.fillStyle = fade; g.fillRect(0, top0 + 360.51 * k, c.width, c.height);
      g.fillStyle = "#f1d2e0"; g.font = `500 ${12.017 * k}px Inter`;
      g.fillText("Incoming call", c.width / 2, top0 + 13.52 * k);
      g.fillStyle = "#fff8fc"; g.font = `600 ${35.3 * k}px Inter`;
      g.fillText("Jam", c.width / 2, top0 + 39 * k);
      const bx = (135.19 + 26.287) * k, by = (510.72 + 51.07 + 26.287) * k;
      g.fillStyle = "#207642"; g.beginPath(); g.arc(bx, by, 26.287 * k, 0, Math.PI * 2); g.fill();
      g.drawImage(answerImg, bx - 9.76 * k, by - 9.76 * k, 19.53 * k, 19.53 * k);
      g.fillStyle = "#fff5fa"; g.font = `600 ${11.266 * k}px Inter`;
      g.fillText("Answer", bx, by + 33 * k);
    } else {
      const cx = (87.87 + 73.6) * k, cy = top0 + (33.05 + 73.6) * k;
      const halo = g.createLinearGradient(0, cy - 73.6 * k, 0, cy + 73.6 * k);
      halo.addColorStop(0, "#d193aa66"); halo.addColorStop(1, "#8c587a6b");
      g.fillStyle = halo; g.beginPath(); g.arc(cx, cy, 73.6 * k, 0, Math.PI * 2); g.fill();
      const back = g.createLinearGradient(0, cy - 63.8 * k, 0, cy + 63.8 * k);
      back.addColorStop(0, "#eeb8d1"); back.addColorStop(1, "#a95783");
      g.fillStyle = back; g.beginPath(); g.arc(cx, cy, 63.84 * k, 0, Math.PI * 2); g.fill();
      g.save(); g.beginPath(); g.arc(cx, cy, 63.84 * k, 0, Math.PI * 2); g.clip();
      g.drawImage(avatarImg, cx - 63.84 * k, cy - 63.84 * k, 127.68 * k, 127.68 * k); g.restore();
      g.fillStyle = "#fff9fc"; g.font = `600 ${28.54 * k}px Inter`;
      g.fillText("Jam", c.width / 2, top0 + 189 * k);
      // "Speaking" (or "On call" between lines), in its little pill.
      const status = talk && talk.speaking ? "Speaking" : "On call";
      g.font = `600 ${10.5 * k}px Inter`;
      const sw = g.measureText(status).width + 22 * k;
      g.fillStyle = "#ffffff1f"; roundRect(g, c.width / 2 - sw / 2, top0 + 227 * k, sw, 21 * k, 10.5 * k); g.fill();
      g.fillStyle = "#fad5e7"; g.fillText(status, c.width / 2, top0 + 231.5 * k);
      // Her bubble, with the line she's on.
      if (talk) {
        const bx0 = 26 * k, by0 = top0 + 286.43 * k, bw = 271 * k, pad = 16 * k;
        g.font = `400 ${12.768 * k}px Inter`;
        const lines = wrap(g, talk.text, 237 * k, 8);
        const bh = Math.max(169 * k, pad * 2 + 20.3 * k + 6 * k + lines.length * 18.776 * k);
        g.fillStyle = "#fff2f7";
        g.beginPath();
        g.moveTo(142.7 * k, by0 + 1); g.lineTo((142.7 + 11.27) * k, by0 - 12.5 * k); g.lineTo((142.7 + 22.53) * k, by0 + 1); g.fill();
        roundRect(g, bx0, by0, bw, bh, 19.528 * k); g.fill();
        g.textAlign = "left";
        g.fillStyle = "#371927"; g.font = `600 ${15.772 * k}px Inter`;
        g.fillText(talk.heading, bx0 + 17.27 * k, by0 + 15 * k);
        g.fillStyle = "#532d43"; g.font = `400 ${12.768 * k}px Inter`;
        lines.forEach((l, n) => g.fillText(l, bx0 + 17.27 * k, by0 + 15 * k + 26.3 * k + n * 18.776 * k));
        g.textAlign = "center";
      }
      // The call buttons: speaker, end call, skip.
      const by = (506.21 + 51.82 + 26.287) * k, r = 26.287 * k;
      const buttons = [
        [52, "Speaker", talk && !talk.speaker ? "mute" : "speaker", talk && !talk.speaker ? "#ffffff38" : "#fff5fa", talk && !talk.speaker ? "#fff" : "#45182c"],
        [135.19, "End call", null, "#c63247"],
        [218.4, "Skip", "skip", "#ffffff38", "#fff"],
      ];
      for (const [left, name, icon, fill, ink] of buttons) {
        const bx = (left + 26.287) * k;
        g.fillStyle = fill; g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill();
        if (icon) drawIcon(g, icon, bx, by, 22 * k, ink);
        else {
          g.save(); g.translate(bx + 0.9 * k, by - 1.6 * k); g.rotate((135 * Math.PI) / 180);
          g.drawImage(endImg, -7.57 * k, -7.57 * k, 15.14 * k, 15.14 * k); g.restore();
        }
        g.fillStyle = "#fff5fa"; g.font = `600 ${11.266 * k}px Inter`;
        g.fillText(name, bx, by + 33 * k);
      }
    }
    g.fillStyle = "#ffffff"; g.font = `600 ${12.017 * k}px Inter`; g.textAlign = "left";
    g.fillText("9:41", 23.28 * k, 15.02 * k);
    g.fillStyle = "#140e15"; roundRect(g, 116.41 * k, 9.01 * k, 90.13 * k, 25.54 * k, 12.77 * k); g.fill();
    g.drawImage(signalImg, 240.34 * k, (17.27 + 0.75) * k, 60.08 * k, 9.76 * k);
    g.drawImage(batteryImg, (240.34 + 19.64) * k, (17.27 + 0.49) * k, 38.45 * k, 10.29 * k);
    g.fillStyle = "#fff5fac4"; roundRect(g, 111.91 * k, (510.72 + 149.46) * k, 99.14 * k, 3.755 * k, 2.25 * k); g.fill();
    g.restore();
  }
  const screenCanvas = phoneScreenCanvas();
  drawPhone(screenCanvas, false);
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 8;

  const phone = buildPhone(screenTex);
  phone.userData.item = "phone";
  // A little walnut stand, so it leans facing you.
  const stand = new THREE.Group();
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0x7a4a2e, roughness: 0.5 });
    const base = mesh(roundedSlab(0.092, 0.07, 0.008, 0.012, 0.002), mat);
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.006;
    const lip = mesh(roundedSlab(0.092, 0.012, 0.003, 0.008, 0.001), mat);
    lip.position.set(0, 0.016, 0.03);
    const back = mesh(roundedSlab(0.07, 0.1, 0.01, 0.008, 0.002), mat);
    back.position.set(0, 0.052, -0.012);
    back.rotation.x = -0.26;
    stand.add(base, lip, back);
  }
  const PHONE_TILT = 0.245;
  const phoneSpot = new THREE.Vector3(-0.245, TABLE.top, 0.06);
  stand.position.copy(phoneSpot);
  stand.rotation.y = 0.16;
  scene.add(stand);
  const phoneRest = (() => {
    const o = new THREE.Object3D();
    o.rotation.order = "YXZ";
    o.rotation.set(-PHONE_TILT, 0.16, 0);
    const lean = new THREE.Vector3(0, PHONE.h / 2, 0).applyEuler(o.rotation);
    o.position.set(phoneSpot.x, phoneSpot.y + 0.013, phoneSpot.z + 0.022).add(lean);
    o.updateMatrix();
    return { p: o.position.clone(), q: o.quaternion.clone() };
  })();
  scene.add(phone);

  // ---- Jam's file
  const coverCanvas = document.createElement("canvas");
  coverCanvas.width = 814; coverCanvas.height = 932;
  {
    const g = coverCanvas.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 932);
    grad.addColorStop(0, "#f1bccf"); grad.addColorStop(0.5, "#edabbf"); grad.addColorStop(1, "#d78fa8");
    g.fillStyle = grad; g.fillRect(0, 0, 814, 932);
    const sp = g.createLinearGradient(0, 0, 56, 0);
    sp.addColorStop(0, "#7829464a"); sp.addColorStop(0.5, "#8a3b5826"); sp.addColorStop(1, "#92476300");
    g.fillStyle = sp; g.fillRect(0, 10, 56, 912);
    g.save();
    g.translate(206.75 * 2, 234.1 * 2);
    g.rotate((-7 * Math.PI) / 180);
    g.fillStyle = "#42172b"; g.font = "102px Allura"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("Jam’s file", 0, 0);
    g.restore();
  }
  const coverTex = new THREE.CanvasTexture(coverCanvas);
  coverTex.colorSpace = THREE.SRGBColorSpace;
  coverTex.anisotropy = 8;

  const file = new THREE.Group();
  file.userData.item = "file";
  const fileCover = new THREE.Group(); // hinged at the spine
  const COVER_W = 398.5 * FU;
  {
    const pink = new THREE.MeshStandardMaterial({ color: 0xedb0c3, roughness: 0.65 });
    const inside = new THREE.MeshStandardMaterial({ color: 0xf3c6d5, roughness: 0.7 });
    const back = mesh(roundedSlab(COVER_W, FILE_H, 13 * FU, 0.0022, 0.0006), pink);
    back.position.set(COVER_W / 2, 0, -0.0011);
    const paper = mesh(new THREE.BoxGeometry(370 * FU, 420 * FU, 0.003), new THREE.MeshStandardMaterial({ color: 0xf9f7ec, roughness: 0.9 }));
    paper.position.set((13 + 185) * FU, -1 * FU, 0.0016);
    const tabs = [[19, 80, 0x4b122b], [103, 78, 0xe39ab4], [185, 57, 0xe39ab4], [246, 61, 0xe39ab4]];
    tabs.forEach(([t, h, c]) => {
      const tab = mesh(roundedSlab(36 * FU, h * FU, 6 * FU, 0.0016), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
      tab.position.set((396.5 + 18) * FU, (233 - t - h / 2) * FU, 0.0002);
      file.add(tab);
    });
    const coverSlab = mesh(roundedSlab(COVER_W, FILE_H, 13 * FU, 0.0022, 0.0006), inside);
    coverSlab.position.set(COVER_W / 2, 0, 0);
    const art = mesh(roundedPlane(COVER_W - 0.001, FILE_H - 0.001, 12 * FU), new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.6 }), { cast: false });
    art.position.set(COVER_W / 2, 0, 0.00115);
    fileCover.add(coverSlab, art);
    fileCover.position.z = 0.0042;
    file.add(back, paper, fileCover);
  }
  const fileRest = (() => {
    const o = new THREE.Object3D();
    o.rotation.order = "YXZ";
    o.rotation.set(-Math.PI / 2, 0.07, 0);
    o.position.set(-0.115, TABLE.top + 0.0065, 0.04);
    o.updateMatrix();
    return { p: o.position.clone(), q: o.quaternion.clone() };
  })();
  scene.add(file);

  // ---- the pamphlet: three panels of the open pamphlet, folded
  const pamphlet = new THREE.Group();
  pamphlet.userData.item = "pamphlet";
  const panels = [];
  {
    const backMat = new THREE.MeshStandardMaterial({ color: 0x5e1733, roughness: 0.7 });
    // Painted from the pamphlet's own HTML, so it's the same design up close
    // and on the table. Plain paper until that's ready.
    const paper = document.createElement("canvas");
    paper.width = Math.round(PAMPH_PX[0] * 3);
    paper.height = Math.round(PAMPH_PX[1] * 3);
    const pctx = paper.getContext("2d");
    pctx.fillStyle = "#f9f7ea";
    pctx.fillRect(0, 0, paper.width, paper.height);
    const pamphTex = texture(paper);
    const pamphTexes = [];
    const pamphSrc = room.querySelector(".pamphlet-open");
    if (pamphSrc) {
      paintHTML(pamphSrc, 3, paper)
        .then(() => pamphTexes.forEach((t) => { t.needsUpdate = true; }))
        .catch((e) => console.warn("Pamphlet paint:", e));
    }
    let parent = pamphlet;
    for (let i = 0; i < 3; i++) {
      const hinge = new THREE.Group();
      if (i) hinge.position.x = PANEL_W;
      const tex = pamphTex.clone();
      pamphTexes.push(tex);
      tex.repeat.set(1 / 3, 1);
      tex.offset.set(i / 3, 0);
      const front = mesh(new THREE.PlaneGeometry(PANEL_W, PAMPH_H), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, alphaTest: 0.5, side: THREE.DoubleSide }));
      front.position.set(PANEL_W / 2, 0, 0.0004);
      const backFace = mesh(new THREE.PlaneGeometry(PANEL_W, PAMPH_H), backMat);
      backFace.rotation.y = Math.PI;
      backFace.position.set(PANEL_W / 2, 0, -0.0004);
      hinge.add(front, backFace);
      parent.add(hinge);
      panels.push(hinge);
      parent = hinge;
    }
  }
  const FOLD = [0.62, -1.24, 1.24];
  const pamphRest = (() => {
    const o = new THREE.Object3D();
    o.rotation.set(0, -0.32, 0);
    o.position.set(0.13, TABLE.top + PAMPH_H / 2 + 0.0005, -0.035);
    o.updateMatrix();
    return { p: o.position.clone(), q: o.quaternion.clone() };
  })();
  scene.add(pamphlet);

  // ---- dust in the window light
  const dust = (() => {
    const N = 260;
    const pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = -0.2 + Math.random() * 1.2;
      pos[i * 3 + 1] = 0.45 + Math.random() * 0.95;
      pos[i * 3 + 2] = -1.1 + Math.random() * 1.2;
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uFade: { value: 1 } },
      vertexShader: `
        attribute float aSeed; uniform float uTime, uPx; varying float vA;
        void main() {
          vec3 p = position;
          float t = uTime * (0.05 + aSeed * 0.06);
          p.x += sin(t * 2.0 + aSeed * 40.0) * 0.06;
          p.y += mod(t * 0.35 + aSeed, 1.0) * 0.25 - 0.12;
          p.z += cos(t * 1.7 + aSeed * 20.0) * 0.05;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (1.2 + aSeed * 2.4) * uPx / -mv.z;
          vA = (0.35 + 0.65 * sin(uTime * (0.6 + aSeed) + aSeed * 30.0) * 0.5 + 0.5) * smoothstep(-0.3, 0.6, p.x);
        }`,
      fragmentShader: `
        uniform float uFade; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(vec3(1.0, 0.88, 0.7), smoothstep(0.5, 0.0, d) * vA * 0.55 * uFade);
        }`,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    return pts;
  })();
  scene.add(dust);

  // ---- the close-up dimming, drawn between the room and what you hold
  const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // Two layers in one: the close-up dimming (Figma: Warm room shade, #210f1b
  // at 31%) and the gradient the words sit on (Figma: Rectangle 12, #33212d
  // from clear at y 299 to solid at the floor).
  const shadeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uView: backdropMat.uniforms.uView,
      uDpr: backdropMat.uniforms.uDpr,
      uScale: backdropMat.uniforms.uScale,
      uOff: backdropMat.uniforms.uOff,
      uShade: { value: 0 },
      uScrim: { value: 0 },
      uTop: { value: 299 },
      uTopA: { value: 0 },
    },
    vertexShader: `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform vec2 uView, uOff; uniform float uDpr, uScale, uShade, uScrim, uTop, uTopA;
      void main() {
        vec2 v = gl_FragCoord.xy / uDpr;
        v.y = uView.y - v.y;
        float y = (v.y - uOff.y) / uScale;
        float s = uShade * 0.31;
        float c = uScrim * mix(uTopA, 1.0, clamp((y - uTop) / (990.0 - uTop), 0.0, 1.0));
        float a = 1.0 - (1.0 - s) * (1.0 - c);
        vec3 col = (vec3(0.129, 0.059, 0.106) * s * (1.0 - c) + vec3(0.2, 0.129, 0.176) * c) / max(a, 0.0001);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const shadeScene = new THREE.Scene();
  const shadeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shadeMat);
  shadeQuad.frustumCulled = false;
  shadeScene.add(shadeQuad);

  // ---- hover outlines (Figma: a #FFC2D6 line on a #330D1B offset)
  const maskRT = new THREE.WebGLRenderTarget(4, 4);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const outlineMat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { uMask: { value: maskRT.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uTexel: { value: new THREE.Vector2(1, 1) }, uGlow: { value: 0 } },
    vertexShader: `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uMask; uniform vec2 uRes, uTexel;
      uniform float uGlow; // 0: the hover outline; above 0: Jam's talking about it, a hot pink glow
      void main() {
        vec2 uv = gl_FragCoord.xy / uRes;
        float inside = texture2D(uMask, uv).r;
        float dmin = 99.0;
        for (int y = -6; y <= 6; y++) for (int x = -6; x <= 6; x++) {
          vec2 o = vec2(float(x), float(y));
          float l = length(o);
          if (l > 6.0) continue;
          float m = texture2D(uMask, uv + o * uTexel).r;
          if ((inside > 0.5) != (m > 0.5)) dmin = min(dmin, l);
        }
        float d = dmin - 0.5;
        if (uGlow > 0.0) {
          // Outside only: a bright line fading into a soft halo.
          float a = inside > 0.5 ? 0.0 : (1.0 - smoothstep(1.5, 2.8, d)) * 0.9 + (1.0 - smoothstep(0.0, 6.0, d)) * 0.55;
          gl_FragColor = vec4(1.0, 0.31, 0.545, min(a, 1.0) * uGlow);
          return;
        }
        float pink = 1.0 - smoothstep(2.25, 3.25, d);
        float dark = 1.0 - smoothstep(4.5, 5.5, d);
        vec3 col = mix(vec3(0.2, 0.051, 0.106), vec3(1.0, 0.761, 0.839), pink);
        gl_FragColor = vec4(col, dark);
      }`,
  });
  const outlineScene = new THREE.Scene();
  const outlineQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), outlineMat);
  outlineQuad.frustumCulled = false;
  outlineScene.add(outlineQuad);

  // ---- the HTML pinned onto the objects
  const map = document.createElement("div");
  map.className = "room-map";
  room.insertBefore(map, room.querySelector(".room-ui"));
  const phoneEl = room.querySelector(".phone");
  const fileEl = room.querySelector(".file");
  const pamphEl = room.querySelector(".pamphlet-open");
  [phoneEl, fileEl, pamphEl].forEach((el) => el && map.appendChild(el));
  fileEl?.classList.add("is-open");

  const labels = document.createElement("div");
  labels.className = "room-labels";
  room.appendChild(labels);
  const label = {};
  [["phone", "Phone", "call"], ["file", "Resume", "file"], ["pamphlet", "Pamphlet", "pamphlet"], ["car", "Go to restaurant", "pickup"]].forEach(([k, text, go]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "label3d";
    b.textContent = text;
    b.tabIndex = -1;
    b.setAttribute("data-go", go);
    labels.appendChild(b);
    label[k] = b;
  });

  // ---- state for each thing on the table
  const items = {
    phone: { obj: phone, rest: phoneRest, t: 0, arc: 0.1, rectH: PHONE.sh,
      rectCenter: new THREE.Vector3(0, 0, PHONE.depth / 2 + 0.0002), tilt: new THREE.Euler(-0.03, 0.12, 0.03) },
    file: { obj: file, rest: fileRest, t: 0, arc: 0.12, rectH: FILE_H, open: 0,
      rectCenter: new THREE.Vector3(((-398.5 + 429.5) / 2) * FU, 0, 0.003), tilt: new THREE.Euler(-0.025, -0.05, -0.012) },
    pamphlet: { obj: pamphlet, rest: pamphRest, t: 0, arc: 0.1, rectH: PAMPH_H, flat: 0,
      rectCenter: new THREE.Vector3(PANEL_W * 1.5, 0, 0.0005), tilt: new THREE.Euler(-0.03, 0.05, 0.01) },
  };
  const HELD_IN = { call: "phone", file: "file", pamphlet: "pamphlet" };

  // ---- hands. They're drawn on a canvas of their own over the phone screen,
  // the open file and the pamphlet (which are HTML), so a thumb resting on
  // the screen sits in front of it. The held thing is drawn into that canvas
  // as depth only, so fingers behind it stay hidden.
  const handCanvas = document.createElement("canvas");
  handCanvas.className = "room-hands";
  handCanvas.setAttribute("aria-hidden", "true");
  map.after(handCanvas);
  const hr = new THREE.WebGLRenderer({ canvas: handCanvas, antialias: true, alpha: true });
  hr.setPixelRatio(renderer.getPixelRatio());
  hr.outputColorSpace = THREE.SRGBColorSpace;
  hr.toneMapping = THREE.NeutralToneMapping;
  hr.toneMappingExposure = 1.05;
  hr.setClearColor(0x000000, 0);
  const handScene = new THREE.Scene();
  {
    // Warm key light from the window side, a soft fill, and a rim from the
    // lamp behind so the fingers read against the room.
    handScene.add(new THREE.HemisphereLight(0xfff1e8, 0x4a3028, 0.55));
    const k = new THREE.DirectionalLight(0xffe0c2, 2.8);
    k.position.set(1.1, 1.5, 1.3);
    const l = new THREE.DirectionalLight(0xffc89a, 1.3);
    l.position.set(-1.6, 0.9, -1.0);
    const f = new THREE.DirectionalLight(0xf3e6ff, 0.45);
    f.position.set(-0.6, 0.2, 1.6);
    handScene.add(k, l, f);
  }
  const mats = skinMaterials();
  // The scanned hand, when it loads; the drawn one otherwise.
  const scan = await loadScanHand(ROOM + "hand/").catch((e) => { console.warn("Scanned hand:", e); return null; });
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });
  // Grips. The phone sits in the right hand: palm behind, fingers curled
  // round the left edge, thumb on the right edge of the screen.
  const PHONE_GRIP = {
    wrist: [0.061, -0.11, -0.0172],
    fingers: [-0.8, 0.6, 0.04],
    palm: [0.06, 0, 1],
    tips: [[-0.031, 0.012, -0.0125], [-0.0412, -0.012, 0.0065], [-0.0412, -0.034, 0.006], [-0.041, -0.058, 0.004]],
    thumb: [[0.052, -0.05, 0.002], [0.046, -0.026, 0.0115], [0.037, -0.006, 0.0125]],
    nailUp: [0.2, 0, 1],
    box: { min: [-PHONE.w / 2, -PHONE.h / 2, -PHONE.depth / 2], max: [PHONE.w / 2, PHONE.h / 2, PHONE.depth / 2] },
  };
  // Hands: what each holds them by, and where (a corner of it, mirrored for
  // the left hand). `parent` is the part of the object the hand follows.
  const hands = [];
  function addHand(item, parent, grip, at, mirror, show) {
    const { group } = scan ? scan.build(grip) : buildHand(grip, mats);
    const anchor = new THREE.Group();
    anchor.matrixAutoUpdate = false;
    anchor.add(group);
    handScene.add(anchor);
    hands.push({ item, parent, anchor, at: new THREE.Vector3(...at), mirror, show: show || (() => 1) });
  }
  addHand("phone", phone, PHONE_GRIP, [0, 0, 0], false);
  const fileGrip = cornerGrip(-0.0025, 0.0062);
  addHand("file", file, fileGrip, [COVER_W + 0.012, -FILE_H / 2 - 0.008, 0], false);
  // The left hand joins once the file is open, on the cover's edge.
  addHand("file", file, fileGrip, [-COVER_W - 0.004, -FILE_H / 2 - 0.008, 0], true, () => smooth(0.55, 1, items.file.open));
  const pamphGrip = cornerGrip(-0.0006, 0.0006);
  addHand("pamphlet", panels[2], pamphGrip, [PANEL_W + 0.006, -PAMPH_H / 2 - 0.022, 0], false);
  addHand("pamphlet", pamphlet, pamphGrip, [-0.006, -PAMPH_H / 2 - 0.022, 0], true);
  // Depth stand-ins for the held things.
  const proxies = [];
  [["phone", phone], ["file", file], ["pamphlet", pamphlet]].forEach(([item, root]) => {
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = new THREE.Mesh(o.geometry, depthOnly);
      m.matrixAutoUpdate = false;
      m.renderOrder = -1;
      m.frustumCulled = false;
      handScene.add(m);
      proxies.push({ item, src: o, m });
    });
  });
  const tmpM = new THREE.Matrix4();
  const camDown = new THREE.Vector3();
  const mirrorM = new THREE.Matrix4().makeScale(-1, 1, 1);
  function placeHands() {
    for (const h of hands) {
      const t = items[h.item].t;
      // Only once the thing is up off the table and nearly in front of you:
      // this layer can't see the table, so a hand any earlier would show
      // through it.
      const show = smooth(0.55, 1, t) * h.show();
      h.anchor.visible = show > 0.001;
      if (!h.anchor.visible) continue;
      // The hand comes up from below the bottom of the screen to meet it.
      const e = 1 - show;
      camDown.set(0, -1, 0).applyQuaternion(camera.quaternion).multiplyScalar(e * e * 0.32);
      h.anchor.matrix.makeTranslation(camDown.x, camDown.y, camDown.z)
        .multiply(h.parent.matrixWorld)
        .multiply(tmpM.makeTranslation(h.at.x, h.at.y, h.at.z));
      if (h.mirror) h.anchor.matrix.multiply(mirrorM);
      h.anchor.matrixWorldNeedsUpdate = true;
    }
    for (const p of proxies) {
      p.m.visible = items[p.item].t > 0.001;
      p.m.matrix.copy(p.src.matrixWorld);
      p.m.matrixWorldNeedsUpdate = true;
    }
  }

  // ---- pointer
  const pointer = { x: 0, y: 0, nx: 0, ny: 0, sx: 0, sy: 0, in: false };
  addEventListener("pointermove", (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.in = true;
    pointer.nx = (e.clientX / innerWidth) * 2 - 1;
    pointer.ny = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  document.addEventListener("pointerleave", () => { pointer.in = false; });
  const ray = new THREE.Raycaster();
  let hovered = null;
  let focused = null;
  // Jam's car in the window, once it's parked (in Figma frame pixels).
  function overCar(x, y) {
    if (!JR.parked() || car.state !== "here" || Math.abs(car.x) > 1) return false;
    const sx = (x - bd.x) / bd.scale, sy = (y - bd.y) / bd.scale;
    return sx > Math.max(926, 950 + car.x) && sx < Math.min(1431, 1405 + car.x) && sy > 250 && sy < 425;
  }
  // What's under the pointer: only in the room itself, never in a close-up.
  // through: the page has already decided the click is off the phone, so
  // look straight through the call's screen at the table.
  function pick(x = pointer.x, y = pointer.y, through = false) {
    if (x == null || (!through && JR.view() !== "room")) return null;
    const under = document.elementFromPoint(x, y);
    if (!through && under !== canvas) return null;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
    const hits = ray.intersectObjects([phone, file, pamphlet], true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.item) o = o.parent;
      if (o && items[o.userData.item].t < 0.01) return o.userData.item;
    }
    return overCar(x, y) ? "car" : null;
  }
  // So the page can ask what's under a click the call's screen caught.
  JR.pickAt = (x, y) => pick(x, y, true);
  canvas.addEventListener("click", (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.in = true;
    const k = pick(e.clientX, e.clientY);
    if (!k) return;
    JR.go({ phone: "call", car: "pickup" }[k] || k, { focus: false });
  });
  // Keyboard: the hidden hit areas light up their object.
  room.querySelectorAll(".hit").forEach((h) => {
    h.addEventListener("focus", () => { if (h.matches(":focus-visible")) focused = h.getAttribute("data-item"); });
    h.addEventListener("blur", () => { focused = null; });
  });

  // ---- what about.js tells us
  let nudgeAt = -10;
  let honkAt = -10;
  room.addEventListener("room:nudge", () => { nudgeAt = clock.elapsedTime; });
  room.addEventListener("room:honk", () => { honkAt = clock.elapsedTime; });
  let screenAnswered = false;
  const car = { x: -540, from: -540, to: -540, t0: 0, dur: 1, state: "away" };

  // ---- sizing
  let W = 1, H = 1;
  function resize() {
    W = room.clientWidth; H = room.clientHeight;
    renderer.setSize(W, H, false);
    hr.setSize(W, H, false);
    const dpr = renderer.getPixelRatio();
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    maskRT.setSize(W, H);
    backdropMat.uniforms.uView.value.set(W, H);
    backdropMat.uniforms.uDpr.value = dpr;
    outlineMat.uniforms.uRes.value.set(W * dpr, H * dpr);
    outlineMat.uniforms.uTexel.value.set(1 / W, 1 / H);
    dust.material.uniforms.uPx.value = H * dpr * 0.0028;
    bd.scale = Math.max(W / 1512, H / 982) * 1.05;
    JR.fit();
  }
  addEventListener("resize", () => {
    // Crossing into a small screen: the flat room fits that better.
    if (NARROW.matches) return location.reload();
    resize();
  });
  resize();

  // ---- the frame loop
  const clock = new THREE.Clock();
  const tmpV = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const sway = new THREE.Euler();
  const box = new THREE.Box3();

  function heldPose(it, time) {
    const L = JR.layout();
    const r = TARGET[it.obj.userData.item];
    // Once Jam's talking the card beside the phone goes, and the phone
    // glides to the middle.
    const rx = it.obj.userData.item === "phone" && room.classList.contains("is-in-call") ? (1512 - r.w) / 2 : r.x;
    it.heldX = it.heldX == null ? rx : it.heldX + (rx - it.heldX) * 0.08;
    const cx = L.x + (it.heldX + r.w / 2) * L.s;
    const cy = L.y + (r.y + r.h / 2) * L.s;
    const ph = r.h * L.s;
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = (it.rectH * H) / (2 * tanH * ph);
    const p = new THREE.Vector3(((cx / W) * 2 - 1) * d * tanH * camera.aspect, (1 - (cy / H) * 2) * d * tanH, -d).applyMatrix4(camera.matrixWorld);
    // Held in a hand: a slight tilt, breathing, and a lean towards the pointer.
    sway.set(
      it.tilt.x + Math.sin(time * 0.9) * 0.012 + pointer.sy * 0.05,
      it.tilt.y + Math.sin(time * 0.7 + 1) * 0.016 + pointer.sx * 0.07,
      it.tilt.z + Math.sin(time * 1.1 + 2) * 0.008,
    );
    const q = camera.quaternion.clone().multiply(tmpQ.setFromEuler(sway));
    p.y += Math.sin(time * 1.3) * 0.0015;
    p.sub(it.rectCenter.clone().applyQuaternion(q));
    return { p, q };
  }

  function project(v) {
    tmpV.copy(v).project(camera);
    return [(tmpV.x + 1) / 2 * W, (1 - tmpV.y) / 2 * H, tmpV.z];
  }
  function pin(el, obj, w, h, corners) {
    const pts = corners.map((c) => project(obj.localToWorld(c.clone())));
    if (pts.some((p) => p[2] > 1)) return;
    el.style.transform = quadMatrix(w, h, [pts[0][0], pts[0][1], pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]]);
  }
  const PHONE_CORNERS = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, y]) => new THREE.Vector3((x * PHONE.sw) / 2, (y * PHONE.sh) / 2, PHONE.depth / 2 + 0.0002));
  const FILE_CORNERS = [[-398.5, 233], [429.5, 233], [-398.5, -233], [429.5, -233]].map(([x, y]) => new THREE.Vector3(x * FU, y * FU, 0.003));
  const PAMPH_CORNERS = [[0, 1], [3, 1], [0, -1], [3, -1]].map(([x, y]) => new THREE.Vector3(x * PANEL_W, (y * PAMPH_H) / 2, 0.0005));

  let last = 0;
  function frame() {
    const time = clock.getElapsedTime();
    const dt = Math.min(0.05, time - last);
    last = time;
    const view = JR.view();
    const answered = JR.answered();

    // Looking round: the pointer turns your head a little (the camera stays
    // put and only its aim moves), so the table and the room behind it move
    // together, as they would if you glanced across.
    pointer.sx += (pointer.nx - pointer.sx) * Math.min(1, dt * 3);
    pointer.sy += (pointer.ny - pointer.sy) * Math.min(1, dt * 3);
    camera.position.copy(CAM.pos);
    camera.lookAt(lookAt.copy(CAM.target).add(lookOff.set(pointer.sx * 0.012, -pointer.sy * 0.006, 0)));
    camera.updateMatrixWorld();
    // Where the middle of the table has moved to on screen: the room picture
    // moves by just as much, so nothing slides against anything else.
    const [mx, my] = project(CAM.target);

    // The backdrop: fills the window, and turns with your head.
    bd.x = (W - 1512 * bd.scale) / 2 + (mx - W / 2);
    bd.y = (H - 982 * bd.scale) * 0.42 + (my - H / 2);
    const u = backdropMat.uniforms;
    u.uScale.value = bd.scale;
    u.uOff.value.set(bd.x, bd.y);
    u.uTime.value = time;
    const close = view === "call" || view === "transcript" || view === "file" || view === "pamphlet";
    u.uShade.value += ((close ? 1 : 0) - u.uShade.value) * Math.min(1, dt * 4);
    const pick_ = view === "pickup" ? 1 : 0;
    u.uDusk.value += (pick_ - u.uDusk.value) * Math.min(1, dt * 3);
    // The street outside shows while the car is there (and stays after).
    const street = pick_ || JR.parked() ? 1 : 0;
    u.uRideMix.value += (street - u.uRideMix.value) * Math.min(1, dt * 3);
    const su = shadeMat.uniforms;
    su.uShade.value = u.uShade.value;
    const scrim = view === "call" || view === "transcript" ? 1 : 0;
    su.uScrim.value += (scrim - su.uScrim.value) * Math.min(1, dt * 4);
    if (scrim) {
      su.uTop.value = view === "transcript" ? 0 : 299;
      su.uTopA.value = view === "transcript" ? 0.6 : 0;
    }
    dust.material.uniforms.uTime.value = time;
    dust.material.uniforms.uFade.value = 1 - u.uDusk.value * 0.7;
    lamp.intensity = 1.6 * (0.94 + 0.05 * Math.sin(time * 1.3) + 0.02 * Math.sin(time * 7.7));

    // The car outside.
    const carState = room.classList.contains("is-car-leaving") ? "leaving" : room.classList.contains("is-car-here") ? "here" : "away";
    if (carState !== car.state) {
      car.state = carState;
      car.from = car.x;
      car.to = carState === "here" ? 0 : carState === "leaving" ? 620 : -540;
      car.dur = carState === "here" ? 1.6 : carState === "leaving" ? 1.3 : 0.001;
      car.t0 = time;
    }
    const ct = clamp01((time - car.t0) / car.dur);
    const ce = car.state === "leaving" ? ct * ct * ct : 1 - Math.pow(1 - ct, 3);
    car.x = car.from + (car.to - car.from) * ce;
    u.uCarX.value = car.x;
    const ht = time - honkAt;
    u.uCarY.value = ht < 0.4 ? -Math.sin((ht / 0.4) * Math.PI) * 6 : 0;

    // The phone's own screen follows the call.
    const talkNow = answered && JR.talking ? JR.talking() : null;
    const screenKey = answered + "|" + (talkNow ? [talkNow.line, talkNow.speaking, talkNow.speaker].join() : "");
    if (screenKey !== screenAnswered) {
      screenAnswered = screenKey;
      drawPhone(screenCanvas, answered, talkNow);
      screenTex.needsUpdate = true;
    }

    // Picking up and putting down.
    const heldKey = HELD_IN[view] || null;
    for (const k in items) {
      const it = items[k];
      let want = heldKey === k ? 1 : 0;
      if (k === "file" && want === 0 && it.open > 0.001) want = 1; // close before putting down
      if (k === "pamphlet" && want === 0 && it.flat > 0.001) want = 1;
      const speed = 1 / (k === "phone" ? 0.95 : 1.05);
      it.t = clamp01(it.t + (want ? 1 : -1) * dt * speed);
      const e = ease(it.t);
      const held = it.t > 0 ? heldPose(it, time) : null;
      if (held) {
        it.obj.position.lerpVectors(it.rest.p, held.p, e);
        it.obj.position.y += Math.sin(Math.PI * e) * it.arc;
        it.obj.quaternion.slerpQuaternions(it.rest.q, held.q, e);
      } else {
        it.obj.position.copy(it.rest.p);
        it.obj.quaternion.copy(it.rest.q);
      }
      setLayer(it.obj, it.t > 0 ? 1 : 0);
    }
    // The file opens once in hand; the pamphlet unfolds.
    const F = items.file;
    // The file: once it's in hand, the HTML file takes over (it looks the
    // same, closed) and opens with its own page turn, as on a small screen.
    F.open = clamp01(F.open + ((view === "file" && F.t >= 1) ? 1 : -1) * dt / 0.7);
    // The 3D cover turns with the HTML one (unseen beneath it), so the left
    // hand's fingers stay behind the page they hold.
    fileCover.rotation.y = -Math.PI * ease(clamp01((F.open - 0.3) / 0.7));
    const P = items.pamphlet;
    P.flat = clamp01(P.flat + ((view === "pamphlet" && P.t >= 1) ? 1 : -1) * dt / 0.6);
    const fe = ease(P.flat);
    panels.forEach((h, i) => { h.rotation.y = FOLD[i] * (1 - fe); });

    // Ringing: the phone buzzes against its stand, in bursts.
    // Ringing: the phone buzzes against its stand, in bursts, and keeps
    // buzzing in your hand until you answer.
    const Ph = items.phone;
    {
      let buzz = 0;
      if (room.classList.contains("is-ringing") && (view === "room" || view === "call")) {
        const ph = (time % 2.2) / 2.2;
        if (ph < 0.42) buzz = Math.sin(time * 95) * (1 - ph / 0.42 * 0.3);
      }
      const nt = time - nudgeAt;
      if (nt < 0.5 && Ph.t === 0) buzz += Math.sin(nt * 40) * (1 - nt / 0.5) * 1.6;
      const k = Ph.t === 0 ? 1 : 0.35;
      phone.rotateZ(buzz * 0.014 * k);
      phone.position.x += buzz * 0.0012 * k;
    }
    scene.updateMatrixWorld();
    placeHands();

    // Hover: outline and name.
    hovered = focused || (pointer.in ? pick() : null);
    if (focused === "car" && !JR.parked()) hovered = null;
    room.classList.toggle("is-pointing", !!hovered);
    // What Jam's talking about glows, pulsing, while you look round the room.
    // The car, once you've looked at everything on the table: easy to miss
    // out of the window, so it glows and says where it goes.
    const hintCar = view === "room" && room.classList.contains("hint-car") && hovered !== "car";
    const glowing = view === "room" ? ["file", "pamphlet", "car"].filter((k) => (room.classList.contains("mention-" + k) || (k === "car" && hintCar)) && hovered !== k) : [];
    const pulse = 0.6 + 0.4 * Math.sin(time * 4.2);
    const carTo = hovered === "car" ? 1 : glowing.includes("car") ? 0.45 + 0.55 * pulse : 0;
    u.uCarHover.value += (carTo - u.uCarHover.value) * Math.min(1, dt * 10);
    {
      const lab = label.car;
      const show = hovered === "car" || hintCar;
      lab.classList.toggle("is-on", show);
      lab.classList.toggle("is-button", hintCar);
      lab.classList.toggle("is-hint", hintCar);
      lab.tabIndex = hintCar ? 0 : -1;
      if (show) {
        const [x, y] = stageToView(1175 + car.x, 236);
        const s = JR.layout().s;
        lab.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%) scale(${Math.max(0.75, s).toFixed(3)})`;
        lab.style.transformOrigin = "50% 100%";
      }
    }
    for (const k in items) {
      enableLayer(items[k].obj, 2, hovered === k);
      const lab = label[k];
      const showAll = false;
      const on = (hovered === k || showAll) && items[k].t === 0;
      lab.classList.toggle("is-on", on);
      lab.classList.toggle("is-button", showAll);
      lab.tabIndex = showAll ? 0 : -1;
      if (on) {
        box.setFromObject(items[k].obj);
        const c = box.getCenter(new THREE.Vector3());
        const [x, y] = project(new THREE.Vector3(c.x, box.max.y, c.z));
        const s = JR.layout().s;
        lab.style.transform = `translate(${x.toFixed(1)}px, ${(y - 18 * s).toFixed(1)}px) translate(-50%, -100%) scale(${Math.max(0.75, s).toFixed(3)})`;
        lab.style.transformOrigin = "50% 100%";
      }
    }

    // Pinning the HTML on. The phone's own screen (and its green button)
    // only comes alive once it's in your hand.
    const showPhone = view === "call" && Ph.t >= 1;
    phoneEl.classList.toggle("is-shown", showPhone);
    if (showPhone || Ph.t > 0) pin(phoneEl, phone, 322.956, 675.95, PHONE_CORNERS);
    // Shown while in hand; it opens a beat later and closes before it's put
    // down, so the 3D file is always closed when you see it.
    const showFile = F.t >= 1 && (view === "file" || F.open > 0);
    if (fileEl) {
      fileEl.classList.toggle("is-shown", showFile);
      fileEl.classList.toggle("is-open", view === "file" && F.open > 0.3);
      fileCover.visible = !showFile;
      if (F.t > 0) pin(fileEl, file, 828, 466, FILE_CORNERS);
    }
    const showPamph = view === "pamphlet" && P.flat >= 1;
    if (pamphEl) {
      pamphEl.classList.toggle("is-shown", showPamph);
      if (P.t > 0) pin(pamphEl, pamphlet, PAMPH_PX[0], PAMPH_PX[1], PAMPH_CORNERS);
    }

    // The pick-up's speech bubble sits over the car in the window.
    if (view === "pickup") {
      const L = JR.layout();
      const toUi = (x, y) => { const [vx, vy] = stageToView(x, y); return [(vx - L.x) / L.s, (vy - L.y) / L.s]; };
      const bubble = room.querySelector(".ride-bubble");
      const honkBtn = room.querySelector(".ride-honk");
      const [bx, by] = toUi(952, 222);
      bubble.style.left = bx.toFixed(1) + "px";
      bubble.style.bottom = (982 - by).toFixed(1) + "px";
      const [hx, hy] = toUi(940 + car.x, 243);
      const [hx2, hy2] = toUi(1410 + car.x, 425);
      Object.assign(honkBtn.style, { left: hx + "px", top: hy + "px", width: (hx2 - hx) + "px", height: (hy2 - hy) + "px" });
    }

    // ---- draw
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.shadowMap.needsUpdate = true;
    camera.layers.set(0);
    renderer.render(scene, camera);
    if (su.uShade.value > 0.002 || su.uScrim.value > 0.002) renderer.render(shadeScene, flatCam);
    renderer.clearDepth();
    camera.layers.set(1);
    renderer.render(scene, camera);

    const outlined = [];
    if (items[hovered] && items[hovered].t === 0) outlined.push([hovered, 0]);
    for (const k of glowing) if (items[k] && items[k].t === 0) outlined.push([k, pulse]);
    for (const [k, glow] of outlined) {
      for (const j in items) enableLayer(items[j].obj, 2, j === k);
      renderer.setRenderTarget(maskRT);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      camera.layers.set(2);
      scene.overrideMaterial = white;
      const bg = backdrop.visible;
      backdrop.visible = false;
      renderer.render(scene, camera);
      backdrop.visible = bg;
      scene.overrideMaterial = null;
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x2b1a22, 1);
      box.setFromObject(items[k].obj);
      const xs = [], ys = [];
      for (let i = 0; i < 8; i++) {
        const [x, y] = project(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
        xs.push(x); ys.push(y);
      }
      const x0 = Math.max(0, Math.min(...xs) - 12), x1 = Math.min(W, Math.max(...xs) + 12);
      const y0 = Math.max(0, Math.min(...ys) - 12), y1 = Math.min(H, Math.max(...ys) + 12);
      outlineMat.uniforms.uGlow.value = glow;
      renderer.setScissorTest(true);
      renderer.setScissor(x0, H - y1, x1 - x0, y1 - y0);
      renderer.render(outlineScene, flatCam);
      renderer.setScissorTest(false);
    }
    if (outlined.length) for (const j in items) enableLayer(items[j].obj, 2, hovered === j);
    camera.layers.set(0);
    hr.clear();
    if (hands.some((h) => h.anchor.visible)) hr.render(handScene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (canRun()) start().catch((e) => {
  // Anything goes wrong: back to the flat room.
  console.error(e);
  room.classList.remove("room-3d");
  room.querySelectorAll(".room-canvas, .room-hands, .room-labels").forEach((n) => n.remove());
  JR.fit();
});
