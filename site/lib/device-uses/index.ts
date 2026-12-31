import "server-only";
import { evidence, recordDescription, recordTitle } from "../../app/ja/reverse-engineering/ContentEvidence";
import { loadCatalog } from "../catalog";
import { buildHref, COMMUNITY_BUILDS } from "../community/builds";
import { SETUPS_JA } from "../community/setups-ja";
import type { ReverseEngineeringExample } from "../core/reverse-engineering";
import { proof as kitchenCalendar } from "../kitchen-calendar";
import { makerProjects } from "../maker-projects";
import { allReverseEngineeringExamples, evidenceLabels } from "../reverse-engineering-pages";
import { copyFor, guidePath, guides } from "../robot-guides";
import { guideHardware } from "../robot-guides/related";
import { teardownPicture } from "../teardown-picture";
import { setupTile } from "../tile-media";
import { communityCredit, creditField, type UsesLocale } from "../uses/community";
import { shortHardwareName } from "../uses";
import { DEVICE_BUILDS, FRAME_PAGES, PROJECT_DEVICES, RECORD_DEVICES, type OwnerBuild } from "./builds";

// "See how this device has been used": every example Hackshop knows for one
// device, and the way back from an example to its device. The /uses projects a
// device can make are not repeated here: components/uses/MakeThis shows them.

/** Something another person made and published elsewhere. */
export interface PersonBuild {
  id: string;
  by: string;
  date?: string;
  what: string;
  /** `lang` is "en" on the Japanese page when only English exists. */
  hardware: { text: string; lang: UsesLocale };
  url: string;
}

/** A page on Hackshop about using the device. */
export interface PageUse {
  id: string;
  href: string;
  title: string;
  text: string;
  label: string;
  image?: { src: string; srcSet?: string; width: number; height: number };
}

export interface DeviceUses {
  /** How a heading names the device. */
  name: string;
  /** The name covers several devices ("hacked photo frames"). */
  plural?: boolean;
  builds: PersonBuild[];
  pages: PageUse[];
}

const ownerBuild = (build: OwnerBuild, locale: UsesLocale): PersonBuild => ({
  id: build.id, by: typeof build.by === "string" ? build.by : build.by[locale], date: build.date, what: build.what[locale], url: build.url,
  hardware: { text: build.hardware[locale], lang: locale },
});

function libraryPage(example: ReverseEngineeringExample, locale: UsesLocale): PageUse {
  const ja = locale === "ja";
  const maker = makerProjects.find((project) => project.slug === example.id);
  return {
    id: example.id,
    href: `${ja ? "/ja" : ""}/reverse-engineering/${example.id}`,
    title: ja ? recordTitle(example) : (maker?.en.title ?? example.title),
    text: ja ? recordDescription(example) : (maker?.en.summary ?? example.summary),
    label: ja ? evidence[example.evidence][0] : evidenceLabels[example.evidence],
    image: teardownPicture(example),
  };
}

/** Hackshop's own display guides, which no other list ties to a device. */
const DISPLAY_GUIDES: Record<string, (locale: UsesLocale) => PageUse> = {
  "seeed-reterminal-sticky": (locale) => ({
    id: "sticky-calendar",
    href: `${locale === "ja" ? "/ja" : ""}/displays/sticky-calendar`,
    title: locale === "ja" ? "冷蔵庫に貼る家族カレンダー" : "A family calendar for the fridge door",
    text: locale === "ja" ? "非公開のiCalから家族の予定を取得し、電子ペーパーに日本語で表示する試作ファームウェアと手順です。" : "Firmware and steps that show the family's calendar on the e-paper screen.",
    label: locale === "ja" ? "Hackshopのガイド" : "Hackshop guide",
  }),
  "apple-ipad-mini-4": (locale) => ({
    id: "kitchen-calendar",
    href: `${locale === "ja" ? "/ja" : ""}/displays/kitchen-calendar`,
    title: locale === "ja" ? "古いiPad mini 4で作る家族カレンダー" : "A family calendar on an old iPad mini 4",
    text: locale === "ja" ? "SafariとMac、Googleカレンダーで作る台所用の予定表。スタンドの図面とSTLも付いています。" : "A kitchen calendar with Safari, a Mac and Google Calendar, plus plans and STL files for the stand.",
    label: locale === "ja" ? "Hackshopのガイド" : "Hackshop guide",
    image: { src: kitchenCalendar.demo_video.poster_href, width: 1920, height: 1080 },
  }),
};

