// Jam's phone in the corner of the restaurant (the home page's menu). The same
// 3D phone as in her living room (phone3d.js) waits in the bottom-right
// corner; the first time you reach the menu she pops up a speech bubble.
// Tap the phone (or the bubble) and it comes up close, open on a chat with
// her: the chat is HTML, pinned onto the 3D screen so it stays crisp.
//
// Without WebGL, or with reduced motion, it's a flat phone that opens the
// same chat in the middle of the screen.
//
// THE CHATBOT: Jam's answers come from reply() below. Swap its body for a
// call to your bot (or set window.JamChat.reply from another script).
import * as THREE from "./vendor/three.module.min.js";
import { PHONE, SCREEN_PX, SCREEN_CORNERS, buildPhone, quadMatrix } from "./phone3d.js";

const box = document.querySelector(".jam-phone");
const menu = document.querySelector(".menu-section");
// Pages where the phone waits in the corner the whole time, as at the menu.
const corner = !menu && document.body.classList.contains("page-kitchen--periodt");

// What Jam texts back. `history` is the chat so far: [{ from: "you" | "jam", text }].
async function reply(text, history) {
  if (window.JamChat && typeof window.JamChat.reply === "function") return window.JamChat.reply(text, history);
  const email = box.getAttribute("data-email");
  return `Thanks for the message! My chatbot is still in the kitchen, so for now the quickest way to reach me is ${email || "the Contact link up top"}.`;
}

// On every page: in the restaurant it waits in the corner of the menu, and on
// the PeriodT kitchen it waits in the corner all the way down; anywhere else
// it stays out of sight until the Questions tab calls it up, over whatever
// you were looking at, and goes back down when you're done.
if (box) init();

