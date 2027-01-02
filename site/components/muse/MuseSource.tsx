import type { MuseBoardRow } from "@/lib/muse-page";

const titles: Record<string, [string, string]> = {
  "gadgets.muse.ai/": ["Muse Gadgets", "Muse Gadgets 公式サイト"],
  "meta.github.io/muse-gadget-sdk/": ["Web flasher", "ブラウザーから書き込むツール"],
  "gadgets.muse.ai/sdk-terms": ["SDK terms", "SDK 利用規約"],
  "README.md": ["SDK overview", "SDK の概要"],
  "esp32/README.md": ["ESP32 setup and pairing", "ESP32 の設定とペアリング"],
  "esp32/devices/README.md": ["Supported boards and features", "対応ボードと機能一覧"],
  "esp32/AGENTS.md": ["ESP32 instructions for coding agents", "コーディングエージェント向け ESP32 手順"],
  "web-flasher/boards.json": ["Web flasher board list (JSON)", "書き込みツールの対応機種（JSON）"],
  "esp32/devices/esp32-s3-box-3.md": ["ESP32-S3-BOX-3 setup", "ESP32-S3-BOX-3 の設定"],
  "esp32/devices/seeed-respeaker-lite.md": ["reSpeaker Lite setup", "reSpeaker Lite の設定"],
  "esp32/devices/m5stack-stackchan.md": ["Stack-chan setup", "スタックチャンの設定"],
  "esp32/devices/waveshare-p4-lcd35.md": ["Waveshare P4 LCD 3.5 setup", "Waveshare P4 LCD 3.5 の設定"],
  "linux/README.md": ["Linux setup and pairing", "Linux の設定とペアリング"],
  "linux/AGENTS.md": ["Linux instructions for coding agents", "コーディングエージェント向け Linux 手順"],
  "engadget.com/2276312/meta-muse-gadgets-open-source-smart-home-link/": ["How Muse Gadgets works", "Muse Gadgets の紹介記事"],
};

/** Keep the original destination, including the board-specific datasheet. */
export function MuseSource({ url, boards, locale }: {
  url: string;
  boards: MuseBoardRow[];
  locale: "en" | "ja";
}) {
  const { hostname, pathname } = new URL(url);
  const domain = hostname.replace(/^www\./, "");
  const key = (domain + pathname).replace(/^github\.com\/meta\/muse-gadget-sdk\/blob\/main\//, "");
  const name = boards.find(row => row.device.physical?.source_url === url)?.device.name;
  const title = name
    ? (locale === "ja" ? name + " の寸法資料" : name + " dimensions")
    : titles[key]?.[locale === "ja" ? 1 : 0];
  return <a href={url} data-shop-reference="true">{title ? title + " · " + domain : url}</a>;
}