/** Every example for a catalog device, or null when Hackshop knows none. */
export function usesForDevice(deviceId: string, locale: UsesLocale): DeviceUses | null {
  const device = loadCatalog().devices.find((item) => item.id === deviceId);
  if (!device) return null;
  const ja = locale === "ja";

  const records = Object.entries(RECORD_DEVICES).filter(([, devices]) => devices.includes(deviceId)).map(([id]) => {
    const credit = communityCredit(Number(id));
    return { id: `record-${id}`, by: credit.author, date: credit.date, what: credit.what[locale], url: credit.url, hardware: creditField(credit, "device", locale) };
  }).sort((a, b) => b.date.localeCompare(a.date));
  const community = COMMUNITY_BUILDS.filter((build) => PROJECT_DEVICES[build.id]?.devices.includes(deviceId));
  // Projects with a full setup have a page on Hackshop; the rest link to the maker.
  const setups = community.filter((build) => build.setup).map((build): PageUse => ({
    id: build.id, href: buildHref(build, locale),
    title: (ja && SETUPS_JA[build.id]?.title) || build.title,
    text: ja ? PROJECT_DEVICES[build.id].ja : build.summary,
    label: ja ? "オープンソース作品（Hackshopでは未検証）" : "Open-source setup, not tested by Hackshop",
    image: setupTile(build.id),
  }));
  const projects = community.filter((build) => !build.setup).map((build): PersonBuild => ({
    id: build.id, by: build.title, url: build.project_url,
    what: ja ? PROJECT_DEVICES[build.id].ja : build.summary,
    hardware: { text: ja ? "オープンソースのプロジェクト" : "Open-source project", lang: locale },
  }));
  const builds = [...records, ...(DEVICE_BUILDS[deviceId] ?? []).map((build) => ownerBuild(build, locale)), ...projects];

  const pages = [
    ...setups,
    ...allReverseEngineeringExamples().filter((example) => example.catalog_device_ids.includes(deviceId)).map((example) => libraryPage(example, locale)),
    ...(DISPLAY_GUIDES[deviceId] ? [DISPLAY_GUIDES[deviceId](locale)] : []),
    ...guideHardware.filter((guide) => guide.devices.includes(deviceId)).flatMap(({ slug }): PageUse[] => {
      const guide = guides.find((item) => item.slug === slug);
      if (!guide) return [];
      const copy = copyFor(guide, locale);
      return [{
        id: `guide-${slug}`, href: guidePath(guide, locale), title: copy.title, text: copy.activity,
        label: ja ? "製作ガイド（実機未検証）" : "Build guide, digital prototype",
        image: { src: guide.proof.demo_video.poster_href, width: 640, height: 360 },
      }];
    }),
  ];
  if (builds.length + pages.length === 0) return null;
  return { name: shortHardwareName(device.name, locale), builds, pages };
}

/** Examples for a library page whose device is not in the catalog, or null. */
export function usesForLibraryPage(slug: string, locale: UsesLocale): DeviceUses | null {
  const page = FRAME_PAGES[slug];
  if (!page) return null;
  return {
    name: page.name[locale],
    plural: true,
    builds: page.builds.map((build) => ownerBuild(build, locale)),
    pages: allReverseEngineeringExamples().filter((example) => example.id !== slug && example.id in FRAME_PAGES)
      .map((example) => libraryPage(example, locale)),
  };
}

export const countUses = (uses: DeviceUses | null): number => uses ? uses.builds.length + uses.pages.length : 0;

export interface DeviceUsesLink {
  id: string;
  name: string;
  href: string;
  count: number;
}

/**
 * Links from an example, or another page about a device, to the examples on the
 * device's page. `from` is the page's own path, which is not counted; a device
 * with nothing else to show gets no link.
 */
export function deviceUsesLinks(deviceIds: readonly string[], locale: UsesLocale, from?: string): DeviceUsesLink[] {
  const base = locale === "ja" ? "/ja" : "";
  return [...new Set(deviceIds)].flatMap((id) => {
    const uses = usesForDevice(id, locale);
    if (!uses) return [];
    const count = countUses(uses) - uses.pages.filter((page) => page.href === base + from).length;
    return count > 0 ? [{ id, name: uses.name, href: `${base}/devices/${id}#uses`, count }] : [];
  });
}
