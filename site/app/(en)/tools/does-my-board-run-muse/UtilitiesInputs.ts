import { boardPath } from "@/lib/board-slugs";
import { deviceNameFor, platformBuildDeviceIds } from "@/lib/build-plan-data";
import { BOARDS, resolveAllLinks, sdkIndexEntries, type BoardEntry } from "@/lib/tools/board-lookup";
import platformsJson from "@/platforms.json";
import type { ResolvedLink } from "./BoardChecker";

export function resolvedLinks(): Record<string, ResolvedLink[]> {
  const buildDeviceIds = new Set(platformBuildDeviceIds());
  const out: Record<string, ResolvedLink[]> = {};
  for (const entry of BOARDS) {
    out[entry.id] = resolveAllLinks(entry, { boardPath, buildDeviceIds }).map((link) => ({
      deviceId: link.deviceId ?? "",
      name: (link.deviceId && deviceNameFor(link.deviceId)) || entry.name,
      boardPage: link.boardPage,
      buildPage: link.buildPage,
    }));
  }
  return out;
}

/** The rows of the SDK's ESP32 board list without a detailed entry, as search results. */
export function sdkListBoards(): BoardEntry[] {
  return sdkIndexEntries(platformsJson);
}
