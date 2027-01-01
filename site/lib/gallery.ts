import "server-only";
import { existsSync } from "node:fs";
import { join } from "node:path";
import devices from "../catalog.json";
import { deviceIdentifiers } from "./devices/identifiers";
import popularIds from "./gallery-popular.json";
import renderSources from "./catalog-render-sources.json";
import { makerProjects } from "./maker-projects";
import { benchProjects } from "./core/bench-projects";
import { categoryName } from "./device-categories";
import { directoryDevice, newDevices } from "./directory";
import { illustration } from "./directory-ui";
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
  reference?: boolean;
  exploded?: boolean;
  guide?: string;
  source?: string;
  detail?: string;
  detailLang?: GalleryLocale;
  /** Attribution for the maker's 3D file the pictures are made from, when its licence asks for one. */
  credit?: { text: string; href: string };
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
    const modelNumbers = deviceIdentifiers(id);
    const model = exists(base + "/model.glb") ? base + "/model.glb" : benchAsset && benchAsset + "/model.glb";
    const poster = base + "/poster.webp";
    const categoryLabel = categoryName(category, locale);
    return {
      id, name, category, categoryLabel, modelNumbers, poster,
      image: base + "/hero.webp", exploded: directoryDevice(id)?.hasExploded,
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

/** All gallery models. The original turntable collection always has a build path.
 * New exterior studies are kept separate so a gallery link never invents one. */
export function allGalleryItems(locale: GalleryLocale): GalleryItem[] {
  const originals = galleryItems(locale);
  const studies: GalleryItem[] = newDevices.filter(d => d.hasModel).map(d => ({
    id: d.id, name: d.name, category: d.category, categoryLabel: categoryName(d.category,locale),
    modelNumbers: [d.brand, d.chip, d.form, ...d.features].join(" "),
    model: new URL(d.urls.model!).pathname, modelFolder: d.id, reference: true, exploded: d.hasExploded,
    source: d.official ?? undefined, poster: illustration(d), image: illustration(d),
    detail: d.summary[locale], detailLang: locale,
  }));
  return [...originals.slice(0,3), ...studies, ...originals.slice(3)];
}
