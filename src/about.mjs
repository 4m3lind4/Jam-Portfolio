// "About the Chef": a living room, after the Figma file "Phone" (canvas
// Portfolio). The phone on the stand is ringing: answer it and Jam talks you
// through who she is, line by line, up close. Her pamphlet (the projects) and
// her file (the résumé, from the Résumé table in Notion) sit beside it, and
// each opens in its own close-up. Ending the call sends a car to pick you up
// for the restaurant.
//
// Everything is laid out on a 1512 x 982 stage, the size of the Figma frames,
// and every position below is in that frame's pixels. static/about.js scales
// the stage to the window and moves between the views.
import { esc } from "./render.mjs";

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
const paragraphs = (html) => html.split(/\n\s*\n/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");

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
      <div class="ph-controls ph-controls--end">
        <button class="ph-button ph-button--end" type="button" data-go="pickup" aria-label="End the call"><img src="${root}${ROOM}handset-end.svg" alt="" width="15.1406" height="15.1406"></button>
        <span>End call</span>
      </div>
    </div>
    <span class="ph-home" aria-hidden="true"></span>
  </div>`;
}

export async function buildAbout(config, { rows }, asset, root = "") {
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
    .map((s) => `<div class="transcript-line">${paragraphs(leadIn(s.transcript || s.bubble, s.title))}</div>`)
    .join("");

  // The pills under the table in the transcript view.
  const tablePills = `<div class="table-pills" role="group" aria-label="On the table">
      <button class="pill" type="button" data-go="call" style="left:467.5px">Phone</button>
      <button class="pill" type="button" data-go="file" style="left:591.5px">Jam’s file</button>
      <button class="pill" type="button" data-go="pamphlet" style="left:726.5px">Pamphlet</button>
    </div>`;

  // What the page script needs: the script of the call.
  const script = steps.map((s, i) => ({
    title: s.title,
    heading: s.heading || `${call.name} · ${i + 1} of ${n}`,
    card: s.card,
    bubble: s.bubble,
    audio: s.audio ? root + s.audio : "",
  }));

  return `<section class="room" id="about" data-view="transcript" aria-labelledby="room-title"
  data-script="${esc(JSON.stringify(script))}"
  data-refusals="${esc(JSON.stringify(r.refusals))}" data-give-in="${esc(r.giveIn)}" data-confirm="${esc(r.confirm || "Perfect. See you at the restaurant!")}" data-incoming-title="${esc(call.incoming?.title || "Incoming call")}" data-incoming-text="${esc(call.incoming?.text || "")}" data-home="${root}#welcome">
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
    </div>

    <!-- The phone, up close. -->
    <div class="ui-call" role="region" aria-label="Phone call">
      ${phoneScreen(config, root, call)}
      <div class="glass card">
        <p class="glass-label card-label"></p>
        <h2 class="card-title" tabindex="-1"></h2>
        <p class="card-text"></p>
        <div class="glass-buttons">
          <button class="gbtn gbtn--primary card-next" type="button"></button>
          <button class="gbtn" type="button" data-go="room">Back to room</button>
          <button class="gbtn card-skip" type="button" data-go="transcript"><span aria-hidden="true">⏭️</span> Skip to transcript</button>
        </div>
      </div>
    </div>

    <!-- The whole call, to read. -->
    <div class="ui-transcript" role="region" aria-labelledby="transcript-title">
      <div class="glass transcript">
        <p class="glass-label">Living room&nbsp;&nbsp;/&nbsp;&nbsp;Read at your own pace</p>
        <h2 id="transcript-title" tabindex="-1">${esc(call.name)}’s call transcript</h2>
        <div class="transcript-text">${transcript}</div>
        <div class="glass-buttons">
          <button class="gbtn gbtn--primary" type="button" data-go="pickup">Go to restaurant pick-up →</button>
          <button class="gbtn" type="button" data-go="call:1">Back to call</button>
        </div>
      </div>
      ${tablePills}
    </div>

    <!-- The pamphlet, open. -->
    <div class="ui-pamphlet" role="region" aria-labelledby="pamphlet-title">
      <div class="scene-heading">
        <p>Living room&nbsp;&nbsp;/&nbsp;&nbsp;Pamphlet</p>
        <h2 id="pamphlet-title" tabindex="-1">${esc(call.name)}’s project pamphlet</h2>
      </div>
      <div class="pamphlet-open">
        <img src="${root}${ROOM}pamphlet-open.webp" alt="${esc(config.name)}'s project pamphlet: Feeling extra hungry? Don't worry, we do delivery. Popular projects inside." width="633" height="563">
        <button class="dish" type="button" data-go="pickup"><span class="visually-hidden">Tap the delivery dish: get a lift to the restaurant and see the projects</span></button>
      </div>
      <a class="nav-pill nav-pill--back" href="#about" data-go="room"><span aria-hidden="true">←</span> Back to room</a>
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
        <div class="file-tabs" role="tablist" aria-label="Resume sections">${tabs}</div>
      </div>
      ${a.resumePdf ? `<a class="nav-pill nav-pill--pdf" href="${esc(a.resumePdf)}" rel="noopener">Download PDF resume</a>` : ""}
      <a class="nav-pill nav-pill--back" href="#about" data-go="room"><span aria-hidden="true">←</span> Back to room</a>
    </div>

    <!-- The car outside the window. -->
    <div class="ui-pickup" role="region" aria-label="Restaurant pick-up">
      <div class="ride-bubble" aria-live="polite"><p class="ride-line talk-text">${esc(r.invite)}</p><img src="${root}${ROOM}ride-bubble-tail.svg" alt="" width="17" height="24"></div>
      <button class="ride-honk" type="button"><span class="visually-hidden">Honk the horn</span></button>
      <div class="pickup-first">
        <p class="pickup-label">Choose a reaction</p>
        <button class="btn-big btn-big--light" type="button" data-reply="open">Reply →</button>
        <button class="btn-big" type="button" data-go="transcript">Skip to transcript</button>
      </div>
      <div class="pickup-replies" role="group" aria-labelledby="pickup-choose">
        <p class="pickup-label" id="pickup-choose">Choose a reply</p>
        <a class="reply" href="${root}#welcome" data-reply="yes"><span>${esc(r.yes)}</span><img src="${root}${ROOM}reply-tail.svg" alt="" width="26.9786" height="29.0539"></a>
        <button class="reply" type="button" data-reply="no"><span>${esc(r.no)}</span><img src="${root}${ROOM}reply-tail.svg" alt="" width="26.9786" height="29.0539"></button>
        <button class="btn-big btn-big--skip" type="button" data-go="transcript">Skip to transcript</button>
      </div>
      <button class="btn-big btn-big--back" type="button" data-go="room">Back to room</button>
    </div>
  </div>
  <p class="room-hint">Answer the call<span>Tap the green button on the phone</span></p>
  <div class="room-dark" aria-hidden="true"></div>
  <div class="laptop-tip" role="dialog" aria-labelledby="laptop-tip-title" hidden>
    <div class="laptop-tip-card">
      <p class="laptop-tip-icon" aria-hidden="true">💻</p>
      <h2 id="laptop-tip-title">Best on a laptop</h2>
      <p>${esc(call.name)}’s living room is a little world to explore: answer the phone, flick through the file, read the pamphlet. It works here, but it’s tastier on a bigger screen.</p>
      <button class="gbtn gbtn--primary" type="button">Continue anyway</button>
    </div>
  </div>
</section>`;
}
