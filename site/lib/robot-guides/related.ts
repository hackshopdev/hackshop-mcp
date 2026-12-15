import { featured, type Guide } from "./index";

export type GuideFamily = "esp32" | "raspberry-pi";

// The hardware each build guide uses, taken from its parts list. `devices` are
// catalog.json ids. The order here is the order guides are offered in.
const hardware: { slug: string; family?: GuideFamily; devices: string[] }[] = [
  { slug: "voice-assistant", family: "esp32", devices: ["seeed-respeaker-lite-xiao-esp32s3"] },
  { slug: "plant-caretaker", family: "esp32", devices: ["m5stack-cores3"] },
  { slug: "tracking-camera", family: "raspberry-pi", devices: ["raspberry-pi-4b"] },
  { slug: "3d-scanner", family: "raspberry-pi", devices: ["raspberry-pi-4b"] },
  { slug: "camera-rover", devices: ["google-pixel-3a"] },
  { slug: "twin-arm-table", devices: [] },
];
export const guideHardware: readonly Readonly<(typeof hardware)[number]>[] = hardware;

export type GuideContext = {
  /** catalog.json id of the device the page is about. */
  device?: string;
  /** That device's `chip` in platforms.json, when it is listed there. */
  chip?: string | null;
  /** Board family the page is about, when it is not about one device. */
  family?: GuideFamily;
  /** An article's slug and tags. */
  article?: { slug: string; tags: string[] };
  /** Guide slug to leave out, so a guide never recommends itself. */
  exclude?: string;
};

export type GuideMatch = "device" | GuideFamily | "esp32-raspberry-pi" | "print-files" | "fallback";

/** How a click on the block is reported: picked for the hardware, for the topic, or not picked. */
export const guideLinkMatch = (match: GuideMatch): "hardware" | "topic" | "fallback" =>
  match === "fallback" ? "fallback" : match === "print-files" ? "topic" : "hardware";

function deviceFamily({ device, chip, family }: GuideContext): GuideFamily | undefined {
  if (family) return family;
  if (chip?.startsWith("esp32")) return "esp32";
  // Catalog devices outside platforms.json have no chip field. The id is the only signal.
  if (device?.startsWith("raspberry-pi-")) return "raspberry-pi";
  if (device && /(^|-)esp32/.test(device)) return "esp32";
  return undefined;
}

/**
 * Build guides to offer on a page, most relevant first. `matched` is false when
 * nothing ties the guides to the page and the first featured guides are returned.
 */
export function relatedGuides(
  context: GuideContext = {},
  limit = 2,
): { guides: Guide[]; match: GuideMatch; matched: boolean } {
  const open = featured.filter((g) => g.slug !== context.exclude);
  const pool = hardware.filter((h) => open.some((g) => g.slug === h.slug));
  const inFamily = (f: GuideFamily) => pool.filter((h) => h.family === f);
  let match: GuideMatch = "fallback";
  let picks: typeof hardware = [];

  if (context.article) {
    const text = [context.article.slug, ...context.article.tags].join(" ").toLowerCase().replace(/-/g, " ");
    const esp32 = text.includes("esp32") ? inFamily("esp32") : [];
    const pi = text.includes("raspberry pi") ? inFamily("raspberry-pi") : [];
    if (text.includes("3d print")) {
      // Every guide ships a print pack (test/robot-guides.test.ts checks the files).
      const guides = open.slice(0, limit);
      if (guides.length) return { guides, match: "print-files", matched: true };
    } else if (esp32.length && pi.length) {
      match = "esp32-raspberry-pi";
      picks = [esp32[0], pi[0], ...esp32.slice(1), ...pi.slice(1)];
    } else if (esp32.length || pi.length) {
      match = esp32.length ? "esp32" : "raspberry-pi";
      picks = [...esp32, ...pi];
    }
  } else {
    const family = deviceFamily(context);
    const exact = pool.filter((h) => context.device && h.devices.includes(context.device));
    picks = [...exact, ...(family ? inFamily(family).filter((h) => !exact.includes(h)) : [])];
    if (family) match = family;
    if (picks.slice(0, limit).every((h) => exact.includes(h))) match = "device";
  }

  picks = picks.slice(0, limit);
  if (!picks.length) return { guides: open.slice(0, limit), match: "fallback", matched: false };
  return { guides: picks.map((h) => open.find((g) => g.slug === h.slug)!), match, matched: true };
}
