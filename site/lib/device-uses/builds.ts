import type { UsesLocale } from "../uses/community";

// Which hardware other people's builds run on. A device is listed only where
// the maker (or the project's own documentation) names it, so "ESP32 dev
// board" or "a Raspberry Pi" alone is not a match. None of these builds are by
// Hackshop. Descriptions are Hackshop's own words.

type Text = Record<UsesLocale, string>;

/** Records in lib/uses/community.json, by catalog device. */
export const RECORD_DEVICES: Readonly<Record<number, readonly string[]>> = {
  6: ["seeed-reterminal-e1002"],
  8: ["m5stack-stopwatch"],
  15: ["seeed-reterminal-e1001"],
  17: ["seeed-reterminal-sticky", "seeed-reterminal-e1002"],
  28: ["m5stack-stackchan"],
  29: ["m5stack-cores3", "m5stack-core2-v1-0"],
  33: ["m5stack-sticks3"],
  34: ["m5stack-sticks3"],
  103: ["ulanzi-tc001-awtrix-ng"],
  105: ["tidbyt-gen1"],
  106: ["sunton-esp32-2432s028r"],
  107: ["sunton-esp32-2432s028r"],
  108: ["sunton-esp32-2432s028r"],
  109: ["sunton-esp32-2432s028r"],
  110: ["sunton-esp32-2432s028r"],
  111: ["seeed-sensecap-indicator"],
  112: ["seeed-sensecap-indicator"],
};

/** Projects in community-builds.json, by catalog device. English uses the entry's own title and summary. */
export const PROJECT_DEVICES: Readonly<Record<string, { devices: readonly string[]; ja: string }>> = {
  "esp-claw-chat-programmed-board": {
    devices: ["espressif-esp32-s3-devkitc-1", "m5stack-cores3", "m5stack-sticks3", "lilygo-t-display-s3"],
    ja: "Espressifのオープンソースのエージェント用ファームウェアです。ブラウザから書き込み、AIのAPIキーを入れると、Web画面やTelegramで頼むだけでLED、センサー、簡単なゲームを動かせます。",
  },
  "xiaozhi-esp32-voice-assistant": {
    // The breadboard build specifies N16R8. The catalog's DevKitC-1 is N8R8.
    // The C5 device record documents its dedicated XiaoZhi firmware option.
    devices: ["m5stack-cores3", "m5stack-stackchan", "waveshare-esp32-c5-touch-lcd-3-5"],
    ja: "マイクとスピーカーを付けたESP32を音声アシスタントに変えるファームウェアです。公式のサービスを使うことも、自分のパソコンにつないでClaude Codeと話すこともできます。",
  },
  "agent-buddy-coding-agent-display": {
    // Requires B or C. The plain 1.75 runs a different project below.
    devices: ["waveshare-esp32-s3-touch-amoled-1-75c"],
    ja: "Waveshareの小さな丸型タッチ画面に、Claude Code、Codex、GitHub Copilotなどの状態に合わせて、作業中、確認待ち、完了を表すキャラクターが出ます。設定はパソコンのアプリで行います。",
  },
  "openai-live-esp32-voice": {
    devices: ["waveshare-esp32-s3-touch-amoled-1-75", "m5stack-stackchan"],
    ja: "OpenAIが公開した、ESP32ボードからLive音声モデルと会話するためのサンプルです。画面に字幕が出ます。実験的なもので、自分でビルドする必要があります。",
  },
  "circuitsetup-6ch-esp32-energy-meter": {
    devices: ["esp32-devkit-c"],
    ja: "クランプ式の電流センサーで回路ごとの消費電力を測り、Home Assistantのエネルギー画面に送ります。",
  },
  "esp32-weather-epd-e-paper-display": {
    devices: ["waveshare-7-5-epaper-hat"],
    ja: "ESP32がときどき起動して、天気予報と室内の温湿度を7.5インチの電子ペーパーに表示します。",
  },
  "openhasp-home-assistant-wall-panel": {
    devices: ["sunton-esp32-2432s028r", "m5stack-core2-v1-0", "seeed-sensecap-indicator"],
    ja: "ESP32のタッチ画面を、MQTTで動かす壁付けの操作パネルにするファームウェアです。",
  },
  "retro-go-esp32-handheld": {
    devices: ["odroid-go"],
    ja: "SDカードに入れた手持ちのファミコンやゲームボーイなどのゲームを動かすランチャーです。",
  },
  "phoniebox-raspberry-pi-jukebox": {
    devices: ["raspberry-pi-4b"],
    ja: "RFIDカードをかざすと曲やラジオが流れる、子ども向けの音楽ボックスです。",
  },
  "moode-raspberry-pi-network-player": {
    devices: ["raspberry-pi-4b", "raspberry-pi-5"],
    ja: "Raspberry PiとDACを、ブラウザから操作できるネットワーク音楽プレーヤーにします。",
  },
  "magicmirror-smart-mirror": {
    devices: ["raspberry-pi-4b", "raspberry-pi-5"],
    ja: "ハーフミラーの裏の画面に、時計、天気、予定、ニュースを表示するスマートミラーです。",
  },
  "frigate-nvr-person-detection": {
    devices: ["waveshare-hailo-8-m2"],
    ja: "カメラ映像を手元で解析し、人や車、動物が映ったときだけ知らせる録画システムです。",
  },
  "kindle-home-assistant-dashboard": {
    devices: ["amazon-kindle-paperwhite-gen2", "kindle-paperwhite-7th-gen-koreader"],
    ja: "脱獄したKindleが、Home Assistantの画面を白黒の画像として定期的に取り込んで表示します。",
  },
  "stack-chan-desk-companion": {
    devices: ["m5stack-stackchan", "m5stack-cores3", "m5stack-core2-v1-0"],
    ja: "M5Stackの画面を顔に、2つのサーボを首に使う手のひらサイズのロボット。ケースの3Dデータと回路図も公開されています。",
  },
};

