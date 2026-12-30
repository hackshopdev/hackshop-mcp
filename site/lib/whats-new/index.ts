import buildGuides from "@/build-guides.json";
import { firmwareTitle } from "@/app/ja/firmware/ContentFirmware";
import { categories, recordTitle } from "@/app/ja/reverse-engineering/ContentEvidence";
import { toolCopy } from "@/app/ja/tools/UtilitiesDirectory";
import { boardPath } from "@/lib/board-slugs";
import { loadCatalog } from "@/lib/catalog";
import { buildHref, COMMUNITY_BUILDS } from "@/lib/community/builds";
import { SETUPS_JA } from "@/lib/community/setups-ja";
import { categoryName } from "@/lib/device-categories";
import { allFirmwarePlaybooks } from "@/lib/firmware-pages";
import { allReverseEngineeringExamples } from "@/lib/reverse-engineering-pages";
import { copyFor, guides } from "@/lib/robot-guides";
import { SEO_SITE_URL } from "@/lib/seo-schema";
import * as sticky from "@/lib/sticky-calendar";
import { teardownPicture } from "@/lib/teardown-picture";
import { originalTile, setupTile } from "@/lib/tile-media";
import { TOOLS } from "@/lib/tools/catalog";
import { formatUsdRange } from "@/lib/tools/sources";
import type { Locale } from "@/lib/ui/nav";
import { KITS, kitPath, posterUrl } from "@/lib/workbench";
import added from "./added.json";

// What was added to the library, newest first: the /new page, its RSS feeds
// and the strip on the home page. Dates are in added.json, written by
// scripts/stamp-added.mjs when `npm run sync-data` runs.

export const KINDS = {
  device: { en: "Device", ja: "機器" },
  hack: { en: "Teardown or hack", ja: "分解・解析事例" },
  guide: { en: "Build guide", ja: "製作ガイド" },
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
  /** Set on the Japanese page when the title or text only exists in English. */
  titleLang?: "en";
  textLang?: "en";
  picture?: { src: string; srcSet?: string; width: number; height: number };
}

const DAY = 86_400_000;
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The first sentence, or a clean cut when it runs long. */
function lead(text: string): string {
  const first = /^.+?[.!?](?=\s+[A-Z]|$)/.exec(text)?.[0] ?? text;
  return first.length > 170 ? first.slice(0, 169).replace(/[\s,;:]+\S*$/, "") + "…" : first;
}

function dateOf(kind: Exclude<NewKind, "tool">, id: string): string | undefined {
  return (added[kind] as Record<string, string>)[id];
}

type Undated = Omit<NewItem, "added"> & { added: string | undefined };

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
    text: ja ? build.keywords_ja.slice(0, 2).join("・") : lead(build.summary),
    picture: setupTile(build.id),
    ...(ja && !SETUPS_JA[build.id] ? { titleLang: "en" as const } : {}),
  }));
}

/** Everything in the library, newest first. Same-day entries go device, hack, guide, tool, firmware, community. */
export function newItems(locale: Locale): NewItem[] {
  return [devices, hacks, buildGuideItems, tools, firmware, community]
    .flatMap((list) => list(locale))
    .filter((item): item is NewItem => item.added !== undefined)
    .sort((a, b) => (a.added < b.added ? 1 : a.added > b.added ? -1 : 0));
}

export function newestAdded(): string {
  return newItems("en")[0].added;
}

export interface NewWeek {
  /** The Monday the week starts on. */
  start: string;
  items: NewItem[];
}

const WEEKS_SHOWN = 8;

/** The last seven days, then the calendar weeks before that, back to eight weeks ago. */
export function groupByWeek(items: NewItem[], now: Date): { thisWeek: NewItem[]; earlier: NewWeek[] } {
  const today = day(isoDay(now.getTime()));
  const age = (item: NewItem) => (today - day(item.added)) / DAY;
  const weeks = new Map<string, NewItem[]>();
  for (const item of items) {
    if (age(item) <= 7 || age(item) > WEEKS_SHOWN * 7) continue;
    const time = day(item.added);
    const monday = isoDay(time - ((new Date(time).getUTCDay() + 6) % 7) * DAY);
    weeks.set(monday, [...(weeks.get(monday) ?? []), item]);
  }
  return { thisWeek: items.filter((item) => age(item) <= 7), earlier: [...weeks].map(([start, list]) => ({ start, items: list })) };
}

const formatter = (locale: Locale) =>
  new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-US", { month: "long", day: "numeric", timeZone: "UTC" });

export function dayLabel(iso: string, locale: Locale): string {
  return formatter(locale).format(day(iso));
}

/** "December 14 to 20" or "12月14日～20日"; both months when the week spans two. */
export function weekLabel(start: string, locale: Locale): string {
  const end = isoDay(day(start) + 6 * DAY);
  const last = start.slice(0, 7) === end.slice(0, 7)
    ? `${Number(end.slice(8))}${locale === "ja" ? "日" : ""}` : dayLabel(end, locale);
  return `${dayLabel(start, locale)}${locale === "ja" ? "～" : " to "}${last}`;
}
