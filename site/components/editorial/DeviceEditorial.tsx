import { cameraManual, referenceTitle } from "@/lib/build-plan/references";
import { loadCatalog } from "@/lib/catalog";
import catalogNotes from "./catalog-notes.json";
import styles from "./device-editorial.module.css";

type Locale = "en" | "ja";
type Copy = Record<Locale, string>;
type Source = { label: string; url: string };
type Dispatch = { date: string; title: Copy; copy: Copy; sources: Source[] };

const dispatches: Record<string, Dispatch> = {
  "apple-ipad-mini-4": {
    date: "2026-12-10",
    title: { en: "Phil’s desk dashboard", ja: "Philさんの卓上ダッシュボード" },
    copy: {
      en: "Phil (@fhlcreative) brought a 2015 iPad mini 4 back to his desk to show the time, weather, calendar, website status, agent screens and client requests.",
      ja: "Philさん（@fhlcreative）は2015年のiPad mini 4を再利用。時計・天気・予定表に加え、運営サイトの状況やエージェントの画面、顧客からの変更依頼を一覧にしました。",
    },
    sources: [{ label: "Phil · X", url: "https://x.com/fhlcreative/status/2131134259947581730" }],
  },
  "m5stack-stopwatch": {
    date: "2026-12-11",
    title: { en: "A watch face becomes a trackpad", ja: "文字盤が小さなトラックパッドに" },
    copy: {
      en: "Hawkie’s App and Game Lab published firmware that turns the C152 touchscreen into a USB or Bluetooth pointer. The maker left the question of everyday usefulness open. The code gives you a way to judge the controls for yourself.",
      ja: "Hawkie’s App and Game Lab が、C152 のタッチ画面を USB または Bluetooth のポインターにするファームウェアを公開しました。作者自身も実用性は未知数としています。操作感が気になる人は、まず実装をのぞいてみてください。",
    },
    sources: [{ label: "Hawkie’s App and Game Lab · X", url: "https://x.com/hawkieslab/status/2131358347924262952" }, { label: "m5watch-trackpad · GitHub", url: "https://github.com/hawkymisc/m5watch-trackpad" }],
  },
  "geekmagic-smalltv-ultra": {
    date: "2026-12-04",
    title: { en: "A desk display for Home Assistant", ja: "Home Assistant の情報を卓上に" },
    copy: {
      en: "Adrien Brault’s community integration supports the SmallTV Ultra on stock firmware. Its December release gives a Home Assistant owner a second use for the same screen after trying a single GIF.",
      ja: "Adrien Brault のコミュニティ製連携は、純正ファームウェアの SmallTV Ultra に対応しています。まず GIF を一枚表示してみて、次は Home Assistant の情報を映す、という使い方ができます。",
    },
    sources: [{ label: "GeekMagic HACS · GitHub", url: "https://github.com/adrienbrault/geekmagic-hacs" }, { label: "v1.13.0", url: "https://github.com/adrienbrault/geekmagic-hacs/releases/tag/1.13.0" }],
  },
  "pebble-time": {
    date: "2025-01-27",
    title: { en: "Reading the original Pebble OS", ja: "初代 Pebble OS の実装を読む" },
    copy: {
      en: "Google released much of the operating system behind the Pebble family. It is a window into watch apps, notifications and media controls. The release omits proprietary components needed for a complete firmware build.",
      ja: "Google が Pebble シリーズの OS の大部分を公開しました。時計アプリや通知、音楽操作の仕組みをたどれます。完全なファームウェアのビルドに必要な独自部品のコードは含まれていません。",
    },
    sources: [{ label: "Google Open Source Blog", url: "https://opensource.googleblog.com/2025/01/see-code-that-powered-pebble-smartwatches.html" }],
  },
  "pinetime": {
    date: "2020-09-26",
    title: { en: "An early look inside InfiniTime", ja: "初期の InfiniTime をのぞく" },
    copy: {
      en: "Maintainer JF002’s 0.8.2 release records how music controls, touch input and a multi-page app menu worked on PineTime. The dated notes are a starting point for tracing how a watch feature evolved.",
      ja: "開発者 JF002 の 0.8.2 リリースノートには、PineTime の音楽操作やタッチ入力、複数ページのアプリメニューが記録されています。機能がどう変わったのかを調べるときの出発点になります。",
    },
    sources: [{ label: "JF002 · InfiniTime 0.8.2", url: "https://github.com/InfiniTimeOrg/InfiniTime/releases/tag/0.8.2" }],
  },
  "pimoroni-inky-impression-7-3": {
    date: "2023-02-21",
    title: { en: "Match the Python library to the panel", ja: "パネルに合う Python ライブラリを選ぶ" },
    copy: {
      en: "Pimoroni introduced the 7.3-inch Impression as an 800 × 480, seven-colour panel. Its Python library records 7.3-inch support in v1.5.0. The release history helps when an older example targets a different display.",
      ja: "Pimoroni が発表した 7.3 インチの Impression は 800 × 480 ピクセルの7色パネルです。Python ライブラリでは v1.5.0 にこのサイズの対応が記録されており、古い作例の対象機種を見分ける手掛かりになります。",
    },
    sources: [{ label: "Pimoroni · X", url: "https://x.com/pimoroni/status/1627997370087620610" }, { label: "Inky v1.5.0", url: "https://github.com/pimoroni/inky/releases/tag/v1.5.0" }],
  },
  "raspberry-pi-zero-2w": {
    date: "2021-10-29",
    title: { en: "Why the Zero kept its shape", ja: "Zero の形を保てた理由" },
    copy: {
      en: "Eben Upton and Simon Martin described fitting a quad-core processor and 512 MB of RAM into the Zero form factor. Their account explains the appeal for compact builds and the memory limit to plan around.",
      ja: "Eben Upton と Simon Martin が、Zero の基板サイズに4コアのプロセッサーと 512 MB の RAM を収めた経緯を語っています。狭い筐体に収めやすい理由と、設計時に意識したいメモリ容量が分かります。",
    },
    sources: [{ label: "Raspberry Pi · The MagPi 111", url: "https://www.raspberrypi.com/news/eben-upton-and-simon-martin-on-raspberry-pi-zero-2-w-the-magpi-111/" }],
  },
};