function init() {
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const opener = box.querySelector(".jp-open");
  const bubble = box.querySelector(".jp-bubble");
  const chat = box.querySelector(".jp-chat");
  const log = chat.querySelector(".jp-log");
  const form = chat.querySelector(".jp-form");
  const input = chat.querySelector("#jp-input");
  const history = [];
  let state = corner ? "corner" : "away"; // away (not at the menu yet), corner, open
  let greeted = false;
  let bubbleTimer = null;
  let talk = null;

  // ---- The speech bubble, once, when you first reach the menu
  function showBubble() {
    box.classList.add("is-bubbling");
    if (window.JamTalk && !talk) {
      talk = JamTalk.prepare(bubble, { pitch: 450, speed: 14 });
      setTimeout(() => talk && talk.play(), REDUCED ? 0 : 450);
    }
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(hideBubble, 12000);
  }
  function hideBubble() {
    clearTimeout(bubbleTimer);
    box.classList.remove("is-bubbling");
    if (talk && !talk.done) talk.stop();
  }
  bubble.addEventListener("click", (e) => {
    if (e.target.closest(".jp-bubble-close")) return hideBubble();
    open();
  });

  // ---- Arriving at the menu, and leaving it
  let seenMenu = false;
  if (menu) new IntersectionObserver(([entry]) => {
    const here = entry.isIntersecting;
    if (state === "open") return;
    state = here ? "corner" : "away";
    box.classList.toggle("is-here", here);
    if (here && !seenMenu) {
      seenMenu = true;
      setTimeout(showBubble, REDUCED ? 0 : 900);
    }
    if (!here) hideBubble();
  }, { threshold: 0.2 }).observe(menu);

  if (corner) {
    box.classList.add("is-here");
    // Jam pipes up once you reach the finished app.
    const end = document.getElementById("plated");
    if (end) {
      const seen = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || state === "open") return;
        seen.disconnect();
        setTimeout(showBubble, REDUCED ? 0 : 900);
      }, { threshold: 0.3 });
      seen.observe(end);
    }
  }

  // ---- The chat
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  // A link to one of the site's own pages (the bot writes them in full, as on
  // the live site) becomes a button under the message, opening that page
  // here; other links stay in the text and open in a new tab.
  const site = box.getAttribute("data-site") || "";
  let pages = [];
  try { pages = JSON.parse(box.getAttribute("data-pages") || "[]"); } catch (e) {}
  const scriptUrl = new URL(document.querySelector('script[src*="menu-phone.js"]')?.src || location.href);
  const siteRoot = new URL(".", scriptUrl).href; // the site's root, wherever it's served
  function sitePage(url) {
    if (!site || !url.startsWith(site)) return null;
    const path = url.slice(site.length).replace(/^index\.html/, "");
    const page = pages.find((p) => p.path === path) || pages.find((p) => p.path === path.split("#")[0]);
    return { href: siteRoot + path, title: page ? page.title : "Open this page" };
  }
  function linkify(t) {
    const buttons = [];
    // A markdown link, if the bot writes one anyway, as plain words and URL.
    const html = esc(String(t).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, "$1 $2"))
      .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, (m) => `<a href="mailto:${m}">${m}</a>`)
      .replace(/\bhttps?:\/\/[^\s<]+/g, (raw) => {
        const m = raw.replace(/[).,!?:;'"]+$/, "");
        const tail = raw.slice(m.length);
        const page = sitePage(m);
        if (!page) return `<a href="${m}" target="_blank" rel="noopener">${m}</a>${tail}`;
        if (!buttons.some((b) => b.href === page.href)) buttons.push(page);
        return "\u0000" + tail;
      })
      // Drop the page links from the sentence (the button says it better),
      // and any "here:" or "at" left dangling before them.
      .replace(/(?:\s+(?:(?:check it out|have a look|take a look|see it|read more|find it)\s+)?(?:here|at|on)\b)?:?\s*\u0000/gi, "")
      .replace(/\s+([.,!?])/g, "$1")
      .trim();
    return html + buttons.map((b) => `<a class="jp-link" href="${esc(b.href)}">${esc(b.title)} <span aria-hidden="true">→</span></a>`).join("");
  }
  // Following a link to the page you're already on (e.g. the résumé from the
  // About page) just puts the phone down so you can see it.
  log.addEventListener("click", (e) => {
    const a = e.target.closest(".jp-link");
    if (!a) return;
    const to = new URL(a.href);
    if (to.pathname === location.pathname) {
      e.preventDefault();
      close();
      if (to.hash && to.hash !== location.hash) location.hash = to.hash;
    }
  });
  function add(from, text) {
    history.push({ from, text });
    const li = document.createElement("li");
    li.className = `jp-msg jp-msg--${from}`;
    li.innerHTML = from === "jam" ? linkify(text) : esc(text);
    log.appendChild(li);
    log.scrollTop = log.scrollHeight;
    return li;
  }
  function typing() {
    const li = document.createElement("li");
    li.className = "jp-msg jp-msg--jam jp-typing";
    li.setAttribute("aria-label", "Jam is typing");
    li.innerHTML = "<span></span><span></span><span></span>";
    log.appendChild(li);
    log.scrollTop = log.scrollHeight;
    return li;
  }
  async function jamSays(get) {
    const dots = typing();
    const wait = new Promise((r) => setTimeout(r, REDUCED ? 0 : 900));
    let text;
    try { text = await get(); } catch (e) { text = "Sorry, my phone's playing up. Try me again in a moment?"; }
    await wait;
    dots.remove();
    add("jam", text);
  }
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    add("you", text);
    jamSays(() => reply(text, history.slice()));
  });

  // ---- Opening and closing
  const root = document.documentElement;
  function open() {
    if (state === "open") return;
    returnTo = document.activeElement;
    if (!gl && !REDUCED && lazy3D) { lazy3D = false; start(); }
    hideBubble();
    state = "open";
    box.classList.add("is-open");
    chat.hidden = false;
    root.classList.add("jp-locked");
    opener.setAttribute("aria-expanded", "true");
    if (!greeted) {
      greeted = true;
      const hello = box.getAttribute("data-greeting");
      if (hello) setTimeout(() => jamSays(async () => hello), REDUCED ? 0 : 500);
    }
    setTimeout(() => { if (state === "open") input.focus({ preventScroll: true }); }, REDUCED || !gl ? 0 : 750);
  }
  function close() {
    if (state !== "open") return;
    state = corner || menuInView() ? "corner" : "away";
    box.classList.remove("is-open");
    box.classList.toggle("is-here", state === "corner");
    root.classList.remove("jp-locked");
    opener.setAttribute("aria-expanded", "false");
    setTimeout(() => { if (state !== "open") chat.hidden = true; }, gl ? 600 : 0);
    if (state === "corner") opener.focus({ preventScroll: true });
    else if (returnTo && returnTo.isConnected) returnTo.focus({ preventScroll: true });
  }
  let returnTo = null;
  function menuInView() {
    if (!menu) return false;
    const r = menu.getBoundingClientRect();
    return r.top < innerHeight * 0.8 && r.bottom > innerHeight * 0.2;
  }
  opener.addEventListener("click", open);
  // The Questions tab, in every page's header: open the chat right here.
  document.querySelectorAll(".nav-ask").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); open(); }));
  // (An old #ask link lands here too.)
  function askFromLink() {
    if (location.hash !== "#ask") return;
    window.history.replaceState(null, "", location.pathname + location.search);
    open();
  }
  addEventListener("hashchange", askFromLink);
  setTimeout(askFromLink, REDUCED ? 0 : 400);
  chat.querySelector(".jp-back").addEventListener("click", close);
  box.querySelector(".jp-scrim").addEventListener("click", close);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state === "open") close();
    // Keep Tab inside the open chat.
    if (e.key === "Tab" && state === "open") {
      const f = [...chat.querySelectorAll("button, input, a[href]")].filter((el) => el.offsetParent !== null || gl);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!chat.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  });

  // ---- The 3D phone
  // Away from the menu the 3D phone isn't set up until it's first called for.
  let gl = null;
  let lazy3D = !menu && !corner;
  function start() {
    if (!REDUCED) {
      try { gl = document.createElement("canvas").getContext("webgl2") ? start3D() : null; } catch (e) { console.warn(e); gl = null; }
    }
    box.classList.toggle("is-flat", !gl);
  }
  if (!lazy3D) start();
  else box.classList.add("is-flat");

  function start3D() {
    box.classList.add("is-3d");
    const canvas = document.createElement("canvas");
    canvas.className = "jp-canvas";
    canvas.setAttribute("aria-hidden", "true");
    box.prepend(canvas);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
    scene.add(new THREE.HemisphereLight(0xfff1e8, 0x4a3028, 0.9));
    const key = new THREE.DirectionalLight(0xffe0c2, 2.6);
    key.position.set(-1.2, 1.4, 1.6);
    const rim = new THREE.DirectionalLight(0xffb3cc, 1.4);
    rim.position.set(1.4, 0.6, -0.8);
    scene.add(key, rim);

    // The lock screen: a message from Jam waiting for you.
    const screen = document.createElement("canvas");
    screen.width = 646; screen.height = 1352;
    const tex = new THREE.CanvasTexture(screen);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const avatar = new Image();
    avatar.src = box.querySelector(".jp-avatar").src;
    function drawScreen() {
      const g = screen.getContext("2d");
      const W = screen.width, H = screen.height;
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#613b52"); bg.addColorStop(0.53, "#3e2338"); bg.addColorStop(1, "#1d141e");
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.textAlign = "center"; g.textBaseline = "alphabetic";
      g.fillStyle = "#140e15";
      round(g, 233, 18, 180, 51, 25); g.fill();
      g.fillStyle = "#fad5e7"; g.font = "600 30px 'DM Sans', sans-serif";
      g.fillText("Wednesday 9 April", W / 2, 200);
      g.fillStyle = "#fff8fc"; g.font = "700 190px 'DM Sans', sans-serif";
      g.fillText("9:41", W / 2, 380);
      // The notification.
      g.fillStyle = "rgba(255, 242, 247, 0.9)";
      round(g, 34, 470, W - 68, 196, 40); g.fill();
      if (avatar.complete && avatar.naturalWidth) {
        g.save(); g.beginPath(); g.arc(112, 568, 46, 0, Math.PI * 2); g.clip();
        g.drawImage(avatar, 66, 522, 92, 92); g.restore();
      }
      g.textAlign = "left";
      g.fillStyle = "#45182c"; g.font = "700 34px 'DM Sans', sans-serif";
      g.fillText("Jam", 182, 548);
      g.fillStyle = "#8a5a70"; g.font = "400 26px 'DM Sans', sans-serif";
      g.textAlign = "right"; g.fillText("now", W - 66, 548);
      g.textAlign = "left";
      g.fillStyle = "#45182c"; g.font = "400 30px 'DM Sans', sans-serif";
      g.fillText("Any questions? Text me", 182, 596);
      g.fillText("about the menu!", 182, 636);
      g.fillStyle = "#fff5fac4"; round(g, 224, H - 34, 198, 8, 4); g.fill();
      tex.needsUpdate = true;
    }
    function round(g, x, y, w, h, r) {
      g.beginPath(); g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    }
    drawScreen();
    avatar.onload = drawScreen;
    document.fonts.load("700 30px 'DM Sans'").then(drawScreen, () => {});

    const phone = buildPhone(tex);
    scene.add(phone);

    // Sizing.
    let W = 1, H = 1;
    function resize() {
      W = innerWidth; H = innerHeight;
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    }
    addEventListener("resize", resize);
    resize();

    // The phone's pose for a place on the screen: centred at (cx, cy) CSS px,
    // `px` tall, turned by `euler`.
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    function poseAt(cx, cy, px, euler) {
      const d = (PHONE.h * H) / (2 * tanH * px);
      const p = new THREE.Vector3(((cx / W) * 2 - 1) * d * tanH * camera.aspect, (1 - (cy / H) * 2) * d * tanH, -d);
      return { p, q: new THREE.Quaternion().setFromEuler(euler) };
    }

    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    addEventListener("pointermove", (e) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });
    let hover = 0, hovering = false;
    opener.addEventListener("pointerenter", () => { hovering = true; });
    opener.addEventListener("pointerleave", () => { hovering = false; });

    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const clock = new THREE.Clock();
    let last = 0, here = 0, up = 0;
    const tmp = new THREE.Vector3();
    const euler = new THREE.Euler();

    function frame() {
      requestAnimationFrame(frame);
      const time = clock.getElapsedTime();
      const dt = Math.min(0.05, time - last);
      last = time;
      here += ((state !== "away" ? 1 : 0) - here) * Math.min(1, dt * 5);
      up = Math.min(1, Math.max(0, up + (state === "open" ? 1 : -1) * dt / 0.7));
      hover += ((hovering ? 1 : 0) - hover) * Math.min(1, dt * 8);
      pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 3);
      pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 3);
      if (here < 0.002 && up === 0) { canvas.style.visibility = "hidden"; return; }
      canvas.style.visibility = "";

      // In the corner, inside the button: leaning back, bobbing, perking up
      // when you point at it. Up close: square on, in the middle.
      const r = opener.getBoundingClientRect();
      const drop = (1 - here) * (r.height + 60);
      euler.set(-0.12 + Math.sin(time * 1.1) * 0.03 + hover * 0.1, -0.42 + pointer.sx * 0.12 + hover * 0.22, 0.1 - hover * 0.06 + Math.sin(time * 0.8) * 0.02);
      const corner = poseAt(r.left + r.width / 2, r.top + r.height / 2 + drop - hover * 6 + Math.sin(time * 1.6) * 2.5, r.height * (1 + hover * 0.06), euler);
      const maxH = Math.min(H - 64, ((W - 32) / SCREEN_PX[0]) * SCREEN_PX[1] * (PHONE.h / PHONE.sh), 760);
      euler.set(pointer.sy * 0.04 + Math.sin(time * 0.9) * 0.01, pointer.sx * 0.05 + Math.sin(time * 0.7) * 0.012, 0);
      const close = poseAt(W / 2, H / 2 + Math.sin(time * 1.3) * 1.5, maxH, euler);
      const e = ease(up);
      phone.position.lerpVectors(corner.p, close.p, e);
      // A little arc towards you on the way.
      phone.position.z += Math.sin(Math.PI * e) * 0.04;
      phone.quaternion.slerpQuaternions(corner.q, close.q, e);
      phone.updateMatrixWorld();

      // The chat on the screen, once it's up.
      if (up > 0) {
        const pts = SCREEN_CORNERS.map((c) => {
          tmp.copy(c).applyMatrix4(phone.matrixWorld).project(camera);
          return [((tmp.x + 1) / 2) * W, ((1 - tmp.y) / 2) * H];
        });
        chat.style.transform = quadMatrix(SCREEN_PX[0], SCREEN_PX[1], pts.flat());
      }
      chat.classList.toggle("is-on", up >= 0.97 && state === "open");
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
    return renderer;
  }
}
