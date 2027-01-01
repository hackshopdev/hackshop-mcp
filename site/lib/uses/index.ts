import type { Stock } from "@/lib/ui/stock";
import type { Metadata, MetadataRoute } from "next";
import catalogJson from "../../catalog.json";
import { retailerLabel } from "../build-plan/buy-links";
import { japaneseSellersFor, yen } from "../japanese-sellers";
import { pageMetadata, type ShareImage } from "../page-metadata";
import { SEO_SITE_URL } from "../seo-schema";
import { communityCredit, type CommunityCredit, type UsesLocale } from "./community";
import { replyFor, REPLIES_ADDED } from "../use-cases/replies";
import { USE_CASES, useCaseFor, type UseCase, type UseSlug, type UsesLink } from "./data";

const usd = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

export * from "./data";
export { COMMUNITY_RECORDS, communityCredit, creditField, type CommunityCredit, type UsesLocale } from "./community";

export const USES_PUBLISHED = "2026-12-15";
export const USES_INDEX = { en: "/uses", ja: "/ja/uses" } as const;
/** The senses page (built alongside /uses). */
export const BODY_PATHS = { en: "/body", ja: "/ja/body" } as const;

export const INDEX_COPY = {
  en: {
    title: "Put your AI on something.",
    metaTitle: "Put your AI on something: 13 gadgets to build · Hackshop",
    description:
      "Start with what you want your AI to do, then pick the hardware. Thirteen builds with the board, the price, the steps and real projects by other makers.",
    intro:
      "Start with what you want the AI to do for you, then work back to the hardware. Each page has the board, the price, the build steps and real projects by other makers.",
  },
  ja: {
    title: "AIを、モノに。",
    metaTitle: "AIを、モノに。身の回りに置けるAIガジェット13選 · Hackshop",
    description:
      "AIに何をしてほしいかから始めて、ハードウェアを選びます。ボード、価格、作り方、ほかのメイカーの作例をまとめた13の使い方。",
    intro:
      "AIに何をしてほしいかから始めて、必要なハードウェアへさかのぼります。各ページに、ボード、価格、作り方、ほかのメイカーによる実例をまとめました。",
  },
} as const;

export function usePath(slug: UseSlug, locale: UsesLocale): string {
  return (locale === "ja" ? "/ja/uses/" : "/uses/") + slug;
}

