export const examples = {
  desk: { kind: "preview", href: "/use-cases/muse-assistant#reply-desk", en: "Try a one-line reply", ja: "一行の返事を試す" },
  charm: { kind: "preview", href: "/use-cases/muse-assistant#reply-charm", en: "Try a round screen", ja: "丸い画面であいさつを試す" },
  pocket: { kind: "preview", href: "/use-cases/muse-assistant#reply-pocket", en: "Try a weekday display", ja: "曜日の表示を試す" },
  remote: { kind: "preview", href: "/use-cases/muse-assistant#reply-remote", en: "Try a short reply", ja: "短い返事を試す" },
  fridge: { kind: "preview", href: "/use-cases/muse-assistant#reply-fridge", en: "Change a sample time", ja: "予定の時刻を変えてみる" },
  pi: { kind: "setup", href: "/resources/muse-on-a-raspberry-pi#setup", en: "Check the Pi setup", ja: "ラズパイの設定手順" },
  compare: { kind: "comparison", href: "/use-cases/muse-assistant#compare", en: "Compare Muse setups", ja: "Museの構成を比較" },
  calendar: { kind: "preview", href: "/displays/kitchen-calendar#sample", en: "Open a sample day", ja: "予定表の見本を開く" },
  paper: { kind: "preview", href: "/use-cases/print-your-calendar#sample", en: "Try a paper layout", ja: "紙のレイアウトを試す" },
  displays: { kind: "comparison", href: "/use-cases/calendar-displays#compare", en: "Compare calendar displays", ja: "予定表の表示方法を比較" },
  echo: { kind: "comparison", href: "/use-cases/reuse-an-echo#compare", en: "Compare Echo projects", ja: "Echoの使い道を比較" },
  tone: { kind: "sound_test", href: "/use-cases/reuse-an-echo#speaker-test", en: "Open the sound test", ja: "テスト音で確認する" },
} as const;

export type CheckExample = keyof typeof examples;

/** These five demos use fixed replies. Keep this boundary visible even if an
 * assistant opens just the device record, without the full comparison guide. */
export const replyScope = {
  en: "Trying a preset reply in the browser doesn’t connect to Muse or save a project.",
  ja: "ブラウザーで返事の見本を試すだけでは、Museへの接続やプロジェクトの保存は行われません。",
};

export function isReplyExample(href: string) {
  return href.startsWith("/use-cases/muse-assistant#reply-") &&
    Object.values(examples).some(example => example.href === href);
}

export function exampleNote(id: CheckExample) {
  if (!isReplyExample(examples[id].href)) return undefined;
  switch (id) {
    case "fridge": return {
      en: replyScope.en + " The park visit is fictional. The demo doesn’t sync your calendar.",
      ja: replyScope.ja + " 公園の予定は架空のもので、お使いのカレンダーとは同期しません。",
    };
    case "pocket": return {
      en: replyScope.en + " The weekday display is a separate example from the bench counter.",
      ja: replyScope.ja + " 曜日の表示と部品カウンターは別の作例です。",
    };
    default: return replyScope;
  }
}

// Public devices with a relevant follow-up. Use the same mapping when
// rendering links and validating clicks. Do not infer support from a label.
const devices = new Map<string, CheckExample>();
function show(key: CheckExample, ids: string[]) {
  for (const id of ids) devices.set(id, key);
}
show("desk", ["m5stack-cores3"]);
show("charm", ["waveshare-esp32-s3-touch-amoled-1-75c"]);
show("pocket", ["m5stack-stopwatch"]);
show("remote", ["m5stack-sticks3"]);
show("fridge", ["seeed-reterminal-e1001"]);
show("pi", ["raspberry-pi-4b", "raspberry-pi-5", "raspberry-pi-zero-2w"]);
show("compare", [
  "dell-wyse-5070", "hp-t620-plus", "intel-nuc", "lenovo-thinkcentre-tiny",
  "seeed-respeaker-lite-xiao-esp32s3", "home-assistant-voice-pe", "espressif-esp32-s3-box-3",
  "aipi-lite",
]);
show("calendar", [
  "ideaspark-esp32-1-9-lcd", "waveshare-esp32-c6-touch-amoled-1-8",
  "waveshare-esp32-c6-lcd-1-47", "waveshare-esp32-p4-wifi6-touch-lcd-3-5",
  "waveshare-esp32-s3-touch-lcd-7", "waveshare-esp32-p4-wifi6-touch-lcd-4-3",
  "guition-jc3248w535", "freenove-fnk0104b", "sunton-esp32-2432s028r",
  "waveshare-esp32-s3-touch-lcd-4-3b", "waveshare-esp32-c5-touch-lcd-3-5", "apple-ipad-mini-4",
  "ipad-2", "onn-7-2024-kiosk", "google-pixel-3a", "oneplus-5t", "samsung-galaxy-s9",
  "google-nexus-5x",
]);
show("paper", [
  "seeed-reterminal-e1002", "seeed-reterminal-e1003",
  "seeed-reterminal-sticky",
]);
show("displays", [
  "electric-objects-eo1", "tidbyt-gen1", "ulanzi-tc001-awtrix-ng", "geekmagic-smalltv-ultra",
  "chumby", "barnes-noble-nook-touch", "amazon-kindle-paperwhite-gen2", "kobo-clara-hd",
  "remarkable-2", "boox-poke-3", "kindle-paperwhite-7th-gen-koreader", "remarkable-1-toltec",
  "lilygo-ttgo-t5-epaper", "lilygo-t-display-s3", "lilygo-t5-epaper-s3", "m5stack-coreink",
]);
show("echo", [
  "amazon-echo-show-5-2nd-gen-techo5", "amazon-echo-show-5-1st-gen-techo5",
  "amazon-echo-show-8-1st-gen-techo5", "amazon-echo-spot-1st-gen-techo5",
]);
show("tone", ["amazon-echo-dot-2nd-gen-echocli"]);

export function checkExample(id: string): CheckExample | undefined {
  return devices.get(id);
}
