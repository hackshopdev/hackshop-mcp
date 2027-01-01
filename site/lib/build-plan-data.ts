import { benchProjects, planForBench } from "./bench-projects";
import { japaneseBench, japaneseBenchBrief } from "./japanese/BenchJapanese";
import catalogJson from "../catalog.json";
import platformsJson from "../platforms.json";
import firmwarePlaybooksJson from "../firmware-playbooks.json";
import cadManifestJson from "../public/cad/manifest.json";
import { buildPlan } from "./build-plan/index";
import type { BuildPlan, Printable } from "./build-plan/types";
import { Catalog, type DeviceEntry } from "./types";
import { Platforms, type Platform, type PlatformBoard } from "./platform-types";
import { planForUse, useBuildForProject, type ProjectBuildPlan } from "./uses/build";

const DEFAULT_SITE_URL = "https://www.hackshop.dev";

interface CadManifest {
  parts: Array<{
    device_id: string;
    part: "desk-stand" | "enclosure";
    title?: string;
    checks?: Record<string, boolean | null>;
    files: {
      stl: string;
      step: string;
      svg: string;
      fab: string;
    };
  }>;
}

const catalog = Catalog.parse(catalogJson);
const platforms = Platforms.parse(platformsJson);
const cadManifest = cadManifestJson as CadManifest;

export function buildPlanForDevice(
  deviceId: string,
  siteUrl = DEFAULT_SITE_URL,
): BuildPlan | null {
  return devicePlan(deviceId, siteUrl);
}

function devicePlan(deviceId: string, siteUrl: string, trial?: string): BuildPlan | null {
  const device = catalog.find((candidate) => candidate.id === deviceId);
  if (!device) return null;
  const { platform, board } = platformAndBoardFor(deviceId);

  return buildPlan({
    device: deviceForBuildPlan(device),
    platform,
    // A mock prompt also reaches the agent brief and assembly checks. Never
    // mutate the catalog board shared with the standalone hardware guide.
    board: board && trial ? { ...board, try_saying: [trial] } : board,
    printables: printablesForDevice(deviceId, siteUrl),
    playbooks: firmwarePlaybooksJson,
    siteUrl,
    affiliate: {
      amazonTag: process.env.AMAZON_ASSOCIATE_TAG,
      ebayCampaignId: process.env.EBAY_CAMPAIGN_ID,
    },
  });
}

export function buildPlanForProject(
  deviceId: string, source?: string | null, locale: "en" | "ja" = "en",
): ProjectBuildPlan | null {
  const bench = benchProjects.find((item) => item.slug === source && item.device === deviceId);
  if (bench && locale === "ja") {
    // Save the translated parts and steps with the same checklist IDs. The
    // reminder and project views add /ja themselves to the canonical URL.
    return { ...planForBench(japaneseBench(bench)), agent_brief_md: japaneseBenchBrief(bench) };
  }
  if (bench) return planForBench(bench);
  const useCase = useBuildForProject(deviceId, source, locale);
  const plan = devicePlan(deviceId, DEFAULT_SITE_URL, useCase?.trial);
  return plan && useCase ? planForUse(plan, useCase, locale) : plan;
}

export function allBuildDeviceIds(): string[] {
  return catalog.map((device) => device.id);
}

export function platformBuildDeviceIds(): string[] {
  return platforms.flatMap((platform) => platform.boards.map((board) => board.device_id));
}

export function deviceNameFor(deviceId: string): string | null {
  return catalog.find((device) => device.id === deviceId)?.name ?? null;
}

function platformAndBoardFor(deviceId: string): {
  platform: Platform | null;
  board: PlatformBoard | null;
} {
  for (const platform of platforms) {
    const board = platform.boards.find((candidate) => candidate.device_id === deviceId);
    if (board) return { platform, board };
  }
  return { platform: null, board: null };
}

function printablesForDevice(deviceId: string, siteUrl: string): Printable[] {
  const base = siteUrl.replace(/\/+$/, "");
  return cadManifest.parts
    .filter((part) => part.device_id === deviceId)
    .map((part) => ({
      part: part.part,
      title: part.title ?? titleForPart(part.part),
      stl_url: absoluteUrl(base, part.files.stl),
      step_url: absoluteUrl(base, part.files.step),
      svg_url: absoluteUrl(base, part.files.svg),
      fab_url: absoluteUrl(base, part.files.fab),
      fab: { checks: part.checks },
    }));
}

function deviceForBuildPlan(device: DeviceEntry) {
  return {
    id: device.id,
    name: device.name,
    category: device.category,
    buy_url: device.buy_url,
    firmware_links: device.firmware_links,
    brick_risk: device.brick_risk,
    est_used_price_usd_min: device.est_used_price_usd_min,
    est_used_price_usd_max: device.est_used_price_usd_max,
    price_checked: device.price_checked,
    stock: device.stock,
    est_setup_hours_min: device.est_setup_hours_min,
    est_setup_hours_max: device.est_setup_hours_max,
  };
}

function absoluteUrl(base: string, path: string): string {
  return path.startsWith("http") ? path : `${base}${path.startsWith("/") ? "" : "/"}${path}`;
}

function titleForPart(part: "desk-stand" | "enclosure"): string {
  return part === "desk-stand" ? "Printable desk stand" : "Printable enclosure";
}
