import type { Locale } from "@/lib/ui/nav";

// What each full setup's picture (site/public/setups/<id>/) shows. All are
// Hackshop's own 3D renders, made by scripts/blender/teardowns/setups.py.

interface SetupPicture {
  /** The hardware in the picture, for share cards. */
  hardware: string;
  alt: Record<Locale, string>;
  /** Whose published design files the shape comes from. */
  shape?: { by: string; licence: string; url: string };
}

export const SETUP_PICTURES: Readonly<Record<string, SetupPicture>> = {
  "esp-claw-chat-programmed-board": {
    hardware: "ESP32-S3-DevKitC-1",
    alt: {
      en: "An ESP32-S3 board on a breadboard with its light on, beside a phone chat asking it to blink the light",
      ja: "ブレッドボードに挿したESP32-S3ボードのLEDが光り、横のスマートフォンのチャットに点滅の指示が表示されている",
    },
  },
  "xiaozhi-esp32-voice-assistant": {
    hardware: "ESP32-S3-DevKitC-1, OLED, mic, speaker",
    alt: {
      en: "An ESP32-S3 board on a breadboard, wired to a small OLED screen, a microphone, an amplifier and a speaker",
      ja: "ブレッドボード上のESP32-S3ボードに、小さなOLED画面、マイク、アンプ、スピーカーを配線した様子",
    },
  },
  "omi-open-source-ai-pendant": {
    hardware: "Omi pendant",
    alt: { en: "A small round black Omi pendant on a cord, with its white light on", ja: "ひもを通した黒くて丸い小型のOmiペンダント。白いランプが点灯している" },
    shape: { by: "Based Hardware", licence: "MIT", url: "https://github.com/BasedHardware/omi" },
  },
  "agent-buddy-coding-agent-display": {
    hardware: "Waveshare ESP32-S3-Touch-AMOLED-1.75C",
    alt: {
      en: "A round touch screen in an orange stand, showing a small robot and a message that Claude Code needs an OK",
      ja: "オレンジ色のスタンドに載った丸いタッチ画面に、小さなロボットと、Claude Codeが確認を待っているというメッセージが表示されている",
    },
  },
  "tiny-engineer-desk-robot": {
    hardware: "Tiny Engineer",
    alt: { en: "A small red and black printed robot sitting at a miniature desk with a laptop, a mug and a lamp", ja: "赤と黒の3Dプリント製の小さなロボットが、ノートパソコン、マグカップ、ランプのあるミニチュアの机に座っている" },
    shape: { by: "jamro", licence: "CERN-OHL-S-2.0", url: "https://github.com/jamro/tiny-engineer" },
  },
  "openai-live-esp32-voice": {
    hardware: "M5Stack StackChan",
    alt: { en: "A StackChan desk robot with live captions of a conversation on its screen", ja: "会話の字幕を画面に表示している卓上ロボットStackChan" },
  },
  "crowpanel-esphome-home-assistant-panel": {
    hardware: "Elecrow CrowPanel Advanced 9-inch",
    alt: { en: "A nine-inch touch panel on a stand, showing a home dashboard with lights and temperature", ja: "スタンドに立てた9インチのタッチパネルに、照明や温度を示す家のダッシュボードが表示されている" },
  },
  "t-deck-max-inkdeck-meck": {
    hardware: "LILYGO T-Deck Max",
    alt: { en: "A handheld with an e-paper screen showing a page being written, above a small keyboard", ja: "電子ペーパーの画面に書きかけの文章を表示した携帯端末。下に小さなキーボードがある" },
    shape: { by: "LILYGO", licence: "MIT", url: "https://github.com/Xinyuan-LilyGO/T-Deck-MAX" },
  },
  "kicad-happy-pcb-review": {
    hardware: "KiCad",
    alt: { en: "A green circuit board and a pen on a printed board review with its findings marked", ja: "指摘事項を記した基板レビューの印刷物の上に、緑色の基板とペンが置かれている" },
  },
  "kicad-mcp-server": {
    hardware: "KiCad",
    alt: { en: "A laptop showing a circuit board layout, with the finished green board beside it", ja: "基板のレイアウトを表示したノートパソコンと、その横に置かれた完成品の緑色の基板" },
  },
  "so-arm102-lerobot-arms": {
    hardware: "SO-ARM102",
    alt: { en: "Two white desktop robot arms: a small one with a hand grip, and a larger one with an orange gripper", ja: "白い卓上ロボットアーム2台。小さいほうには手で握るグリップ、大きいほうにはオレンジ色のグリッパーが付いている" },
    shape: { by: "RoboNine", licence: "CERN-OHL-P-2.0", url: "https://github.com/roboninecom/SO-ARM102" },
  },
};
