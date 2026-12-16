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
    // The phone call in the living room. Each step is one line of Jam talking
    // on the phone: `card` is the panel beside the phone, `bubble` is what she
    // says. To use a recording instead of the typed babble, put the file in
    // static/about/voice/ and set `audio`, e.g. audio: "about/voice/meet.mp3";
    // the words then appear at the pace of the recording.
    call: {
      incoming: {
        title: "Incoming call",
        text: "Jam is calling from the kitchen. Pick up to hear her Introduction.",
      },
      steps: [
        {
          title: "Meet Jam",
          card: "A quick introduction before we head to the kitchen.",
          bubble: "Soo I heard you were looking for a Designer... my initials are JAM. I'm Jessica Amelinda Mang, a UI/UX designer who likes to experiment, make a mess, and create something worth serving.",
          // The call transcript uses this instead of the bubble. Elsewhere a
          // bubble that starts with its title shows that title in bold there.
          transcript: "For those curious, my initials are JAM. I'm Jessica Amelinda Mang, a UI/UX designer who likes to experiment, make a mess, and create something worth serving.",
          audio: "",
        },
        {
          title: "Why I cook with design",
          card: "Spot the little problems hiding in everyday life.",
          bubble: "Why I cook with design. I've always thought outside the box, and being social by nature, I notice the little problems in people's everyday lives. Design technology gave me a way to turn those observations into real solutions.",
          audio: "",
        },
        {
          title: "How I get the recipe right",
          card: "Reflect, iterate, and taste test with real people.",
          bubble: "How I get the recipe right. Design is a lot like cooking. I reflect on what isn't working, iterate, and keep taste testing with real people until the recipe is right.",
          audio: "",
        },
        {
          title: "What that has served up",
          card: "A few things that came out of the kitchen.",
          bubble: "What that has served up. That habit put me on the UTS Dean's List in 2026, earned High Distinctions across interaction design, and grew UXID @ UTS, the society I founded, to 300+ members.",
          audio: "",
        },
        {
          title: "See you in the kitchen",
          heading: "An invitation from Jam",
          card: "End the call when you’re ready to head to the restaurant she will pick you up.",
          bubble: "So, welcome to my kitchen. Let's see what I've been cooking.\n\nIF you want to come to the kitchen feel free to end this call and i can take u!",
          audio: "",
        },
      ],
    },
    // The car at the window once you end the call: Jam pulls up, honks, and offers a
    // lift to the restaurant (the home page). "No" gets a cheeky answer.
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

  // The scroll-driven project menu on the home page.
  // Projects come from Notion; each Category becomes a menu section.
  menu: {
    // Projects whose cover is a cut-out (transparent background), by Slug:
    // shown whole on the plate with a shadow that follows its shape.
    cutouts: ["envent"],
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
