// Builds the printed pages of the project menu from Notion projects.
// static/menu.js turns these pages into sheets and animates them on scroll.
import { esc, isVideo } from "./render.mjs";
import { zone } from "./templates.mjs";

const PER_PAGE = 2;

// A project's tags, the same on the pamphlet, the menu and its own page: the
// pamphlet's list for that project (site.config.mjs, about.pamphlet.dishes),
// else its Tools from Notion, in capitals as the pamphlet prints them.
export function projectTags(config, p) {
  const dish = config.about?.pamphlet?.dishes?.find((d) => d.slug === p.slug);
  return dish?.tags || p.tools.map((t) => t.toUpperCase());
}

// The pamphlet's tag colours (Figma: "Open three-panel pamphlet").
export const TAG_COLOURS = {
  "UI DESIGN": { bg: "#560727", ink: "#fff" },
  "INFORMATION ARCHITECTURE": { bg: "#970000", ink: "#fff" },
  "UX RESEARCH": { bg: "#ff0065", ink: "#fff" },
  PROTOTYPING: { bg: "#8ea3af", ink: "#fff" },
  FRONTEND: { bg: "#c6e2ff", ink: "#4e0223" },
  "FRONTEND PROGRAMMING": { bg: "#c6e2ff", ink: "#4e0223" },
  "UI/UX DESIGN": { bg: "#386592", ink: "#fff" },
  "GRAPHIC DESIGN": { bg: "#970000", ink: "#fff" },
  "PITCH DECK": { bg: "#8ea3af", ink: "#fff" },
};

// Pill colours from the original menu, for any other tag, in order of first use.
const PILLS = [
  { bg: "#4b1726", ink: "#fff" },
  { bg: "#FF0866", ink: "#fff" },
  { bg: "#386592", ink: "#fff" },
  { bg: "#7e150e", ink: "#fff" },
  { bg: "#aeb0ac", ink: "#2C0714" },
];

export function pillPalette(config, projects) {
  const map = new Map();
  let other = 0;
  for (const p of projects)
    for (const t of projectTags(config, p)) if (!map.has(t)) map.set(t, TAG_COLOURS[t] || PILLS[other++ % PILLS.length]);
  return map;
}

// Every project is served on a plate, handed out in menu order, unless
// menu.plates in site.config.mjs picks one for it.
const PLATES = ["hearts", "platter", "scallop", "square", "rim"];

function dishMedia(p, plate, cutout) {
  if (!p.cover) return "";
  const media = isVideo(p.cover)
    ? `<video src="${esc(p.cover)}" muted loop playsinline autoplay aria-hidden="true"></video>`
    : `<img src="${esc(p.cover)}" alt="" loading="lazy">`;
  return `<div class="dish-media plate plate--${plate}${cutout ? " plate--cutout" : ""}">${media}</div>`;
}

// A sticker on the plate, for projects listed in menu.stickers.
function sticker(text) {
  if (!text) return "";
  const [top, ...rest] = text.split(" ");
  return `<span class="dish-sticker"><span class="dish-sticker-top">${esc(top)}</span> ${esc(rest.join(" "))}</span>`;
}

function dish(config, p, pills, reverse, plate, label, kind, cutout) {
  const tags = projectTags(config, p)
    .map((t) => {
      const c = pills.get(t);
      return `<span class="tag" style="background:${c.bg};color:${c.ink}">${esc(t)}</span>`;
    })
    .join("");
  return `<a class="dish anim${reverse ? " reverse" : ""}" href="projects/${esc(p.slug)}/" target="_top">
    ${dishMedia(p, plate, cutout)}
    ${sticker(label)}
    <div class="dish-body">
      ${kind ? `<span class="dish-kind" style="background:${kind.color};color:${kind.ink}">${esc(kind.label)}</span>` : ""}
      <p class="dish-title">${esc(p.title)}</p>
      ${tags ? `<div class="tags">${tags}</div>` : ""}
      ${p.summary ? `<p class="dish-desc">${esc(p.summary)}</p>` : ""}
      ${p.role ? `<p class="dish-role">${esc(p.role)}${p.year ? `, ${p.year}` : ""}</p>` : ""}
    </div>
  </a>`;
}

function reviewsBlock(r) {
  return `<div class="reviews">
    <p class="reviews-title anim">${esc(r.title)}</p>
    <p class="reviews-sub anim">${esc(r.text)}</p>
    <div class="reviews-shot anim"><img src="${esc(r.image)}" alt="A judge's testimonial" loading="lazy"></div>
  </div>`;
}

