/** Immutable public directory. Device pages and agents share exactly the same records. */
export type DirectoryText = { en: string; ja: string };
export type HardwareForm = "glasses" | "watch" | "ring" | "pendant" | "earbuds" | "clip" | "wristband" | "humanoid" | "desktop" | "arm" | "dog" | "rover" | "walker" | "board" | "screen" | "camera" | "speaker" | "keyboard" | "handheld" | "box" | "sensor" | "other";
export type DirectoryRepo = {
  url: string;
  role: "firmware" | "sdk" | "hardware" | "examples" | "community" | "app" | "driver" | "software";
  archived_as_of?: string;
  /** Board or version context for this specific listing, including compatibility limits. */
  note?: DirectoryText;
};
export interface DiscoveryRecord {
  id: string;
  name: string;
  brand: string;
  category: string;
  form: HardwareForm;
  chip?: string;
  features: string[];
  summary: DirectoryText;
  firstStep: DirectoryText;
  official: string;
  docs?: string;
  repos: DirectoryRepo[];
  checked: string;
  priceUsd?: number;
  priceSource?: string;
}
export interface DirectoryDiagram {
  model: string;
  dimensions_mm: Record<"width" | "height" | "depth", { value: number; source: string; estimated: boolean; note?: string }>;
  sources: string[];
  parts: {
    number: number;
    id: string;
    name: DirectoryText;
    role: DirectoryText;
    approximate: boolean;
    optional: boolean;
  }[];
}
export interface DirectoryEntry {
  id: string;
  name: string;
  brand: string;
  category: string;
  form: HardwareForm;
  chip: string | null;
  features: string[];
  summary: DirectoryText;
  firstStep: DirectoryText;
  official: string | null;
  docs: string | null;
  repos: DirectoryRepo[];
  checked: string;
  priceUsd: number | null;
  priceMaxUsd: number | null;
  priceSource: string | null;
  priceKind: "reference" | "estimated" | "unknown";
  support: "build" | "reference";
  modelCredit?: { text: DirectoryText; href: string };
  hasModel: boolean;
  hasExploded: boolean;
  diagram?: DirectoryDiagram;
  urls: {
    profile: string; profileJa: string; gallery: string | null; model: string | null; rotation: string | null;
    exploded: string | null; drawing: string | null; build: string | null; plan: string | null;
  };
}
export type DirectoryRecord = Omit<DirectoryEntry, "urls">;

import { records } from "../directory-data/index.js";

const host = "https://www.hackshop.dev";
let directory: readonly DirectoryEntry[] | undefined;

/** Both servers return permanent, absolute links. Only documented builds expose a plan. */
export function directoryEntries(): readonly DirectoryEntry[] {
  return directory ??= records.map((r) => {
    const id = r.id;
    const build = r.support === "build" ? host + "/build/" + id : null;
    const exploded = r.hasExploded ? host + "/models/" + id : null;
    const profile = "/devices/" + id;
    const modelRoot = r.support === "reference" ? "directory-models/" + id : id === "m5stack-stopwatch" ? "bench/counter"
      : id === "geekmagic-smalltv-ultra" ? "bench/signal" : "renders/" + id;
    return {
      ...r,
      urls: {
        profile: host + profile, profileJa: host + "/ja" + profile,
        gallery: r.hasModel ? host + "/gallery#view=" + id : null,
        model: r.hasModel ? host + "/" + modelRoot + "/model.glb" : null,
        // The build gallery requires a turntable for every build, even when its
        // interactive model comes from a separate bench project.
        rotation: build ? host + "/renders/" + id + "/turntable.mp4" : null,
        exploded, drawing: exploded ? exploded + "#drawing" : null,
        build, plan: build ? build + "/plan.json" : null,
      },
    };
  });
}
