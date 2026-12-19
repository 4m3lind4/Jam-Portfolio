// "About the Chef": a living room, after the Figma file "Phone" (canvas
// Portfolio). The phone on the stand is ringing: pick it up, answer it with
// the green button, and Jam talks you through who she is, line by line, up
// close. Her pamphlet (the projects) and her file (the résumé, from the Résumé
// table in Notion) sit beside it, and each opens in its own close-up. At the
// end of the call her car parks outside: hop in for the restaurant, or order
// a project straight off the pamphlet.
//
// Everything is laid out on a 1512 x 982 stage, the size of the Figma frames,
// and every position below is in that frame's pixels. static/about.js scales
// the stage to the window and moves between the views.
import { esc } from "./render.mjs";
import { pillPalette, projectTags } from "./menu.mjs";

const ROOM = "about/room/";

function entry(row) {
  return `<div class="file-entry">
    <h4>${esc(row.title)}</h4>
    ${row.note ? `<p class="file-note">${esc(row.note)}</p>` : ""}
    ${row.meta ? `<p class="file-meta">${esc(row.meta)}</p>` : ""}
    ${row.description ? `<p class="file-body">${esc(row.description)}</p>` : ""}
  </div>`;
}

const RENDER = {
  // Skills read as "Area: details" in one paragraph.
  Skills: (row) =>
    `<p class="file-body"><strong>${esc(row.title)}${row.description ? ":" : ""}</strong>${row.description ? ` ${esc(row.description)}` : ""}</p>`,
  // Awards read as "Award | Result, year" on one line.
  Awards: (row) => `<p class="file-body">${esc(row.title)}${row.meta ? ` | ${esc(row.meta)}` : ""}</p>`,
};