/** Site path in the page's language, or the URL itself when external. */
export function localHref(link: Pick<UsesLink, "href" | "localized">, locale: UsesLocale): string {
  if (/^https?:\/\//.test(link.href)) return link.href;
  return locale === "ja" && link.localized !== false ? "/ja" + link.href : link.href;
}
export const isExternal = (href: string) => /^https?:\/\//.test(href);

// ---------------------------------------------------------------- hardware

interface CatalogDevice {
  id: string;
  name: string;
  last_verified?: string;
  est_used_price_usd_min?: number | null;
  est_used_price_usd_max?: number | null;
  price_checked?: string;
  stock?: { status: string; checked: string };
  est_setup_hours_min?: number | null;
  est_setup_hours_max?: number | null;
  buy_url?: string | null;
  firmware_links?: string[];
}
const catalog = catalogJson as CatalogDevice[];

export function catalogDevice(id: string): CatalogDevice | undefined {
  return catalog.find((d) => d.id === id);
}

export interface UseHardware {
  /** No catalog id when a firmware target is only available upstream. */
  id: string | null;
  name: string;
  /** "US$45" or "US$69–79"; null when the catalog has no price. */
  priceUsd: string | null;
  checked: string | null;
  /** Set when the seller page said the board can't be bought new. */
  stock: { endOfLife: boolean; checked: string } | null;
  buyUrl: string | null;
  seller: string | null;
  /** "1–3 hours" from the catalog; null when it has no estimate. */
  hours: { min: number; max: number } | null;
}

/**
 * Catalog names carry a long generation tag ("Amazon Echo Show 5 (2nd
 * Generation, 2021)") while the /uses copy says "(2nd gen)" / "（第2世代）".
 * Shorten it so a card and its page name the device the same way.
 */
const ordinalSuffix = (n: number) =>
  n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
export function shortHardwareName(name: string, locale: UsesLocale = "en"): string {
  return name.replace(/\s*\((\d+)(?:st|nd|rd|th) Generation(?:, \d{4})?\)/, (_, n: string) =>
    locale === "ja" ? `（第${n}世代）` : ` (${n}${ordinalSuffix(Number(n))} gen)`,
  );
}

export function hardwareFor(id: string, locale: UsesLocale = "en"): UseHardware {
  const device = catalogDevice(id);
  if (!device) throw new Error(`${id} is not in catalog.json`);
  const min = device.est_used_price_usd_min ?? null;
  const max = device.est_used_price_usd_max ?? null;
  const low = min ?? max;
  const high = max ?? min;
  const priceUsd = low == null || high == null ? null : low === high ? `US$${usd(low)}` : `US$${usd(low)}–${usd(high)}`;
  const hMin = device.est_setup_hours_min ?? null;
  const hMax = device.est_setup_hours_max ?? hMin;
  return {
    id,
    name: shortHardwareName(device.name, locale),
    priceUsd,
    checked: priceUsd ? device.price_checked ?? device.last_verified ?? null : null,
    stock: device.stock ? { endOfLife: device.stock.status === "end_of_life", checked: device.stock.checked } : null,
    buyUrl: device.buy_url ?? null,
    seller: device.buy_url ? retailerLabel(device.buy_url) : null,
    hours: hMin != null && hMax != null ? { min: hMin, max: hMax } : null,
  };
}

/** Use the firmware's actual target. Don't inherit the price or shop of a similar model used in the illustration. */
export function useCaseHardware(useCase: Pick<UseCase, "featured" | "buy" | "referenceBoard">, locale: UsesLocale = "en"): UseHardware {
  const hardware = hardwareFor(useCase.featured, locale);
  if (useCase.referenceBoard) return {
    id: null, name: useCase.referenceBoard, priceUsd: null, checked: null, stock: null,
    buyUrl: null, seller: null, hours: null,
  };
  if (!useCase.buy) return hardware;
  const { url, priceUsd, checked } = useCase.buy;
  return { ...hardware, priceUsd: `US$${usd(priceUsd)}`, checked, stock: null, buyUrl: url, seller: retailerLabel(url) };
}

/**
 * Short board price for a card or fact row. Japanese pages use the checked
 * Japanese shop price (tax included) when japanese-sellers.ts has one, the
 * same source the /ja/uses/<slug> price box uses; otherwise the US-dollar
 * catalog figure, labelled as approximate and in dollars, never converted.
 * With no price: a used device (no buy link) says the price varies.
 */
/**
 * Stock for the shop whose price boardPriceLabel shows: the Japanese shop on
 * /ja when there is one, else the catalog's seller.
 */
export function priceStock(id: string, locale: UsesLocale): Stock {
  const seller = locale === "ja" ? japaneseSellersFor(id)[0] : undefined;
  if (seller) return seller.inStock ? null : { status: "out_of_stock", checked: seller.checked };
  const { stock } = hardwareFor(id, locale);
  return stock && { status: stock.endOfLife ? "end_of_life" : "out_of_stock", checked: stock.checked };
}

export function boardPriceLabel(id: string, locale: UsesLocale): string {
  const hardware = hardwareFor(id);
  const used = !hardware.buyUrl;
  if (locale === "ja") {
    const seller = japaneseSellersFor(id)[0];
    if (seller) return `${yen(seller.priceJpy)}（税込）`;
    if (hardware.priceUsd) return `約${hardware.priceUsd}（米ドル）`;
    return used ? "中古・価格は変動" : "価格は未確認";
  }
  return hardware.priceUsd ?? (used ? "Used, price varies" : "Price not checked");
}

/**
 * The board price a use case shows on its card and hero: the catalog or
 * Japanese shop price when there is one, else the use case's own priceNote
 * (a dated seller listing), else boardPriceLabel's fallback.
 */
export function useCasePriceLabel(useCase: Pick<UseCase, "featured" | "priceNote" | "buy" | "referenceBoard">, locale: UsesLocale): string {
  if (useCase.referenceBoard) return locale === "ja" ? "初代モデル用" : "Original model only";
  const hardware = useCaseHardware(useCase);
  const hasPrice = Boolean(hardware.priceUsd) || (locale === "ja" && japaneseSellersFor(useCase.featured).length > 0);
  if (!hasPrice && useCase.priceNote) return useCase.priceNote.short[locale];
  if (useCase.buy && !(locale === "ja" && japaneseSellersFor(useCase.featured).length > 0)) {
    return locale === "ja" ? `約${hardware.priceUsd}（米ドル）` : hardware.priceUsd!;
  }
  return boardPriceLabel(useCase.featured, locale);
}

export function hoursLabel(hours: UseHardware["hours"], locale: UsesLocale): string {
  if (!hours) return locale === "ja" ? "目安なし" : "Not timed yet";
  const range = hours.min === hours.max ? `${hours.min}` : `${hours.min}–${hours.max}`;
  return locale === "ja" ? `約${range}時間` : `About ${range} hour${hours.max === 1 ? "" : "s"}`;
}

export const DIFFICULTY_TEXT: Record<UseCase["difficulty"]["level"], Record<UsesLocale, string>> = {
  green: { en: "Beginner", ja: "初心者向け" },
  blue: { en: "Intermediate", ja: "中級者向け" },
  black: { en: "Expert", ja: "上級者向け" },
};

export function creditsFor(useCase: UseCase): CommunityCredit[] {
  return useCase.community.map(communityCredit);
}

export function relatedUses(useCase: UseCase): UseCase[] {
  return useCase.related.map((slug) => {
    const found = useCaseFor(slug);
    if (!found) throw new Error(`Unknown related use ${slug}`);
    return found;
  });
}

// ---------------------------------------------------------------- make this

export interface DeviceProject {
  useCase: UseCase;
  /** The device is the project's featured board (false: a listed alternative). */
  featured: boolean;
  alternative?: UseCase["alternatives"][number];
}

/**
 * The /uses projects a device can make, for the "Make this" block on board,
 * build, device and firmware pages: projects that feature the device first,
 * then those that list it as an alternative, each in /uses order.
 */
export function projectsForDevice(deviceId: string): DeviceProject[] {
  const featured = USE_CASES.filter((u) => !u.referenceBoard && u.featured === deviceId)
    .map((useCase) => ({ useCase, featured: true }));
  const alternatives = USE_CASES.flatMap(useCase => {
    const alternative = useCase.alternatives.find(a => a.device === deviceId && a.fit !== "comparison");
    return useCase.featured !== deviceId && alternative ? [{ useCase, featured: false, alternative }] : [];
  });
  return [...featured, ...alternatives];
}

/** Field guides that are about one project: the article links to its /uses page near the top. */
export const ARTICLE_PROJECTS: Readonly<Record<string, readonly UseSlug[]>> = {
  "muse-family-calendar-e-paper": ["fridge-calendar"],
};

/** Projects for several devices (a firmware playbook or library record), without repeats. */
export function projectsForDevices(deviceIds: readonly string[]): DeviceProject[] {
  const projects = new Map<UseSlug, DeviceProject>();
  for (const id of deviceIds) {
    for (const project of projectsForDevice(id)) {
      const slug = project.useCase.slug;
      if (project.featured || !projects.has(slug)) projects.set(slug, project);
    }
  }
  return [...projects.values()];
}

// ---------------------------------------------------------------- home projects

/**
 * The project cards near the top of the home page, in order. Chosen for
 * appeal and range: a screen, a buddy, a signal, paper, a new board, a
 * sensor, a hack and a pocket device. Every fact on a card comes from the
 * use case and catalog.json, the same sources the /uses pages read.
 */
export const HOME_PROJECTS: readonly UseSlug[] = [
  "fridge-calendar",
  "desk-buddy",
  "claude-lamp",
  "morning-printer",
  "pocket-muse-phone",
  "room-air-sensor",
  "plane-radar",
  "muse-stopwatch",
];

const MUSE_SDK_LINK = "github.com/meta/muse-gadget-sdk";

/**
 * Where to buy the featured board, matching the price the card shows: on
 * /ja the first checked Japanese shop when there is one, otherwise the
 * catalog's seller link. Null when there is no seller link (a used device,
 * or a listing that has gone). Never an affiliate or search link.
 */
export function projectBuyLink(useCase: Pick<UseCase, "featured" | "buy" | "referenceBoard">, locale: UsesLocale): { href: string; seller: string } | null {
  if (useCase.referenceBoard) return null;
  if (locale === "ja") {
    const shop = japaneseSellersFor(useCase.featured)[0];
    if (shop) return { href: shop.url, seller: shop.seller };
  }
  const hardware = useCaseHardware(useCase);
  return hardware.buyUrl && hardware.seller ? { href: hardware.buyUrl, seller: hardware.seller } : null;
}

/**
 * The firmware or source code a project runs: the use case's own GitHub
 * build link when it has one (claude-desktop-buddy, AWTRIX NG, a CYD repo),
 * otherwise the Muse Gadget SDK link the catalog lists for the featured board.
 * Null when the data has neither.
 */
export function projectSourceLink(useCase: Pick<UseCase, "build" | "featured">): string | null {
  const own = useCase.build.find((link) => /^https:\/\/github\.com\//.test(link.href));
  if (own) return own.href;
  return catalogDevice(useCase.featured)?.firmware_links?.find((link) => link.includes(MUSE_SDK_LINK)) ?? null;
}

export interface ProjectCard {
  slug: UseSlug;
  title: string;
  sentence: string;
  board: string;
  price: string;
  experimental: boolean;
  href: string;
  image: { src: string; width: number; height: number; alt: string };
  credit: { text: string; href: string } | null;
  buy: { href: string; seller: string } | null;
  source: string | null;
}

export function projectCard(useCase: UseCase, locale: UsesLocale): ProjectCard {
  return {
    slug: useCase.slug,
    title: useCase.projectTitle[locale],
    sentence: useCase.tagline[locale],
    board: useCaseHardware(useCase, locale).name,
    price: useCasePriceLabel(useCase, locale),
    experimental: useCase.experimental === true,
    href: usePath(useCase.slug, locale),
    image: {
      src: useCase.image.poster,
      width: useCase.image.posterWidth,
      height: Math.round((useCase.image.posterWidth * useCase.image.height) / useCase.image.width),
      alt: useCase.image.alt[locale],
    },
    credit: useCase.image.credit ? { text: useCase.image.credit.text[locale], href: useCase.image.credit.href } : null,
    buy: projectBuyLink(useCase, locale),
    source: projectSourceLink(useCase),
  };
}

export function homeProjectCards(locale: UsesLocale): ProjectCard[] {
  return HOME_PROJECTS.map((slug) => {
    const useCase = useCaseFor(slug);
    if (!useCase) throw new Error(`Unknown home project ${slug}`);
    return projectCard(useCase, locale);
  });
}

// ---------------------------------------------------------------- sharing

export type ShareNetwork = "x" | "line";

/** The page URL a share carries, tagged so visits from shares are counted. */
export function shareTarget(path: string, network: ShareNetwork, campaign: string): string {
  const url = new URL(SEO_SITE_URL + path);
  url.searchParams.set("utm_source", network);
  url.searchParams.set("utm_medium", "social");
  url.searchParams.set("utm_campaign", campaign);
  return url.toString();
}

export function shareLinks(path: string, text: string, campaign: string): Record<ShareNetwork, string> {
  const x = new URL("https://twitter.com/intent/tweet");
  x.searchParams.set("text", text);
  x.searchParams.set("url", shareTarget(path, "x", campaign));
  const line = new URL("https://social-plugins.line.me/lineit/share");
  line.searchParams.set("url", shareTarget(path, "line", campaign));
  return { x: x.toString(), line: line.toString() };
}

export const useCampaign = (slug: UseSlug | "index") => `uses_${slug}`;

// ---------------------------------------------------------------- metadata

/** Each project's own share card: its concept image next to the project name. */
function socialImage(useCase: UseCase, locale: UsesLocale): ShareImage {
  return { url: `/social/${locale}/uses/${useCase.slug}.jpg`, width: 1200, height: 630, type: "image/jpeg", alt: useCase.image.alt[locale] };
}

function withAlternates(meta: Metadata, en: string, ja: string, locale: UsesLocale): Metadata {
  return {
    ...meta,
    alternates: { canonical: locale === "ja" ? ja : en, languages: { en, ja, "x-default": en } },
  };
}

export function usesIndexMetadata(locale: UsesLocale): Metadata {
  const copy = INDEX_COPY[locale];
  const image: ShareImage = {
    url: `/social/${locale}/home.jpg`, width: 1200, height: 630, type: "image/jpeg",
    alt: useCaseFor("fridge-calendar")!.image.alt[locale],
  };
  return withAlternates(pageMetadata(copy.metaTitle, copy.description, USES_INDEX[locale], image), USES_INDEX.en, USES_INDEX.ja, locale);
}

export function useCaseMetadata(useCase: UseCase, locale: UsesLocale): Metadata {
  const image = socialImage(useCase, locale);
  return withAlternates(
    pageMetadata(useCase.metaTitle[locale], useCase.description[locale], usePath(useCase.slug, locale), image),
    usePath(useCase.slug, "en"),
    usePath(useCase.slug, "ja"),
    locale,
  );
}

// ---------------------------------------------------------------- JSON-LD

const HOME = { en: "Home", ja: "ホーム" };
const USES_CRUMB = { en: "Uses", ja: "活用例" };

export function usesIndexJsonLd(locale: UsesLocale) {
  const url = SEO_SITE_URL + USES_INDEX[locale];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": url + "#webpage",
        name: INDEX_COPY[locale].title,
        description: INDEX_COPY[locale].description,
        url,
        inLanguage: locale,
        mainEntity: { "@id": url + "#item-list" },
      },
      {
        "@type": "ItemList",
        "@id": url + "#item-list",
        numberOfItems: USE_CASES.length,
        itemListElement: USE_CASES.map((u, i) => ({
          "@type": "ListItem", position: i + 1, name: u.title[locale], url: SEO_SITE_URL + usePath(u.slug, locale),
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: HOME[locale], item: SEO_SITE_URL + (locale === "ja" ? "/ja" : "/") },
          { "@type": "ListItem", position: 2, name: USES_CRUMB[locale], item: url },
        ],
      },
    ],
  };
}

