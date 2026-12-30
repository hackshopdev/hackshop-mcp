import type { Metadata } from "next";

import { deviceIdForSlug } from "./board-slugs";
import { languageAlternates } from "./japanese/paths";
import subjects from "./social-card-subjects.json";

export interface ShareImage {
  url: string;
  width: number;
  height: number;
  alt: string;
  type?: string;
}

const cards: Record<string, string | null> = subjects;
const featuredProjects: Record<string, string> = {
  "m5stack-stopwatch-bench-counter": "counter",
  "geekmagic-ultra-desk-signal": "signal",
};

function cardKey(path: string): string {
  const [section = "", slug, item] = path.split("/").filter(Boolean);
  const setup = `${section}/${slug}/${item}`;
  if (item && Object.hasOwn(cards, setup)) return setup;
  if (section === "reverse-engineering" && Object.hasOwn(featuredProjects, slug)) return featuredProjects[slug];
  if (slug) {
    if (["builds", "community"].includes(section) && Object.hasOwn(cards, slug)) return slug;
    const device = section === "muse" ? deviceIdForSlug(slug) : slug;
    if (["muse", "devices", "models", "build"].includes(section) && device) {
      if (Object.hasOwn(cards, device)) return device;
      if (Object.hasOwn(cards, "devices/" + device)) return "devices/" + device;
    }
    if (Object.hasOwn(cards, section + "/" + slug)) return section + "/" + slug;
  }
  if (Object.hasOwn(cards, section)) return section;
  return section === "build" ? "builds" : "home";
}

export function pageMetadata(title: string, description: string, path: string, image?: ShareImage): Metadata {
  const ja = path === "/ja" || path.startsWith("/ja/");
  const key = cardKey(ja ? path.slice(3) : path);
  const subject = cards[key];
  const share = image ?? {
    url: `/social/${ja ? "ja" : "en"}/${key}.jpg`, width: 1200, height: 630, type: "image/jpeg",
    alt: subject ? (ja ? `${subject} の3Dレンダリング` : `3D rendering of ${subject}`) : title,
  };
  return {
    title,
    description,
    alternates: { canonical: path, languages: languageAlternates(path) },
    openGraph: {
      title, description, url: path, type: "website", siteName: "Hackshop",
      locale: ja ? "ja_JP" : "en_US", alternateLocale: ja ? "en_US" : "ja_JP", images: [share],
    },
    twitter: {
      card: "summary_large_image", site: "@hackshopdev", title, description,
      images: [{ url: share.url, alt: share.alt, width: share.width, height: share.height }],
    },
  };
}
