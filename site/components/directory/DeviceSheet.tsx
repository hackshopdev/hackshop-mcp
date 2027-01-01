"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { renderCredit } from "@/lib/render-credits";
import type { DirectoryCard } from "@/lib/directory-ui";
import type { directoryDetail } from "@/lib/core/directory-query";
import { DeviceInterest } from "../device-interest/DeviceInterest";
import { DeviceModelHint } from "../DeviceModelHint";
import { LessonLink } from "@/components/lessons/LessonLinks";
import { FirstExampleLink } from "../FirstExampleLink";
import { Turntable } from "../gallery/Turntable";
import { AgentLinks } from "./AgentLinks";
import { DeviceSources, Features } from "./DeviceSources";
import s from "./device.module.css";

const Viewer = dynamic(() => import("../bench/BenchViewer"), {
  ssr:false, loading:() => <progress aria-label="Loading 3D / 3Dを読み込み中"/>,
});
type Detail = ReturnType<typeof directoryDetail>;
const details = new Map<string, Detail>();
type Props = { item:DirectoryCard; items:DirectoryCard[]; locale:"en"|"ja"; onOpen:(id:string)=>void; onStep?:(direction:1|-1)=>void; compare:ReactNode; close:()=>void; privateView:boolean };

export function DeviceSheet({item:d,items,locale,onOpen,onStep,compare,close,privateView}:Props) {
  const ja = locale === "ja";
  const root = ja ? "/ja" : "";
  const { id, legacy } = d;
  const [live, setLive] = useState(false);
  const [detail, setDetail] = useState<Detail|undefined>(() => details.get(id));
  const [unavailable, setUnavailable] = useState(false);
  const [tries, setTries] = useState(0);
  const similar = items.filter(other => other.id !== id && (other.form===d.form || other.brand===d.brand || other.category===d.category));
  const score = (other:DirectoryCard) => Number(d.form===other.form) * 4 + Number(d.brand===other.brand) * 2
    + Number(!!d.chip && other.chip===d.chip) * 2 + Number(d.category===other.category) + Number(d.build!==other.build);
  const related = similar.sort((a,b) => score(b) - score(a)).slice(0,4);
  const credit = renderCredit(id);
  const model = d.modelPath;
  const folder = model?.split("/").at(-2) || id;
  const start = useRef<{ id:number; x:number; y:number } | null>(null);
  const still = <img src={d.build ? "/renders/"+id+"/hero.webp" : d.art} width="640" height="480"
    alt={model ? "" : d.name} draggable={false}/>;
  useEffect(() => {
    const saved = details.get(id);
    if (saved) { setDetail(saved); return; }
    const controller = new AbortController();
    async function get() {
      try {
        const response = await fetch("/api/directory/"+id+".json",{signal:controller.signal, credentials:"omit", headers:{"x-hackshop-surface":"directory-sheet"}});
        if (!response.ok) throw new Error();
        const entry: Detail = await response.json();
        if (entry.id !== id || !entry.summary || !entry.urls || !Array.isArray(entry.repos)) throw new Error();
        details.set(id,entry);
        setDetail(entry);
      } catch { if (!controller.signal.aborted) setUnavailable(true); }
    }
    void get();
    return () => controller.abort();
  }, [id,tries]);

  return <div className={s.sheet}>
    <div className={s.identity}>
      <div className={s.eyebrow}>{d.form === "other" ? d.categoryLabel : d.formLabel} · {d.build ? (ja ? "製作計画あり" : "Build plan") : (ja ? "資料のみ" : "Reference")}</div>
      <h2 id="directory-heading" aria-live="polite">{d.name}</h2>
      <div className={s.meta}><span>{d.brand}</span>{d.chip && <span>{d.chip}</span>}{d.price && <strong>{d.price}</strong>}</div>
    </div>
    <div className={s.media}>
      <Turntable deviceId={id} name={d.name} locale={locale} surface="directory_sheet"
        clip={d.rotationPath} poster={"/renders/" + id + "/hero.webp"}
        privateView={privateView} model={live}>
        {live && model ? <Viewer file={model} folder={folder} label={d.name} ja={ja} deviceId={id} gallery privateView={privateView}/> :
          <div className={s.picture} onPointerDown={event => {
            start.current = onStep && event.pointerType === "touch" && event.isPrimary
              ? { id:event.pointerId, x:event.clientX, y:event.clientY } : null;
          }} onPointerCancel={() => { start.current = null; }} onPointerUp={event => {
            const down = start.current;
            start.current = null;
            if (!down || down.id !== event.pointerId) return;
            const dx = event.clientX - down.x;
            if (Math.abs(dx) > Math.max(48, 1.6 * Math.abs(event.clientY - down.y))) {
              onStep?.(dx < 0 ? 1 : -1);
            }
          }}>
            {model ? <button type="button" className={s.openModel} onClick={() => {
              setLive(true);
              if (!privateView) track("directory_inspection_started", { device_id:id, locale });
            }}>
              {still}
              <span className={s.load}>
                <svg width="18" height="18" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
                  <path d="m10 1.5 8 4.7v8.1l-8 4.2-8-4.2V6.2zM2 6.2l8 4.5 8-4.5m-8 4.5v7.8"/>
                </svg>{ja ? "3Dで見る" : "Inspect in 3D"}
              </span>
            </button> : still}
          </div>}
        {live && <div className={s.actions}><button type="button" onClick={() => setLive(false)}>{ja ? "画像に戻る" : "Show image"}</button></div>}
      </Turntable>
      <p className={s.note}>{d.hasModel ? (ja ? "説明用の3Dモデルです。寸法や内部構造は実機の資料でご確認ください。" : "Illustrative model. Check the original documentation for dimensions and internal layout.")
        : (ja ? "機器の特徴を示すイラストです。正確な形状は製品資料でご確認ください。" : "Product illustration. See the source for exact appearance.")}
        {credit && <> <a href={credit.href} rel="license">{credit.text[locale]}</a></>}</p>
      {d.hasModel && <div className={s.actions}>
        {d.hasExploded && <><a href={root + "/models/" + id}>{ja?"部品を分解表示":"Explore parts"} ↗</a>
        <a href={root + "/models/" + id + "#drawing"}>{ja?"分解図を開く":"Open drawing"} ↗</a></>}
        {model && <a href={model} download={"hackshop-" + id + ".glb"} onClick={() => { if (!privateView) track("project_model_downloaded",{device_id:id,locale,cta_surface:"directory"}); }}>GLB ↓</a>}
      </div>}
    </div>
    <div className={s.info}>
      {detail && <p className={s.description}>{detail.summary[locale]}</p>}
      {unavailable ? <div role="status" className={s.note}>{ja ? "資料を読み込めませんでした。" : "The sources didn’t load."}
        <button type="button" onClick={() => {setUnavailable(false);setTries(n => n+1);}}>{ja ? "再試行" : "Retry"}</button></div>
        : !detail && <progress aria-label={ja?"読み込み中":"Loading sources"}/>}
      <div className={s.actions}>
        {d.build ? <a className={s.primary} data-plan-preview={privateView ? undefined : "gadget_wall"} href={root + "/build/" + id}>{ja ? "製作計画・部品表" : "Build plan & parts"} →</a> :
          <a className={s.primary} href={d.href}>{ja ? "機器の詳細と手順" : "Profile & first step"} →</a>}
        <LessonLink id={id} locale={locale} surface="directory" privateView={privateView} />
        {d.build && <a href={d.href}>{ja ? "仕様と評価" : "Specs & reviews"} →</a>}
        {compare}
      </div>
      <DeviceInterest deviceId={id} locale={locale} onSignIn={close}/>
      <Features features={d.features} locale={locale}/>
      {detail && <div className={s.start} data-first-check={id}><h3>{ja ? "まず試すこと" : "Try this first"}</h3>
        <p><DeviceModelHint check={detail.model_check} locale={locale}/>{detail.first_step[locale]}</p>
        {d.build ? <FirstExampleLink id={id} locale={locale} privateView={privateView}/>
          : <p className={s.note}>{ja ? "この機種のHackshop製作計画はまだありません。" : "This model has no Hackshop build plan yet."}</p>}
      </div>}
      {legacy && <>
        {legacy.links.length > 1 && <div className={s.projects}>{legacy.links.slice(1).map((link,i) => <a href={link.href} key={link.href+i}>{link.label} →</a>)}</div>}
        <div className={s.projects}>{[legacy.buy,legacy.alternateBuy].map(link => link &&
          <a key={link.href} data-shop-device={privateView ? undefined : id} data-shop-kind="board" href={link.href} rel={link.paid ? "sponsored noopener" : "noopener nofollow"}
            target="_blank" onClick={() => { if (!privateView) track("store_link_clicked",{kind:"gadget_wall",seller:link.seller,device_id:id}); }}>{link.label} ↗</a>)}</div>
        {legacy.note && <p className={s.note}>{legacy.note}</p>}
        {(legacy.buy.paid || legacy.alternateBuy?.paid) && <p className={s.note}>{ja ? "購入すると紹介料が入る場合があります。" : "We may earn a commission if you buy."}</p>}
      </>}
      {detail && <DeviceSources locale={locale} repos={detail.repos} official={detail.official} docs={detail.docs}/>}
      <p className={s.note}>{ja ? "カタログ確認日 " : "Catalog checked "}{d.checked}
        {d.price && !legacy?.price?.includes("¥") && (d.build ? (ja?" · 概算":" · estimated range") : (ja?" · 参考価格":" · reference price"))}
        {detail?.price_source && <> · <a href={detail.price_source}>{ja?"価格の出典":"Price source"} ↗</a></>}</p>
      <AgentLinks id={id} locale={locale} privateView={privateView}/>
    </div>
    {related.length>0 && <div className={s.related}><h3>{ja ? "関連する機器" : "Related devices"}</h3>
      <div>{related.map(r => <button key={r.id} type="button" onClick={() => onOpen(r.id)}><img src={r.art} alt="" width="240" height="180"/><span>{r.title}</span></button>)}</div>
    </div>}
  </div>;
}
