import "server-only";
import { existsSync } from "node:fs";
import { join } from "node:path";
import devices from "../catalog.json";
import examples from "../reverse-engineering-examples.json";
import popularIds from "./gallery-popular.json";
import renderSources from "./catalog-render-sources.json";
import { makerProjects } from "./maker-projects";
import { benchProjects } from "./core/bench-projects";
import { renderCredit } from "./render-credits";

export type GalleryLocale = "en" | "ja";
export type GalleryItem = {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  modelNumbers: string;
  poster: string;
  image: string;
  model?: string;
  motion?: string;
  modelFolder: string;
  guide?: string;
  source?: string;
  detail?: string;
  detailLang?: GalleryLocale;
  /** Attribution for the maker's 3D file the pictures are made from, when its licence asks for one. */
  credit?: { text: string; href: string };
};

const categories: Record<string, [string, string]> = {
  display: ["Display", "ディスプレイ"], sbc: ["Single-board computer", "シングルボードコンピューター"],
  bulb: ["Lighting", "照明"], router: ["Router", "ルーター"], sensor: ["Sensor", "センサー"],
  wearable: ["Wearable", "ウェアラブル"], "mini-pc": ["Mini PC", "ミニPC"],
  handheld: ["Handheld", "携帯機器"], speaker: ["Speaker", "スピーカー"],
  input: ["Input device", "入力機器"], other: ["Other hardware", "その他の機器"],
};
const sources: Record<string, {source: string; detail: string; detailJa?: string}> = renderSources;

export function galleryItems(locale: GalleryLocale): GalleryItem[] {
  const rank = new Map(popularIds.map((id, index) => [id, index]));
  const sitePublic = join(process.cwd(), "site", "public");
  const publicRoot = existsSync(sitePublic) ? sitePublic : join(process.cwd(), "public");
  const exists = (url: string) => existsSync(join(publicRoot, url));
  return devices.map(({ id, name, category }) => {
    const base = "/renders/" + id;
    const bench = benchProjects.find(project => project.device === id);
    const benchAsset = bench && "/bench/" + bench.key;
    const maker = makerProjects.find(project => project.deviceId === id);
    const source = sources[id];
    const credit = renderCredit(id);
    const modelNumbers = examples
      .filter(example => example.catalog_device_ids.length === 1 && example.catalog_device_ids[0] === id)
      .flatMap(example => example.exact_models).join(" ");
    const model = exists(base + "/model.glb") ? base + "/model.glb" : benchAsset && benchAsset + "/model.glb";
    const poster = base + "/poster.webp";
    const categoryLabel = categories[category]?.[locale === "ja" ? 1 : 0] ?? category;
    return {
      id, name, category, categoryLabel, modelNumbers, poster,
      image: base + "/hero.webp",
      model, modelFolder: bench?.key ?? id,
      motion: exists(base + "/turntable.mp4") ? base + "/turntable.mp4" : undefined,
      guide: maker?.slug ?? bench?.slug ?? (id === "apple-ipad-mini-4" ? "ipad-mini-4-browser-dashboard" : undefined),
      source: source?.source,
      detail: locale === "ja" && source?.detailJa ? source.detailJa : source?.detail,
      detailLang: locale === "ja" && source?.detailJa ? "ja" as const : "en" as const,
      credit: credit ? { text: credit.text[locale], href: credit.href } : undefined,
    };
  }).sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity)
    || a.name.localeCompare(b.name, locale, { numeric: true }));
}
