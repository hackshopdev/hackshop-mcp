// Source numbers refer to the public, language-independent links in each
// robot guide. Repeated links to one kit count as exposure to that kit once.
const items: Record<string, Record<number, string>> = {
  "voice-assistant": { 0: "respeaker-lite-full-kit" },
  "3d-scanner": { 0: "openscan-mini-v1-full", 6: "openscan-mini-v1-print" },
  "twin-arm-table": { 0: "so-arm101-bimanual", 1: "so-arm101-pair" },
  "camera-rover": { 2: "irobot-create-3", 3: "irobot-create-3", 5: "hellermanntyton-t18r0c2" },
  "tracking-camera": { 0: "waveshare-2-axis-pan-tilt" },
  "plant-caretaker": { 0: "m5stack-u101", 1: "m5stack-cores3", 6: "m5stack-cores3" },
};

export function isGuidePart(path: string, id: string) {
  const slug = /^(?:\/ja)?\/guides\/([a-z0-9-]+)$/.exec(path)?.[1];
  return !!slug && id !== "m5stack-cores3" && Object.values(items[slug] ?? {}).includes(id);
}

export function guideOffers(slug: string, sources: string[][]) {
  const links = new Map<string, string>();
  for (const [index, id] of Object.entries(items[slug] ?? {})) {
    const href = sources[Number(index)]?.[1];
    if (href) links.set(href, id);
  }
  return (href?: string | null) => {
    const item = href && links.get(href);
    if (!item) return undefined;
    return item === "m5stack-cores3"
      ? { "data-shop-device": item, "data-shop-kind": "board" }
      : { "data-shop-part": item, "data-shop-kind": "part" };
  };
}