export interface OwnerBuild {
  id: string;
  by: string | Text;
  date?: string;
  url: string;
  what: Text;
  /** The hardware as the maker describes it. */
  hardware: Text;
}

/** Builds found for one catalog device that no /uses page credits. */
export const DEVICE_BUILDS: Readonly<Record<string, readonly OwnerBuild[]>> = {
  "m5stack-stopwatch": [
    {
      id: "m5watch-trackpad", by: "Hawkie's App and Game Lab", url: "https://github.com/hawkymisc/m5watch-trackpad",
      what: {
        en: "A trackpad for a Mac: slide on the round screen to move the cursor and use the rim to scroll.",
        ja: "Mac用のトラックパッド。丸い画面をなぞってカーソルを動かし、外周でスクロールします。",
      },
      hardware: { en: "M5Stack StopWatch (C152, CST820 touch)", ja: "M5Stack StopWatch（CST820搭載のC152）" },
    },
    {
      id: "cyber-watch", by: "tsukurugakari", url: "https://github.com/tsukurugakari/Cyber-Watch",
      what: {
        en: "Cyber Watch: a globe you spin with a finger, drawn with public network observation data.",
        ja: "CYBER WATCH：公開されたネットワーク観測データを描く、指で回せる地球儀です。",
      },
      hardware: { en: "M5Stack StopWatch (CST820 touch)", ja: "M5Stack StopWatch（CST820搭載機）" },
    },
  ],
};

const UNNAMED = { en: "Photo frame, model not stated", ja: "写真フレーム（機種の記載なし）" };

/**
 * What owners run on hacked Android photo frames. Found through the "community
 * builds" list in wesbos/photo-frame-dashboard. Checked on 2026-12-23 against the
 * page, the project's README or a copy of the post.
 */
