import platformsJson from "@/platforms.json";
import { boardPath } from "@/lib/board-slugs";
import type { PartsInfo } from "./BoardPicker";

interface PlatformFile {
  boards: Array<{
    device_id: string;
    parts?: Array<{ name: string; qty: number; required: boolean; est_price_usd?: number }>;
  }>;
}

export function partsByDevice(): Record<string, PartsInfo> {
  const out: Record<string, PartsInfo> = {};
  for (const platform of platformsJson as unknown as PlatformFile[]) {
    for (const board of platform.boards) {
      const required = (board.parts ?? []).filter((part) => part.required);
      out[board.device_id] = {
        usd: required.reduce((sum, part) => sum + (part.est_price_usd ?? 0) * part.qty, 0),
        names: required.map((part) => part.name),
      };
    }
  }
  return out;
}

export function boardPagesByDevice(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const platform of platformsJson as unknown as PlatformFile[]) {
    for (const board of platform.boards) {
      const page = boardPath(board.device_id);
      if (page) out[board.device_id] = page;
    }
  }
  return out;
}
