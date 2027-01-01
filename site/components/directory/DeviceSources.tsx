import { referenceTitle } from "@/lib/build-plan/references";
import type { DirectoryRepo } from "@/lib/core/directory";
import { featureLabel } from "@/lib/directory-labels";
import s from "./device.module.css";
type Locale = "en" | "ja";
const roles: Record<DirectoryRepo["role"],[string,string]> = {
  firmware:["Firmware","ファームウェア"], sdk:["SDK","SDK"], hardware:["Hardware","ハードウェア"],
  examples:["Examples","サンプル"], community:["Community","コミュニティ"], app:["App","アプリ"],
  driver:["Driver","ドライバー"], software:["Software","ソフトウェア"],
};

export function DeviceSources({ repos, official, docs, locale }: {
  repos: DirectoryRepo[]; official: string | null; docs: string | null; locale: Locale;
}) {
  const ja = locale === "ja";
  const manuals = docs?.startsWith("https://www.hackshop.dev/build/") && docs.endsWith("#step-research");
  const sources = [
    { href: official, label: ja ? "製品情報" : "Product source" },
    manuals
      ? { href: ja ? docs!.replace("/build/", "/ja/build/") : docs, label: ja ? "機種別の取扱説明書" : "Manuals by model" }
      : { href: docs, label: ja ? "ドキュメント" : "Documentation" },
  ].filter((r,i,a) => r.href && !repos.some(repo => repo.url === r.href) && a.findIndex(z => z.href === r.href) === i);
  if (!sources.length && !repos.length) return null;
  return <section className={s.sources}>
    <h3>{ja ? "コードと資料" : "Code & sources"}</h3>
    <ul>{repos.map(r => {
      const url = new URL(r.url);
      const path = url.pathname.replace(/^\//,"").replace(/\/$/,"");
      const label = ["github.com","gitlab.com","codeberg.org"].includes(url.hostname) ? path : url.hostname + "/" + path;
      return <li key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer">
        <span>{r.archived_as_of ? (ja ? "更新終了" : "Archived") : roles[r.role][ja?1:0]}</span>
        <span>
          {r.archived_as_of ? label : referenceTitle(r.url, locale) ?? label}
          {r.note && <small>{r.note[locale]}</small>}
        </span><b aria-hidden="true">↗</b>
      </a></li>;
    })}
    {sources.map(r => <li key={r.href}><a href={r.href!} target="_blank" rel="noopener noreferrer">
      <span>{r.label}</span><span>{new URL(r.href!).hostname.replace(/^www\./,"")}</span><b aria-hidden="true">↗</b>
    </a></li>)}</ul>
  </section>;
}

export function Features({features,locale}: {features:string[];locale:Locale}) {
  const labels = [...new Set(features.map(tag => featureLabel(tag,locale)))];
  return <ul className={s.features} aria-label={locale==="ja"?"機能と用途":"Features and uses"}>{labels.map(label => <li key={label}>{label}</li>)}</ul>;
}

export function DeviceActions({id, locale, model, exploded, build}:{id:string;locale:Locale;model:boolean;exploded:boolean;build:boolean}) {
  const ja = locale === "ja";
  const base = ja ? "/ja" : "";
  return <div className={s.actions}>
    {model && <a href={base + "/gallery#view=" + id}>{ja ? "3Dで見る・線画を保存" : "Inspect 3D & export lines"} ↗</a>}
    {exploded && <><a href={base + "/models/" + id}>{ja ? "部品を分解表示" : "Explore parts"} ↗</a>
      <a href={base + "/models/" + id + "#drawing"}>{ja ? "分解図を保存" : "Export drawing"} ↓</a></>}
    {build && <a href={base + "/build/" + id} data-plan-preview="directory">{ja ? "製作計画・部品表" : "Build plan & parts"} →</a>}
  </div>;
}
