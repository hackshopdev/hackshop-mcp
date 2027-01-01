import { guides, guidePath, guideVideo, viewerUpdated } from "../lib/robot-guides";
import { lessonSlugs } from "@/lib/lessons/paths";
import { languagePaths } from "../lib/japanese/paths";
import { guideImage, guideList, guideUpdated, PUBLISHED } from "@/lib/use-cases/guides";
import type { MetadataRoute } from "next";
import { allBoardSlugs } from "@/lib/board-slugs";
import { allBuildDeviceIds, platformBuildDeviceIds } from "@/lib/build-plan-data";
import { editorialPosts } from "@/lib/editorial";
import { japaneseOriginals } from "@/lib/japanese/originals";
import { TOOLS } from "@/lib/tools/catalog";
import { newDevices } from "@/lib/directory";
import { directoryShareImage } from "@/lib/gadget-wall/social";
import { EXPLODED_MODELS } from "@/lib/models/boards";
import { embodimentRecipeSlugs } from "@/lib/embodiment-recipes";
import { communityEditorialEntries } from "@/lib/community/editorial";
import { allReverseEngineeringExamples } from "@/lib/reverse-engineering-pages";
import { ECHO_HUB_CHECKED, ECHO_HUB_PATHS } from "@/lib/firmware-echo-hub";
import { updatedIntroduction } from "@/lib/japanese/edited-intros";
import { storyUpdated } from "@/lib/use-cases/story-trials";
import { allFirmwarePlaybooks } from "@/lib/firmware-pages";
import { film, guide, metadataCopy, published, updated as kitchenUpdated } from "@/lib/kitchen-calendar";
import { guide as stickyGuide, updated as stickyUpdated, render as stickyRender } from "@/lib/sticky-calendar";
import { usesSitemapEntries } from "@/lib/uses";
import catalogJson from "../catalog.json";
import { duplicatesBuildPage } from "@/lib/devices/canonical";
import { KITS, kitPath, WORKBENCH_UPDATED } from "@/lib/workbench";
import { newestAdded } from "@/lib/whats-new";
import { buildHref, SETUP_BUILDS } from "@/lib/community/builds";
import { NOINDEX_SECTIONS } from "@/lib/noindex";

const site = "https://www.hackshop.dev";

// Real last-modified dates per area. Bump the matching constant when a page
// group actually changes.
const HOME_UPDATED = new Date(PUBLISHED);
const MUSE_UPDATED = new Date(PUBLISHED);
const STORE_UPDATED = new Date(PUBLISHED);
const TEMPLATES_UPDATED = new Date(PUBLISHED);
const RESOURCES_INDEX_UPDATED = new Date(Math.max(
  Date.parse(PUBLISHED),
  ...editorialPosts.map(post => Date.parse(post.updatedAt)).filter(Number.isFinite),
));
const LEGAL_UPDATED = new Date("2026-10-05T00:00:00Z");
const TOOLS_UPDATED = new Date("2026-10-05T00:00:00Z");
const MODELS_UPDATED = new Date("2026-12-31T00:00:00Z");
const RECIPES_UPDATED = new Date("2026-10-07T00:00:00Z");
const LIBRARY_LAUNCH = new Date("2026-12-07T00:00:00Z");
const LIBRARY_UPDATED = new Date("2026-12-11T00:00:00Z");
const FIRMWARE_UPDATED = new Date("2026-12-07T00:00:00Z");
const DISPLAYS_UPDATED = new Date(kitchenUpdated);
const COMMUNITY_UPDATED = new Date("2026-10-15T00:00:00Z");
const KITS_UPDATED = new Date(PUBLISHED);
// Interactive controls and translated instructions, independent of film publication.
const VIEWERS_UPDATED = new Date(viewerUpdated);
const SETUP_STEPS_UPDATED = new Date("2026-12-31");
// The Japanese edition went live on this date. A /ja twin only takes its
// English page's date when that date is on or after the launch; an older
// date would predate the Japanese page, so its lastmod is left out.
const JA_EDITION_PUBLISHED = new Date("2026-12-11T00:00:00Z");