// A bubble that starts with its own title ("Why I cook with design. ...")
// shows that title in bold.
function leadIn(text, title) {
  const t = String(text || "");
  if (title && t.toLowerCase().startsWith(title.toLowerCase() + ".")) {
    return `<strong>${esc(t.slice(0, title.length + 1))}</strong>${esc(t.slice(title.length + 1))}`;
  }
  return esc(t);
}
// "[my resume](go:file)" in a transcript line becomes a link to that view.
const GO = { file: "#resume", pamphlet: "#pamphlet", pickup: "#pickup", call: "#call", room: "#about" };
function links(html) {
  return html.replace(/\[([^\]]+)\]\(go:(\w+)\)/g, (m, text, view) =>
    GO[view] ? `<a class="say-link" href="${GO[view]}" data-go="${view}">${text}</a>` : text);
}
const plain = (text) => String(text || "").replace(/\[([^\]]+)\]\(go:\w+\)/g, "$1");
const paragraphs = (html) => html.split(/\n\s*\n/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");

// Icons for the call buttons: the speaker (its sound waves hide when it's
// off) and skip.
const SPEAKER_ICON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path class="ph-waves" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path class="ph-mute" d="M16 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
const EXPLORE_ICON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="3.5" y="13" width="4" height="6.5" rx="1.6" fill="currentColor"/><rect x="16.5" y="13" width="4" height="6.5" rx="1.6" fill="currentColor"/></svg>`;
const SKIP_ICON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 6.5l7.5 5.5L5 17.5zM12.5 6.5L20 12l-7.5 5.5z" fill="currentColor"/></svg>`;

// The two phone screens: the incoming call, and Jam speaking.
function phoneScreen(config, root, call) {
  const n = call.steps.length;
  const status = `<div class="ph-status" aria-hidden="true">
      <span class="ph-time">9:41</span>
      <span class="ph-island"></span>
      <span class="ph-icons"><img class="ph-signal" src="${root}${ROOM}status-signal.svg" alt="" width="60.0848" height="9.7638"><img class="ph-battery" src="${root}${ROOM}status-battery.svg" alt="" width="38.4543" height="10.2895"></span>
    </div>`;
  return `<div class="phone" role="group" aria-label="Phone">
    ${status}
    <div class="ph-screen ph-screen--incoming">
      <div class="ph-poster" aria-hidden="true">
        <span class="ph-halo"></span>
        <img class="ph-photo" src="${root}${ROOM}caller-poster.png" alt="" width="597" height="900">
        <span class="ph-fade"></span>
      </div>
      <p class="ph-kicker">Incoming call</p>
      <p class="ph-name">${esc(call.name)}</p>
      <div class="ph-controls">
        <button class="ph-button ph-button--answer" type="button" data-go="call:1" aria-label="Answer the call"><img src="${root}${ROOM}handset-answer.svg" alt="" width="19.5275" height="19.5275"></button>
        <span>Answer</span>
      </div>
    </div>
    <div class="ph-screen ph-screen--speaking">
      <div class="ph-avatar" aria-hidden="true">
        <span class="ph-avatar-halo"></span>
        <span class="ph-avatar-back"></span>
        <img src="${root}${ROOM}caller-avatar.png" alt="" width="420" height="420">
      </div>
      <p class="ph-name ph-name--small">${esc(call.name)}</p>
      <p class="ph-speaking"><img src="${root}${ROOM}waveform.svg" alt="" width="12.768" height="12.0169"> Speaking</p>
      <img class="ph-tail" src="${root}${ROOM}bubble-tail.svg" alt="" width="22.5318" height="15.7722">
      <div class="ph-bubble" aria-live="polite">
        <p class="ph-bubble-title" data-of="${n}"></p>
        <div class="ph-bubble-text"></div>
      </div>
      <div class="ph-controls ph-controls--side ph-controls--speaker">
        <button class="ph-button ph-button--speaker" type="button" aria-pressed="true" aria-label="Speaker: play Jam out loud">${SPEAKER_ICON}</button>
        <span>Speaker</span>
      </div>
      <div class="ph-controls ph-controls--end">
        <button class="ph-button ph-button--end" type="button" data-go="pickup" aria-label="End the call"><img src="${root}${ROOM}handset-end.svg" alt="" width="15.1406" height="15.1406"></button>
        <span>End call</span>
      </div>
      <div class="ph-controls ph-controls--side ph-controls--skip">
        <button class="ph-button ph-button--skip" type="button" data-go="transcript" aria-label="Skip to the transcript">${SKIP_ICON}</button>
        <span>Skip</span>
      </div>
    </div>
    <span class="ph-home" aria-hidden="true"></span>
  </div>`;
}

// ---- Jam's pamphlet (Figma: "Open three-panel pamphlet"), 575.6 x 505.4 px:
// a delivery panel, "Other projects" with her details, and "Popular
// projects" under her logo. The dishes are the projects on Notion, in the
// config's order. room3d.js also paints this same markup onto the 3D one.
const PAMPH = "about/room/pamphlet/";
// A seal on a dish, as on the menu (config.menu.stickers): "Winner Dish for
// TechFest" is a script "Winner" over the rest.
function sticker(text) {
  if (!text) return "";
  const [top, ...rest] = text.split(" ");
  return `<span class="pp-sticker" aria-label="${esc(text)}"><span class="pp-sticker-top">${esc(top)}</span>${esc(rest.join(" "))}</span>`;
}
function pamphlet(config, p, projects, root) {
  const bySlug = new Map(projects.map((x) => [x.slug, x]));
  // Tags and their colours as on the menu and each project's page.
  const pills = pillPalette(config, projects);
  const dishes = (p.dishes || [])
    .map((d) => ({ d, project: bySlug.get(d.slug) }))
    .filter((x) => x.project)
    .map(({ d, project }) => {
      const cover = project.cover && !/\.(mp4|webm|mov)$/i.test(project.cover) ? `${root}${project.cover}` : "";
      const img = d.image ? `${root}${PAMPH}${d.image}` : cover;
      const tags = projectTags(config, project)
        .map((t) => `<span class="tag" style="background:${pills.get(t).bg};color:${pills.get(t).ink}">${esc(t)}</span>`)
        .join("");
      return `<a class="dish dish--${esc(project.slug)}" href="${root}projects/${esc(project.slug)}/">
          ${img ? `<span class="dish-pic${d.image ? "" : " dish-pic--cover"}"><img src="${esc(img)}" alt=""></span>` : ""}
          <span class="dish-head">${d.icon ? `<img class="dish-icon" src="${root}${PAMPH}${esc(d.icon)}" alt="">` : ""}<span class="dish-title">${esc(project.title)}</span></span>
          <span class="dish-tags">${tags}</span>
          <span class="dish-blurb">${esc(d.blurb || project.summary)}</span>
          ${sticker(config.menu?.stickers?.[project.slug])}
        </a>`;
    });
  const popular = dishes.slice(0, 2).join("\n        ");
  const others = dishes.slice(2).join("\n        ");
  const stripes = (top, h) =>
    [[-4.84, 14.504], [26.11, 14.827], [54.15, 14.827], [82.84, 14.182], [113.46, 14.504], [141.5, 14.504], [171.47, 14.504]]
      .map(([x, w]) => `<span class="pp-stripe" style="left:${x}px;top:${top}px;width:${w}px;height:${h}px"></span>`)
      .join("");
  const c = p.contact || {};
  const { links } = config;
  const contact = [
    c.city && `<span>${esc(c.city)}</span>`,
    c.phone && `<a href="tel:+61${esc(c.phone.replace(/\s/g, "").replace(/^0/, ""))}">ph: ${esc(c.phone)}</a>`,
    links.email && `<a href="mailto:${esc(links.email)}">Email: ${esc(links.email)}</a>`,
    links.linkedin && `<a href="${esc(links.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`,
    links.github && `<a href="${esc(links.github)}" target="_blank" rel="noopener">GitHub</a>`,
  ].filter(Boolean).join("");
  return `<div class="pamphlet-open" role="group" aria-label="${esc(config.name)}'s project pamphlet">
      <div class="pp-page pp-page--one">
        <div class="pp-deliver">
          <p class="pp-hungry">Feeling EXTRA<br>Hungry?</p>
          <div class="pp-promo">
            <img class="pp-scooter" src="${root}${PAMPH}scooter.png" alt="">
            <span class="pp-bubble"></span>
            <p class="pp-bubble-text">Don’t worry we have <em>Instant delivery</em> !</p>
            <img class="pp-tail" src="${root}${PAMPH}bubble-tail.svg" alt="">
          </div>
          <p class="pp-tap">Tap on the dish to obtain your meal</p>
        </div>
        <span class="pp-band"></span>
        ${stripes(-23.95, 106.688)}
      </div>
      <div class="pp-page pp-page--two">
        <p class="pp-script pp-script--other">Other projects</p>
        <div class="pp-dishes pp-dishes--other">
        ${others}
        </div>
        <div class="pp-contact">${contact}</div>
      </div>
      <div class="pp-page pp-page--three">
        ${/* Only down to the sheet's shoulders: any lower, they'd peek out beside it. */ stripes(-4.94, 46.5)}
        <img class="pp-sheet" src="${root}${PAMPH}panel-three.svg" alt="">
        <img class="pp-logo" src="${root}${PAMPH}jam-logo.png" alt="">
        <p class="pp-script pp-script--jam">Jam</p>
        <p class="pp-script pp-script--popular">Popular projects</p>
        <div class="pp-dishes pp-dishes--popular">
        ${popular}
        </div>
      </div>
    </div>`;
}

export async function buildAbout(config, { rows, projects = [] }, asset, root = "") {
  const a = config.about;
  const r = a.ride;
  const call = { name: "Jam", ...a.call };
  const steps = call.steps;
  const n = steps.length;

  // The résumé, one sheet per section, in the order the config gives.
  const order = a.sections;
  const names = [...new Set(rows.map((x) => x.section).filter(Boolean))].sort((x, y) => {
    const ix = order.indexOf(x) === -1 ? 99 : order.indexOf(x);
    const iy = order.indexOf(y) === -1 ? 99 : order.indexOf(y);
    return ix - iy;
  });
  const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const tabs = names
    .map((name, i) => `<button class="file-tab" type="button" role="tab" id="file-tab-${esc(slug(name))}" aria-controls="file-${esc(slug(name))}" aria-selected="${i === 0}" data-sheet="${esc(slug(name))}"><span>${esc(name)}</span></button>`)
    .join("");
  const sheets = names
    .map((name, i) => {
      const render = RENDER[name] || entry;
      const items = rows.filter((x) => x.section === name).map(render).join("\n");
      return `<section class="file-sheet" role="tabpanel" id="file-${esc(slug(name))}" aria-labelledby="file-tab-${esc(slug(name))}"${i ? " hidden" : ""}>
        <h3>${esc(name)}</h3>
        ${items}
      </section>`;
    })
    .join("\n");

  // Every line of the call, for the transcript.
  const transcript = steps
    .map((s, i) => `<div class="transcript-line" data-line="${i}">${paragraphs(links(leadIn(s.transcript || s.bubble, s.title)))}</div>`)
    .join("");

  const pamphletHtml = pamphlet(config, a.pamphlet || {}, projects, root);

  // What the page script needs: the script of the call.
  const script = steps.map((s, i) => ({
    title: s.title,
    heading: s.heading || `${call.name} · ${i + 1} of ${n}`,
    card: s.card,
    bubble: plain(s.bubble),
    audio: s.audio ? root + s.audio : "",
    // What the line points you to (its [links](go:...)), to light up in the room.
    mentions: [...new Set([...(s.transcript || s.bubble || "").matchAll(/\]\(go:(\w+)\)/g)].map((m) => ({ file: "file", pamphlet: "pamphlet", pickup: "car" })[m[1]]).filter(Boolean))],
  }));

  return `<section class="room" id="about" data-view="transcript" aria-labelledby="room-title"
  data-script="${esc(JSON.stringify(script))}"
  data-refusals="${esc(JSON.stringify(r.refusals))}" data-give-in="${esc(r.giveIn)}" data-confirm="${esc(r.confirm || "Perfect. See you at the restaurant!")}" data-incoming-label="${esc(call.incoming?.label || "Ringing")}" data-incoming-title="${esc(call.incoming?.title || "Incoming call")}" data-incoming-text="${esc(call.incoming?.text || "")}" data-home="${root}#welcome">
  <h1 class="visually-hidden" id="room-title">${esc(a.heading)}</h1>

  <div class="room-stage" aria-hidden="true">
    <img class="room-bg" src="${root}${ROOM}room.webp" alt="" width="1512" height="982">
    <div class="ride-window">
      <img class="ride-view" src="${root}${ROOM}ride-view.webp" alt="" width="505" height="389">
      <div class="ride-car">
        <span class="ride-shadow"></span>
        <img src="${root}${esc(r.car)}" alt="" width="470" height="182">
      </div>
    </div>
    <div class="room-shade"></div>
    <div class="room-dusk"></div>
    <img class="room-table" src="${root}${ROOM}table.webp" alt="" width="430" height="257">
    <div class="item item--file">
      <img class="pose pose-up" src="${root}${ROOM}folder.webp" alt="" width="256" height="146">
      <img class="outline outline--file-offset" src="${root}${ROOM}outline-file-offset.svg" alt="" width="231.444" height="129">
      <img class="outline outline--file" src="${root}${ROOM}outline-file.svg" alt="" width="226.944" height="124.5">
    </div>
    <div class="item item--phone">
      <img class="pose pose-down" src="${root}${ROOM}phone-flat.webp" alt="" width="160" height="236">
      <img class="pose pose-up pose-ringing" src="${root}${ROOM}phone-big.webp" alt="" width="454" height="683">
      <img class="pose pose-up pose-quiet" src="${root}${ROOM}phone-blank.webp" alt="" width="454" height="683">
      <img class="outline outline--phone-offset" src="${root}${ROOM}outline-phone-offset.svg" alt="" width="350.212" height="576.055">
      <img class="outline outline--phone" src="${root}${ROOM}outline-phone.svg" alt="" width="345.713" height="571.555">
    </div>
    <div class="item item--pamphlet">
      <img class="pose pose-down" src="${root}${ROOM}pamphlet-small.webp" alt="" width="211" height="366">
      <img class="pose pose-up" src="${root}${ROOM}pamphlet-standing.webp" alt="" width="928" height="982">
      <img class="outline outline--pamphlet-offset" src="${root}${ROOM}outline-pamphlet-offset.svg" alt="" width="642" height="811">
      <img class="outline outline--pamphlet" src="${root}${ROOM}outline-pamphlet.svg" alt="" width="637.5" height="806.5">
    </div>
    <span class="label label--phone">Phone</span>
    <span class="label label--file">Resume</span>
    <span class="label label--pamphlet">Pamphlet</span>
  </div>

  <div class="room-ui">
    <!-- The living room: the three things you can pick up. -->
    <div class="ui-room">
      <button class="hit hit--phone" type="button" data-go="call" data-item="phone">
        <span class="visually-hidden">Phone: <span class="hit-state">answer Jam's call</span></span>
      </button>
      <button class="hit hit--pamphlet" type="button" data-go="pamphlet" data-item="pamphlet"><span class="visually-hidden">Pamphlet: Jam's projects</span></button>
      <button class="hit hit--file" type="button" data-go="file" data-item="file"><span class="visually-hidden">Resume: Jam's file</span></button>
      <button class="hit hit--car" type="button" data-go="pickup" data-item="car"><span class="visually-hidden">Jam's car outside: a lift to the restaurant</span></button>
    </div>

    <!-- The phone, up close. -->
    <div class="ui-call" role="region" aria-label="Phone call">
      ${phoneScreen(config, root, call)}
      <!-- Beside the phone during the call: put it down and look around while
           Jam keeps talking (clicking anywhere off the phone does the same). -->
      <button class="call-explore" type="button">
        <span class="call-explore-icon">${EXPLORE_ICON}</span>
        <span><strong>Explore the room</strong><small>Jam keeps talking</small></span>
      </button>
      <div class="say card">
        <p class="say-label card-label"></p>
        <h2 class="card-title" tabindex="-1"></h2>
        <p class="card-text"></p>
        <div class="say-buttons">
          <button class="gbtn gbtn--primary card-next" type="button"></button>
          <button class="gbtn" type="button" data-go="room">Back to room</button>
          <button class="gbtn card-skip" type="button" data-go="transcript"><span aria-hidden="true">⏭️</span> Skip to transcript</button>
        </div>
      </div>
    </div>

    <!-- The whole call, to read. -->
    <div class="ui-transcript" role="region" aria-labelledby="transcript-title">
      <div class="say transcript">
        <p class="say-label">Living room&nbsp;&nbsp;/&nbsp;&nbsp;Read at your own pace</p>
        <h2 id="transcript-title" tabindex="-1">${esc(call.name)}’s call transcript</h2>
        ${steps.some((s) => s.audio) ? `<button class="transcript-play" type="button" aria-pressed="false"><span class="tp-icon" aria-hidden="true"></span><span class="tp-label">Play the call</span></button>` : ""}
        <div class="transcript-text">${transcript}</div>
        <div class="say-buttons">
          <button class="gbtn gbtn--primary" type="button" data-go="call:1">Back to call</button>
          <button class="gbtn" type="button" data-go="room">Back to room</button>
        </div>
      </div>
    </div>

    <!-- The pamphlet, open. -->
    <div class="ui-pamphlet" role="region" aria-labelledby="pamphlet-title">
      <div class="scene-heading">
        <p>Living room&nbsp;&nbsp;/&nbsp;&nbsp;Pamphlet</p>
        <h2 id="pamphlet-title" tabindex="-1">${esc(call.name)}’s project pamphlet</h2>
      </div>
      ${pamphletHtml}
      <a class="nav-pill nav-pill--back visually-hidden" href="#about" data-go="room">Back to room</a>
    </div>

    <!-- Jam's file, the résumé. -->
    <div class="ui-file" role="region" aria-labelledby="file-title">
      <h2 class="visually-hidden" id="file-title" tabindex="-1">${esc(call.name)}’s file: resume</h2>
      <div class="file">
        <button class="file-cover" type="button" aria-label="Open Jam's file">
          <span class="file-spine"></span>
          <span class="file-script">${esc(call.name)}’s file</span>
        </button>
        <div class="file-open">
          <span class="file-in file-in--left"></span>
          <span class="file-in file-in--right"></span>
          <span class="file-fold"></span>
          <div class="file-paper">${sheets}</div>
        </div>
        <!-- The sheet you've turned past lies on the left page. -->
        <div class="file-left" aria-hidden="true"></div>
        <div class="file-tabs" role="tablist" aria-label="Resume sections">${tabs}</div>
      </div>
      ${a.resumePdf ? `<a class="nav-pill nav-pill--pdf" href="${esc(a.resumePdf)}" rel="noopener">Download PDF resume</a>` : ""}
      <a class="nav-pill nav-pill--back visually-hidden" href="#about" data-go="room">Back to room</a>
    </div>

    <!-- The car outside the window. -->
    <div class="ui-pickup" role="region" aria-label="Restaurant pick-up">
      <div class="ride-bubble" aria-live="polite"><p class="ride-line talk-text">${esc(r.invite)}</p><img src="${root}${ROOM}ride-bubble-tail.svg" alt="" width="17" height="24"></div>
      <button class="ride-honk" type="button"><span class="visually-hidden">Honk the horn</span></button>
      <div class="pickup-first">
        <p class="pickup-label">Choose a reaction</p>
        <button class="btn-big btn-big--light" type="button" data-reply="open">Reply →</button>
      </div>
      <div class="pickup-replies" role="group" aria-labelledby="pickup-choose">
        <p class="pickup-label" id="pickup-choose">Choose a reply</p>
        <a class="reply" href="${root}#welcome" data-reply="yes"><span>${esc(r.yes)}</span><img src="${root}${ROOM}reply-tail.svg" alt="" width="26.9786" height="29.0539"></a>
        <button class="reply" type="button" data-reply="no"><span>${esc(r.no)}</span><img src="${root}${ROOM}reply-tail.svg" alt="" width="26.9786" height="29.0539"></button>
        <button class="btn-big btn-big--skip" type="button" data-reply="skip">Skip conversation</button>
      </div>
      <button class="btn-big btn-big--back" type="button" data-go="room">Back to room</button>
    </div>
  </div>
  <div class="room-scrim" aria-hidden="true"></div>
  <!-- Jam still talking while you look around. -->
  <div class="listen" role="region" aria-label="Jam talking" hidden>
    <span class="listen-grip" aria-hidden="true"></span>
    <img class="listen-face" src="${root}${ROOM}caller-avatar.png" alt="" width="40" height="40">
    <p class="listen-text"><strong>${esc(call.name)}</strong> <span class="listen-line"></span></p>
    <button class="listen-prev" type="button" aria-label="Previous line"><span aria-hidden="true"></span></button>
    <button class="listen-toggle" type="button" aria-label="Pause"><span aria-hidden="true"></span></button>
    <button class="listen-next" type="button" aria-label="Next line"><span aria-hidden="true"></span></button>
    <button class="listen-call" type="button">Back to call</button>
    <button class="listen-stop" type="button" aria-label="Stop listening"><span aria-hidden="true">×</span></button>
  </div>
  <p class="room-hint room-hint--ringing">Jam is calling<span>Pick up the phone, then answer with the green button</span></p>
  <p class="room-hint room-hint--parked">Jam’s parked outside<span>Click the car for a lift to the restaurant, or the pamphlet for a quick order</span></p>
  <div class="room-dark" aria-hidden="true"></div>
  <p class="room-credit">Hands based on <a href="https://sketchfab.com/3d-models/female-hand-3e9b8ad1942048e3a267d92fb1124d46" target="_blank" rel="noopener">“Female hand”</a> by <a href="https://sketchfab.com/deep3dstudio" target="_blank" rel="noopener">deep3dstudio</a>, <a href="http://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener">CC BY-NC 4.0</a></p>
  <div class="laptop-tip" role="dialog" aria-labelledby="sound-tip-title" hidden>
    <div class="laptop-tip-card">
      <div class="tip-part tip-part--laptop" hidden>
        <p class="laptop-tip-icon" aria-hidden="true">💻</p>
        <h2 id="laptop-tip-title">Best on a laptop</h2>
        <p>${esc(call.name)}’s living room is a little world to explore: pick up the phone, flick through the file, read the pamphlet. It works here, but it’s tastier on a bigger screen.</p>
      </div>
      <div class="tip-part tip-part--sound">
        <p class="laptop-tip-icon" aria-hidden="true">🔊</p>
        <h2 id="sound-tip-title">Turn your sound up</h2>
        <p>Sound is part of this portfolio: ${esc(call.name)} calls, talks and flicks through paper, and the kitchen clinks along. Turn your volume up for the full taste. You can mute it any time with the speaker button.</p>
      </div>
      <button class="gbtn gbtn--primary" type="button">Let’s go</button>
    </div>
  </div>
</section>`;
}
