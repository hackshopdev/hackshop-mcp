import type { BuildPlan, BuildPlanStep } from "@/lib/build-plan/types";
import { cameraManual, referenceTitle } from "@/lib/build-plan/references";
import { pairingPath } from "@/lib/build-guide";
import { hardwareSteps } from "@/lib/japanese/HardwareSteps";
import { sellerClick } from "@/lib/ui/nav-analytics";
import { BuildFileLink } from "./BuildFileLink";
import styles from "./build-step-links.module.css";

export function StepDetail({ id, text, className }: { id: string; text: string; className?: string }) {
  if (id !== "pair" || !text.includes("\n\n")) return <p className={className}>{text}</p>;
  return <div className={styles.pairSteps}>
    {text.split("\n\n").map((part, index) => (
      <p key={index} data-pair-confirm={index === 1 ? "" : undefined}>{part}</p>
    ))}
  </div>;
}

type Link = BuildPlanStep["links"][number];
type Reference = { href: string; title: string; source?: string; file?: "stl" | "step" | "fab"; installer?: boolean };

const labels: Record<string, string> = {
  "Raspberry Pi: getting started": "Raspberry Pi 公式の手順（英語）",
  "Muse SDK tokens": "Muse SDK トークンの管理画面",
  "Muse Gadget SDK": "Muse Gadget SDK のリポジトリ",
  "Linux SDK docs": "Linux SDK の導入手順（英語）",
  "ESP32 SDK docs": "ESP32 SDK の手順（英語）",
  "Beken SDK README": "Beken SDK の手順（英語）",
  "Zephyr SDK README": "Zephyr SDK の手順（英語）",
  "Board flashing notes": "機種別の書き込み注意事項（英語）",
  "Install from your browser (web flasher)": "ブラウザー用の書き込みツール",
  "Muse Gadgets": "Muse Gadgets のサイト",
  "Community help": "コミュニティで相談する（Discord）",
  "Home Assistant Voice & ESPHome": "Home Assistant Voice の製品情報",
  "ESPHome firmware repo": "ESPHome ファームウェアのリポジトリ",
  "Web installer": "ブラウザー用のインストーラー",
  "Home Assistant Voice docs": "Home Assistant Voice の資料",
  "Seeed enclosure drawing": "Seeed ケースの組立図（PDF）",
  "Seeed reSpeaker/XIAO hardware guide": "Seeed reSpeaker / XIAO のハードウェアガイド",
  "Seeed acrylic enclosure": "Seeed アクリルケースの製品情報",
  "Seeed 4 ohm / 5 W speaker": "Seeed スピーカーの製品情報（4 Ω / 5 W）",
};

// The existing parts list has room for one printed-part URL. Jump to the
// complete set of files instead of repeating just the STL or changing the plan.
export function partsForDisplay(plan: BuildPlan): BuildPlan {
  const print = plan.steps.find(step => step.id === "print");
  if (!print) return plan;
  return {
    ...plan,
    parts: plan.parts.map(part => part.kind === "printed" && print.links.some(l => l.url === part.buy_url)
      ? { ...part, buy_url: "#step-print" } : part),
  };
}

// Some catalogue entries point to support articles or local APIs. A
// "Firmware reference" label alone does not imply an installable image.
function sourceType({ hostname, pathname }: URL): string {
  if (/\.pdf$/i.test(pathname)) return "参考資料（PDF）";
  if (/recovery\.md$/i.test(pathname)) return "復旧方法の資料";
  if (/\/install\.md$/i.test(pathname)) return "導入手順の資料";
  if (hostname.startsWith("support.")) return "サポート情報";
  if (hostname.startsWith("docs.")) return "技術資料";
  if (hostname.startsWith("wiki.")) return "Wiki の資料";
  if (hostname === "github.com") return pathname.includes("/releases/") ? "リリース情報" : "プロジェクトの公開資料";
  return "参考資料";
}

