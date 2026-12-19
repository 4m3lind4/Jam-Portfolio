// A project's case study as a corkboard (Figma: "Final — vertical corkboard"):
// notes, photos and sheets pinned along a red thread, stage by stage. Every
// piece opens in a close-up (static/board.js). Pieces sit where they do in
// Figma, in its pixels on a 1905 x 2245 board; static/board.js scales the
// board to the page, and on a phone stacks the pieces in reading order.
import { esc } from "./render.mjs";

const B = "board/";
const px = (n) => `${+n.toFixed(2)}px`;

// The pins. Each art box is where the artwork sits inside the pin's square.
const PIN_ART = {
  red: { src: "pin-red.png", box: [7.04, 3.88, 30.91, 37.241], size: 45 },
  steel: { src: "pin-steel.png", box: [2.09, 3.31, 20.073, 17.636], size: 24.255 },
  brass: { src: "pin-brass.png", box: [2.38, 2.23, 21.107, 21.405], size: 25.864 },
};
function pin(root, kind, x, y, size) {
  if (kind === "tack") {
    // The small brass pushpin, drawn as a vector.
    return `<img class="pin pin--tack" src="${root}${B}pushpin-brass.svg" alt="" style="left:${px(x - size * 0.1333)};top:${px(y - size * 0.0667)};width:${px(size * 1.4)};height:${px(size * 1.4)}">`;
  }
  const a = PIN_ART[kind];
  const k = size / a.size;
  const [l, t, w, h] = a.box;
  return `<img class="pin" src="${root}${B}${a.src}" alt="" style="left:${px(x + l * k)};top:${px(y + t * k)};width:${px(w * k)};height:${px(h * k)}">`;
}

// One piece on the board: its visual (body) and a button over it that opens
// the close-up. A rotated piece is placed by the centre of its box in Figma.
// A `still` piece is only pinned there, with no close-up. `attrs` are extra
// data- attributes for the close-up (a video, or a deck of slides).
function piece({ cls, x, y, w, h, bw, bh, rot = 0, body, title, text, link, linkText, full, shadow, still, attrs = "" }) {
  const left = bw ? x + bw / 2 - w / 2 : x;
  const top = bh ? y + bh / 2 - h / 2 : y;
  const style = [`left:${px(left)}`, `top:${px(top)}`, `width:${px(w)}`, h ? `height:${px(h)}` : "", rot ? `--rot:${rot}deg` : "", shadow ? `--shadow:${shadow}` : ""]
    .filter(Boolean)
    .join(";");
  if (still) {
    return `<div class="pc pc--still ${cls}" style="${style}" data-w="${w}">
  <div class="pc-body"${h ? ` style="height:${px(h)}"` : ""}>${body}</div>
</div>`;
  }
  return `<div class="pc ${cls}" style="${style}" data-w="${w}"${full ? ` data-full="${esc(full)}"` : ""}${attrs}>
  <div class="pc-body"${h ? ` style="height:${px(h)}"` : ""}>${body}</div>
  <button class="pc-hit" type="button" aria-label="Close-up: ${esc(title)}"></button>
  <template class="pc-text"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ""}${link ? `<p><a href="${esc(link)}" target="_blank" rel="noopener">${esc(linkText || "Read more")} <span aria-hidden="true">↗</span></a></p>` : ""}</template>
</div>`;
}

const tape = `<span class="tape" aria-hidden="true"></span>`;

// A note. `html` is a body with bold words and lists (already escaped);
// `text` is plain. Kicker, title and tape are each optional. Notes are only
// pinned there to read: they don't open a close-up.
function note({ x, y, w, h, bg = "#faf0dd", kicker, title, text, html, taped = true }) {
  return piece({
    cls: "pc--note",
    x, y, w, h,
    still: true,
    title: title || kicker || "Note",
    text,
    body: `<div class="note" style="background:${bg}${h ? `;height:${px(h)}` : ""}">${kicker ? `<p class="note-kicker">${esc(kicker)}</p>` : ""}${title ? `<p class="note-title">${esc(title)}</p>` : ""}${html ? `<div class="note-text">${html}</div>` : text ? `<p class="note-text">${esc(text)}</p>` : ""}${taped ? tape : ""}</div>`,
  });
}

