import { guides, guidePath, guideVideo, published as guideDate } from "../lib/robot-guides";
import { languagePaths } from "../lib/japanese/paths";
import type { MetadataRoute } from "next";
import { allBoardSlugs } from "@/lib/board-slugs";
import { allBuildDeviceIds, platformBuildDeviceIds } from "@/lib/build-plan-data";
import { editorialPosts } from "@/lib/editorial";
import { japaneseOriginals } from "@/lib/japanese/originals";
import { TOOLS } from "@/lib/tools/catalog";
import { MODEL_DEVICE_IDS } from "@/lib/models/boards";
import { embodimentRecipeSlugs } from "@/lib/embodiment-recipes";
import { communityEditorialEntries } from "@/lib/community/editorial";
import { allReverseEngineeringExamples } from "@/lib/reverse-engineering-pages";
import { ECHO_HUB_CHECKED, ECHO_HUB_PATHS } from "@/lib/firmware-echo-hub";
import { allFirmwareSlugs } from "@/lib/firmware-pages";
import { film, guide, metadataCopy, published } from "@/lib/kitchen-calendar";
import { guide as stickyGuide, published as stickyPublished, render as stickyRender } from "@/lib/sticky-calendar";
import { usesSitemapEntries } from "@/lib/uses";
import { loadSeedKits } from "@/lib/kits/seeds";
import { kitUrl } from "@/lib/kits/present";

const site = "https://www.hackshop.dev";

// Real last-modified dates per area. Bump the matching constant when a page
// group actually changes.
const HOME_UPDATED = new Date(guideDate);
const MUSE_UPDATED = new Date("2026-10-05T00:00:00Z");
const STORE_UPDATED = new Date("2026-10-05T00:00:00Z");
const TEMPLATES_UPDATED = new Date("2026-10-05T00:00:00Z");
const RESOURCES_INDEX_UPDATED = new Date("2026-10-05T00:00:00Z");
const INVENTORY_UPDATED = new Date("2026-07-13T00:00:00Z");
const LEGAL_UPDATED = new Date("2026-10-05T00:00:00Z");
const TOOLS_UPDATED = new Date("2026-10-05T00:00:00Z");
const MODELS_UPDATED = new Date("2026-10-05T00:00:00Z");
const RECIPES_UPDATED = new Date("2026-10-07T00:00:00Z");
const LIBRARY_LAUNCH = new Date("2026-12-07T00:00:00Z");
const LIBRARY_UPDATED = new Date("2026-12-11T00:00:00Z");
const FIRMWARE_UPDATED = new Date("2026-12-07T00:00:00Z");
const DISPLAYS_UPDATED = new Date(published);
const COMMUNITY_UPDATED = new Date("2026-10-15T00:00:00Z");
const KITS_UPDATED = new Date("2026-12-15T00:00:00Z");

function calendarVideo(locale: "en" | "ja") {
  const copy = metadataCopy[locale];
  return {
    title: copy.video, description: copy.summary, duration: Math.round(film.duration_seconds),
    thumbnail_loc: site + film.poster_href, content_loc: site + film.href,
    publication_date: published + "T00:00:00-06:00",
  };
}

