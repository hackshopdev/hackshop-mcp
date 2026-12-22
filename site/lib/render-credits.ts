export type RenderCredit = { text: Record<"en" | "ja", string>; href: string };

/** CC BY-SA 4.0 attribution for renders made from Seeed's reTerminal E1001/E1002 model. */
export const SEEED_MODEL_CREDIT: RenderCredit = {
  text: {
    en: "reTerminal model: Seeed Studio, CC BY-SA 4.0",
    ja: "reTerminal のモデル：Seeed Studio（CC BY-SA 4.0）",
  },
  href: "https://creativecommons.org/licenses/by-sa/4.0/",
};

const CREDITS: Record<string, RenderCredit> = {
  "seeed-reterminal-e1001": SEEED_MODEL_CREDIT,
  "seeed-reterminal-e1002": SEEED_MODEL_CREDIT,
};

/** The credit a device's library render must carry, when it is built from a file whose licence asks for one. */
export function renderCredit(deviceId: string): RenderCredit | null {
  return CREDITS[deviceId] ?? null;
}