function sourceLabel(value: string) {
  const url = new URL(value);
  if (url.hostname === "github.com") return url.pathname.split("/").filter(Boolean).slice(0, 2).join("/");
  return url.hostname.replace(/^www\./, "");
}

export function DeviceEditorial({ deviceId, locale = "en" }: { deviceId: string; locale?: Locale }) {
  const entry = loadCatalog().devices.find(item => item.id === deviceId);
  const notes: Record<string, Copy> = catalogNotes;
  if (!entry || !notes[deviceId]) return null;
  const ja = locale === "ja";
  const dispatch = dispatches[deviceId];
  const references = (entry.firmware_links ?? []).filter(url => /^https?:\/\//.test(url));
  // Show a manual for every variant, with both languages in the full list.
  const manuals = references.filter(url => cameraManual(url)?.japanese === ja);
  const sources = manuals.length ? manuals : references.slice(0, 2);
  return <section className={styles.editorial} aria-labelledby="device-editorial-title">
    <div>
      <h2 id="device-editorial-title">{ja ? "編集部の見立て" : "Hackshop’s take"}</h2>
      <p>{notes[deviceId][locale]}</p>
      {sources.length > 0 && <div className={styles.sources}><span>{ja ? "機種の参考資料" : "Device references"}</span>
        {sources.map(url => <a key={url} href={url}>{referenceTitle(url, locale) ?? sourceLabel(url)}</a>)}</div>}
    </div>
    {dispatch && <aside className={styles.dispatch}>
      <div className={styles.dateline}>{ja ? "開発者の記録" : "From the makers"} <time dateTime={dispatch.date}>{dispatch.date}</time></div>
      <h3>{dispatch.title[locale]}</h3><p>{dispatch.copy[locale]}</p>
      <div className={styles.sources}>{dispatch.sources.map(source => <a key={source.url} href={source.url}>{source.label}</a>)}</div>
    </aside>}
  </section>;
}