export const FRAME_BUILDS: readonly OwnerBuild[] = [
  {
    id: "ajbates93-kitchen", by: "Alex Bates", date: "2026-10-23",
    url: "https://alexbates.dev/blog/hacking-a-photo-frame-into-a-family-dashboard",
    what: {
      en: "A family screen with calendars, tasks, a shopping list, photos, smart-home controls and a Claude page, served from a Raspberry Pi.",
      ja: "家族用の画面。予定、やること、買い物リスト、写真、家電の操作、Claudeの画面を、Raspberry Piから配信します。",
    },
    hardware: { en: "Humblestead 10.1-inch frame (Allwinner)", ja: "Humblesteadの10.1インチフレーム（Allwinner）" },
  },
  {
    id: "harshakvs-desk", by: "Sreeharsha Kotta", date: "2026-10-26",
    url: "https://harshakvs.github.io/my-portfolio/blog/desk-frame/",
    what: {
      en: "A desk command center: live cricket and football, groceries with calories, chess puzzles and a focus timer. Alexa can update it by voice.",
      ja: "机の上の司令塔。クリケットとサッカーの速報、カロリー付きの買い物記録、詰めチェス、集中タイマーを表示し、Alexaの声でも更新できます。",
    },
    hardware: { en: "PF1007L", ja: "PF1007L" },
  },
  {
    id: "sambartle-home-hq", by: "sambartle",
    url: "https://github.com/sambartle/photo-frame-dashboard/blob/main/dashboard/README-home-hq.md",
    what: {
      en: "Home HQ: a leave-by countdown with live drive times, bin days, weather warnings, a shared shopping list and Home Assistant status.",
      ja: "Home HQ：移動時間から逆算した出発時刻、ごみの日、気象警報、共有の買い物リスト、Home Assistantの状態を表示します。",
    },
    hardware: { en: "PF1007L and a C-2 digital calendar", ja: "PF1007LとC-2デジタルカレンダー" },
  },
  {
    id: "computerjazz-bike", by: "computerjazz", url: "https://picopi.cc/blog/virtual-bike-trip",
    what: {
      en: "A map that moves as you pedal: an ESP32 on a cheap exercise bike sends each turn of the wheel to the frame.",
      ja: "こいだ分だけ地図の上を進む画面。安価なエアロバイクに付けたESP32が、車輪の回転を送ります。",
    },
    hardware: UNNAMED,
  },
  {
    id: "mado", by: "abradburne", url: "https://github.com/abradburne/mado",
    what: {
      en: "Mado: a painting of the day with the time and weather over it. AI agents can post project status and alerts to it.",
      ja: "Mado：日替わりの名画に時刻と天気を重ねて表示。AIエージェントから作業の状況や通知も送れます。",
    },
    hardware: { en: "Uhale 102KZ (Rockchip RK3126)", ja: "Uhale 102KZ（Rockchip RK3126）" },
  },
  {
    id: "framarchy", by: "lachieh", url: "https://github.com/lachieh/framarchy",
    what: {
      en: "A touch dashboard for Home Assistant: lights and climate on a 3D floor plan, plus the car and the washing machine.",
      ja: "Home Assistantのタッチ画面。3Dの間取り図で照明と空調を操作し、車や洗濯機の状態も確認できます。",
    },
    hardware: { en: "Frameo DPF Frame 157 (Rockchip RK3326)", ja: "Frameo DPF Frame 157（Rockchip RK3326）" },
  },
  {
    id: "startos-dashboard", by: "aoeu10", url: "https://github.com/aoeu10/photo-frame-dashboard-server",
    what: {
      en: "A family dashboard hosted on a StartOS server at home. The frame opens one page on the local network and needs no account.",
      ja: "自宅のStartOSサーバーで動かす家族用ダッシュボード。フレームは家庭内のページを1つ開くだけで、アカウントは不要です。",
    },
    hardware: { en: "Dragon Touch Classic10 Charm and DPF Frame 156", ja: "Dragon Touch Classic10 CharmとDPF Frame 156" },
  },
  {
    id: "weather-channel", by: "derekparks.dev", date: "2026-10-11",
    url: "https://bsky.app/profile/derekparks.dev/post/3mxmtav5pqk2t",
    what: {
      en: "A 1990s-style weather channel that scrolls the forecast, radar, a snow report, family photos and a calendar.",
      ja: "90年代の天気チャンネル風の画面。予報、レーダー、積雪情報、家族の写真、予定が順番に流れます。",
    },
    hardware: UNNAMED,
  },
  {
    id: "tv-remote", by: "@PeterChacon30", date: "2026-10-13", url: "https://x.com/PeterChacon30/status/2109867771987378629",
    what: {
      en: "One remote control for every Samsung TV in the house, with film themes.",
      ja: "家中のSamsungのテレビをまとめて操作するリモコン。映画風のテーマも選べます。",
    },
    hardware: UNNAMED,
  },
  {
    id: "home-assistant-room", by: "@martinwoodward", date: "2026-10-12", url: "https://x.com/martinwoodward/status/2109794375618490770",
    what: {
      en: "A living-room Home Assistant screen with its own boot picture.",
      ja: "起動画面まで自作した、リビング用のHome Assistantの画面です。",
    },
    hardware: UNNAMED,
  },
  {
    id: "photo-matching", by: "@5cheeseburgers", date: "2026-10-12", url: "https://x.com/5cheeseburgers/status/2109748242561081605",
    what: { en: "A photo matching game for the family.", ja: "家族で遊べる、写真の神経衰弱ゲームです。" },
    hardware: UNNAMED,
  },
  {
    id: "lcars", by: "@JesseWaites", date: "2026-10-11", url: "https://x.com/JesseWaites/status/2109394924265144483",
    what: {
      en: "A home screen in the style of the computers in Star Trek: The Next Generation.",
      ja: "「新スタートレック」のコンピューター画面を再現したホーム画面です。",
    },
    hardware: UNNAMED,
  },
];

const SKYLIGHT_BUILD: OwnerBuild = {
  id: "skylight-home-assistant", by: { en: "A Skylight owner, in Wes Bos's notes", ja: "Skylightの所有者（Wes Bosさんの記録）" },
  url: "https://github.com/wesbos/photo-frame-dashboard/blob/main/docs/skylight-150cal-ddr-v126.md",
  what: {
    en: "A full-screen Home Assistant dashboard, reached through the hidden menu without writing any firmware.",
    ja: "隠しメニューから設定し、ファームウェアを書き換えずにHome Assistantを全画面で表示しています。",
  },
  hardware: { en: "Skylight Calendar 150-CAL", ja: "Skylight Calendar 150-CAL" },
};

/**
 * Library pages about devices the hardware catalog does not list. The page is
 * the device's page, so it carries the section itself.
 */
export const FRAME_PAGES: Readonly<Record<string, { name: Text; builds: readonly OwnerBuild[] }>> = {
  "biuframe-synergy-10x1-dashboard": { name: { en: "hacked photo frames", ja: "改造した写真フレーム" }, builds: FRAME_BUILDS },
  "aimor-pf1007l-photo-frame": {
    name: { en: "hacked photo frames", ja: "改造した写真フレーム" },
    // Builds on this exact frame first.
    builds: [...FRAME_BUILDS].sort((a, b) => Number(b.hardware.en.includes("PF1007L")) - Number(a.hardware.en.includes("PF1007L"))),
  },
  "skylight-calendar-15-local-dashboard": {
    name: { en: "hacked calendars and photo frames", ja: "改造したカレンダーと写真フレーム" }, builds: [SKYLIGHT_BUILD, ...FRAME_BUILDS],
  },
};