function hashtag({ x, y, w, h, text }) {
  return piece({
    cls: "pc--note pc--hashtag",
    x, y, w, h,
    still: true,
    title: text,
    body: `<div class="note note--hashtag"><p class="note-text">${esc(text)}</p>${tape}</div>`,
  });
}

function stage(root, { x, y, n, title, w, h }) {
  return `<div class="stage-head" style="left:${px(x)};top:${px(y)}${w ? `;width:${px(w)}` : ""}${h ? `;height:${px(h)}` : ""}"><h2><span class="stage-n">${esc(n)}</span> <span class="stage-title">${esc(title)}</span></h2></div>
${pin(root, "red", x - 19, y + 1, 45).replace('class="pin"', 'class="pin pin--thread"')}`;
}

// A photo pinned to the board in a paper border, with an optional caption.
function photo(root, p) {
  const [ix, iy, iw, ih] = p.img;
  const fit = p.fit || "";
  const caption = p.cap ? `<p class="photo-cap" style="left:${px(p.cap[0])};top:${px(p.cap[1])};font-size:${px(p.cap[2])}">${esc(p.title)}</p>` : "";
  return piece({
    cls: "pc--photo",
    ...p,
    full: p.full || `${root}${p.src}`,
    body: `<div class="paper" style="background:${p.bg || "#fbf2de"}">
      <span class="photo-img" style="left:${px(ix)};top:${px(iy)};width:${px(iw)};height:${px(ih)}"><img src="${root}${p.src}" alt="" loading="lazy"${fit ? ` style="${fit}"` : ""}></span>
      ${caption}
      ${pin(root, ...p.pin)}
    </div>`,
  });
}

// A polaroid in the row of selected projects: a crop of the gallery sheet, a
// number and a name.
function polaroid(root, p) {
  const [ix, iy, iw, ih] = p.img;
  const crop = p.crop
    ? `<span class="photo-img photo-img--crop" style="left:${px(ix)};top:${px(iy)};width:${px(iw)};height:${px(ih)}"><img src="${root}${B}envent/gallery-sheet.png" alt="" loading="lazy" style="width:${p.crop[0]}%;height:${p.crop[1]}%;left:${p.crop[2]}%;top:${p.crop[3]}%"></span>`
    : `<span class="photo-img" style="left:${px(ix)};top:${px(iy)};width:${px(iw)};height:${px(ih)}"><img src="${root}${p.src}" alt="" loading="lazy"></span>`;
  const [rx, ry, rw, rh = 0.704] = p.rule;
  return piece({
    cls: "pc--polaroid",
    ...p,
    body: `<div class="paper paper--polaroid">
      ${crop}
      <span class="photo-rule" style="left:${px(rx)};top:${px(ry)};width:${px(rw)};height:${px(rh)}"></span>
      <p class="polaroid-n" style="left:${px(p.num[1])};top:${px(p.num[2])}">${esc(p.num[0])}</p>
      <p class="polaroid-title" style="left:${px(p.name[1])};top:${px(p.name[2])};width:${px(p.name[3])}">${esc(p.name[0])}</p>
      ${pin(root, "tack", 178.07, 2.11, 10.558)}
    </div>${p.sticker ? `<button class="board-sticker" type="button" tabindex="-1" aria-hidden="true"><span class="board-sticker-top">${esc(p.sticker.top)}</span> ${esc(p.sticker.text)}</button>` : ""}`,
  });
}

// A sheet that is one picture (a map, a brand board, an annotated note).
function sheet(root, p) {
  return piece({
    ...p,
    cls: `pc--sheet ${p.cls || ""}`,
    full: `${root}${p.src}`,
    body: p.html || `<img class="sheet-img" src="${root}${p.src}" alt="" loading="lazy">`,
  });
}

