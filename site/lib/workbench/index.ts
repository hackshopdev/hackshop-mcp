import { co2 } from "./kits/co2-pod";
import { kippo } from "./kits/kippo-a03";
import { macroPad } from "./kits/macro-pad";
import { dock } from "./kits/magsafe-dock";
import { voice } from "./kits/voice-assistant";
import type { Kit } from "./types";

export const KITS: readonly Kit[] = [kippo, voice, co2, macroPad, dock];
export const kitBySlug = (slug: string) => KITS.find((kit) => kit.slug === slug);

export * from "./links";
export type * from "./types";
