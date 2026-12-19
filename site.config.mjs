// Edit this file to change the words around your projects.
// Project content itself comes from the Notion "Projects" database.

const EMAIL = "amelinda.mang2@gmail.com";
const LINKEDIN = "https://www.linkedin.com/in/jessica-amelinda-mang/";
const GITHUB = "https://github.com/4m3lind4";

const CONTACT = [
  { text: "ph: 0451 156 160", href: "tel:+61451156160" },
  { text: `Email: ${EMAIL}`, href: `mailto:${EMAIL}` },
  { text: "LinkedIn", href: LINKEDIN },
  { text: "GitHub", href: GITHUB },
];

export default {
  name: "Jam",
  title: "Jam Portfolio",
  intro:
    "I design and build apps, from the first Figma frame to the SwiftUI that ships.",
  // What the waiter says at the door on the home page, one sentence per line.
  welcome: [
    "Welcome to Jam!",
    "I'm Jam, and I'll be looking after you tonight.",
    "Everything on our menu is designed and built in house.",
    "Right this way, your table's ready.",
  ],
  welcomeCta: "Follow me to your table",
  // Shown in the footer and the contact section. Leave a value empty to hide it.
  links: {
    email: EMAIL,
    github: GITHUB,
    linkedin: LINKEDIN,
  },
  // Colour and label for each Category option in Notion.
  // Add a row here if you add a new Category option.
  categories: {
    Work: { label: "Work", color: "#2F5BEA", ink: "#FFFFFF" },
    University: { label: "Education", color: "#C2306B", ink: "#FFFFFF" },
    Competition: { label: "Competition", color: "#F2A900", ink: "#1A1D24" },
  },
  defaultCategory: { label: "Project", color: "#5B6170", ink: "#FFFFFF" },

  // "About the Chef" on the home page. Text comes from the About the Chef
  // page in Notion; Experience, Education, Skills and Awards come from the
  // Résumé table inside it. These IDs are not secret.
  about: {
    heading: "About the Chef",
    pageId: "40f42916-eb9d-8144-b9d9-cd2760fb19f3",
    resumeDataSourceId: "3144e98d-9622-43a4-bc9f-df4be63ec095",
    // Order of the résumé sections; rows with any other Section go last.
    sections: ["Experience", "Education", "Skills", "Awards"],
    // Used when the About page in Notion has no image block.
    photo: "about/chef-photo.webp",
    // Link for the "Download PDF Resume" button. Leave empty to hide it.
    resumePdf: "",
    // The phone call in the living room. Pick the phone up, then answer it
    // with the green button, and Jam talks you through who she is, line by
    // line: `card` is the text beside the phone, `bubble` is what she says.
    // To use a recording instead of the typed babble, put the file in
    // static/about/voice/ and set `audio`, e.g. audio: "about/voice/meet.mp3";
    // the words then appear at the pace of the recording.
    //
    // `transcript` is the line as it reads in the call transcript, where
    // [words](go:file) becomes a link: go:file opens the résumé, go:pamphlet
    // the pamphlet, go:pickup the car outside. A bubble that starts with its
    // title ("Why I cook with design. ...") shows that title in bold there.
    call: {
      incoming: {
        label: "Ringing",
        title: "Incoming call",
        text: "Jam is calling. Pick up to hear her Introduction.",
      },
      steps: [
        {
          title: "Meet Jam",
          card: "A quick hello before you look around.",
          bubble: "Heyy, you picked up! For those curious, my initials are JAM, aka Jessica Amelinda Mang, a UI/UX designer who loves turning messy, complicated ideas into something that's clean and tasty to look at.",
          audio: "about/voice/meet.m4a",
        },
        {
          title: "Why I cook with design",
          card: "Spot the little things that trip people up.",
          bubble: "Why I cook with design. Honestly, I'm a people person, so I notice all the little things that trip people up every day. Design is how I turn those moments into visuals that just click, whether it's a screen, a poster or a slide deck.",
          audio: "about/voice/why.m4a",
        },
        {
          title: "How I get the recipe right",
          card: "Good brief, good bones, lots of taste testing.",
          bubble: "How I get the recipe right. Same as cooking, really. Starting off with a good brief, get the type, hierarchy and layout right, then keep taste testing with real people and tweak until every detail is right.",
          audio: "about/voice/how.m4a",
        },
        {
          title: "What that has served up",
          card: "A few dishes that came out of the kitchen.",
          bubble: "What that has served up. Brand-aligned wayfinding for hospitals at Envent, campaign content for JBL, and events for UXID @ UTS, the society I founded and grew to 300+ members. Oh, and the UTS Dean's List in 2026! The ingredient list is on my resume on the table, so you can flick through that.",
          transcript: "What that has served up. Brand-aligned wayfinding for hospitals at Envent, campaign content for JBL, and events for UXID @ UTS, the society I founded and grew to 300+ members. Oh, and the UTS Dean's List in 2026! The ingredient list is on [my resume](go:file) on the table, so you can flick through that.",
          audio: "about/voice/served.m4a",
        },
        {
          title: "See you in the kitchen",
          heading: "An invitation from Jam",
          card: "Hang up and Jam picks you up, or order a project straight off the pamphlet.",
          bubble: "That's enough about me, let's see what I've been cooking! I'm parked right outside, so hop in the car when you're ready to go to the restaurant. Or if you're really starving, grab the pamphlet on the table and order directly from that menu.",
          transcript: "That's enough about me, let's see what I've been cooking! I'm parked right outside, so [hop in the car](go:pickup) when you're ready to go to the restaurant. Or if you're really starving, grab [the pamphlet](go:pamphlet) on the table and order directly from that menu.",
          audio: "about/voice/invite.m4a",
        },
      ],
    },
    // The pamphlet (Figma: Open three-panel pamphlet). Each dish is a project
    // from Notion, by its Slug, in this order: the first two are "Popular
    // projects", the rest "Other projects". A dish shows only while its
    // project is Featured on Portfolio. Title and summary come from Notion;
    // `blurb` and `tags` here replace them, `image` and `icon` are pictures
    // in static/about/room/pamphlet/ (else the Notion cover). The "instant
    // delivery" panel is only a signpost to the dishes, so it links nowhere.
    pamphlet: {
      dishes: [
        {
          slug: "envent",
          image: "kiosk.png",
          icon: "envent-icon.svg",
          tags: ["GRAPHIC DESIGN", "UI DESIGN", "UX RESEARCH"],
          blurb: "Helping visitors find their way through unfamiliar spaces.",
        },
        {
          slug: "periodt",
          image: "periodt-phone.png",
          icon: "periodt-icon.png",
          tags: ["FRONTEND", "UI/UX DESIGN", "UX RESEARCH"],
          blurb: "Rethinking period tracking around the realities of athletic performance.",
        },
        {
          slug: "swipeshop",
          icon: "swipeshop-icon.png",
          tags: ["FRONTEND PROGRAMMING", "UI/UX DESIGN", "UX RESEARCH", "PITCH DECK"],
        },
      ],
      contact: { city: "Sydney", phone: "0451 156 160" },
    },
    // The car at the window, once the call is over: Jam parks outside, honks,
    // and offers a lift to the restaurant (the home page). Going back to the
    // room leaves the car parked there. "No" gets a cheeky answer.
    ride: {
      car: "about/car.webp",
      invite: "Get in the car, we're going to the restaurant!",
      yes: "Okay, coming!",
      no: "No",
      // Each "no" gets a cheekier answer and a new way to say no, until the
      // only reply left is yes. honk: how many times the horn goes.
      refusals: [
        { answer: "Aren't you supposed to recruit??", next: "Still no" },
        { answer: "The chef's cooking tonight. Seven-course tasting menu, every course a project.", next: "Not hungry" },
        { answer: "*Honk honk!* That's the car agreeing with me.", honk: 1, next: "I'm busy" },
        { answer: "Busy hiring a designer? What a coincidence, I am one!", next: "Hmm…" },
        { answer: "I'll just keep honking until you say yes. *Honk! Honk! Honk!*", honk: 3, next: null },
      ],
      giveIn: "Fine, I'm coming!",
      // What she says once you get in.
      confirm: "Perfect. See you at the restaurant!",
    },
  },

  // Shown in a phone frame on a project's page, by project Slug: either an
  // interactive web version of the app (path, from static/demos/) or a
  // screen recording of it (video and poster, from static/videos/).
  demos: {
    periodt: {
      path: "demos/periodt/",
      title: "Try the app",
      intro: "A web version of PeriodT, rebuilt from the app's SwiftUI code. Tap through the tabs, log how you're feeling, and open an exercise.",
    },
    // With both, the phone on the page is the tap-through demo, and the
    // walkthrough video plays on the plate and opens full screen from it.
    "periodt-coach": {
      path: "demos/periodt-coach/",
      video: "videos/periodt-coach-walkthrough.mp4",
      poster: "videos/periodt-coach-walkthrough.jpg",
      // A sped-up play-through, shown on the plate once the dish is eaten.
      gif: "videos/periodt-coach-playthrough.gif",
      title: "Try the app",
      intro: "A web version of PeriodT Coach, rebuilt from the app's SwiftUI code with its own sample team. Check the team's readiness, open an athlete, send a check-in, and browse the exercise and Female libraries.",
    },
  },

  // Corkboards on project pages (src/board.mjs), by project Slug.
  // swipeshop.short: the SwipeShop YouTube Short, played in the close-up
  // when the phone video on the board is tapped (any youtube.com/shorts/…
  // or youtu.be/… link). Left empty, the close-up shows its picture.
  // swipeshop.app: the live web app, played on a phone in the close-up when
  // the phone on the board is tapped.
  boards: {
    swipeshop: {
      short: "https://www.youtube.com/shorts/FCeW3ETo3eE",
      app: "https://4m3lind4.github.io/Woolworths-SwipeShop/web/#/home",
    },
  },

  // A gallery at the end of a project's page, by project Slug. Each piece is
  // shown in a 3D frame and opens in a close-up with its description:
  //   stand: a monitor on a stand (landscape kiosks)
  //   totem: a freestanding portrait kiosk
  //   wall:  a screen set into a slatted wall
  //   photo: the image as it is (renders, design sheets)
  galleries: {
    envent: {
      title: "Gallery",
      intro: "The kiosks and screens I designed across Envent's hospital sites. Click one for a closer look.",
      items: [
        {
          frame: "photo",
          src: "gallery/envent/st-george-kiosk-3d.webp",
          title: "St George Hospital",
          text: "The level 1 kiosk, mid-route to DOSA. The map marks the way with a one-minute, 100 m guide, while categories, search and quick links stay within easy reach.",
        },
        {
          frame: "stand",
          src: "gallery/envent/peninsula-kiosk.gif",
          title: "Peninsula University Hospital",
          text: "Searching Food & Retail on the level 1 kiosk. Every destination is a tap or two away: choose a category, pick a place, then follow the route on the map.",
          link: "https://envent.com.au/project/peninsula-university-hospital-public-transport",
          linkText: "Read about this project on Envent's site",
        },
        {
          frame: "totem",
          src: "gallery/envent/sch-kiosk.gif",
          title: "Sydney Children's Hospital, Randwick",
          text: "A portrait kiosk for browsing every destination by category, with the building and level shown before you set off.",
        },
        {
          frame: "wall",
          src: "gallery/envent/peninsula-transport.png",
          title: "Peninsula University Hospital: getting home",
          text: "Built into the wall by the exit: live bus and train departures beside a walking map to each stop. Shown here with example data.",
          link: "https://envent.com.au/project/peninsula-university-hospital-public-transport",
          linkText: "Read about this project on Envent's site",
        },
      ],
    },
  },

  // The chatbot behind Jam's phone. `endpoint` is the chat worker's URL
  // (chat-worker/, deployed to Cloudflare); leave it empty to keep the
  // "chatbot is still in the kitchen" reply. A CHAT_ENDPOINT environment
  // variable at build time overrides it, e.g. for a local worker.
  // `siteUrl` is where the live site is, for links in the bot's answers.
  chat: {
    endpoint: "https://jam-chat.jam-portfolio.workers.dev/chat",
    siteUrl: "https://4m3lind4.github.io/Jam-Portfolio/",
    // Facts the bot can share that aren't printed on the site, one per line.
    // They aren't shown on any page, but anyone can read them in
    // bot-context.json, so only add what you're happy to make public.
    notes: [
      "WAM: 80.50, GPA: 6.18 (out of 7) at UTS, Bachelor of Information Technology (Interaction Design & Software), February 2024 to present.",
      "UTS Elite Performer.",
      "Zone 24 Women in Sports Scholarship.",
      "Content Creator at Insider (Independent), Sydney, May 2026 to present: research audience behaviour and social trends, then plan, script and produce Instagram reels for international student audiences.",
      "Administration & Front Desk at Prince of Wales Hospital, Sydney, July 2024 to June 2025: handled 50+ enquiries a day in person and by phone.",
      "Also use Canva, CapCut, Framer, the Microsoft Office suite, HTML, CSS and JavaScript.",
    ],
  },

  // The scroll-driven project menu on the home page.
  // Projects come from Notion; each Category becomes a menu section.
  menu: {
    // Jam's phone in the bottom-right corner of the menu. `bubble` pops up
    // the first time you reach the menu; tap the phone for a chat with her,
    // which opens with `greeting`. Her answers come from reply() in
    // static/menu-phone.js: that's where the chatbot plugs in.
    phone: {
      bubble: "Feel free to text me any question!",
      greeting: "Hey, it's Jam! Ask me anything about my projects, how I work, or how to get in touch.",
    },
    // Projects whose cover is a cut-out (transparent background), by Slug:
    // shown whole on the plate with a shadow that follows its shape.
    cutouts: ["envent"],
    // A plate for a project, by Slug, in place of the next one in turn
    // (hearts, platter, scallop, square, rim).
    plates: { envent: "platter", periodt: "hearts" },
    // Stickers on a dish's plate, by project Slug.
    stickers: { periodt: "Winner Dish for TechFest" },
    // The banner printed at the top of each menu page, by Category. Dishes
    // are served in the projects' Order from Notion.
    sections: [
      { category: "Work", banner: "Main" },
      { category: "University", banner: "Chef's Special" },
      { category: "Competition", banner: "Dessert" },
    ],
    // Banner for any Category not listed above.
    otherBanner: "Specials",
    // Optional "Critic Reviews" block printed under one project's dish.
    // Set to null to remove it.
    reviews: {
      slug: "periodt",
      title: "Critic Reviews",
      text: "PeriodT has been highly praised by Tech judges. Let's see what was said…",
      image: "menu/testimonial.jpg",
    },
    backCover: [
      "If you wish to",
      "Leave a review in the inboxes.",
    ],
    contact: CONTACT,
    established: "Esta . 2025",
    bill: {
      brand: "jam",
      place: "Sydney",
      contact: CONTACT,
      card: "VISA .....1267 APPROVED",
    },
  },
};