// Public copy can change without a new hardware, price or stock check.
const FIRST_CHECKS_UPDATED = "2027-01-01";

function deviceDates(): Map<string, Date> {
  const catalog = catalogJson as Array<{ id: string; last_verified?: string }>;
  const dates = new Map<string, Date>();
  for (const device of catalog) {
    const date = device.last_verified && device.last_verified > FIRST_CHECKS_UPDATED
      ? device.last_verified : FIRST_CHECKS_UPDATED;
    if (date) dates.set(device.id, new Date(`${date}T00:00:00Z`));
  }
  return dates;
}

function latest(dates: Iterable<Date>): Date | undefined {
  let max: Date | undefined;
  for (const date of dates) if (!Number.isNaN(date.getTime()) && (!max || date > max)) max = date;
  return max;
}

/** Noindex sections (lib/noindex.ts) and their children never go in the sitemap. */
function inNoindexSection(path: string): boolean {
  const en = path.replace(/^\/ja(?=\/|$)/, "");
  return NOINDEX_SECTIONS.some((section) => en === section || en.startsWith(section + "/"));
}

function japaneseLastModified(english: MetadataRoute.Sitemap[number]["lastModified"], path: string): Date | undefined {
  if (!english) return undefined;
  const story = /^\/reverse-engineering(?:\/([^/]+))?$/.exec(path);
  const date = story
    ? new Date(updatedIntroduction(story[1], new Date(english).toISOString().slice(0, 10)))
    : new Date(english);
  return date >= JA_EDITION_PUBLISHED ? date : undefined;
}

function calendarVideo(locale: "en" | "ja") {
  const copy = metadataCopy[locale];
  return {
    title: copy.video, description: copy.summary, duration: Math.round(film.duration_seconds),
    thumbnail_loc: site + film.poster_href, content_loc: site + film.href,
    publication_date: published + "T00:00:00-06:00",
  };
}

