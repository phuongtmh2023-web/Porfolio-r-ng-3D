export type World = {
  id: number;
  chest: string;
  chestTag: string;
  aspect: number; // width / height of the cut-out chest image
  world: string;
  chapter: string;
  nav: string;
  line: string;
  font: string;
  weight: number;
  tracking: string;
  accent: string;
  light: string; // spotlight tint on the deck
  mist: string;
  particles: { color: string; speed: number; count: number; size: number };
  panel: {
    kicker: string;
    heading: string;
    body: string[];
    items: { title: string; text: string }[];
  };
};

export const WORLDS: World[] = [
  {
    id: 1,
    chest: "The Navigator's Relic",
    chestTag: "Navigator",
    aspect: 891 / 648,
    world: "The Forgotten Harbor",
    chapter: "About Me",
    nav: "About",
    line: "Every voyage begins with a story.",
    font: "'Cinzel', 'Trajan Pro', serif",
    weight: 500,
    tracking: "0.07em",
    accent: "#e0b26a",
    light: "rgba(255,172,86,0.34)",
    mist: "rgba(120,140,160,0.16)",
    particles: { color: "rgba(255,196,120,0.8)", speed: 1.4, count: 14, size: 2.2 },
    panel: {
      kicker: "Chapter 01 — About Me",
      heading: "A map is only the beginning.",
      body: [
        "I design and build digital experiences that feel discovered rather than delivered — crafted interfaces, cinematic motion and carefully weighted details.",
        "Over the years I have worked between design and engineering, guiding ideas from the first sketch on the chart table to a living product at sea.",
      ],
      items: [
        { title: "Based", text: "Wherever the tide takes the next project" },
        { title: "Focus", text: "Interactive 3D, brand worlds, product storytelling" },
        { title: "Approach", text: "Slow craft, honest materials, tested in the storm" },
      ],
    },
  },
  {
    id: 2,
    chest: "The Emerald Sanctum",
    chestTag: "Emerald",
    aspect: 857 / 636,
    world: "The Emerald Island",
    chapter: "Skills & Journey",
    nav: "Skills",
    line: "Beyond the ruins, knowledge awaits.",
    font: "'Uncial Antiqua', 'Cinzel', serif",
    weight: 400,
    tracking: "0.05em",
    accent: "#9ccfa6",
    light: "rgba(150,225,170,0.22)",
    mist: "rgba(160,205,185,0.22)",
    particles: { color: "rgba(190,240,190,0.75)", speed: 0.8, count: 20, size: 2.6 },
    panel: {
      kicker: "Chapter 02 — Skills & Journey",
      heading: "Roots grow where the work is done.",
      body: [
        "A toolkit gathered across many shores — each skill earned on a different expedition.",
      ],
      items: [
        { title: "Craft", text: "React · TypeScript · WebGL / Three.js · Motion design" },
        { title: "Design", text: "Art direction · UI systems · Typography · Prototyping" },
        { title: "Pipeline", text: "Blender · Substance · Lighting & look-dev for the web" },
        { title: "Journey", text: "Studios, startups and solo voyages — 10 years of exploration" },
      ],
    },
  },
  {
    id: 3,
    chest: "The King's Legacy",
    chestTag: "King's",
    aspect: 980 / 622,
    world: "The Golden Kingdom",
    chapter: "My Projects",
    nav: "Projects",
    line: "Discover the legacy of creation.",
    font: "'Cinzel Decorative', 'Cinzel', serif",
    weight: 400,
    tracking: "0.06em",
    accent: "#ecc986",
    light: "rgba(255,214,140,0.38)",
    mist: "rgba(255,225,170,0.18)",
    particles: { color: "rgba(255,218,150,0.9)", speed: 0.9, count: 26, size: 2.4 },
    panel: {
      kicker: "Chapter 03 — My Projects",
      heading: "Works worthy of a vault.",
      body: ["A selection of voyages brought safely to shore."],
      items: [
        { title: "Aurelia", text: "Immersive launch site for a heritage jewellery house" },
        { title: "Tidewatch", text: "Real-time ocean data explorer with a 3D globe" },
        { title: "Cartographer", text: "Interactive storytelling platform for museums" },
        { title: "Meridian", text: "Design system powering 40+ product surfaces" },
      ],
    },
  },
  {
    id: 4,
    chest: "The Infernal Forge",
    chestTag: "Infernal",
    aspect: 913 / 704,
    world: "The Crimson Abyss",
    chapter: "Lab & Vision",
    nav: "Lab",
    line: "Great ideas are forged in fire.",
    font: "'Pirata One', 'Cinzel', serif",
    weight: 400,
    tracking: "0.08em",
    accent: "#ff9558",
    light: "rgba(255,110,50,0.30)",
    mist: "rgba(120,100,100,0.2)",
    particles: { color: "rgba(255,130,60,0.95)", speed: 2.2, count: 34, size: 2.8 },
    panel: {
      kicker: "Chapter 04 — Lab & Vision",
      heading: "Where experiments burn bright.",
      body: [
        "The lab is where unfinished things live — prototypes, shaders and half-formed ideas heated until they take shape.",
      ],
      items: [
        { title: "Shader studies", text: "Procedural lava, water and atmospheric scattering" },
        { title: "Realtime PBR", text: "Physically based materials running at 60 fps in the browser" },
        { title: "Vision", text: "Websites that behave like film sets you can walk into" },
      ],
    },
  },
  {
    id: 5,
    chest: "The Celestial Beacon",
    chestTag: "Celestial",
    aspect: 856 / 752,
    world: "The Moonlight Coast",
    chapter: "Contact",
    nav: "Contact",
    line: "Every ending begins a new voyage.",
    font: "'Cormorant Garamond', 'Cinzel', serif",
    weight: 500,
    tracking: "0.14em",
    accent: "#b4cdee",
    light: "rgba(150,190,255,0.28)",
    mist: "rgba(150,175,215,0.2)",
    particles: { color: "rgba(200,220,255,0.85)", speed: 0.6, count: 18, size: 2 },
    panel: {
      kicker: "Chapter 05 — Contact",
      heading: "Send word across the water.",
      body: [
        "Planning a voyage of your own? Tell me about it — I answer every message that reaches the shore.",
      ],
      items: [
        { title: "Email", text: "hello@example.com" },
        { title: "Elsewhere", text: "Behance · Dribbble · GitHub · LinkedIn" },
        { title: "Availability", text: "Open to new expeditions from next season" },
      ],
    },
  },
];

export const asset = (p: string) => window.treasureSnapshot?.assets[p]??`./images/${p}`;
