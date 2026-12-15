import type { RawLead } from "../leads.js";
import type { LibraryKind, LibraryTarget, UrlRole } from "../../../site/lib/library-queue/schema.js";

/**
 * Owner review of 2026-12-15 (additions-2026-12-15.md): 25 ranked additions, the
 * lower-confidence leads, and the Autonomous Lamp hackathon resolved from the
 * owner's t.co link. Likes are as the owner read them on 2026-12-15; reposts were
 * not recorded and stay null. Every URL is re-verified with curl when the seed is built.
 */
export const SEED_SOURCE = "owner-review-2026-12-15";
const READ = "2026-12-15";

type Seed = {
  rank: number | null; title: string; kind: LibraryKind; target?: LibraryTarget; confidence?: "high" | "medium" | "low";
  summary: string; why: string; links: Array<[string, UrlRole]>; post: [string, number] | null; also?: Array<[string, number]>; unknowns?: string[];
};

const SEEDS: Seed[] = [
  { rank: 1, title: "ESP-Mosaico (ESP32-S31 modular devkit for coding agents)", kind: "board", confidence: "high",
    summary: "Espressif's ESP32-S31 modular development platform pitched for chat/vibe-coding: 480x480 touch AMOLED plus camera, audio and sensor modules; accepts M5Stack Units.",
    why: "Direct match for the agent-body thesis: a dev board explicitly built for AI-assisted hardware creation, and the library has no ESP32-S31 or P4 boards yet.",
    links: [["https://store.mosaico.ai/products/esp-mosaico", "product"], ["https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32s31/esp-mosaico/index.html", "docs"],
      ["https://www.cnx-software.com/2026/10/21/esp-mosaico-an-esp32-s31-based-modular-development-platform-for-ai-assisted-hardware-creation/", "article"]],
    post: ["https://x.com/cnxsoft/status/2112847868562436251", 354], also: [["https://x.com/tjaichamp/status/2120802137223598170", 256]],
    unknowns: ["Price and shipping availability not checked"] },
  { rank: 2, title: "M5Stack CoreP4X (ESP32-P4 dev kit, 2.64-inch touch display)", kind: "board", confidence: "high",
    summary: "ESP32-P4 core with a 2.64-inch 480x480 touch display, dual microphones with AEC, IMU and Ethernet.",
    why: "Natural successor to the CoreS3 already in the library, with the voice and display hardware an agent body needs.",
    links: [["https://shop.m5stack.com/products/m5stack-corep4x-dev-kit-with-2-64-inch-display-esp32-p4", "product"], ["https://docs.m5stack.com/en/core/CoreP4X", "docs"]],
    post: ["https://x.com/M5Stack/status/2128764777421746433", 296] },
  { rank: 3, title: "Manina AI iPhone agent on Seeed XIAO ESP32-S3", kind: "use_case", confidence: "high",
    summary: "An ESP32-S3 acts as a USB mouse and keyboard while screen mirroring lets an AI agent see, tap and type on an iPhone without a jailbreak.",
    why: "A concrete agent-drives-hardware use case built on a cheap board the library already covers.",
    links: [["https://manina.ai/docs/esp32-iphone-agent", "docs"], ["https://www.seeedstudio.com/blog/2026/12/15/manina-ai-xiao-esp32-s3-iphone-agent/", "article"]],
    post: ["https://x.com/seeedstudio/status/2132792789356167630", 83],
    unknowns: ["A related post (https://x.com/GithubProjects/status/2132476886110671075, 141 likes) shows the same concept; not confirmed to be the same project"] },
  { rank: 4, title: "Waveshare ESP32-P4 Knob Touch AMOLED 1.75", kind: "board",
    summary: "ESP32-P4 desk controller with a rotary knob around a 1.75-inch AMOLED touch display.",
    why: "A knob-plus-display desk controller fits the display and input set and adds the P4 tier.",
    links: [["https://www.waveshare.com/esp32-p4-knob-touch-amoled-1.75.htm", "product"]], post: ["https://x.com/waveshare00/status/2122638689176109307", 137] },
  { rank: 5, title: "SparkFun IoT RedBoard ESP32-P4 (C5 and PoE variants)", kind: "board",
    summary: "UNO-form-factor ESP32-P4 board with an ESP32-C5 for Wi-Fi/BLE, with PoE variants.",
    why: "A familiar Arduino-style P4 board from a well-documented vendor; fills the missing P4 tier.",
    links: [["https://www.sparkfun.com/sparkfun-iot-redboard-esp32-p4-esp32-c5-wifi-ble.html", "product"]], post: ["https://x.com/cnxsoft/status/2119721376617824361", 51] },
  { rank: 6, title: "Waveshare ESP32-S3-ePaper-1.69-ER2 (round color e-paper)", kind: "board",
    summary: "ESP32-S3 board with a round full-color e-paper display and 8 MB PSRAM.",
    why: "Fits the library's e-paper and ambient-display set with a new round color panel.",
    links: [["https://www.waveshare.com/esp32-s3-epaper-1.69-er2.htm", "product"]], post: ["https://x.com/cnxsoft/status/2129868779224211498", 160] },
  { rank: 7, title: "LilyGO T-Deck Plus (ESP32-S3, keyboard, LoRa, GPS)", kind: "board",
    summary: "Handheld ESP32-S3 terminal with keyboard, LoRa and GPS; popular for Meshtastic.",
    why: "A handheld agent terminal and the first LoRa/Meshtastic device in the library.",
    links: [["https://wiki.lilygo.cc/products/t-deck-series/t-deck-plus/", "docs"]], post: ["https://x.com/ahm3dhub/status/2132188815691592101", 51] },
  { rank: 8, title: "M5Stack StackChan (open-source ESP32-S3 AI desktop robot)", kind: "robot", confidence: "high",
    summary: "Co-created open-source desktop robot with an expressive face, now sold as a kit by M5Stack; also shown running on CoreP4X.",
    why: "Gives Muse-class boards a body that moves; the library has no desk-robot class yet.",
    links: [["https://shop.m5stack.com/products/stackchan-kawaii-co-created-open-source-ai-desktop-robot", "product"], ["https://github.com/stack-chan/stack-chan", "repo"]],
    post: ["https://x.com/M5Stack/status/2129424844513005911", 144], also: [["https://x.com/ahm3dhub/status/2126379805079654617", 52]] },
  { rank: 9, title: "Reachy Mini (Pollen Robotics / Hugging Face open-source desktop robot)", kind: "robot", confidence: "high",
    summary: "Open-source desktop robot from Pollen Robotics and Hugging Face, with new wheels and accessories.",
    why: "A well-supported open desktop robot for agents that need to look, listen and gesture.",
    links: [["https://pollen-robotics.com/reachy-mini/", "product"], ["https://huggingface.co/blog/reachy-mini", "article"]], post: ["https://x.com/Thom_Wolf/status/2115764335498965468", 412] },
  { rank: 10, title: "Seeed reBot Arm T701 (open-source robot arm)", kind: "robot",
    summary: "Open-source robot arm with CAD, BOM and SDK from Seeed.",
    why: "Sibling of the SO-ARM101 twin-arm guide and relevant to a pointer-arm idea.",
    links: [["https://wiki.seeedstudio.com/rebot_t701_ht_getting_started/", "docs"], ["https://github.com/Seeed-Projects/reBot-Arm-T701", "repo"]],
    post: ["https://x.com/seeedstudio/status/2120073154643329319", 189] },
  { rank: 11, title: "PAL9000 (old Android phone as a desktop robot brain)", kind: "build",
    summary: "Open-source desktop robot that uses an old Android phone as its brain.",
    why: "Pairs with the library's phone-as-brain camera rover guide.",
    links: [["https://github.com/SpaceMonkeyAlfa/PAL9000-Desktop-Robot", "repo"]], post: ["https://x.com/Alacritic_Super/status/2120467848627945772", 138] },
  { rank: 12, title: "XLeRobot (low-cost open-source household robot)", kind: "robot", target: "community-builds",
    summary: "Open-source household robot built for roughly US$660 in parts (per the project).",
    why: "An affordable LeRobot-family build; adds a mobile household robot to the community builds.",
    links: [["https://github.com/Vector-Wangel/XLeRobot", "repo"], ["https://xlerobot.readthedocs.io/en/latest/", "docs"]],
    post: ["https://x.com/VectorWang2/status/2130021786532372961", 84], unknowns: ["Cost figure is the project's own claim"] },
  { rank: 13, title: "OOMWOO open-source robot vacuum (Raspberry Pi + ESP32 + ROS 2)", kind: "robot", target: "community-builds",
    summary: "Open-source robot vacuum built on a Raspberry Pi, an ESP32 and ROS 2.",
    why: "Pairs with the Roomba and Roborock reverse-engineering entries as a fully open alternative.",
    links: [["https://oomwoo.com/", "product"], ["https://github.com/makerspet/oomwoo/", "repo"]], post: ["https://x.com/Alacritic_Super/status/2131754702710976755", 96] },
  { rank: 14, title: "LocalDot (open replacement PCB for the 3rd-gen Echo Dot, Home Assistant)", kind: "reverse_engineering", confidence: "high",
    summary: "Open-source replacement PCB that turns a 3rd-generation Echo Dot into a local Home Assistant voice satellite; Crowd Supply campaign.",
    why: "Extends the library's Echo Dot and Echo Show entries with a hardware-level local-control path.",
    links: [["https://www.crowdsupply.com/aaelectronics/localdot", "campaign"], ["https://github.com/ale1800/LocalDot", "repo"]],
    post: ["https://x.com/cnxsoft/status/2120352493343523019", 137] },
  { rank: 15, title: "Flipper One (RK3576 open Linux multitool)", kind: "board",
    summary: "Flipper Devices' RK3576-based open Linux multitool, funded on Kickstarter.",
    why: "A hackable Linux handheld for hardware exploration; the library has no Flipper devices.",
    links: [["https://www.kickstarter.com/projects/flipper-devices/flipper-one", "campaign"], ["https://docs.flipper.net/one/cpu-software/flipper-os", "docs"]],
    post: ["https://x.com/Flipper_RND/status/2111135481568108615", 701], also: [["https://x.com/cnxsoft/status/2122902139672698956", 199]],
    unknowns: ["Crowdfunded; shipping timeline not checked"] },
  { rank: 16, title: "Waveshare USB-C thermal camera modules (50x50 and 80x62)", kind: "sensor",
    summary: "Plug-and-play USB-C thermal camera modules at 50x50 and 80x62 resolution.",
    why: "A cheap vision sensor for desk and home agents; the library has no thermal sensors.",
    links: [["https://www.waveshare.com/thermal-camera.htm", "product"]], post: ["https://x.com/waveshare00/status/2125883268629246073", 165],
    also: [["https://x.com/waveshare00/status/2132771153471058394", 57]] },
  { rank: 17, title: "Seeed reGoggles (open smart goggles, Allwinner V881)", kind: "sensor",
    summary: "Open, hackable smart goggles based on the Allwinner V881; pre-launch.",
    why: "A hackable wearable; the library has no smart glasses or goggles.",
    links: [["https://www.seeedstudio.com/regoggles", "product"]], post: ["https://x.com/seeedstudio/status/2131033698183299320", 112],
    unknowns: ["Pre-launch: availability and price unknown"] },
  { rank: 18, title: "Radxa CM-A7 (Allwinner A733 compute module, 3 TOPS)", kind: "board",
    summary: "Allwinner A733 compute module with a 3 TOPS NPU, compatible with Raspberry Pi CM5 carriers.",
    why: "Adds an Allwinner/Radxa Linux tier with an NPU to a Linux set that is only Raspberry Pi and thin clients.",
    links: [["https://radxa.com/products/cm/cm-a7/", "product"]], post: ["https://x.com/cnxsoft/status/2129419941233431002", 127] },
  { rank: 19, title: "Luckfox Lume (Allwinner T153, dual GbE, optional PoE)", kind: "board",
    summary: "Allwinner T153 board with dual gigabit Ethernet, optional PoE and a 40-pin GPIO header.",
    why: "A low-cost Linux board outside the Raspberry Pi family for wired home-agent hubs.",
    links: [["https://www.luckfox.com/Luckfox-Lume", "product"]], post: ["https://x.com/waveshare00/status/2127714731876118880", 54] },
  { rank: 20, title: "Home Assistant 2026.12 next-gen voice preview and ESPHome 2026.10/2026.12", kind: "software",
    summary: "Home Assistant 2026.12 previews next-generation voice; ESPHome 2026.10 and 2026.12 update the voice firmware stack.",
    why: "Directly affects the HA Voice PE and ESPHome voice boards already in the library.",
    links: [["https://www.home-assistant.io/blog/2026/12/02/release-202612", "article"]], post: ["https://x.com/NabuCasa/status/2128540399576985982", 74],
    also: [["https://x.com/esphome_/status/2112947435332862153", 43]] },
  { rank: 21, title: "Espressif ESP-GMF (modular audio/video pipeline)", kind: "software",
    summary: "Espressif's General Multimedia Framework: a modular audio and video pipeline with a small (~7 KB) core.",
    why: "The building block for voice and camera features on ESP32 agent bodies.",
    links: [["https://github.com/espressif/esp-gmf", "repo"]], post: ["https://x.com/Alacritic_Super/status/2132488143785882081", 76] },
  { rank: 22, title: "Velxio (in-browser ESP32/RP2 simulator and flasher)", kind: "software",
    summary: "Browser-based ESP32 and RP2 simulator that can also flash boards.",
    why: "Fits hackshop's simulate_assembly direction: try firmware before buying hardware.",
    links: [["https://velxio.dev/", "product"]], post: ["https://x.com/seeedstudio/status/2130980862183518660", 62] },
  { rank: 23, title: "TI agentic skills and MCP server for Processor SDK Linux", kind: "software",
    summary: "Texas Instruments' agent skills and MCP server for its Processor SDK Linux.",
    why: "An example of a vendor shipping MCP tooling for hardware, the same pattern hackshop uses.",
    links: [["https://github.com/TexasInstruments/ti-agentic-skills", "repo"]], post: ["https://x.com/embedsys/status/2129155569919410294", 16] },
  { rank: 24, title: "Radxa Imager (board flasher with verify and Wi-Fi/SSH presets)", kind: "software",
    summary: "Radxa's board image flasher with write verification and Wi-Fi/SSH presets.",
    why: "A flashing tool for the Radxa boards proposed above; flashers belong in a software section.",
    links: [["https://imager.radxa.com/", "product"]], post: ["https://x.com/RadxaComputer/status/2131369516324335909", 60] },
  { rank: 25, title: "Sylphide OS (desktop OS for ESP32-P4 and Pico 2)", kind: "software",
    summary: "A small desktop operating system for ESP32-P4 and Raspberry Pi Pico 2.",
    why: "Niche and fun; shows what P4-class boards can run.",
    links: [["https://projects.freehackers.org/sylphide-os/", "product"]], post: ["https://x.com/cnxsoft/status/2121469633920405799", 244] },
  // Lower-confidence leads (owner: seen but not shortlisted).
  { rank: null, title: "Xiaoxiaobai 20-servo desktop robot", kind: "robot", confidence: "low",
    summary: "A 20-servo desktop robot shown on X; no product page was found in the owner review.",
    why: "Possible desk-robot lead; needs a primary source before it can be considered.",
    links: [], post: ["https://x.com/Alacritic_Super/status/2128121969082073215", 69], unknowns: ["No product page found"] },
  { rank: null, title: "Raspberry Pi 5 + AI HAT+ 2 voice assistant build", kind: "build", confidence: "low",
    summary: "A voice assistant build on a Raspberry Pi 5 with the AI HAT+ 2, shown on X.",
    why: "Possible AI-on-a-device build; needs a write-up or repo.",
    links: [], post: ["https://x.com/MayukhBagchi4/status/2119952555350642816", 22], unknowns: ["No write-up or repo identified"] },
  { rank: null, title: "Momentum firmware on M5StickS3", kind: "firmware", confidence: "low",
    summary: "Momentum firmware shown running on the M5StickS3, which is already in the library.",
    why: "Could become a firmware note for an existing board; needs the firmware's primary source.",
    links: [], post: ["https://x.com/ahm3dhub/status/2126994017166475573", 40], unknowns: ["Firmware source and flashing method not identified"] },
  // Resolved from the owner's t.co link.
  { rank: null, title: "Autonomous Lamp desk robot and Lamp Hackathon (Dec 17 – Jan 3)", kind: "robot", confidence: "medium",
    summary: "Autonomous's Lamp is a desk robot that sees, hears, talks, moves and lights up. Its free online hackathon (Dec 17 – Jan 3) asks for skills or apps built with the Python Lamp SDK and simulator; the most-loved entry wins a Lamp.",
    why: "An agent-ready desk robot with a public SDK and simulator, and ideas like an 'agent watcher' skill that map to Muse/Claude use cases.",
    links: [["https://www.autonomous.ai/lamp-hackathon", "other"], ["https://github.com/autonomous-ai/lampOS/tree/lamp-voice/lampOS/dev", "repo"], ["https://www.autonomous.ai/lamp", "product"]],
    post: null, unknowns: ["Lamp price and availability not checked", "Hackathon is time-bound (Dec 17 – Jan 3)"] },
];