export default function sitemap(): MetadataRoute.Sitemap {
  const originals: MetadataRoute.Sitemap = [
    { url: site, lastModified: HOME_UPDATED, changeFrequency: "weekly", priority: 1 },
    { url: `${site}/muse`, lastModified: MUSE_UPDATED, changeFrequency: "weekly", priority: 0.9 },
    { url: site + "/studio", lastModified: new Date("2026-12-15"), changeFrequency: "monthly", priority: 0.85 },
    { url: site + "/guides", lastModified: HOME_UPDATED, changeFrequency: "weekly", priority: 0.86 },
    ...guides.map((project) => ({
      url: site + guidePath(project, "en"),
      lastModified: new Date(guideDate),
      changeFrequency: "monthly" as const,
      priority: 0.88,
      images: [site + project.proof.demo_video.poster_href],
      videos: [guideVideo(project, "en")],
    })),
    { url: site + "/gallery", lastModified: LIBRARY_UPDATED, changeFrequency: "weekly", priority: 0.8 },
    { url: site + "/devices", changeFrequency: "weekly", priority: 0.8 },
    ...allBuildDeviceIds().map(id => ({
      url: site + "/devices/" + id, changeFrequency: "weekly" as const, priority: 0.65,
    })),
    ...allBoardSlugs().map((slug) => ({
      url: `${site}/muse/${slug}`,
      lastModified: slug === "stopwatch" ? new Date("2026-12-11") : MUSE_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...[...new Set(platformBuildDeviceIds())].map((deviceId) => ({
      url: `${site}/build/${deviceId}`,
      lastModified: MUSE_UPDATED,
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
    ...MODEL_DEVICE_IDS.map((deviceId) => ({
      url: `${site}/models/${deviceId}`,
      lastModified: MODELS_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    { url: `${site}/store`, lastModified: STORE_UPDATED, changeFrequency: "daily", priority: 0.85 },
    { url: `${site}/templates`, lastModified: TEMPLATES_UPDATED, changeFrequency: "monthly", priority: 0.7 },
    { url: `${site}/ideas`, lastModified: new Date("2026-10-05T00:00:00Z"), changeFrequency: "daily", priority: 0.75 },
    { url: `${site}/kits`, lastModified: KITS_UPDATED, changeFrequency: "daily", priority: 0.75 },
    ...loadSeedKits().map((entry) => ({
      url: kitUrl(entry.slug),
      lastModified: entry.published_at ? new Date(entry.published_at) : KITS_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.65,
    })),
    { url: `${site}/community`, lastModified: COMMUNITY_UPDATED, changeFrequency: "weekly", priority: 0.75 },
    { url: `${site}/learn`, lastModified: HOME_UPDATED, changeFrequency: "monthly", priority: 0.8 },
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
      lastModified: new Date(Math.max(LIBRARY_LAUNCH.getTime(), Date.parse(record.last_verified))),
      changeFrequency: "monthly" as const,
      priority: 0.72,
    })),
    { url: `${site}/firmware`, lastModified: FIRMWARE_UPDATED, changeFrequency: "weekly", priority: 0.82 },
    { url: site + ECHO_HUB_PATHS.en, lastModified: new Date(`${ECHO_HUB_CHECKED}T00:00:00Z`), changeFrequency: "monthly", priority: 0.8 },
    ...allFirmwareSlugs().map((slug) => ({
      url: `${site}/firmware/${slug}`,
      lastModified: FIRMWARE_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.76,
    })),
    { url: site + guide, lastModified: DISPLAYS_UPDATED, changeFrequency: "monthly", priority: 0.8,
      images: [site + film.poster_href], videos: [calendarVideo("en")] },
    { url: site + stickyGuide, lastModified: new Date(stickyPublished), changeFrequency: "monthly", priority: 0.78,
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
    { url: `${site}/inventory`, lastModified: INVENTORY_UPDATED, changeFrequency: "monthly", priority: 0.4 },
    ...["about", "contact", "privacy", "terms"].map((path) => ({
      url: `${site}/${path}`,
      lastModified: LEGAL_UPDATED,
      changeFrequency: "yearly" as const,
      priority: 0.25,
    })),
  ];

  return originals.flatMap((entry) => {
    const paths = languagePaths(new URL(entry.url).pathname);
    if (!paths) return [entry];
    const project = guides.find((g) => guidePath(g, "en") === paths.en);
    const onGuideLaunch = project || ["/", "/learn", "/guides"].includes(paths.en);
    const displayPage = paths.en === guide || paths.en === "/displays";
    const alternates = { languages: { en: entry.url, ja: site + paths.ja, "x-default": entry.url } };
    return [
      { ...entry, alternates },
      { ...entry, url: site + paths.ja, alternates,
        lastModified: paths.en === "/studio" || paths.en === stickyGuide ? entry.lastModified : onGuideLaunch ? HOME_UPDATED : displayPage ? DISPLAYS_UPDATED : new Date("2026-12-11"),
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
