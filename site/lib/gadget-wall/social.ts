import type { WallLocale } from "./types";

// Both the sitemap and the share metadata must point to the same locale.
export function directoryShareImage(locale: WallLocale) {
  return {
    url: "/gadgets/directory-" + locale + ".jpg", width: 1200, height: 630, type: "image/jpeg",
    alt: locale === "ja"
      ? "AIハードウェア図鑑。Stack-Chan、スマートグラスのHalo、Cardputer ADV、二足歩行ロボットのXGO-Duck。"
      : "Hackshop AI hardware directory with Stack-Chan, Halo smart glasses, Cardputer ADV and the XGO-Duck robot.",
  };
}