function reference(link: Link): Reference | null {
  let url: URL;
  try { url = new URL(link.url); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  const { pathname, hostname } = url;
  const help = pairingPath(link.url, "ja");
  if (help) return { href: help, title: "ペアリングできないときの確認手順" };
  if (url.origin === "https://www.hackshop.dev") {
    if (/^\/firmware\/[a-z0-9-]+$/.test(pathname)) {
      return { href: "/ja" + pathname, title: "機種別の対応条件と注意点（日本語）" };
    }
    if (pathname.startsWith("/cad/")) {
      const part = link.label.startsWith("Printable desk stand") ? "卓上スタンド" : "ケース";
      if (pathname.endsWith(".stl")) return { href: pathname, title: part + "の造形データ（STL）をダウンロード", file: "stl" };
      if (pathname.endsWith(".step")) return { href: pathname, title: part + "の編集用データ（STEP）をダウンロード", file: "step" };
      if (pathname.endsWith(".svg")) return { href: pathname, title: part + "の図面（SVG）" };
      if (pathname.endsWith(".fab.json")) return { href: pathname, title: part + "の造形条件（fab.json）", file: "fab" };
    }
  }
  if (hostname === "github.com" && pathname === "/meta/muse-gadget-sdk/blob/main/beken/README.md" && url.hash === "#set-it-up") {
    return { href: link.url, title: "Bekenの登録手順と確認キー（英語）", source: "GitHub" };
  }
  if (hostname === "github.com" && pathname === "/meta/muse-gadget-sdk/blob/main/zephyr/README.md" && url.hash === "#the-led") {
    return { href: link.url, title: "XIAOのLEDの点滅パターン（英語）", source: "GitHub" };
  }
  const manual = cameraManual(link.url);
  if (manual) return {
    href: link.url,
    title: manual.name + " 取扱説明書",
    source: (manual.japanese ? "日本語" : "英語") + " PDF · " + hostname,
  };
  const source = hostname === "github.com" ? "GitHub · " + pathname.split("/").slice(1, 3).join("/") : hostname;
  const number = link.label.match(/^Firmware reference (\d+)$/)?.[1];
  const title = link.label.endsWith(" terms") ? "SDK の利用条件（英語）"
    : labels[link.label] ?? referenceTitle(link.url, "ja") ?? (number ? number + " · " : "") + sourceType(url);
  const installer = link.label === "Install from your browser (web flasher)" || link.label === "Web installer";
  return { href: link.url, title, source, installer };
}

function references(plan: BuildPlan, step: BuildPlanStep): Reference[] {
  if (step.id === "parts") return [{ href: "#parts", title: plan.platform_id === null
    ? "手持ちの機器と部品表を照合する" : "部品表と購入先を確認する" }];
  const refs = new Map<string, Reference>();
  for (const link of step.links) {
    let ref = reference(link);
    if (!ref) continue;
    // The English plan repeats file links at assembly. Keep the original
    // download under print and point back to it from the assembly step.
    const first = plan.steps.find(s => s.id !== "parts" && s.links.some(l => l.url === link.url));
    if (first?.id === "print" && step.id !== "print") {
      ref = { href: "#step-print", title: "造形データと図面に戻る" };
    } else if (plan.parts.some(p => p.kind !== "printed" && p.buy_url === link.url)) {
      ref = { href: "#parts", title: "部品表から製品ページを確認する", source: ref.source };
    }
    if (!refs.has(ref.href)) refs.set(ref.href, ref);
  }
  // Keep safety notes and source documentation ahead of installer links.
  const rank = (ref: Reference) => ref.installer ? 1 : cameraManual(ref.href)?.japanese ? -1 : 0;
  return [...refs.values()].sort((a, b) => rank(a) - rank(b));
}

export function BuildStepLinks({ plan, step, saved = false }: { plan: BuildPlan; step: BuildPlanStep; saved?: boolean }) {
  const refs = references(plan, step);
  const linux = plan.platform_id === "muse-linux" && (step.id === "install" || step.id === "pair");
  if (!refs.length && !linux) return null;
  const name = step.title_ja ?? hardwareSteps[step.id]?.[0] ?? step.title;
  return <>
    {linux && step.commands.length > 0 && <div className={styles.terminal} data-linux-step={step.id}>
      {step.id === "install" && <p>新しい作業用フォルダで、1行ずつ確認しながら実行します。ダウンロードに失敗した場合や、内容が分からない場合はそこで止めてください。lessはqキーで閉じます。</p>}
      {step.commands.map(command => <pre key={command} dir="ltr"><code>{command}</code></pre>)}
    </div>}
    {refs.some(ref => ref.installer) && <p>書き込みツールを使う前に、バックアップの要否と復旧手順を確認してください。不明な点があれば作業を止めます。</p>}
    {step.id === "print" && <p>造形や発注の前に、図面と造形条件を確認してください。材料や寸法の許容差は造形サービスによって異なります。</p>}
    <div className={styles.links} role="group" aria-label={`「${name}」の参考資料`}>
      {refs.map(({ href, title, source, file }) => {
        if (file) return <BuildFileLink key={href} href={href} title={title} deviceId={plan.device_id} format={file} />;
        if (saved && href === "#step-print") href = "#step-" + (plan.steps.findIndex(item => item.id === "print") + 1);
        const external = href.startsWith("https://");
        const shop = external && sellerClick(href, "/ja/build/" + plan.device_id);
        return <a key={href} href={href} data-shop-device={shop ? plan.device_id : undefined}
          aria-label={external ? `${title} · ${source}（新しいタブで開きます）` : undefined}
          target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
          <span>{title}{external && <span aria-hidden="true"> ↗</span>}</span>
          {source && <small>{source}</small>}
        </a>;
      })}
    </div>
  </>;
}
