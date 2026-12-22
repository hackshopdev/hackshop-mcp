import styles from "@/components/editorial/article-pictures.module.css";
import { boardPath } from "./board-slugs";
import { originalTile } from "./tile-media";

export type PictureLocale = "en" | "ja";
type Text = Record<PictureLocale, string>;

interface Board { deviceId: string; name: string; note?: Text }
interface Stand { deviceId: string; name: string }

/** `before` is the zero-based position of an h2 or h3 in the article; the picture goes right after that heading. "start" is above the first paragraph. */
type Block = { at: number | "start" } & (
  | { kind: "boards"; boards: Board[] }
  | { kind: "stands"; stands: Stand[] }
  | { kind: "pi-diagram" }
);

export interface ArticleLead {
  src: string;
  srcSet: string;
  width: number;
  height: number;
  alt: Text;
  caption: Text;
  /** Set when the picture shows Seeed's own board models, whose licence asks for a credit. */
  seeedCredit?: boolean;
}

const RENDER_NOTE: Text = { en: "3D render, not a photo.", ja: "3Dレンダリング画像です。" };
const CONCEPT_NOTE: Text = { en: "Concept image, not a photo.", ja: "イメージ画像です（写真ではありません）。" };

function toolScene(slug: string, alt: Text, seeedCredit = false): ArticleLead {
  const base = `/tools/${slug}`;
  return { src: `${base}-960.webp`, srcSet: `${base}-960.webp 960w, ${base}.webp 1600w`, width: 960, height: 720, alt, caption: CONCEPT_NOTE, seeedCredit };
}

function renderLead(deviceId: string, name: string): ArticleLead | undefined {
  const tile = originalTile(deviceId);
  return tile && { ...tile, alt: { en: `3D render of the ${name}`, ja: `${name}の3Dレンダリング画像` }, caption: RENDER_NOTE };
}

export const PORT_FINDER_LEAD = toolScene("esp32-port-finder", {
  en: "An ESP32 development board connected to a laptop with an orange USB cable",
  ja: "オレンジ色のUSBケーブルでノートパソコンに接続したESP32開発ボード",
});

const LEADS: Record<string, ArticleLead | undefined> = {
  "muse-on-a-raspberry-pi": renderLead("raspberry-pi-5", "Raspberry Pi 5"),
  "best-muse-gadget-setups": toolScene("muse-board-picker", {
    en: "Seven small boards and gadgets that can run Muse, side by side on a wooden table",
    ja: "木のテーブルに並べた、Museを使える7種類の小型ボードと端末",
  }, true),
  "get-something-3d-printed-without-a-printer": toolScene("3d-print-cost-calculator", {
    en: "An orange 3D printed phone stand on a scale beside a spool of filament and a cost note",
    ja: "はかりに載せたオレンジ色の3Dプリント製スマホスタンドと、フィラメント、費用のメモ",
  }),
};

const STICKS3: Board = { deviceId: "m5stack-sticks3", name: "M5Stack StickS3" };
const WAVESHARE: Board = { deviceId: "waveshare-esp32-s3-touch-amoled-1-75c", name: "Waveshare ESP32-S3-Touch-AMOLED-1.75C" };
const WATCHER: Board = { deviceId: "seeed-sensecap-watcher", name: "Seeed SenseCAP Watcher" };
const AIPI: Board = { deviceId: "aipi-lite", name: "AIPI Lite" };
const PI_ZERO: Board = { deviceId: "raspberry-pi-zero-2w", name: "Raspberry Pi Zero 2 W" };
const PI_5: Board = { deviceId: "raspberry-pi-5", name: "Raspberry Pi 5" };
const note = (board: Board, en: string, ja: string): Board => ({ ...board, note: { en, ja } });
const boards = (at: Block["at"], ...list: Board[]): Block => ({ at, kind: "boards", boards: list });