export default function sitemap(): MetadataRoute.Sitemap {
  const devices = deviceDates();
  for (const item of newDevices) devices.set(item.id, new Date(item.checked + "T00:00:00Z"));
  // Device pages that duplicate a /build page are canonical to it
  // (lib/devices/canonical.ts), so only the others are listed here.
  const deviceIds = [...allBuildDeviceIds().filter((id) => !duplicatesBuildPage(id)), ...newDevices.map(item => item.id)];
  const originals: MetadataRoute.Sitemap = [
    { url: site, lastModified: HOME_UPDATED, changeFrequency: "weekly", priority: 1 },
    { url: site + "/use-cases", lastModified: new Date(PUBLISHED), changeFrequency: "weekly", priority: 0.85 },
    ...guideList("en").map(({ slug, href }) => ({
      url: site + href, lastModified: new Date(guideUpdated(slug)), changeFrequency: "monthly" as const,
      priority: 0.8, images: [site + guideImage(slug).src],
    })),
    { url: `${site}/muse`, lastModified: MUSE_UPDATED, changeFrequency: "weekly", priority: 0.9 },
    { url: site + "/studio", lastModified: VIEWERS_UPDATED, changeFrequency: "monthly", priority: 0.85 },
    { url: site + "/guides", lastModified: HOME_UPDATED, changeFrequency: "weekly", priority: 0.86 },
    ...guides.map((project) => ({
      url: site + guidePath(project, "en"),
      lastModified: VIEWERS_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.88,
      images: [site + project.proof.demo_video.poster_href],
      videos: [guideVideo(project, "en")],
    })),
    { url: site + "/gallery", lastModified: MODELS_UPDATED, changeFrequency: "weekly", priority: 0.8 },
    { url: site + "/devices", lastModified: latest(devices.values()), changeFrequency: "weekly", priority: 0.8 },
    { url: site + "/gadgets", lastModified: latest(devices.values()), changeFrequency: "weekly", priority: 0.8,
      images: [site + directoryShareImage("en").url] },
    { url: site + "/new", lastModified: latest([new Date(newestAdded()), new Date("2026-12-31")]), changeFrequency: "weekly", priority: 0.6 },
    ...deviceIds.map(id => ({
      url: site + "/devices/" + id, lastModified: devices.get(id), changeFrequency: "weekly" as const, priority: 0.65,
    })),
    ...allBoardSlugs().map((slug) => ({
      url: `${site}/muse/${slug}`,
      lastModified: MUSE_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...[...new Set(platformBuildDeviceIds())].map((deviceId) => ({
      url: `${site}/build/${deviceId}`,
      lastModified: latest([MUSE_UPDATED, devices.get(deviceId) ?? new Date(FIRST_CHECKS_UPDATED)]),
      changeFrequency: "monthly" as const,
      priority: 0.72,
    })),
    ...embodimentRecipeSlugs().map((slug) => ({
      url: `${site}/builds/${slug}`,
      lastModified: RECIPES_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.86,
    })),
    { url: `${site}/models`, lastModified: MODELS_UPDATED, changeFrequency: "monthly", priority: 0.7 },
    ...EXPLODED_MODELS.map(({deviceId}) => ({
      url: `${site}/models/${deviceId}`,
      lastModified: MODELS_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    { url: `${site}/store`, lastModified: STORE_UPDATED, changeFrequency: "daily", priority: 0.85 },
    { url: `${site}/templates`, lastModified: TEMPLATES_UPDATED, changeFrequency: "monthly", priority: 0.7 },
    { url: `${site}/workbench`, lastModified: new Date(WORKBENCH_UPDATED), changeFrequency: "monthly", priority: 0.8 },
    ...KITS.map((kit) => ({ url: site + kitPath(kit), lastModified: new Date(WORKBENCH_UPDATED), changeFrequency: "monthly" as const, priority: 0.75 })),
    // Kit pages themselves are in /kits-sitemap.xml (lib/kits/sitemap.ts).
    { url: `${site}/kits`, lastModified: KITS_UPDATED, changeFrequency: "daily", priority: 0.75 },
    { url: `${site}/community`, lastModified: COMMUNITY_UPDATED, changeFrequency: "weekly", priority: 0.75 },
    { url: `${site}/community/builds`, lastModified: SETUP_STEPS_UPDATED, changeFrequency: "monthly", priority: 0.7 },
    ...SETUP_BUILDS.map((build) => ({ url: site + buildHref(build, "en"), lastModified: latest([SETUP_STEPS_UPDATED, new Date(build.checked_at)]), changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${site}/learn`, lastModified: new Date(FIRST_CHECKS_UPDATED), changeFrequency: "monthly", priority: 0.8 },
    ...["/lessons", ...lessonSlugs.map(slug => "/lessons/" + slug)].map(path => ({
      url: site + path, lastModified: new Date(FIRST_CHECKS_UPDATED), changeFrequency: "monthly" as const, priority: 0.8,
    })),
    ...communityEditorialEntries().map((entry) => ({
      url: `${site}/community/${entry.slug}`,
      lastModified: COMMUNITY_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: `${site}/resources`, lastModified: RESOURCES_INDEX_UPDATED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${site}/reverse-engineering`, lastModified: LIBRARY_UPDATED, changeFrequency: "weekly", priority: 0.82 },
    ...allReverseEngineeringExamples().map((record) => ({
      url: `${site}/reverse-engineering/${record.id}`,
      lastModified: latest([LIBRARY_LAUNCH, new Date(storyUpdated(record.id, "teardown", record.last_verified))]),
      changeFrequency: "monthly" as const,
      priority: 0.72,
    })),
    { url: `${site}/firmware`, lastModified: FIRMWARE_UPDATED, changeFrequency: "weekly", priority: 0.82 },
    { url: site + ECHO_HUB_PATHS.en, lastModified: new Date(`${ECHO_HUB_CHECKED}T00:00:00Z`), changeFrequency: "monthly", priority: 0.8 },
    ...allFirmwarePlaybooks().map((record) => ({
      url: `${site}/firmware/${record.id}`,
      lastModified: latest([FIRMWARE_UPDATED, new Date(storyUpdated(record.id, "firmware", record.last_verified))]),
      changeFrequency: "monthly" as const,
      priority: 0.76,
    })),
    { url: site + guide, lastModified: DISPLAYS_UPDATED, changeFrequency: "monthly", priority: 0.8,
      images: [site + film.poster_href], videos: [calendarVideo("en")] },
    { url: site + stickyGuide, lastModified: new Date(stickyUpdated), changeFrequency: "monthly", priority: 0.78,
      images: [site + stickyRender.href] },
    { url: `${site}/displays`, lastModified: DISPLAYS_UPDATED, changeFrequency: "weekly", priority: 0.8 },
    ...editorialPosts.map((post) => ({
      url: `${site}/resources/${post.slug}`,
      lastModified: new Date(post.updatedAt),
      changeFrequency: "monthly" as const,
      priority: post.pillar ? 0.75 : 0.6,
    })),
    { url: `${site}/tools`, lastModified: TOOLS_UPDATED, changeFrequency: "monthly", priority: 0.75 },
    ...TOOLS.map((tool) => ({
      url: `${site}${tool.path}`,
      lastModified: tool.updated
        ? new Date(tool.updated)
        : tool.slug === "esp32-port-finder" ? new Date("2026-12-11") : TOOLS_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...["about", "contact", "privacy", "terms"].map((path) => ({
      url: `${site}/${path}`,
      lastModified: LEGAL_UPDATED,
      changeFrequency: "yearly" as const,
      priority: 0.25,
    })),
  ];

  return originals.filter((entry) => !inNoindexSection(new URL(entry.url).pathname)).flatMap((entry) => {
    const paths = languagePaths(new URL(entry.url).pathname);
    if (!paths) return [entry];
    const project = guides.find((g) => guidePath(g, "en") === paths.en);
    const onGuideLaunch = ["/", "/guides"].includes(paths.en);
    const displayPage = paths.en === guide || paths.en === "/displays";
    const alternates = { languages: { en: entry.url, ja: site + paths.ja, "x-default": entry.url } };
    let lastModified = japaneseLastModified(entry.lastModified, paths.en);
    if (paths.ja === "/ja/resources/muse-on-a-raspberry-pi" || paths.en === stickyGuide || project) {
      lastModified = entry.lastModified ? new Date(entry.lastModified) : undefined;
    } else if (onGuideLaunch) lastModified = HOME_UPDATED;
    else if (displayPage) lastModified = DISPLAYS_UPDATED;
    return [
      { ...entry, alternates },
      { ...entry, url: site + paths.ja, alternates, lastModified,
        ...(paths.en === "/gadgets" ? { images: [site + directoryShareImage("ja").url] } : {}),
        ...(paths.en === stickyGuide ? { images: [site + stickyRender.ja] } : {}),
        ...(paths.en === guide ? { videos: [calendarVideo("ja")] } : {}),
        ...(project ? { videos: [guideVideo(project, "ja")] } : {}),
      },
    ];
  }).concat(japaneseOriginals.map((article) => ({
    // Written for the Japanese edition: no English page, so no language alternates.
    url: `${site}/ja/resources/${article.slug}`,
    lastModified: new Date(article.updatedAt),
    changeFrequency: "monthly" as const,
    priority: 0.7,
    // /uses and /body pairs carry their own alternates (lib/uses).
  })), usesSitemapEntries());
}