export const NOT_SEEDED = [
  { title: "Purism Librem 5 v2", reason: "No URL in the owner review and marked off-theme; not seeded rather than guessing a page." },
  { title: "Dragon Labs CR-8 SDR", reason: "No URL in the owner review and marked off-theme; not seeded rather than guessing a page." },
];

export function seedLeads(): RawLead[] {
  const leads: RawLead[] = [];
  for (const seed of SEEDS) {
    const base = {
      title: seed.title, kind: seed.kind, summary: seed.summary, why_fits: seed.why, confidence: seed.confidence ?? (seed.rank === null ? "low" : "medium"),
      channel: "owner-review", query_id: seed.rank === null ? "lower-confidence" : `rank-${seed.rank}`, source: SEED_SOURCE,
      library_target: seed.target ?? null, topics: [seed.kind], unknowns: seed.unknowns ?? [],
      why_note: [seed.rank === null ? "owner review: lower-confidence lead" : `owner review rank ${seed.rank}`,
        ...(seed.also ?? []).map(([url, likes]) => `also ${url} (${likes} likes as read ${READ})`)].join("; ").slice(0, 300),
    } satisfies Partial<RawLead>;
    const post = seed.post ? { url: seed.post[0], author: "@" + seed.post[0].split("/")[3], posted_at: null,
      engagement: { likes: seed.post[1], reposts: null, replies: null, views: null, captured_at: READ, basis: "owner-review" as const } } : null;
    leads.push({ ...base, links: [...seed.links.map(([url, role]) => ({ url, role })), ...(seed.also ?? []).map(([url]) => ({ url, role: "post" as const }))], post });
  }
  return leads;
}