export const ARTICLE_PICTURES: Record<string, Block[]> = {
  "muse-on-a-raspberry-pi": [
    { at: 0, kind: "pi-diagram" },
    boards(1,
      note(PI_ZERO, "Light shell and file jobs", "軽いシェル操作とファイル作業"),
      note(PI_5, "Room for apps like Home Assistant", "Home Assistantなどのアプリも動かす"),
      note({ deviceId: "raspberry-pi-4b", name: "Raspberry Pi 4 Model B" }, "Use it if you already own one", "すでに持っているならこれで十分")),
  ],
  "best-muse-gadget-setups": [
    boards(3, WAVESHARE),
    boards(4, STICKS3),
    boards(5, { deviceId: "seeed-reterminal-e1002", name: "Seeed reTerminal E1002" }),
    boards(6, { deviceId: "seeed-reterminal-e1001", name: "Seeed reTerminal E1001" }),
    boards(7, WATCHER),
    boards(8, PI_5, PI_ZERO),
  ],
  "muse-desk-companion-watcher-vs-waveshare-vs-aipi": [
    boards("start",
      note(WATCHER, "The one with a camera", "カメラ付き"),
      note(WAVESHARE, "The best screen", "画面で選ぶなら"),
      note(AIPI, "The cheapest, battery included", "いちばん安く、電池も付属")),
    boards(5,
      { deviceId: "guition-jc3248w535", name: "Guition JC3248W535" },
      { deviceId: "m5stack-cardputer-adv", name: "M5Stack Cardputer ADV" },
      { deviceId: "m5stack-stickc-plus2", name: "M5StickC Plus2" }),
  ],
  "build-an-ai-agent-body-in-an-afternoon": [
    boards(1,
      note({ deviceId: "espressif-esp32-c5-devkitc-1", name: "Espressif ESP32-C5-DevKitC-1" }, "Easiest first flash", "最初の書き込みがいちばん簡単"),
      note(STICKS3, "Pocket push-to-talk", "ポケットに入る音声端末"),
      note(WAVESHARE, "Round desk display", "机に置く丸い画面")),
  ],
  "get-something-3d-printed-without-a-printer": [
    { at: 5, kind: "stands", stands: [STICKS3, { ...WAVESHARE, name: "Waveshare AMOLED 1.75C" }] },
  ],
};

export function articleLead(slug: string): ArticleLead | undefined {
  return LEADS[slug];
}

/** Absolute picture URLs for an article's structured data, the lead picture first. */
export function articlePictureUrls(slug: string): string[] {
  const urls = [LEADS[slug]?.src, ...(ARTICLE_PICTURES[slug] ?? []).flatMap((block) =>
    block.kind === "boards" ? block.boards.map((board) => originalTile(board.deviceId)?.src) : [])];
  return [...new Set(urls.flatMap((url) => url ? [`https://www.hackshop.dev${url}`] : []))];
}

/** Adds the article's pictures to its checked-in HTML. Both languages share one heading structure, so one position serves both. */
export function withArticlePictures(slug: string, html: string, locale: PictureLocale): string {
  const blocks = ARTICLE_PICTURES[slug];
  if (!blocks) return html;
  const start = blocks.filter((block) => block.at === "start").map((block) => blockHtml(block, locale)).join("");
  let heading = -1;
  return start + html.replace(/<\/h[23]>/g, (tag) => {
    heading += 1;
    return tag + blocks.filter((block) => block.at === heading).map((block) => blockHtml(block, locale)).join("");
  });
}

function blockHtml(block: Block, locale: PictureLocale): string {
  if (block.kind === "pi-diagram") return piDiagram(locale);
  if (block.kind === "stands") return figure(block.stands.map((stand) => standHtml(stand, locale)), locale === "ja"
    ? "Hackshopのスタンド設計図。STLファイルをそのまま出力サービスに送れます。"
    : "Hackshop's stand drawings. Send the STL file to a print service as it is.");
  return figure(block.boards.map((board) => boardHtml(board, locale, block.boards.length)), locale === "ja"
    ? "3Dレンダリング画像です。押すとボードの詳細を開きます。"
    : block.boards.length > 1 ? "3D renders, not photos. Select one for its specs and price." : "3D render, not a photo. Select it for specs and price.");
}

function figure(items: string[], caption: string): string {
  return `<figure class="${styles.figure}" data-article-pictures="${items.length}"><div class="${styles.row}">${items.join("")}</div><figcaption>${caption}</figcaption></figure>`;
}

