import { newDevices } from "../directory";
import { illustration } from "../directory-ui";
import buildGuides from "@/build-guides.json";
import { firmwareTitle } from "@/app/ja/firmware/ContentFirmware";
import { editorialCopy } from "@/app/ja/resources/ContentEditorial";
import { categories, recordTitle } from "@/app/ja/reverse-engineering/ContentEvidence";
import { toolCopy } from "@/app/ja/tools/UtilitiesDirectory";
import { boardPath } from "@/lib/board-slugs";
import { loadCatalog } from "@/lib/catalog";
import { buildHref, buildLevel, COMMUNITY_BUILDS } from "@/lib/community/builds";
import { SETUPS_JA } from "@/lib/community/setups-ja";
import { categoryName } from "@/lib/device-categories";
import { editorialPosts } from "@/lib/editorial";
import { allFirmwarePlaybooks } from "@/lib/firmware-pages";
import { guideShortcuts } from "@/lib/japanese/guide-shortcuts";
import { japaneseOriginals } from "@/lib/japanese/originals";
import { allReverseEngineeringExamples } from "@/lib/reverse-engineering-pages";
import { copyFor, guides } from "@/lib/robot-guides";
import { SEO_SITE_URL } from "@/lib/seo-schema";
import * as sticky from "@/lib/sticky-calendar";
import { teardownPicture } from "@/lib/teardown-picture";
import { originalTile, setupTile } from "@/lib/tile-media";
import { TOOLS } from "@/lib/tools/catalog";
import { formatUsdRange } from "@/lib/tools/sources";
import type { Locale } from "@/lib/ui/nav";
import { guideImage, guideList, PUBLISHED } from "@/lib/use-cases/guides";
import { KITS, kitPath, posterUrl } from "@/lib/workbench";
import added from "./added.json";

// What was added to the library, newest first: the /new page, its RSS feeds
// and the strip on the home page. Articles and tools have publication dates.
// scripts/stamp-added.mjs records the rest in added.json during sync-data.

export const KINDS = {
  device: { en: "Device", ja: "機器" },
  hack: { en: "Teardown or hack", ja: "分解・解析事例" },
  guide: { en: "Build guide", ja: "製作ガイド" },
  article: { en: "Field guide", ja: "解説記事" },
  tool: { en: "Free tool", ja: "無料ツール" },
  firmware: { en: "Firmware playbook", ja: "ファームウェア資料" },
  community: { en: "Community build", ja: "みんなの作例" },
} as const;
export type NewKind = keyof typeof KINDS;

export interface NewItem {
  kind: NewKind;
  id: string;
  /** ISO day it joined the library. */
  added: string;
  title: string;
  /** Site path in the page's language. */
  href: string;
  text: string;
  /** An exterior study with no compatible build plan. */
  referenceModel?: boolean;
  /** Only full community setups have individual pages with steps. */
  level?: string;
  /** Set on the Japanese page when the title or text only exists in English. */
  titleLang?: "en";
  textLang?: "en";
  picture?: { src: string; srcSet?: string; width: number; height: number; concept?: boolean; credit?: { href: string; label: string } };
}

const DAY = 86_400_000;
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The first sentence, or a clean cut when it runs long. */
function lead(text: string): string {
  const first = /^.+?[.!?](?=\s+[A-Z]|$)/.exec(text)?.[0] ?? text;
  return first.length > 170 ? first.slice(0, 169).replace(/[\s,;:]+\S*$/, "") + "…" : first;
}

function dateOf(kind: keyof typeof added, id: string): string | undefined {
  return (added[kind] as Record<string, string>)[id];
}

type Undated = Omit<NewItem, "added"> & { added: string | undefined };

/** Feature the five interactive studies without flooding the feed with every
 * reference profile released the same day. Verification dates are separate. */
function newModels(locale: Locale): Undated[] {
  const featured = ["reachy-mini-wireless", "brilliant-labs-halo", "seeed-respeaker-clip", "omi-pendant", "xgo-duck"];
  return featured.flatMap(id => {
    const d = newDevices.find(item => item.id === id && item.hasModel);
    return d ? [{
      kind:"device" as const, referenceModel:true, id:d.id, added:"2026-12-31", title:d.name, text:d.summary[locale],
      href:(locale === "ja" ? "/ja" : "") + "/devices/" + id,
      picture:{src:illustration(d),width:640,height:480,concept:true},
    }] : [];
  });
}

