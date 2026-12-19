// Project pages told as a walk through the kitchen. A project gets this layout
// by having an entry here. Its properties (cover, tools, year, link) come from
// Notion, and storyFromNotion swaps in the text of its Notion page, section by
// heading. The text below is the fallback for any section the page doesn't have.
import { richText, renderBlocks, mediaUrl } from "./render.mjs";
import { boardArt, bowlArt, paperArt, ovenArt, plateArt } from "./kitchen-art.mjs";

export const KITCHENS = {
  periodt: {
    // The app's own final screen, served on the plate (and baked in the oven)
    // when the Final Product section in Notion has no image of its own.
    plateShot: "kitchen/periodt-final.jpg",
    // The real low-fi sketches, laid out on the paper in step 3 when Notion's
    // Low-Fidelity section has no images, captioned left to right.
    lofiShots: [
      ["kitchen/designs/periodt-lofi-checkin.png", "Check-in"],
      ["kitchen/designs/periodt-lofi-cycle.png", "Cycle home"],
      ["kitchen/designs/periodt-lofi-calendar.png", "Calendar"],
    ],
    // What bakes in the oven: the low-fi sketch, then the Figma mid-fi.
    oven: { lo: "kitchen/designs/periodt-lofi-cycle.png", mid: "kitchen/designs/periodt-mid-cycle.png" },
    // The cutting board and mixing bowl use these 3D models (static/kitchen3d.js).
    // They're kept here for the record but not shown at the end of the page.
    hideCredits: true,
    credits: `3D models, all CC BY 4.0: <a href="https://sketchfab.com/3d-models/strawberry-dd6a424807614544835c8cc4529d6f0d" rel="noopener">Strawberry</a> by gelmi.com.br, <a href="https://sketchfab.com/3d-models/milk-carton-713643151cce41798f6dfb98bbff09cb" rel="noopener">Milk Carton</a> by Chris, <a href="https://sketchfab.com/3d-models/basic-bowl-d6af7797763d41d3a89af10d726e2256" rel="noopener">Basic Bowl</a> by Blender3D, <a href="https://sketchfab.com/3d-models/egg-box-39fcb564613c45c1a2689410fb49c6f0" rel="noopener">Egg box</a> by Antoine Dresen, <a href="https://sketchfab.com/3d-models/beko-oven-7a421e1163c344fb81f4dff3bfedd52f" rel="noopener">Beko Oven</a> by pavel, <a href="https://sketchfab.com/3d-models/cheesecake-pan-with-removable-bottom-f077b66136214145bd61bfb05af470d3" rel="noopener">Cheesecake pan with removable bottom</a> by wheelsflash, <a href="https://sketchfab.com/3d-models/strawberry-cake-90b03e4e1ce24f5592bbfbb15b41c442" rel="noopener">strawberry Cake</a> by Siavash Razavi, <a href="https://sketchfab.com/3d-models/rosle-stainless-steel-balloon-egg-whisk-42a6ed89a88240a990196068a90f802e" rel="noopener">Rösle Stainless Steel Balloon Egg Whisk</a> by lilwater, <a href="https://sketchfab.com/3d-models/kat-mixer-measuring-cup-46bd0b75d2ab4d27b2d5adc0e562e956" rel="noopener">kat-Mixer-measuring-cup</a> by kat_hari, <a href="https://sketchfab.com/3d-models/lamp-02-lowpoly-0f5519beb6644e5ea714055382c20d5f" rel="noopener">Lamp_02 lowpoly</a> by chris_models. <a href="https://sketchfab.com/3d-models/bag-of-flour-5e46fd4f8f9e44ff84e7a7eb9108ee3a" rel="noopener">Bag of Flour</a> by Björn, <a href="http://creativecommons.org/licenses/by-nc-nd/4.0/" rel="noopener">CC BY-NC-ND 4.0</a>. Sounds from Freesound.`,
    heading: "A Period Tracker Designed Around Athletic Performance",
    role: "UX/UI Designer · Developer · Team Coordinator",
    course: "Introduction to iOS Development, UTS",
    focus: "UX/UI · Product Design · Software Development · Team Collaboration",
    overview: [
      "PeriodT is an athlete-focused period tracking concept designed to help athletes understand how their menstrual cycle may interact with <strong>training, recovery and performance</strong>.",
      "The project was developed within a two-week development period and combined interaction design with software development.",
    ],
    scenes: [
      {
        id: "challenge",
        art: boardArt,
        opts: { produce: "cake" },
        step: "01",
        title: "The Challenge",
        html: `<p>Traditional period trackers primarily focus on menstrual health and cycle prediction. For athletes, however, the menstrual cycle can also intersect with:</p>
          <ul><li>Training</li><li>Energy levels</li><li>Recovery</li><li>Exercise</li><li>Performance</li></ul>
          <p>The goal was to explore how menstrual information could be presented in a way that was more relevant to an athlete's training routine.</p>`,
      },
      {
        id: "research",
        art: bowlArt,
        opts: { produce: "cake" },
        step: "02",
        title: "Research & Team Planning",
        html: `<p>Because the project focused on a problem space I was personally familiar with as an athlete, I was able to bring contextual knowledge into the research and ideation process.</p>
          <p>At the beginning of the project, I worked with my team to identify individual strengths, interests and development goals.</p>
          <p>We then allocated responsibilities across the project based on these strengths while maintaining shared ownership of the final product.</p>`,
      },
      {
        id: "lofi",
        art: paperArt,
        step: "03",
        title: "Low-Fidelity Design",
        html: `<p>With less than two weeks to complete the project, another team member and I rapidly developed the initial low-fidelity prototype.</p>
          <p>We established the core user flows before refining the concept into a mid-fidelity design.</p>
          <p>I took responsibility for reviewing the mid-fidelity experience and ensuring that the interactions and visual hierarchy remained consistent across the product.</p>`,
      },
      {
        id: "development",
        art: ovenArt,
        opts: { produce: "cake" },
        step: "04",
        title: "Product Development",
        kicker: "Translating the design into a working product",
        html: `<p>Once the core screens were confirmed, the team divided the development workload across the main product flows:</p>
          <ul><li>Onboarding questionnaire</li><li>Cycle home screen</li><li>Calendar</li><li>Predicted period</li><li>Workout and exercise information</li></ul>
          <p>I contributed to the software development process and worked with the team through GitHub to combine and integrate our individual components.</p>
          <p>This required us to maintain consistency between the design and the implemented product while working within a highly compressed timeline.</p>`,
      },
      {
        id: "plated",
        art: plateArt,
        opts: { produce: "cake" },
        step: "05",
        title: "Final Product",
        html: `<p>The final concept provided athletes with cycle-related information alongside training and exercise guidance.</p>
          <p>The experience was designed to help users move beyond simply <strong>predicting their period</strong> towards understanding how their cycle could be considered within their broader training routine.</p>
          <h3>Best Interaction Design, TechFest</h3>
          <p>Selected from 40 selected projects and 200+ applicants. I also completed the course with a High Distinction.</p>
          <p>Following the project, PeriodT received interest from industry and is currently being explored for further development.</p>`,
      },
    ],
    brought: [
      ["Product thinking", "Connected menstrual-cycle tracking with the specific needs of athletes."],
      ["UX/UI", "Contributed to the core interaction flows and visual design."],
      ["Development", "Contributed to implementing the product and integrating team code through GitHub."],
      ["Team coordination", "Helped allocate development responsibilities according to team strengths and project requirements."],
      ["Outcome", "Delivered an award-winning interaction design concept within a two-week development period."],
    ],
  },
  // Drawn from the PeriodT-V2 repository and the research interview notes in
  // Notion, until the PeriodT Coach page in Notion has its own write-up.
  "periodt-coach": {
    // The pendant lamp over the recipe book is a 3D model (static/kitchen3d.js).
    credits: `3D model, CC BY 4.0: <a href="https://sketchfab.com/3d-models/lamp-02-lowpoly-0f5519beb6644e5ea714055382c20d5f" rel="noopener">Lamp_02 lowpoly</a> by chris_models.`,
    plateShot: "kitchen/periodt-coach-final.jpg",
    lofiShots: [
      ["kitchen/designs/coach-lofi-library.png", "Exercise library"],
      ["kitchen/designs/coach-lofi-exercise.png", "Exercise"],
      ["kitchen/designs/coach-lofi-female.png", "Female library"],
    ],
    oven: { lo: "kitchen/designs/coach-lofi-library.png", mid: "kitchen/designs/coach-mid-team.png" },
    heading: "Helping coaches understand and communicate with their athletes",
    role: "Solo project",
    course: "Advanced iOS Development, UTS",
    overview: [
      "PeriodT Coach is a companion app that improves how coaches understand and communicate with their high-performing athletes.",
      "Built solo for Advanced iOS Development at UTS, it rebuilds PeriodT as a new project and takes it from a concept to a fuller iOS app, with a live backend, a home screen widget and Live Activities.",
    ],
    scenes: [
      {
        id: "challenge",
        art: boardArt,
        opts: { produce: "savoury" },
        step: "01",
        title: "The Challenge",
        html: `<p>Coaches often work across several athletes in one session, so the small, session-level goals aren't always spelled out, and much of the feedback happens informally, on the spot.</p>
          <p>Talking with a sports researcher about coach–athlete communication, and drawing on my own years as a competitive ice dancer, the same gaps kept coming up:</p>
          <ul><li>Session goals</li><li>Feedback</li><li>Emotions</li><li>Cycle phase</li><li>Training load</li></ul>
          <p>The aim was to give athletes a simple way to record how they're tracking, so conversations with their coach start from the same information.</p>`,
      },
      {
        id: "research",
        art: bowlArt,
        opts: { chips: ["Sports researcher", "Physio insight", "Skating diary", "Market fit", "Netball clubs"], result: "Athlete × Coach", produce: "savoury" },
        step: "02",
        title: "Research",
        html: `<p>I interviewed a sports researcher who studies coach–athlete interactions. Comparing notes on my own training, we found feedback was mostly qualitative, and that a record of what each session covered would have helped both sides.</p>
          <p>A physiotherapist I'm working with at Zone 34 pointed to endometriosis as an under-acknowledged factor in female athlete performance.</p>
          <p>The researcher's advice pointed to netball's all-female clubs as a first market, and to working alongside tools teams already use, such as TeamBuilder, rather than asking them to switch.</p>`,
      },
      {
        id: "lofi",
        art: paperArt,
        opts: { papers: ["Home", "Calendar", "Journal"] },
        step: "03",
        title: "Low-Fidelity Design",
        html: `<p>I carried PeriodT's screens across into a new project and mapped the expanded app around one daily loop: check in on the cycle, train, then reflect.</p>
          <p>The main flows became the home dashboard, the cycle calendar, the journal and exercise programs.</p>`,
      },
      {
        id: "development",
        art: ovenArt,
        step: "04",
        title: "Product Development",
        kicker: "From concept to a working iOS app",
        html: `<p>Working solo, I built the app in SwiftUI on a repository layer, with a mock repository so the logic could be tested without the backend:</p>
          <ul><li>Supabase for exercises, the calendar and check-in responses</li><li>A home screen widget counting down to the next period</li><li>A Live Activity that follows a workout in progress</li><li>Cycle reminders through scheduled notifications</li><li>Unit and UI tests across the main screens</li></ul>
          <p>Conventional commits kept the project history readable as it grew.</p>`,
      },
      {
        id: "plated",
        art: plateArt,
        opts: { award: null, dish: "meatballs" },
        step: "05",
        title: "Final Product",
        html: `<p>The finished app brings an athlete's cycle, training and reflections together in one place:</p>
          <ul><li>A cycle ring and period forecast on the home screen</li><li>Emotion and intensity check-ins after each session</li><li>A journal that syncs across the app</li><li>Exercise programs that track rep progression</li></ul>`,
      },
    ],
    brought: [
      ["Product design", "Took PeriodT from a team concept to a fuller app, shaped by research with a sports researcher and a physiotherapist."],
      ["UX/UI", "Designed the home dashboard, calendar, journal and workout flows."],
      ["Development", "Built the app solo in SwiftUI with Supabase, WidgetKit and Live Activities."],
      ["Testing", "Wrote unit and UI tests across the app's logic and main screens."],
    ],
  },
};