// ---- Envent ---------------------------------------------------------------
// Positions are on the cork in Figma's pixels (node 256:21, inside its 2px
// border). `gallery` names the item in config.galleries.envent a polaroid
// opens in its close-up.
function enventBoard(config, root) {
  const g = config.galleries?.envent?.items || [];
  const gal = (i) => ({ title: g[i]?.title, text: g[i]?.text, link: g[i]?.link, linkText: g[i]?.linkText, full: g[i] ? `${root}${g[i].src}` : "" });
  const E = `${B}envent/`;
  const OFF = [117, 8]; // "Featured projects · Envent"
  const f = (x, y) => [x + OFF[0], y + OFF[1]];
  const card = { w: 0, h: 231.565, shadow: "drop-shadow(1.408px 4.927px 4.223px #3c201347)" };

  const polaroids = [
    { at: f(3, 99), bw: 200.798, bh: 258.081, w: 195.521, h: 254.042, rot: -1.2, src: `${E}mobile.png`, img: [43.7, 9.64, 89.12, 189.13], rule: [6.61, 211.3, 178.606], num: ["02", 15.36, 224.13], name: ["Mobile UI", 51.26, 221.31, 108.886], title: "Mobile UI", full: `${root}${E}mobile.png` },
    { at: f(239, 103), bw: 210.696, bh: 237.18, w: 204.31, rot: 1.6, img: [10.24, 17.21, 174.003, 156.958], crop: [783.67, 254.75, -191.02, -83.26], rule: [8.54, 184.01, 190.046, 0.307], num: ["01", 15.48, 195.67], name: ["St George Hospital", 51.38, 192.85, 295.615], ...gal(0) },
    { at: f(484.62, 98), bw: 340.148, bh: 238.538, w: 335.372, rot: -1.2, img: [106.95, 14.78, 152.091, 156.958], crop: [768, 218.22, -288, -48.45], rule: [14.08, 183, 307.21], num: ["02", 15.48, 195.67], name: ["Peninsula University Hospital", 51.38, 192.85, 295.615], ...gal(1) },
    { at: f(843.96, 100.66), bw: 369.986, bh: 237.918, w: 366, rot: 1, img: [131.07, 14.78, 103.869, 156.958], crop: [1066.67, 206.99, -543.89, -39.34], rule: [14.08, 183, 337.846], num: ["03", 15.48, 195.67], name: ["Sydney Children's Hospital, Randwick", 51.38, 192.85, 295.615], ...gal(2) },
    { at: f(1233, 99.97), bw: 370.378, bh: 238.549, w: 366, rot: -1.1, img: [120.33, 14.78, 125.34, 156.958], crop: [864.86, 202.52, -543.69, -34.17], rule: [14.08, 183, 337.846], num: ["04", 15.48, 195.67], name: ["Peninsula University Hospital: getting home", 51.38, 192.85, 295.615], ...gal(3), sticker: g[3]?.link && { top: "Psst!", text: "There's a website about it" } },
  ].map(({ at, ...p }) => polaroid(root, { ...card, h: p.h || card.h, ...p, x: at[0], y: at[1] }));

  const shadow = (dx, dy, b, c = "#301a0d45") => `drop-shadow(${dx}px ${dy}px ${b}px ${c})`;

  return `
<div class="board-head">
  <h2 class="board-title" style="left:${px(OFF[0])};top:${px(OFF[1])}">Hospital wayfinding</h2>
  <p class="board-intro" style="left:${px(OFF[0] + 2)};top:${px(OFF[1] + 61)}">Four projects, from finding the right ward to getting home.</p>
  <p class="board-tag" style="right:${px(1901 - (OFF[0] + 1602))};top:${px(OFF[1] + 16)}">ENVENT&nbsp;&nbsp;/&nbsp;&nbsp;SELECTED PROJECTS</p>
</div>
${polaroids.join("\n")}
<p class="board-index" style="left:146px;top:372px">FROM MAP TO SCREEN</p>
<p class="board-hint" style="right:${px(1901 - 1743)};top:372px">FOLLOW THE RED THREAD&nbsp;&nbsp;↓</p>

<section class="board-stage" aria-label="01 Introducing...">
${stage(root, { x: 147, y: 401, n: "01", title: "Introducing..." })}
${note({ x: 143, y: 484, w: 655, bg: "#f7e6a9", kicker: "THE PROBLEM", title: "Finding Your Way, On Time", html: "Hospitals can have <strong>hundreds of destinations</strong>. Envent helps visitors find the right ward, clinic or exit without wasting time." })}
${note({ x: 835, y: 484, w: 605, kicker: "THE SCOPE", title: "My Role", html: "I designed the maps, information architecture and UI/UX for kiosk and mobile screens across <strong>more than six hospital projects.</strong>" })}
${photo(root, { title: "Site visit, Peninsula University Hospital", x: 1490, y: 454.55, bw: 187.558, bh: 239.222, w: 178, h: 231.972, rot: -2.4, shadow: shadow(1.072, 4.289, 3.485), src: `${E}site-visit.jpg`, img: [8.04, 8.04, 161.916, 215.888], pin: ["steel", 85.77, -9.98, 24.255] })}
${hashtag({ x: 1551, y: 657, w: 226, h: 56, text: "#WatchOutPeninsulaUniHospital" })}
</section>

<section class="board-stage" aria-label="02 Draw the map">
${stage(root, { x: 147, y: 712, n: "02", title: "Draw the map" })}
${photo(root, { title: "Architect pdf", x: 136.26, y: 803, bw: 303.564, bh: 260.687, w: 295, h: 250.544, rot: 2, shadow: shadow(1.143, 4.574, 3.716), src: `${E}source-map.png`, img: [8.58, 8.58, 278.249, 233.393], pin: ["brass", 149.32, -10.65, 25.864] })}
${sheet(root, {
    cls: "pc--brand",
    title: "St George Hospital · Brand board",
    x: 451, y: 784, w: 412, h: 304.257,
    shadow: "drop-shadow(0.716px 2.506px 2.148px #3c201347)",
    src: `${E}brand-board.png`,
    html: `<div class="paper" style="background:#f9edda"><p class="brand-title">St George Hospital · Brand board</p>${pin(root, "tack", 400.9, 7.16, 5.369)}<img class="brand-art" src="${root}${E}brand-board.png" alt="" loading="lazy"></div>`,
  })}
${photo(root, { title: "St George illustrated map", x: 875, y: 785.47, bw: 381.426, bh: 331.397, w: 375, h: 323.936, rot: -1.15, shadow: shadow(0.995, 3.979, 3.233), src: `${E}campus-map.png`, img: [7.46, 7.46, 360.08, 309.016], pin: ["red", 195, -9.26, 22.5] })}
${photo(root, { title: "Reference · St George campus map", x: 1258.65, y: 815, bw: 161.308, bh: 263.805, w: 155, h: 260.096, rot: 1.4, shadow: shadow(0.777, 3.108, 2.525), src: `${E}ref-campus-map.png`, img: [5.83, 5.83, 143.346, 236.011], cap: [5.83, 245.33, 7.381], pin: ["brass", 68.71, -6.99, 17.574] })}
${photo(root, { title: "Reference · Annotated site plan", x: 1429, y: 813.53, bw: 314.19, bh: 257.491, w: 309, h: 251.075, rot: -1.2, shadow: shadow(0.741, 2.964, 2.408), src: `${E}ref-site-plan.jpg`, fit: "object-fit:cover;object-position:top", img: [5.56, 5.56, 297.885, 228.104], cap: [5.56, 237, 7.04], pin: ["brass", 146.12, -6.67, 16.762] })}
${note({ x: 143, y: 1117, w: 364, bg: "#fbedda", kicker: "THE STARTING POINT", title: "Start with the map", text: "Each site began as an Illustrator map. I worked out how it would translate to a wall kiosk and a phone." })}
${note({ x: 527, y: 1117, w: 398, kicker: "THE ILLUSTRATION", title: "Illustrate for both screens", text: "I drew floors, paths and destinations as vector artwork that stayed clear at both sizes and followed each hospital’s brand." })}
${note({ x: 945, y: 1117, w: 411, bg: "#f7e6a9", kicker: "THE CONSTRAINT", title: "The Hardest Call", html: "The software reads Illustrator layers by keyword. I <strong>documented the required structure</strong> so each map would work on site." })}
${sheet(root, {
    cls: "pc--software",
    title: "A single space… in the software",
    text: "A single space in a layer name resulted in this in the software. She now checks three times, and asks questions if she’s unsure.",
    x: 1381, y: 1103, w: 360, h: 273.387,
    src: `${E}software-note.png`,
    html: `<img class="software-art" src="${root}${E}software-note.png" alt="" loading="lazy">`,
  })}
</section>

<section class="board-stage" aria-label="03 Design the flow">
${stage(root, { x: 158, y: 1394, n: "03", title: "Design the flow" })}
${note({ x: 154, y: 1476, w: 436, bg: "#f3d5cc", kicker: "THE SCREEN FLOW", title: "Build the screen flow", text: "Using a Figma template, I turned each map into kiosk and mobile flows, from “Where am I?” to “I’m here.”" })}
${note({ x: 154, y: 1664, w: 436, kicker: "THE FEEDBACK LOOP", title: "Make feedback usable", html: "I turned client feedback into clear location notes. My manager found this <strong>made the team more efficient</strong>." })}
${sheet(root, {
    cls: "pc--formats",
    still: true,
    title: "Two screen formats: kiosk and mobile",
    text: "“Where am I?” → “I’m here.”",
    x: 630, y: 1440.34, w: 337.511, h: 400.667,
    shadow: "drop-shadow(1.294px 4.529px 3.882px #3c201347)",
    src: `${E}kiosk.png`,
    html: `<div class="paper" style="background:#f9eedf">
      <p class="formats-label">TWO SCREEN FORMATS</p>
      <img class="formats-kiosk" src="${root}${E}kiosk.png" alt="" loading="lazy">
      <img class="formats-mobile" src="${root}${E}mobile.png" alt="" loading="lazy">
      <img class="formats-bulb" src="${root}${B}sticker-bulb.png" alt="">
      <p class="formats-cap formats-cap--kiosk">KIOSK</p>
      <p class="formats-cap formats-cap--mobile">MOBILE</p>
      <span class="formats-rule"></span>
      <p class="formats-quote">“Where am I?”&nbsp;&nbsp;→&nbsp;&nbsp;“I’m here.”</p>
      ${pin(root, "brass", 124.62, -3.06, 24.126)}
    </div>`,
  }).replace(` data-full="${root}${E}kiosk.png"`, "")}
${photo(root, { title: "Feedback · Location testing", x: 977.71, y: 1479, bw: 226.241, bh: 339.038, w: 219, h: 334.34, rot: 1.25, shadow: shadow(0.973, 3.893, 3.163), src: `${E}feedback-location.png`, img: [7.3, 7.3, 204.4, 304.167], cap: [7.3, 315.85, 9.247], pin: ["brass", 98.49, -8.76, 22.017] })}
${photo(root, { title: "Feedback · Destination tracking", x: 1217, y: 1495.82, bw: 530.689, bh: 282.423, w: 526, h: 273.285, rot: -1, shadow: shadow(1.1, 4.402, 3.576), src: `${E}feedback-destinations.png`, img: [8.25, 8.25, 509.494, 239.172], cap: [8.25, 252.38, 10.454], pin: ["brass", 250.55, -9.9, 25.32] })}
</section>

<section class="board-stage" aria-label="04 Deliver and reflect">
${stage(root, { x: 147, y: 1883, n: "04", title: "Deliver & reflect" })}
${note({ x: 143, y: 1966, w: 373, bg: "#e9e8c8", kicker: "THE HANDOVER", title: "Programming handoff", text: "I sent the finished screens and flows to the programmers to bring them to life on site." })}
${note({ x: 537, y: 1966, w: 374, kicker: "THE TIMELINE", title: "The Long Game", html: "A project took <strong>four to six months</strong> from the first Illustrator map to handover." })}
${note({ x: 932, y: 1966, w: 399, kicker: "THE OUTCOME", title: "The Results", html: "<strong>6+ sites delivered</strong> with kiosk and mobile screens, plus a client feedback method that made the team more efficient." })}
${note({ x: 1353, y: 1966, w: 389, kicker: "THE REFLECTION", title: "What I Took Away", html: "Wayfinding taught me to <strong>adapt to each team</strong> and keep everyone working toward the same destination." })}
</section>`;
}