const PROJECTS_UPDATED = "2026-12-31";
const revisedArticles: readonly UseSlug[] = [
  "morning-printer", "claude-lamp", "old-echo-muse-speaker", "agent-status-board", "plane-radar", "touchscreen-chess",
];
const articleUpdated = (slug: UseSlug) => replyFor(slug)
  ? REPLIES_ADDED : revisedArticles.includes(slug) ? PROJECTS_UPDATED : USES_PUBLISHED;

export function useCaseJsonLd(useCase: UseCase, locale: UsesLocale) {
  const url = SEO_SITE_URL + usePath(useCase.slug, locale);
  const hardware = useCaseHardware(useCase, locale);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": url + "#article",
        headline: useCase.title[locale],
        description: useCase.description[locale],
        url,
        inLanguage: locale,
        datePublished: USES_PUBLISHED,
        dateModified: articleUpdated(useCase.slug),
        image: SEO_SITE_URL + useCase.image.src,
        author: { "@type": "Organization", name: "Hackshop", url: SEO_SITE_URL },
        publisher: { "@type": "Organization", name: "Hackshop", url: SEO_SITE_URL },
        // This article names the hardware, but makes no product offer or review.
        about: { "@type": "Thing", name: hardware.name },
        mentions: creditsFor(useCase).map((c) => ({ "@type": "CreativeWork", url: c.url, author: { "@type": "Person", name: c.author } })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: HOME[locale], item: SEO_SITE_URL + (locale === "ja" ? "/ja" : "/") },
          { "@type": "ListItem", position: 2, name: USES_CRUMB[locale], item: SEO_SITE_URL + USES_INDEX[locale] },
          { "@type": "ListItem", position: 3, name: useCase.title[locale], item: url },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------- sitemap

/** /uses, every use page and /body, each as an English and Japanese pair. */
export function usesSitemapEntries(): MetadataRoute.Sitemap {
  const pairs = [
    { ...USES_INDEX, priority: 0.86, updated: PROJECTS_UPDATED },
    ...USE_CASES.map((u) => ({
      en: usePath(u.slug, "en"), ja: usePath(u.slug, "ja"), priority: 0.82, updated: articleUpdated(u.slug),
    })),
    { ...BODY_PATHS, priority: 0.8, updated: PROJECTS_UPDATED },
  ];
  return pairs.flatMap(({ en, ja, priority, updated }) => {
    const alternates = { languages: { en: SEO_SITE_URL + en, ja: SEO_SITE_URL + ja, "x-default": SEO_SITE_URL + en } };
    const base = { lastModified: new Date(updated), changeFrequency: "monthly" as const, priority, alternates };
    return [{ url: SEO_SITE_URL + en, ...base }, { url: SEO_SITE_URL + ja, ...base }];
  });
}

/** Every URL IndexNow should hear about, English first. */
export function usesIndexNowUrls(): string[] {
  return usesSitemapEntries().map((e) => e.url);
}
