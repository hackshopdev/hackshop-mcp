/**
 * Weekly library scan sources. Grok searches X (the owner's existing method:
 * topic searches plus per-account pulls of vendors and CNX Software); feeds and
 * GitHub cover sources that publish machine-readable updates.
 */
export type GrokQuery = { id: string; topic: string; focus: string; max: number };

export const GROK_QUERIES: GrokQuery[] = [
  { id: "agent-boards", max: 6, topic: "new ESP32 / ESP32-P4 / ESP32-S3 / ESP32-S31 development boards and kits that an AI agent could drive (screens, mics, cameras, speakers), especially ones marketed for AI or coding agents",
    focus: "products with a real product, docs or repo page" },
  { id: "ai-device-builds", max: 6, topic: "people running AI on a small device: voice assistants, local LLM or agent clients on ESP32, Raspberry Pi or similar boards, with build details",
    focus: "builds with a repo, write-up or product link" },
  { id: "desk-robots", max: 6, topic: "open-source desk robots, desktop companion robots, small robot arms and household robots (StackChan-like, LeRobot/SO-ARM-like, phone-as-brain robots)",
    focus: "open hardware or kits with CAD, BOM, SDK or repo" },
  { id: "reverse-engineering", max: 6, topic: "reverse engineering, rooting, jailbreaking, replacement PCBs or local control (Home Assistant, ESPHome, MQTT) of consumer devices such as smart speakers, displays, appliances, vacuums, cameras",
    focus: "write-ups or repos that show the method, not just news" },
  { id: "sensors-wearables", max: 5, topic: "new hackable sensors and wearables for makers: thermal cameras, mmWave, smart glasses/goggles, LoRa/Meshtastic handhelds, IMU and air-quality modules",
    focus: "products with documentation" },
  { id: "hardware-software", max: 5, topic: "new software tools for hardware tinkerers: board flashers, ESP32/RP2 simulators, ESPHome and Home Assistant voice releases, audio/video pipelines, MCP servers or agent skills for hardware",
    focus: "tools with a repo or official page" },
  { id: "agent-hardware-uses", max: 5, topic: "people using Claude, MCP, Muse or other AI agents to control physical hardware: agents driving robots, phones, lamps, displays or home devices",
    focus: "concrete use cases with a demo, repo or write-up" },
  { id: "vendor-accounts", max: 8, topic: "new product announcements posted by @M5Stack, @seeedstudio, @waveshare00, @LilyGO_official, @EspressifSystem, @crowd_supply and @Radxa_computer",
    focus: "hardware launches with a product page" },
  { id: "cnx-software", max: 6, topic: "posts by @cnxsoft about new ESP32, RISC-V, Allwinner, Rockchip or AI edge boards and hackable devices",
    focus: "the linked CNX Software article and the vendor page" },
];

export type FeedSource = { id: string; url: string; label: string };
export const FEEDS: FeedSource[] = [
  { id: "cnx-software", label: "CNX Software", url: "https://www.cnx-software.com/feed/" },
  { id: "hackaday", label: "Hackaday", url: "https://hackaday.com/feed/" },
  { id: "seeed-blog", label: "Seeed Studio blog", url: "https://www.seeedstudio.com/blog/feed/" },
  { id: "espressif-news", label: "Espressif news", url: "https://www.espressif.com/en/rss.xml" },
  { id: "espressif-developer", label: "Espressif developer portal", url: "https://developer.espressif.com/index.xml" },
  { id: "adafruit-blog", label: "Adafruit blog", url: "https://blog.adafruit.com/feed/" },
  { id: "m5stack-news", label: "M5Stack news", url: "https://shop.m5stack.com/blogs/news.atom" },
];
/** Vendors without a fetchable feed are covered through Grok account pulls (see vendor-accounts). */
export const FEED_GAPS = ["Waveshare (no public feed)", "LilyGO (shop blocks automated reads)", "Crowd Supply (feeds return 403 to automated reads)"];

export const GITHUB_TOPICS = ["esp32", "esphome", "desktop-robot", "robot-arm", "reverse-engineering", "home-assistant"];
export const GITHUB_MIN_STARS = 25;

/** A feed or GitHub item must touch at least one hackshop theme to become a lead. */
export const RELEVANCE = /\b(esp32|esp-?idf|esphome|home assistant|rp2040|rp2350|raspberry pi|risc-?v|allwinner|rockchip|radxa|luckfox|jetson|hailo|robot|robotic|servo|lerobot|reverse[- ]engineer|jailbreak|root(ed|ing)|local control|custom firmware|replacement pcb|e-?paper|e-?ink|amoled|thermal camera|mmwave|lora|meshtastic|smart glasses|goggles|voice assistant|wake word|mcp|ai agent|llm|claude|m5stack|seeed|xiao|waveshare|lilygo|t-deck|dev ?kit|development board)\b/i;
export const OFF_THEME = /\b(deal|deals|sale|discount|coupon|giveaway|podcast|webinar|black friday|cyber monday|hiring|job)\b/i;