function contactLink(c) {
  const external = /^https?:/.test(c.href) ? ' target="_blank" rel="me noopener"' : "";
  return `<a class="contact-link" href="${esc(c.href)}"${external}>${esc(c.text)}</a>`;
}

function page(banner, align, items) {
  return `<div class="page-body">
    <div class="menu-banner anim${align === "right" ? " right" : ""}">${esc(banner)}</div>
    ${items.join("\n")}
  </div>`;
}

// Deterministic "price" per project for the bill, so it doesn't change between builds.
function price(slug) {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return 12 + (h % 170) + ((h >> 8) % 4) * 0.25;
}

export function buildMenu(config, projects) {
  const m = config.menu;
  const pills = pillPalette(config, projects);

  // Dishes are served in the projects' own order (Order in Notion). Each run
  // of neighbouring projects from the same category shares a page and that
  // category's banner.
  const bannerOf = (p) => m.sections.find((s) => s.category === p.category)?.banner || m.otherBanner;
  const groups = [];
  for (const p of projects) {
    const last = groups[groups.length - 1];
    if (last && last.category === p.category) last.items.push(p);
    else groups.push({ category: p.category, banner: bannerOf(p), items: [p] });
  }

  // Lay each section out across as many pages as it needs.
  // A reviews block takes up one dish slot on the page of its project.
  const pages = [];
  let served = 0;
  for (const g of groups) {
    let slots = [];
    const flush = () => {
      if (!slots.length) return;
      // A dish alone on its page gets the large feature layout.
      if (slots.length === 1) slots[0] = slots[0].replace('class="dish anim', 'class="dish dish--feature anim');
      const align = pages.length % 2 ? "right" : "left";
      pages.push(page(g.banner, align, slots));
      slots = [];
    };
    for (const p of g.items) {
      const withReviews = m.reviews && m.reviews.slug === p.slug;
      const need = withReviews ? 2 : 1;
      if (slots.length + need > PER_PAGE) flush();
      slots.push(dish(config, p, pills, slots.length % 2 === 1, [m.plates?.[p.slug], PLATES[served++ % PLATES.length]].find(Boolean), m.stickers?.[p.slug], p.category && zone(config, p.category), m.cutouts?.includes(p.slug)));
      if (withReviews) slots.push(reviewsBlock(m.reviews));
    }
    flush();
  }

  const cover = `<div class="page-body">
    <div class="cover-card anim"><img class="cover-card-img" src="menu/cover-front.png" alt="Project menu"></div>
  </div>`;

  const backcover = `<div class="page-body">
    ${m.backCover.map((l) => `<p class="bc-line anim">${esc(l)}</p>`).join("")}
    <div class="bc-gap"></div>
    ${m.contact.map((c) => `<p class="bc-contact anim">${contactLink(c)}</p>`).join("")}
    <p class="bc-contact anim">${esc(m.established)}</p>
  </div>`;

  const filler = `<div class="page-body page-filler">
    <p class="filler-line anim">More on the way.</p>
  </div>`;

  const lines = projects.map((p) => ({ title: p.title, slug: p.slug, value: price(p.slug) }));
  const subtotal = lines.reduce((a, l) => a + l.value, 0);
  const gst = subtotal / 11;
  const b = m.bill;
  const bill = `
  <div class="r-center anim">
    <img class="r-logo" src="menu/brand-logo.png" alt="">
    <p class="r-brand">${esc(b.brand)}</p>
    <p class="r-sub">${esc(b.place)}</p>
    <p class="r-sub" data-table-time>Table 1, 1 guest</p>
    ${b.contact.map((c) => `<p class="r-sub">${contactLink(c)}</p>`).join("")}
  </div>
  <hr class="r-rule anim">
  ${lines
    // Each line on the bill opens its project.
    .map((l) => `<a class="r-row r-item anim" href="projects/${esc(l.slug)}/" target="_top"><span class="q">1</span><span class="l">${esc(l.title)}</span><span class="v">${l.value.toFixed(2)}</span></a>`)
    .join("")}
  <hr class="r-rule anim">
  <div class="r-row anim"><span class="q"></span><span class="l">Includes GST</span><span class="v">${gst.toFixed(2)}</span></div>
  <hr class="r-rule anim">
  <div class="r-row total anim"><span class="l">TOTAL</span><span class="v">${subtotal.toFixed(2)}</span></div>
  <p class="r-note anim">${esc(b.card)}</p>
  <hr class="r-rule anim">
  <p class="r-thanks anim">Please come again!</p>
  <div class="r-barcode anim"></div>
  <p class="r-note r-spaced anim">THANK YOU!</p>`;

  return { cover, pages, backcover, filler, bill };
}