function devices(locale: Locale): Undated[] {
  return loadCatalog().devices.map((device) => {
    const min = device.est_used_price_usd_min;
    const max = device.est_used_price_usd_max;
    const price = min != null && max != null ? formatUsdRange(min, max) : "";
    const facts = [categoryName(device.category, locale), price].filter(Boolean).join("\u00a0· ");
    return {
      kind: "device", id: device.id, added: dateOf("device", device.id), title: device.name,
      href: (locale === "ja" ? "/ja" : "") + (boardPath(device.id) ?? `/devices/${device.id}`),
      text: facts, picture: originalTile(device.id),
    };
  });
}

function hacks(locale: Locale): Undated[] {
  const ja = locale === "ja";
  return allReverseEngineeringExamples().map((example) => ({
    kind: "hack", id: example.id, added: dateOf("hack", example.id) ?? example.last_verified,
    title: ja ? recordTitle(example) : example.title,
    href: `${ja ? "/ja" : ""}/reverse-engineering/${example.id}`,
    text: ja ? `${categories[example.category]} ／ ${example.device_name}` : lead(example.summary),
    picture: teardownPicture(example),
  }));
}

function buildGuideItems(locale: Locale): Undated[] {
  const ja = locale === "ja";
  return buildGuides.map((entry): Undated => {
    const path = entry.url.replace(SEO_SITE_URL, "");
    const base = { kind: "guide" as const, id: entry.id, added: dateOf("guide", entry.id) };
    const guide = guides.find((item) => path === `/guides/${item.slug}`);
    if (guide) {
      const copy = copyFor(guide, locale);
      return { ...base, title: copy.title, href: (ja ? "/ja" : "") + path, text: ja ? copy.activity : lead(entry.summary),
        picture: { src: guide.proof.demo_video.poster_href, width: 1920, height: 1080 } };
    }
    if (path === sticky.guide) {
      return { ...base, title: ja ? "Stickyで作る家族カレンダー" : entry.title, href: (ja ? "/ja" : "") + path,
        text: ja ? sticky.metadataCopy.ja.description : lead(entry.summary), picture: originalTile(sticky.device) };
    }
    // The 3D workbench has no Japanese edition.
    const kit = KITS.find((item) => path === kitPath(item));
    return { ...base, title: entry.title, href: path, text: lead(entry.summary),
      ...(ja ? { titleLang: "en" as const, textLang: "en" as const } : {}),
      ...(kit ? { picture: { src: posterUrl(kit), width: 1200, height: 900 } } : {}) };
  });
}

function tools(locale: Locale): Undated[] {
  const ja = locale === "ja";
  return TOOLS.map((tool) => ({
    kind: "tool", id: tool.slug, added: tool.added,
    title: ja ? toolCopy[tool.slug]?.[0] ?? tool.name : tool.name,
    href: (ja ? "/ja" : "") + tool.path,
    text: ja ? toolCopy[tool.slug]?.[1] ?? "" : tool.blurb,
  }));
}

function useCases(locale: Locale): NewItem[] {
  return guideList(locale).map(({ slug, href, title, text }) => {
    const { poster, posterWidth, width, height, credit } = guideImage(slug);
    return {
      kind: "article", id: slug, added: PUBLISHED, title, href, text,
      picture: { src: poster, width: posterWidth, height: posterWidth * height / width, concept: true,
        credit: credit && { href: credit.href, label: credit.text[locale] } },
    };
  });
}

function articles(locale: Locale): NewItem[] {
  const ja = locale === "ja";
  const shared = editorialPosts.map((post): NewItem => {
    const copy = ja ? editorialCopy(post) : undefined;
    return {
      kind: "article", id: post.slug, added: post.publishedAt,
      href: `${ja ? "/ja" : ""}/resources/${post.slug}`,
      title: copy?.title ?? post.title, text: copy?.summary ?? post.description,
    };
  });
  if (!ja) return shared;
  const originals = japaneseOriginals.map((post): NewItem => {
    const href = "/ja/resources/" + post.slug;
    // Use the pictured board only where the guide links a specific build plan.
    const plan = guideShortcuts.get(href)?.links.find((link) => link.choice === "plan");
    const device = plan?.href.match(/^\/ja\/build\/([\w-]+)$/)?.[1];
    return {
      kind: "article", id: post.slug, added: post.publishedAt, href,
      title: post.title, text: post.summary, picture: device ? originalTile(device) : undefined,
    };
  });
  return [...originals, ...shared];
}

