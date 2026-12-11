import { buildShoppingList, PURCHASE_POLICY } from "./build-plan/index";
import type { BuildPlan, BuildPlanPart } from "./build-plan/types";
import type { BuildProofBundle } from "./build-proof";

type BenchPart = { name: string; note: string; source: string; unitPrice?: number };
type BenchStep = { title: string; text: string; link?: { label: string; url: string } };
export type BenchProject = {
  key: "counter" | "signal";
  slug: string;
  device: string;
  title: string;
  summary: string;
  download: string;
  downloadLabel: string;
  parts: BenchPart[];
  steps: BenchStep[];
  acceptance: string;
  geometry: string;
};

const c152 = "https://docs.m5stack.com/en/core/StopWatch";
const ultra = "https://shop.geekmagic.cc/products/geekmagic-ultra";
const ultraManual = "https://github.com/GeekMagicClock/smalltv-ultra/blob/main/Latest%20GeekMagic%20SmallTV-Ultra%20User%20Manual%20V9.0.30.pdf";

export const benchProjects: BenchProject[] = [
  {
    key: "counter", slug: "m5stack-stopwatch-bench-counter", device: "m5stack-stopwatch",
    title: "StopWatch bench counter",
    summary: "A adds one item and B corrects a miscount. The display holds a four-digit count until the C152 restarts.",
    download: "/bench/counter/BenchCounter.ino", downloadLabel: "Download Arduino sketch",
    geometry: "The shell and controls use M5Stack’s C152 CAD. The cable and screen readout are illustrative. The cable detaches after programming.",
    parts: [
      { name: "M5Stack StopWatch C152", note: "The buttons, display and rechargeable battery are built in.", source: "https://shop.m5stack.com/products/m5stack-stopwatch-dev-kit-esp32-s3", unitPrice: 45 },
      { name: "USB-C data cable and computer", note: "Use a data-capable cable and a computer with the Arduino IDE. A charge-only cable cannot upload a sketch.", source: "https://docs.m5stack.com/en/arduino/stopwatch/program" },
    ],
    steps: [
      { title: "Identify the C152", text: "Match the device label to C152 and find both programmable buttons on the hardware diagram. Check that the stock application still responds. The red power control has a separate function.", link: { label: "C152 hardware diagram", url: c152 } },
      { title: "Set up Arduino and a recovery path", text: "Keep a copy of your existing sketch or image. Review M5Stack’s StopWatch restore procedure. In Arduino IDE install the M5Stack board package (3.3.7 or newer), select M5StopWatch, and install M5Unified 0.2.15+ and M5GFX 0.2.21+.", link: { label: "Factory restoration guide", url: "https://docs.m5stack.com/en/guide/stopwatch/restore_factory" } },
      { title: "Verify the sketch", text: "Download BenchCounter.ino and open it in Arduino IDE. Allow the IDE to create its matching sketch folder. Hackshop compiled this sketch with the M5Stack 3.3.8 board package, M5Unified 0.3.1 and M5GFX 0.3.1. Select Verify before connecting the device.", link: { label: "Get BenchCounter.ino", url: "/bench/counter/BenchCounter.ino" } },
      { title: "Upload to your board", text: "Uploading replaces the current application. When ready, use the C152 download-mode instructions, connect the data cable, select the port for this unit, then upload. Restart into the sketch and look for TALLY.", link: { label: "Official upload sequence", url: "https://docs.m5stack.com/en/arduino/stopwatch/program" } },
      { title: "Check both inputs", text: "From zero, tap A twice, then B once. Try holding A and confirm one press counts once. B at zero should leave the display at zero. Restart to begin a fresh batch.", link: { label: "Button events used by the sketch", url: "https://docs.m5stack.com/en/arduino/stopwatch/button" } },
    ],
    acceptance: "The display reads 0 → 1 → 2 → 1. With the upload cable removed, the charged unit should continue counting. A restart clears the tally.",
  },
  {
    key: "signal", slug: "geekmagic-ultra-desk-signal", device: "geekmagic-smalltv-ultra",
    title: "SmallTV Ultra desk signal",
    summary: "A looping FOCUS graphic turns the stock mini display into a desk sign. Switch back to the clock from the same console.",
    download: "/bench/signal/focus.gif", downloadLabel: "Download 240 × 240 GIF",
    geometry: "The model approximates the seller’s 45 × 35 × 40 mm enclosure, screen, and trailing USB-C cable. This exterior study shows desk clearance.",
    parts: [
      { name: "GeekMagic SmallTV Ultra", note: "The seller lists the 1.54-inch screen, enclosure and USB to USB-C cable together.", source: ultra, unitPrice: 9.90 },
      { name: "5 V USB power and a setup browser", note: "Use a 5 V USB supply rated for at least 1 A. A phone or computer on your own 2.4 GHz network opens the console.", source: ultraManual },
    ],
    steps: [
      { title: "Match the Ultra and power it", text: "Check the product label for SmallTV Ultra, then plug the included USB-C cable into a 5 V supply rated for at least 1 A. Observe its normal startup screen before changing the display.", link: { label: "Manufacturer specifications", url: ultra } },
      { title: "Open your display’s local console", text: "If the unit is configured, use the local address it shows at startup from a browser on the same network. For a fresh unit, follow the manual’s first-time Wi-Fi setup. Keep your network credentials on the device’s local setup page.", link: { label: "Ultra user manual", url: ultraManual } },
      { title: "Load the focus loop", text: "Download focus.gif. In the picture controls, upload it as an image and choose full-screen picture display. The supplied 240 × 240 file uses 20 frames. The separate weather tile expects an 80 × 80 image.", link: { label: "Get focus.gif", url: "/bench/signal/focus.gif" } },
      { title: "Choose one image and observe it", text: "Turn off automatic image switching and select focus.gif. Watch the orange rings pulse above the word FOCUS. If the display crops the graphic, check the selected picture mode and the source dimensions." },
      { title: "Return to the clock", text: "Select your previous clock or weather view. To free the space, remove just focus.gif through the picture controls. No firmware change is required." },
    ],
    acceptance: "The full word FOCUS fits within the screen, the pulse repeats after two seconds, and selecting the former clock view restores it.",
  },
];

