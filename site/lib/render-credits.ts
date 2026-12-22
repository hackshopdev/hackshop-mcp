export type RenderCredit = { text: Record<"en" | "ja", string>; href: string };

const CC_BY_SA_4 = "https://creativecommons.org/licenses/by-sa/4.0/";
const CC_BY_4 = "https://creativecommons.org/licenses/by/4.0/";

/** CC BY-SA 4.0 attribution for renders made from Seeed's reTerminal E1001/E1002 model. */
export const SEEED_MODEL_CREDIT: RenderCredit = {
  text: {
    en: "reTerminal model: Seeed Studio, CC BY-SA 4.0",
    ja: "reTerminal のモデル：Seeed Studio（CC BY-SA 4.0）",
  },
  href: CC_BY_SA_4,
};

/** CC BY-SA 4.0 attribution for renders made from Seeed's reSpeaker Lite and XIAO ESP32-S3 models. */
export const RESPEAKER_MODEL_CREDIT: RenderCredit = {
  text: {
    en: "reSpeaker Lite and XIAO models: Seeed Studio, CC BY-SA 4.0",
    ja: "reSpeaker Lite と XIAO のモデル：Seeed Studio（CC BY-SA 4.0）",
  },
  href: CC_BY_SA_4,
};

/** CC BY 4.0 attribution for renders made from Nabu Casa's Voice PE enclosure files. */
export const VOICE_PE_MODEL_CREDIT: RenderCredit = {
  text: {
    en: "Voice PE enclosure model: Nabu Casa / Home Assistant, CC BY 4.0",
    ja: "Voice PE 筐体モデル：Nabu Casa / Home Assistant（CC BY 4.0）",
  },
  href: CC_BY_4,
};

/** CC BY-SA 4.0 attribution for renders made from Seeed's reComputer Super enclosure model. */
const RECOMPUTER_MODEL_CREDIT: RenderCredit = {
  text: {
    en: "reComputer Super model: Seeed Studio, CC BY-SA 4.0",
    ja: "reComputer Super のモデル：Seeed Studio（CC BY-SA 4.0）",
  },
  href: CC_BY_SA_4,
};

// Sources and licences: docs/scene-asset-credits.md.
const CREDITS: Record<string, RenderCredit> = {
  "home-assistant-voice-pe": VOICE_PE_MODEL_CREDIT,
  "seeed-recomputer-super-j4012": RECOMPUTER_MODEL_CREDIT,
  "seeed-respeaker-lite-xiao-esp32s3": RESPEAKER_MODEL_CREDIT,
  "seeed-reterminal-e1001": SEEED_MODEL_CREDIT,
  "seeed-reterminal-e1002": SEEED_MODEL_CREDIT,
};

/** The credit a device's library render must carry, when it is built from a file whose licence asks for one. */
export function renderCredit(deviceId: string): RenderCredit | null {
  return CREDITS[deviceId] ?? null;
}