function boardHtml(board: Board, locale: PictureLocale, count: number): string {
  const tile = originalTile(board.deviceId);
  if (!tile) return "";
  const path = boardPath(board.deviceId) ?? `/devices/${board.deviceId}`;
  const alt = locale === "ja" ? `${board.name}の3Dレンダリング画像` : `3D render of the ${board.name}`;
  const sizes = count === 1 ? "(max-width: 700px) 86vw, 460px" : count === 2 ? "(max-width: 700px) 42vw, 360px" : "(max-width: 700px) 86vw, 260px";
  return `<a class="${styles.item}" href="${locale === "ja" ? "/ja" : ""}${path}"><img src="${tile.src}" srcset="${tile.srcSet}" sizes="${sizes}" width="${tile.width}" height="${tile.height}" alt="${alt}" loading="lazy" decoding="async"><strong>${board.name}</strong>${board.note ? `<span>${board.note[locale]}</span>` : ""}</a>`;
}

function standHtml(stand: Stand, locale: PictureLocale): string {
  const base = `/cad/${stand.deviceId}/desk-stand`;
  const alt = locale === "ja" ? `${stand.name}用卓上スタンドの線画` : `Line drawing of the desk stand for the ${stand.name}`;
  return `<a class="${styles.item}" href="${base}.stl" download><img class="${styles.drawing}" src="${base}.svg" width="400" height="330" alt="${alt}" loading="lazy" decoding="async"><strong>${stand.name}</strong><span>${locale === "ja" ? "STLをダウンロード" : "Download the STL"}</span></a>`;
}

/** Who talks to whom once a Pi is paired. Every link in it is described in the article. */
function piDiagram(locale: PictureLocale): string {
  const ja = locale === "ja";
  const t = ja
    ? { title: "MuseとRaspberry Piのつながり", desc: "スマートフォンのMuseアプリで頼むと、Museがネットワーク経由でRaspberry Piに作業を渡します。Bluetoothはペアリングのときだけ使います。",
        phone: "Museアプリ", phoneSub: "スマホで頼む", muse: "Muse", museSub: "クラウド", pi: "Raspberry Pi", piSub: "コマンドとファイル操作を実行", ble: "Bluetooth", ble2: "ペアリング時", net: "ネットワーク", net2: "作業と結果" }
    : { title: "How Muse and a Raspberry Pi connect", desc: "You ask in the Muse app on your phone. Muse passes the job to the Raspberry Pi over your network. Bluetooth is only used for pairing.",
        phone: "Muse app", phoneSub: "You ask here", muse: "Muse", museSub: "In the cloud", pi: "Raspberry Pi", piSub: "Runs commands, handles files", ble: "Bluetooth", ble2: "for pairing", net: "Your network", net2: "jobs and results" };
  const id = `pi-diagram-${locale}`;
  const box = (x: number, y: number, w: number, title: string, sub: string) =>
    `<rect x="${x}" y="${y}" width="${w}" height="66" rx="12"/><text x="${x + w / 2}" y="${y + 29}" data-title="">${title}</text><text x="${x + w / 2}" y="${y + 50}">${sub}</text>`;
  return `<figure class="${styles.figure}" data-article-pictures="diagram"><svg class="${styles.diagram}" viewBox="0 0 400 262" role="img" aria-labelledby="${id}-t ${id}-d"><title id="${id}-t">${t.title}</title><desc id="${id}-d">${t.desc}</desc><defs><marker id="${id}-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 8 4 0 8z" data-arrow=""/></marker></defs>${box(4, 6, 142, t.phone, t.phoneSub)}${box(254, 6, 142, t.muse, t.museSub)}${box(4, 190, 392, t.pi, t.piSub)}<path d="M152 39H246" marker-start="url(#${id}-a)" marker-end="url(#${id}-a)"/><path d="M325 78V184" marker-start="url(#${id}-a)" marker-end="url(#${id}-a)"/><path d="M75 78V184" stroke-dasharray="5 5"/><text x="88" y="106" data-start="">${t.ble}</text><text x="88" y="124" data-start="">${t.ble2}</text><text x="312" y="106" data-end="">${t.net}</text><text x="312" y="124" data-end="">${t.net2}</text></svg><figcaption>${t.desc}</figcaption></figure>`;
}
