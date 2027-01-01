// A page can point at a manual, a supported integration or a historical
// project. The same labels are used in build plans and on the website.
const references = new Map<string, readonly [string, string]>([
  ["https://www.home-assistant.io/integrations/lifx/", ["Home Assistant · LIFX lights", "Home AssistantでLIFX照明を使う"]],
  ["https://github.com/Djelibeybi/lifx-async", ["lifx-async · Python library", "lifx-async（Pythonライブラリ）"]],
  ["https://github.com/KonradIT/goprowifihack", ["Archived community camera notes", "有志のカメラ資料（更新終了）"]],
  ["https://github.com/Dragon863/EchoCLI", ["EchoCLI · archived project", "EchoCLI（更新終了）"]],
  ["https://github.com/toltec-dev/toltec", ["Toltec · archived, older OS versions only", "Toltec（更新終了、旧OS向け）"]],
  ["https://github.com/pimoroni/hyperpixel4", ["Pimoroni · archived drivers for older systems", "Pimoroniの旧ドライバー（更新終了）"]],
  ["https://github.com/m5stack/M5Unified", ["M5Unified · board library", "M5Unified（本体制御）"]],
  ["https://github.com/m5stack/M5GFX", ["M5GFX · graphics library", "M5GFX（画面描画）"]],
  ["https://valetudo.cloud/pages/general/supported-robots/", ["Valetudo · supported models", "Valetudo 対応機種"]],
  ["https://valetudo.cloud/pages/installation/dreame/", ["Valetudo · Dreame guide", "ValetudoのDreame向け資料"]],
  ["https://docs.riselink.ai/HW/BK7258/AIDK_AI_TOY_DEV_BOARD_SCH.pdf", ["BK7258 AI Toy · schematic (PDF)", "BK7258 AI Toy 回路図（PDF）"]],
]);

export function cameraManual(url: string) {
  const manual = /^https:\/\/gopro\.com\/content\/dam\/help\/hero([567])-black\/manuals\/HERO\1Black_UM_(ENG|JP)_REV[A-Z](?:_Web)?\.pdf$/.exec(url);
  const hero4 = /^https:\/\/gopro\.com\/content\/dam\/help\/hero4-(?:black|silver)\/manuals\/UM_H4(Black|Silver)_(ENG|JAP)_REVA_WEB\.pdf$/.exec(url);
  if (hero4) return { name: "HERO4 " + hero4[1], japanese: hero4[2] === "JAP" };
  if (manual) return { name: "HERO" + manual[1] + " Black", japanese: manual[2] === "JP" };
}

export function referenceTitle(url: string, locale: "en" | "ja"): string | undefined {
  const guide = cameraManual(url);
  if (guide) {
    const { name, japanese: jp } = guide;
    return locale === "ja"
      ? `${name} 取扱説明書（${jp ? "日本語" : "英語"}、PDF）`
      : `${name} manual · ${jp ? "Japanese" : "English"} PDF`;
  }
  const ja = locale === "ja";
  const named = references.get(url);
  if (named) return named[ja ? 1 : 0];
  if (url.startsWith("https://docs.nvidia.com/jetson/")) {
    if (url.endsWith("/quick_start.html")) return ja ? "Jetson はじめに" : "Jetson quick start";
    if (url.endsWith("/setup_bsp.html")) return ja ? "Jetson BSPのセットアップ" : "Jetson board software setup";
  }
  const github = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)(\/.*)?$/.exec(url);
  if (!github) return;
  const [, owner, repo, path] = github;
  if (!path) return ja ? undefined : owner + "/" + repo;
  if (path.endsWith("/install.md")) return repo + (ja ? " 導入資料" : " setup notes");
  if (repo === "ESP32-Cheap-Yellow-Display" && path.endsWith("/SETUP.md")) return ja ? "CYD 初期設定" : "CYD setup guide";
  if (path.endsWith("/camera-recovery.md")) return ja ? "カメラの復旧方法の資料" : "Camera recovery notes";
  if (path.endsWith("/flashing-sticky.md")) return ja ? "Sticky 書き込み手順" : "Sticky flashing guide";
  if (path.startsWith("/releases/tag/")) return repo + " · " + path.split("/").pop();
  if (repo === "smalltv-ultra" && path.endsWith(".pdf")) return repo + (ja ? " 説明書（PDF）" : " manual (PDF)");
}