const origin = "https://www.hackshop.dev";

export function proofForBench(project: BenchProject): BuildProofBundle {
  const base = `/bench/${project.key}`;
  const source = "https://github.com/hackshopdev/hackshop-mcp/blob/main/scripts/blender/bench-projects.py";
  return {
    maturity: "digital-prototype",
    interactive_3d: { href: `/reverse-engineering/${project.slug}#assembly`, authoring: "blender", browser: "threejs", source_href: source },
    demo_video: { href: `${base}/demo.mp4`, kind: "concept-animation", duration_seconds: 16, poster_href: `${base}/poster.webp`, resolution: { width: 1920, height: 1080 }, shows_real_hardware: false, source_href: source },
    finished_build_photo: { status: "unavailable", reason: "not-built" },
  };
}

export function planForBench(project: BenchProject): BuildPlan {
  const guide = `${origin}/reverse-engineering/${project.slug}`;
  const parts: BuildPlanPart[] = project.parts.map((part, i) => ({
    id: i === 0 ? "board" : "setup", qty: 1, required: true, name: part.name, note: part.note,
    kind: i === 0 ? "board" : "part", buy_url: i === 0 ? part.source : null, info_url: part.source,
    search_url: null, search: null, est_price_usd: part.unitPrice ?? null,
  }));
  const shopping = buildShoppingList({ device: { id: project.device, name: parts[0].name, buy_url: project.parts[0].source, firmware_links: [] }, board: null, parts, printables: [], siteUrl: origin });
  return {
    device_id: project.device, name: project.title, platform_id: null, tier_label: null,
    summary: project.summary, est_cost_label: null, est_time_label: null, parts,
    shopping_list: { ...shopping, price_checked: "2026-12-11" },
    steps: project.steps.map((step, i) => ({
      id: `bench-${i+1}`, title: step.title, why: step.text, body_md: "", commands: [],
      links: step.link ? [{ ...step.link, url: new URL(step.link.url, origin).href }] : [],
    })),
    assembly: [], try_saying: [], caveats: [], warnings: [], difficulty: null, flash: null, terms: null,
    urls: { build_page: guide, build_md: `${guide}/brief`, muse_page: null },
    agent_brief_md: [
      `# ${project.title}`, project.summary, "Concept render — not yet built. The physical checks are pending.",
      "## Parts", ...project.parts.map((part) => `- 1 × ${part.name}. ${part.note} ${part.source}`),
      "## Steps", ...project.steps.map((step, i) => `${i+1}. ${step.title}. ${step.text}${step.link ? " " + new URL(step.link.url, origin).href : ""}`),
      "## Acceptance check", project.acceptance, `Download: ${origin}${project.download}`, PURCHASE_POLICY,
    ].join("\n\n"),
  };
}
