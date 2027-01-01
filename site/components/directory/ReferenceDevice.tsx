import { newDevices } from "@/lib/directory";
import type { DirectoryEntry } from "@/lib/core/directory";
import { displayReferencePrice, formName, illustration } from "@/lib/directory-ui";
import { jsonForScript } from "@/lib/seo-schema";
import { AgentLinks } from "./AgentLinks";
import { DeviceActions, DeviceSources, Features } from "./DeviceSources";
import { DeviceInterest } from "../device-interest/DeviceInterest";
import { DeviceReviews } from "../device-feedback/FeedbackForms";
import { DeviceBuilds } from "../device-builds/DeviceBuilds";
import { comparisonForLessonModel } from "@/lib/lessons/paths";
import { LessonLink } from "../lessons/LessonLinks";
import { SharePublic } from "../SharePublic";
import s from "./device.module.css";

export function ReferenceDevice({device:d,locale}: {device: DirectoryEntry;locale:"en"|"ja"}) {
  const ja = locale === "ja";
  const base = ja ? "/ja" : "";
  const url = ja ? d.urls.profileJa : d.urls.profile;
  const img = illustration(d);
  const price = displayReferencePrice(d, locale);
  const related = newDevices.filter(other => other.id !== d.id && (d.form === other.form || d.brand === other.brand || d.category === other.category))
    .sort((a,b) => Number(d.form === b.form) - Number(d.form === a.form)).slice(0,4);
  const schema = {
    "@context":"https://schema.org", "@type":"WebPage", url, name:d.name, inLanguage:locale, description:d.summary[locale],
    about: { "@type":"Product", name:d.name, brand:{"@type":"Brand",name:d.brand}, category:d.category, image:"https://www.hackshop.dev" + img,
      ...(d.official && {sameAs:d.official}), ...(d.chip && {additionalProperty:{"@type":"PropertyValue",name:ja?"チップ":"Chip",value:d.chip}}) },
    citation:[d.official,d.docs,...d.repos.map(r => r.url)].filter(Boolean),
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonForScript(schema)}}/>
    <a href={base + "/gadgets"}>← {ja ? "AIハードウェア図鑑" : "AI hardware directory"}</a>
    <div className={s.hero}>
      <div className={s.identity}>
        <div className={s.eyebrow}>{formName(d.form, locale)} · {ja ? "資料のみ" : "Reference"}</div>
        <h1>{d.name}</h1>
        <div className={s.meta}><span>{d.brand}</span>{d.chip && <span>{d.chip}</span>}
          {price && <strong>{price}</strong>}</div>
      </div>
      <div className={s.media}>
        <div className={s.picture}><img src={img} width="640" height="480" alt={d.name} fetchPriority="high" /></div>
        <p className={s.note}>{ja ? "外観のイラストです。寸法と正確な仕様は製品資料をご覧ください。" : "Illustration of the exterior. Check the manufacturer’s documentation for dimensions and specifications."}</p>
        <LessonLink id={d.id} locale={locale} surface="first_check"/>
        <DeviceActions id={d.id} locale={locale} model={d.hasModel} exploded={d.hasExploded} build={false}/>
      </div>
      <div className={s.info}>
        <p className={s.description}>{d.summary[locale]}</p>
        <div className={s.actions}>
          <a className={s.primary} href={base + "/gadgets" + (comparisonForLessonModel(d.id) ?? "#pick=" + d.id)}>{ja ? "ほかの機種と比較" : "Compare devices"} →</a>
          <a href="#built-this">{ja ? "読者の完成作品" : "Built by readers"}</a>
          <a href="#reviews">{ja ? "ユーザーの評価" : "Owner reviews"}</a>
          <SharePublic path={base+"/devices/"+d.id} />
        </div>
        <DeviceInterest deviceId={d.id} locale={locale}/>
        <Features features={d.features} locale={locale}/>
        <section className={s.start}><h2>{ja ? "まず試すこと" : "Try this first"}</h2><p>{d.firstStep[locale]}</p>
          <p className={s.note}>{ja ? "この機種のHackshop製作計画はまだありません。実機の型番と対応する資料を確認してください。" :
            "Hackshop has no build plan for this model yet. Check the model number against the linked documentation before making changes."}</p>
        </section>
        <DeviceSources repos={d.repos} official={d.official} docs={d.docs} locale={locale}/>
        <p className={s.note}>{ja ? "出典の確認日 " : "Sources checked "}<time dateTime={d.checked}>{d.checked}</time>
          {price && d.priceSource && <> · <a href={d.priceSource} rel="noopener noreferrer">{ja ? "確認時の参考価格" : "Price at last check"} ↗</a></>}</p>
        <AgentLinks id={d.id} locale={locale}/>
      </div>
    </div>
    {related.length>0 && <div className={s.related}><h2>{ja?"関連する機器":"Related devices"}</h2><div>{related.map(item =>
      <a key={item.id} href={base + "/devices/" + item.id}><img src={illustration(item)} alt="" loading="lazy" width="240" height="180"/>{item.name}</a>)}</div></div>}
    <DeviceBuilds id={d.id} locale={locale} deviceName={d.name} />
    <DeviceReviews id={d.id} locale={locale} />
    <a href={base + "/devices#suggest"}>{ja ? "機器を提案する" : "Suggest a device"}</a>
  </>;
}