// ---- Woolworths (SwipeShop) -------------------------------------------------
// Figma: "Final — Woolworths". Only the pictures that say "tap to interact"
// open: the end user, the YouTube Short (plays in the close-up; its link is
// boards.swipeshop.short in site.config.mjs), the pitch deck (tap through
// the slides) and the phone (the live app, boards.swipeshop.app, to play
// with). Everything else is pinned there to read.
const DECK_SLIDES = 13;
function woolworthsBoard(config, root) {
  const W = `${B}woolworths/`;
  const cfg = config.boards?.swipeshop || {};
  const shortId = (cfg.short || "").match(/(?:shorts\/|youtu\.be\/|[?&]v=|embed\/)([\w-]{11})/)?.[1];
  const slides = Array.from({ length: DECK_SLIDES }, (_, i) => `${root}${W}deck/slide-${String(i + 1).padStart(2, "0")}.jpg`);
  const b = (t) => `<strong>${t}</strong>`;
  const gap = `<p class="note-gap"></p>`;
  const img = (src, style = "") => `<img src="${root}${W}${src}" alt="" loading="lazy"${style ? ` style="${style}"` : ""}>`;
  const art = (cls, x, y, w, h, html, extra = "") => `<div class="board-art ${cls}" style="left:${px(x)};top:${px(y)};width:${px(w)};height:${px(h)}${extra}">${html}</div>`;

  return `
<p class="board-index" style="left:146px;top:15px">FROM MAP TO SCREEN</p>
<p class="board-hint" style="right:${px(1901 - 1743)};top:15px">FOLLOW THE RED THREAD&nbsp;&nbsp;↓</p>

<section class="board-stage" aria-label="01 Less Thinking. More Living.">
${stage(root, { x: 119, y: 35, w: 627, h: 54, n: "01", title: "Less Thinking. More Living." })}
${note({ x: 115, y: 118, w: 655, bg: "#f7e6a9", still: true, html: `<p><strong>Five years from now, Gen Z will be tired</strong>. New homes, first pets, first babies, bigger jobs. Woolworths asked what a day in our lives will look like then, and what bold role it could play digitally.</p>${gap}<p>Our answer, built in <strong>32 hours: SwipeShop</strong>, a swipe-to-match shopping experience that works like a dating app for your groceries.</p>` })}
${piece({
    cls: "pc--image",
    x: 830, y: 77, w: 869, h: 489,
    title: "Meet the end user",
    text: "Meet Jessica, 26: she's me, five years from now. A UI/UX design manager in Sydney who has just had her first child. Between feeds, naps, chores and dinner, she's anxious about keeping the house running, unsure which products are safe for her baby, and too exhausted to plan a shop. She's who Gen Z is becoming: many new firsts, less time and attention, and more adult responsibilities.",
    full: `${root}${W}end-user.png`,
    attrs: " data-wide",
    body: img("end-user.png"),
  })}
${piece({
    cls: "pc--image pc--short",
    x: 1619, y: 288, w: 235, h: 416,
    title: "SwipeShop on YouTube Shorts",
    full: shortId ? "" : `${root}${W}short.png`,
    attrs: shortId ? ` data-video="https://www.youtube-nocookie.com/embed/${shortId}?autoplay=1&amp;playsinline=1&amp;rel=0"` : "",
    body: img("short.png"),
  })}
${pin(root, "red", 1185, 54, 45)}
${pin(root, "red", 1675, 270, 45)}
${pin(root, "red", 1669, 85, 45)}
${art("string", 1682.68, 124.5, 2, 186.22, img("string-down.svg"))}
${note({ x: 564, y: 373, w: 364, bg: "#fbedda", still: true, kicker: "THE BRIEF", title: "Woolworths set two questions:", html: `<ol><li>What will a day in the life look like for Gen Z consumers in five years?</li><li>What bold role could Woolworths play digitally in your life five years from now?</li></ol>` })}
</section>
${art("string", 1196.65, 110.43, 482.15, 2, img("string-across.svg"), ";transform:rotate(3.84deg)")}
${note({ x: 1498, y: 126, w: 364, bg: "#fbedda", still: true, taped: false, kicker: "TAP TO INTERACT", title: "MEET THE END USER", text: "(And yes that is future me!)" })}

<section class="board-stage" aria-label="02 Our solution">
${stage(root, { x: 89, y: 543, h: 45.57, n: "02", title: "Our solution" })}
${note({ x: 130, y: 628, w: 411, h: 481, bg: "#f7e6a9", still: true, title: "My Role", html: `<p>I was ${b("project lead")} for our team of four, W's in the Chat. I designed the ${b("swipe feature in Figma")}, styled to reflect the existing Woolworths app so it would feel at home there, and helped with ${b("production ")}and${b(" videography ")}for our pitch.</p>${gap}<p>The hardest part wasn't the design. It was keeping our team's communication clear about what our solution was, so everyone was building the same thing under a 32-hour clock.</p>` })}
${note({ x: 607, y: 770, w: 1138, bg: "#fbedda", still: true, kicker: "THE PROBLEM", title: "The Problem", html: `<p>Woolworths' assistant, Olive, starts with an empty chat box. But a new parent or first-time homeowner is often too worn out to work out what they need, let alone explain it to a chatbot. We found four barriers:</p>${gap}<ul><li>${b("The blank space:")} users don't know what to type</li><li>${b("Effort in articulating")}: describing your whole situation drains an already tired mind</li><li>${b("Unknown unknowns:")} first-timers don't know what to ask</li><li>${b("Low energy:")} decision fatigue makes open-ended tasks feel daunting, so people give up</li></ul>${gap}` })}
${photo(root, { still: true, title: "SwipeShop in hand", x: 1498, y: 918, bw: 303.564, bh: 260.687, w: 295, h: 250.544, rot: 2, shadow: "drop-shadow(1.143px 4.574px 3.716px #301a0d45)", src: `${W}in-hand.png`, img: [8.58, 8.58, 278.249, 233.393], pin: ["brass", 149.32, -10.65, 25.864] })}
${note({ x: 125, y: 1170, w: 741, bg: "#faf0dd", still: true, kicker: "OUR IDEA", title: "Swipe to Match", html: `<p>Instead of asking shoppers to start the conversation, ${b("SwipeShop starts it for them")}. It offers ${b("categorised bundles")} for life's moments, and you simply swipe to keep or skip each item.</p><ul><li>${b("Fewer decisions:")} SwipeShop decides for you beforehand, and you vet it one item at a time</li><li>${b("Simple gestures:")} no hunting for small buttons</li><li>${b("No more forgetting the obvious:")} bundles cover the things you'd never think to search for</li><li>${b("Fits anywhere:")} it could sit in any Woolworths app, reducing mental strain and abandoned carts</li></ul>${gap}` })}
${piece({
    cls: "pc--image pc--deck",
    x: 899, y: 1158.43, w: 647.775, h: 361.568,
    title: "Our final slide deck",
    text: "Tap the slide, or use the arrows, to go through our pitch.",
    attrs: ` data-slides="${esc(JSON.stringify(slides))}"`,
    body: img("deck-cover.png"),
  })}
${art("big-pin", 1211.06, 1126.06, 106.559, 106.559, `<img class="pin" src="${root}${B}pin-red.png" alt="" style="left:11.86px;top:6.53px;width:52.026px;height:62.682px">`, ";transform:rotate(-1.15deg)")}
${note({ x: 1237, y: 1458, w: 364, bg: "#fbedda", still: true, taped: false, kicker: "TAP TO INTERACT", title: "OUR FINAL SIDE DECK & MOBILE SOLUTION" })}
${piece({
    cls: "pc--image pc--phone",
    x: 1616, y: 1212, w: 186, h: 422,
    title: "SwipeShop, the app",
    text: "Our working demo, built in 32 hours. Swipe through a bundle to keep or skip each item, then check out.",
    link: cfg.app,
    linkText: "Open it full screen",
    full: cfg.app ? "" : `${root}${W}phone.png`,
    attrs: cfg.app ? ` data-app="${esc(cfg.app)}"` : "",
    body: img("phone.png"),
  })}
${art("loose-tape", 1601.89, 1201.57, 106, 25, "", ";transform:rotate(-5deg)")}
</section>

<section class="board-stage" aria-label="03 Business Consideration">
${stage(root, { x: 106, y: 1634, n: "03", title: "Business Consideration" })}
${note({ x: 87, y: 1707, w: 941, h: 407, bg: "#fbedda", still: true, kicker: "BUSINESS CONSIDERATIONS", title: "The Problem", html: `<p>We didn't stop at the idea. Drawing on the principles of ${b("Cartology")}, Woolworths' retail media business, we planned how SwipeShop could grow and pay its way:</p><ul><li>${b("Phase 1, Pilot (2027):")} test with new parents, then measure engagement and conversion</li><li>${b("Phase 2, Connect:")} bring in BIG W discovery and Everyday Rewards signals, and test bundles across brands</li><li>${b("Phase 3, Anticipate (2028):")} predictive restocking, household routines and deeper delivery integration</li></ul><p>We also set out how to ${b("measure success")}: lower mental effort (swipe versus chat), time to the first useful item in the cart, items users wouldn't have searched for, and basket size and repeat visits. For Woolworths, that could mean ${b("bigger baskets, fewer abandoned carts, loyal life-stage households, and retail media revenue")} from brand placement.</p>${gap}` })}
${art("cartology", 821.73, 1715.79, 230.076, 67.197, img("cartology.png"), ";transform:rotate(23.94deg)")}
</section>

<section class="board-stage" aria-label="04 Conclusion">
${stage(root, { x: 1228, y: 1700, n: "04", title: "Conclusion" })}
${note({ x: 1060, y: 1785, w: 411, bg: "#f7e6a9", still: true, title: "The Result", html: `<p>We didn't take home the win, but we delivered a ${b("working demo, a full pitch, a delivery roadmap and a measurement plan, all in 32 hours.")}</p>${gap}<p>I reached out to a product designer on the Woolworths design team afterwards and they noted that this idea was previously mentioned as a concept during the stages of development of the Woolworths app!</p>${gap}` })}
${note({ x: 1499, y: 1803, w: 373, bg: "#e9e8c8", still: true, title: "What This Says About Me", text: "SwipeShop was bold and fun. It let me think about who our customers will be, not just who they are today, and how a big brand could reach the next generation in a way that's genuinely helpful." })}
</section>`;
}

// Each board: its pieces, the cork's height in Figma, and the layers drawn
// under the pieces (flecks and thread), each [src, left, top].
export const BOARDS = {
  envent: {
    // Under the title on the project's page, like period?'s heading.
    tagline: "Finding Your Way, On Time",
    pieces: enventBoard,
    height: 2245,
    layers: [[`${B}cork-dark.svg`, -2, -2], [`${B}cork-light.svg`, -2, -2], [`${B}envent/red-string.svg`, -2, -2, "cork-thread"]],
  },
  swipeshop: {
    pieces: woolworthsBoard,
    height: 2194,
    layers: [[`${B}cork-dark.svg`, -119, -302]],
  },
};

export function board(config, slug, root) {
  const b = BOARDS[slug];
  if (!b) return "";
  const layers = b.layers
    .map(([src, x, y, cls = ""]) => `<img class="cork-layer ${cls}" src="${root}${src}" alt="" style="left:${x}px;top:${y}px">`)
    .join("\n    ");
  return `<section class="board board--${esc(slug)}" aria-label="Case study">
  <div class="cork" style="height:${b.height}px">
    ${layers}
    ${b.pieces(config, root)}
  </div>
  <dialog class="board-box" aria-labelledby="board-box-copy" tabindex="-1">
    <button class="board-close" type="button" aria-label="Close">×</button>
    <div class="board-box-stage"></div>
    <div class="board-box-copy" id="board-box-copy"></div>
  </dialog>
</section>`;
}
