// Source for both the website and the standalone MCP package (npm run sync-directory).
// Keep components, environment variables and server-only modules out of this file.
import catalog from "../../catalog.json";
import { NAMED_EXTERIORS } from "../directory-illustrations";
import { renderCredit } from "../render-credits";
import notes from "../../components/editorial/catalog-notes.json";
import tags from "../gadget-wall/tags.json";
import { getBoardModel } from "../models/boards";
import { DIMENSION_SOURCES } from "../models/sources";
import { drawingParts } from "../models/drawing";
import { modelPartName } from "../../components/exploded/part-names";
import type { DirectoryDiagram } from "../core/directory";
import type { DirectoryRecord, DirectoryRepo, DiscoveryRecord, HardwareForm } from "../core/directory";
import additions from "./enrichment.json";
import robots from "./robots.json";
import wearables from "./wearables.json";
import makergear from "./makergear.json";
import boards from "./boards.json";
import companions from "./companions.json";
import optics from "./optics.json";
import expansion from "./expansion.json";
import audio from "./audio.json";
import desk from "./desk.json";
import variants from "./variants.json";
import interfaces from "./interfaces.json";

type Extra = Partial<Pick<DiscoveryRecord, "brand"|"chip"|"docs"|"official"|"repos"|"features">>;
const extras = additions as Record<string, Extra>;
const ideas: Record<string, { en: string; ja: string }> = notes;
const forms: Record<string, HardwareForm> = {
  display: "screen", sbc: "board", wearable: "watch", "mini-pc": "box", router: "box", speaker: "speaker",
  handheld: "handheld", input: "keyboard", sensor: "sensor",
};
function formFor(id: string, type: string): HardwareForm {
  if (id === "m5stack-stackchan" || id === "chumby") return "desktop";
  if (id === "m5stack-stopwatch") return "watch";
  if (id === "seeed-xiao-nrf54l15-sense" || /hat-plus|hailo-8|dev-board/.test(id)) return "board";
  if (id === "logitech-harmony-hub-aioharmony" || id === "chromecast-1st-gen") return "box";
  if (id === "rabbit-r1") return "handheld";
  if (/gopro|ricoh-theta|cam-|sensecap-watcher/.test(id)) return "camera";
  if (/roomba|dreame/.test(id)) return "rover";
  return forms[type] ?? "other";
}
function repoRoot(link: string) {
  const match = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)(?:[/?#]|$)/.exec(link);
  return match ? "https://github.com/" + match[1]!.replace(/\.git$/, "") : null;
}

/** Numbering is identical to the interactive drawing and both file formats.
 * Separate stands, cables and other external accessories have their own guides. */
function diagramFor(id: string): Pick<DirectoryRecord, "hasExploded" | "diagram"> {
  const model = getBoardModel(id);
  if (!model) return { hasExploded: false };
  const dims = DIMENSION_SOURCES[id]!;
  const size = ({value, url, approx, note}: typeof dims.w) => ({
    value, source: url, estimated: !!approx, ...(note && { note }),
  });
  const diagram: DirectoryDiagram = {
    model: model.name, sources: model.sources,
    dimensions_mm: { width: size(dims.w), height: size(dims.h), depth: size(dims.t) },
    parts: drawingParts(model).map((part, i) => {
      if (!part.lessonJa) throw new Error("Missing Japanese drawing label for " + id + "/" + part.id);
      return {
        number: i + 1, id: part.id,
        name: { en: part.name, ja: modelPartName(part, true) },
        role: { en: part.lesson, ja: part.lessonJa },
        approximate: !!part.approx, optional: !!part.optional,
      };
    }),
  };
  return { hasExploded: true, diagram };
}

function buildDevice(d: (typeof catalog)[number]): DirectoryRecord {
  const data = extras[d.id] ?? {};
  const repos = [...(data.repos ?? [])];
  for (const source of d.firmware_links) {
    const url = repoRoot(source);
    if (!url || repos.some(r => (repoRoot(r.url) ?? r.url).toLowerCase() === url.toLowerCase())) continue;
    const role: DirectoryRepo["role"] = url.endsWith("/muse-gadget-sdk") ? "sdk" : "software";
    repos.push({ url, role });
  }
  const wall = Object.entries(tags).filter(([, ids]) => ids.includes(d.id)).map(([tag]) => tag);
  const offer = d.est_used_price_usd_min ?? null;
  const idea = ideas[d.id];
  if (!idea) throw new Error("Missing bilingual directory note for " + d.id);
  return {
    id: d.id, name: d.name, category: d.category, brand: data.brand ?? d.name.split(" ")[0]!,
    form: formFor(d.id, d.category), chip: data.chip ?? null, repos,
    features: [...new Set([...(data.features ?? []), ...wall, ...d.idea_fit_tags])],
    summary: idea,
    firstStep: {
      en: "Match the model and revision on the label to the build plan. Check its parts and warnings before changing the original software.",
      ja: "本体ラベルの型番とリビジョンを製作計画と照合してください。標準ソフトウェアを変更する前に、部品表と注意事項を確認しましょう。",
    },
    official: data.official ?? null,
    docs: data.docs ?? d.firmware_links.find(link => !repoRoot(link) && link !== data.official) ?? null,
    checked: d.last_verified, priceUsd: offer, priceMaxUsd: d.est_used_price_usd_max ?? offer,
    priceSource: null, priceKind: offer == null ? "unknown" : "estimated",
    modelCredit: renderCredit(d.id) ?? undefined,
    support: "build", hasModel: true, ...diagramFor(d.id),
  };
}

// Original, illustrative exterior models. These never confer build or firmware support.
const illustrated = new Set(NAMED_EXTERIORS);
function reference(record: DiscoveryRecord): DirectoryRecord {
  return {
    ...record, chip: record.chip ?? null, docs: record.docs ?? null,
    priceUsd: record.priceUsd ?? null, priceMaxUsd: record.priceUsd ?? null,
    priceSource: record.priceSource ?? null, priceKind: record.priceUsd == null ? "unknown" : "reference",
    support: "reference", hasModel: illustrated.has(record.id), ...diagramFor(record.id),
  };
}

// These public repositories reported isArchived on 2027-01-01. Keep the
// historical examples accessible and list current project links first.
const archived = new Set([
  "https://github.com/Dragon863/EchoCLI",
  "https://github.com/KCORES/KCORES-5070",
  "https://github.com/KonradIT/goprowifihack",
  "https://github.com/LuwuDynamics/rig_puppy",
  "https://github.com/TheCase/nook-weather",
  "https://github.com/m5stack/M5Atom",
  "https://github.com/m5stack/M5AtomS3",
  "https://github.com/m5stack/M5Core-Ink",
  "https://github.com/m5stack/M5Core2",
  "https://github.com/m5stack/M5CoreS3",
  "https://github.com/m5stack/M5Dial",
  "https://github.com/pimoroni/hyperpixel4",
  "https://github.com/toltec-dev/toltec",
]);
function reviewed(repos: DirectoryRepo[]) {
  return repos.map(repo => archived.has(repo.url) ? { ...repo, archived_as_of: "2027-01-01" } : repo)
    .sort((a, b) => Number(!!a.archived_as_of) - Number(!!b.archived_as_of));
}

export const records: readonly DirectoryRecord[] = [
  ...catalog.map(buildDevice),
  ...([...robots, ...wearables, ...makergear, ...boards, ...companions, ...optics, ...expansion, ...audio, ...desk, ...variants, ...interfaces] as DiscoveryRecord[]).map(reference),
].map(record => ({ ...record, repos: reviewed(record.repos) }));
