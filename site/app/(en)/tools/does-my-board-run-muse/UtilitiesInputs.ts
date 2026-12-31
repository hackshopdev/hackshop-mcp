import { boardPath } from "@/lib/board-slugs";
import { buildPlanForDevice, deviceNameFor, platformBuildDeviceIds } from "@/lib/build-plan-data";
import { hardwareWarnings } from "@/lib/japanese/HardwareWarnings";
import { JAPANESE_SETUP_GUIDES } from "@/lib/start-here";
import { BOARDS, resolveAllLinks, sdkBoardRows, sdkIndexEntries } from "@/lib/tools/board-lookup";
import platformsJson from "@/platforms.json";
import type { CheckerEntry, ResolvedLink } from "./BoardChecker";

export function resolvedLinks(): Record<string, ResolvedLink[]> {
  const buildDeviceIds = new Set(platformBuildDeviceIds());
  const out: Record<string, ResolvedLink[]> = {};
  for (const entry of BOARDS) {
    out[entry.id] = resolveAllLinks(entry, { boardPath, buildDeviceIds }).map((link) => {
      const deviceId = link.deviceId!;
      // Only pass this model's public guidance to the checker, never the complete plan.
      const esp32 = entry.family === "esp32" && !!link.buildPage;
      const warning = esp32 ? buildPlanForDevice(deviceId)?.flash?.warning : null;
      return {
        deviceId,
        name: deviceNameFor(deviceId) || entry.name,
        boardPage: link.boardPage,
        buildPage: link.buildPage,
        setupGuideJa: esp32 ? JAPANESE_SETUP_GUIDES[deviceId] : undefined,
        warning: warning ? { en: warning, ja: hardwareWarnings[warning] } : undefined,
      };
    });
  }
  return out;
}

/** The rows of the SDK's ESP32 board list without a detailed entry, as search results. */
export function sdkListBoards(): CheckerEntry[] {
  // The English verdict includes these caveats. Keep them available separately
  // when the Japanese status label replaces that sentence.
  const caveats = new Map(sdkBoardRows(platformsJson).map(row => [row.name, row.caveat]));
  return sdkIndexEntries(platformsJson).map(entry => ({ ...entry, sdkCaveat: caveats.get(entry.name) ?? undefined }));
}