function firmware(locale: Locale): Undated[] {
  const ja = locale === "ja";
  return allFirmwarePlaybooks().map((playbook) => ({
    kind: "firmware", id: playbook.id, added: dateOf("firmware", playbook.id),
    title: ja ? firmwareTitle(playbook) : playbook.title,
    href: `${ja ? "/ja" : ""}/firmware/${playbook.id}`,
    text: ja ? playbook.targets[0]?.marketing_name ?? "" : lead(playbook.summary),
    picture: originalTile(playbook.device_id),
  }));
}

function community(locale: Locale): Undated[] {
  const ja = locale === "ja";
  return COMMUNITY_BUILDS.map((build) => ({
    kind: "community", id: build.id, added: dateOf("community", build.id),
    title: (ja && SETUPS_JA[build.id]?.title) || build.title,
    href: buildHref(build, locale),
    text: ja ? SETUPS_JA[build.id]?.result ?? build.keywords_ja.slice(0, 2).join("・") : build.setup?.result ?? lead(build.summary),
    level: build.setup ? buildLevel(build, locale) : undefined,
    picture: setupTile(build.id),
    ...(ja && !SETUPS_JA[build.id] ? { titleLang: "en" as const } : {}),
  }));
}

/** Published entries only. Stable ties follow the order of the collections. */
export function newItems(locale: Locale, now = new Date()): NewItem[] {
  const today = isoDay(now.getTime());
  return [newModels, useCases, devices, hacks, buildGuideItems, articles, tools, firmware, community]
    .flatMap((list) => list(locale))
    .filter((item): item is NewItem => item.added !== undefined && item.added <= today)
    .sort((a, b) => (a.added < b.added ? 1 : a.added > b.added ? -1 : 0));
}

export function newestAdded(): string {
  return newItems("en")[0].added;
}

export interface NewWeek {
  /** Monday to Sunday, clipped to avoid overlap with the rolling seven days. */
  start: string;
  end: string;
  items: NewItem[];
}

const WEEKS_SHOWN = 8;

/** The last seven days, then the calendar weeks before that, back to eight weeks ago. */
export function groupByWeek(items: NewItem[], now: Date): { thisWeek: NewItem[]; earlier: NewWeek[] } {
  const today = day(isoDay(now.getTime()));
  const first = today - (WEEKS_SHOWN * 7 - 1) * DAY;
  const thisWeek: NewItem[] = [];
  const weeks = new Map<number, NewWeek>();
  for (const item of items) {
    const time = day(item.added);
    if (time > today || time < first) continue;
    if (time > today - 7 * DAY) {
      thisWeek.push(item);
      continue;
    }
    const monday = time - ((new Date(time).getUTCDay() + 6) % 7) * DAY;
    if (!weeks.has(monday)) {
      weeks.set(monday, {
        start: isoDay(Math.max(monday, first)), end: isoDay(Math.min(monday + 6 * DAY, today - 7 * DAY)), items: [],
      });
    }
    weeks.get(monday)!.items.push(item);
  }
  return { thisWeek, earlier: [...weeks.values()] };
}

const formatter = (locale: Locale) =>
  new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-US", { month: "long", day: "numeric", timeZone: "UTC" });

export function dayLabel(iso: string, locale: Locale): string {
  return formatter(locale).format(day(iso));
}

/** "December 14 to 20" or "12月14日～20日"; both months when the week spans two. */
export function weekLabel(start: string, locale: Locale, end = isoDay(day(start) + 6 * DAY)): string {
  if (start === end) return dayLabel(start, locale);
  const last = start.slice(0, 7) === end.slice(0, 7)
    ? `${Number(end.slice(8))}${locale === "ja" ? "日" : ""}` : dayLabel(end, locale);
  return `${dayLabel(start, locale)}${locale === "ja" ? "～" : " to "}${last}`;
}