// Headings are matched without their numbering, so "01 — The Challenge" works.
const SECTIONS = {
  overview: "overview",
  "the challenge": "challenge",
  research: "research",
  "research & team planning": "research",
  "research and team planning": "research",
  "low-fidelity design": "lofi",
  "product development": "development",
  "final product": "plated",
  outcome: "outcome",
  "what i brought to the project": "brought",
  // Optional: a slide deck (a Canva or Figma embed) shown full width at the end.
  slides: "slides",
  "the slides": "slides",
  "pitch deck": "slides",
  "flick through our pitch": "slides",
};
// How many images each scene takes from its section to use as art.
const SHOT_SCENES = { lofi: 3, plated: 1 };
const HEADING = /^heading_[123]$/;
const plain = (b) => (b[b.type]?.rich_text || []).map((t) => t.plain_text).join("").trim();
const keyOf = (b) => SECTIONS[plain(b).replace(/^\d+\s*[—–.:-]*\s*/, "").trim().toLowerCase()];

// Toggle headings keep their content as children, so lay those out flat.
const flatten = (blocks) =>
  blocks.flatMap((b) => (HEADING.test(b.type) && b.children ? [{ ...b, children: undefined }, ...flatten(b.children)] : [b]));

export async function storyFromNotion(fallback, blocks, asset) {
  const flat = flatten(blocks);
  const found = {};
  const titles = {};
  let subtitle = null;
  let current = null;
  for (const b of flat) {
    if (HEADING.test(b.type)) {
      const key = keyOf(b);
      if (key) {
        current = found[key] = [];
        titles[key] = plain(b).replace(/^\d+\s*[—–.:-]*\s*/, "").trim();
        continue;
      }
      // An unknown top-level heading ends the section; smaller ones belong to it.
      if (b.type !== "heading_3") {
        if (!Object.keys(found).length) subtitle = plain(b);
        current = null;
        continue;
      }
    }
    if (current && b.type !== "divider") current.push(b);
  }

  const field = (name) => {
    const b = flat.find((x) => x.type === "paragraph" && new RegExp(`^${name}\\s*:`, "i").test(plain(x)));
    return b ? plain(b).replace(/^[^:]*:\s*/, "") : null;
  };
  const html = (list) => renderBlocks(list, asset);

  const story = { ...fallback, role: field("Role") || fallback.role, course: field("Course") || fallback.course };
  const fromNotion = [];

  if (found.overview?.length) {
    story.overview = found.overview.filter((b) => b.type === "paragraph" && plain(b)).map((b) => richText(b.paragraph.rich_text));
    if (subtitle) story.heading = subtitle;
    fromNotion.push("Overview");
  }

  story.scenes = await Promise.all(
    fallback.scenes.map(async (scene) => {
      const list = found[scene.id];
      if (!list?.length) return scene;
      fromNotion.push(scene.title);
      // Images in these sections become the art: the wireframes on the paper,
      // and the finished screen on the plate. The rest stays on the ticket.
      const shots = SHOT_SCENES[scene.id] ? list.filter((b) => b.type === "image").slice(0, SHOT_SCENES[scene.id]) : [];
      const text = list.filter((b) => !shots.includes(b));
      const out = { ...scene, title: titles[scene.id], kicker: null, html: await html(text) };
      if (shots.length) out.shots = await Promise.all(shots.map(async (b) => ({ src: await asset(mediaUrl(b), "image"), caption: (b.image.caption || []).map((t) => t.plain_text).join("").trim() })));
      if (scene.id === "challenge") {
        // The five bullets name the five chopped slices. Any other shape keeps
        // the drawn labels, because the knife choreography is built for five.
        const items = list.filter((b) => b.type === "bulleted_list_item").map(plain);
        if (items.length === 5 && items.every((t) => t.length <= 16)) out.labels = items;
      }
      if (scene.id === "plated" && found.outcome?.length) out.html += await html(found.outcome);
      return out;
    })
  );

  // No images in Notion's Low-Fidelity section: lay out the real sketches.
  if (fallback.lofiShots) {
    story.scenes = story.scenes.map((s) =>
      s.id === "lofi" && !s.shots ? { ...s, shots: fallback.lofiShots.map(([src, caption]) => ({ src: "../../" + src, caption })) } : s
    );
  }
  if (fallback.oven) {
    story.scenes = story.scenes.map((s) => (s.id === "development" ? { ...s, opts: { ...s.opts, ...fallback.oven } } : s));
  }

  // No screenshot in Notion's Final Product section: serve the app's own
  // final screen instead of the drawn stand-in.
  if (fallback.plateShot) {
    story.scenes = story.scenes.map((s) =>
      s.id === "plated" && !s.shots ? { ...s, shots: [{ src: "../../" + fallback.plateShot, caption: "" }] } : s
    );
  }

  // The oven bakes the same finished screen that's served on the plate.
  const plated = story.scenes.find((s) => s.id === "plated");
  if (plated?.shots) story.scenes = story.scenes.map((s) => (s.id === "development" ? { ...s, shots: plated.shots } : s));

  const rows = (found.brought || [])
    .filter((b) => b.type === "paragraph" && plain(b).includes(":"))
    .map((b) => {
      const text = plain(b);
      const at = text.indexOf(":");
      return [text.slice(0, at).trim(), text.slice(at + 1).trim()];
    });
  if (rows.length) {
    story.brought = rows;
    fromNotion.push("What I brought");
  }

  if (found.slides?.length) {
    story.slides = { title: titles.slides, html: await html(found.slides) };
    fromNotion.push(titles.slides);
  }

  console.log(`Kitchen story: ${fromNotion.length ? `from Notion: ${fromNotion.join(", ")}` : "no matching sections in Notion"}.`);
  return story;
}
