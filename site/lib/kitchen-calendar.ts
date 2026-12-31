import type { BuildProofBundle } from "./build-proof";

export const guide = "/displays/kitchen-calendar";
export const files = "/kitchen-calendar";
export const published = "2026-12-12";
export const updated = "2026-12-31";
export const proof = {
  maturity: "digital-prototype",
  interactive_3d: {
    href: guide + "#assembly", browser: "threejs", authoring: "blender",
    source_href: files + "/Kitchen-Calendar.zip",
  },
  demo_video: {
    href: files + "/kitchen-calendar.mp4", kind: "concept-animation",
    duration_seconds: 44.75, poster_href: files + "/poster.jpg",
    shows_real_hardware: false, resolution: { width: 1920, height: 1080 },
    source_href: files + "/Kitchen-Calendar.zip",
  },
  finished_build_photo: { status: "unavailable", reason: "not-built" },
} satisfies BuildProofBundle;

export const film = proof.demo_video;
export const kit = proof.interactive_3d.source_href;
export const pdf = files + "/Kitchen-Calendar-Plans.pdf";
export const device = "/reverse-engineering/ipad-mini-4-browser-dashboard";
export const metadataCopy = {
  en: {
    title: "Make a family calendar with an old iPad mini 4 · Hackshop",
    description: "Turn an iPad mini 4 into a kitchen calendar with Safari, a Mac and Google Calendar. Try a sample day and download the Python helper, A4 plans and STL files.",
    alt: "Rendered iPad mini 4 on two orange feet showing soccer practice at 5 PM on a kitchen counter",
    video: "Kitchen Calendar · From an old iPad to a family display",
    summary: "A concept animation of the Hackshop hardware lookup, AI build brief, Mac calendar connection and two printable feet. A sample soccer practice moves to five.",
  },
  ja: {
    title: "古いiPad mini 4で家族の予定表を作る · Hackshop",
    description: "iPad mini 4をキッチンの家族用カレンダーに。MacでGoogle カレンダーの予定を読み込み、Safariで表示する手順を紹介します。動作サンプル、Pythonスクリプト、A4図面、スタンドのSTLを配布しています。",
    alt: "キッチンでオレンジ色の2本の脚に載せたiPad mini 4に、午後5時のサッカーの予定が映るCG",
    video: "キッチンカレンダー · 古いiPadを家族の予定表に",
    summary: "Hackshopでの機種の確認、AIへの依頼、Macの設定、スタンドの製作を描いたCG動画。サンプルでは練習の開始時刻が午後5時に変わります。",
  },
};
