import Link from "next/link";
import { categories, evidence, recordDescription, recordTitle } from "@/app/ja/reverse-engineering/ContentEvidence";
import { More } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import ui from "@/components/ui.module.css";
import type { ReverseEngineeringExample } from "@/lib/core/reverse-engineering";
import { evidenceLabels, formatIsoDate, methodLabels, reproducibilityLabels } from "@/lib/reverse-engineering-pages";
import { teardownPicture } from "@/lib/teardown-picture";
import styles from "./evidence.module.css";

type Locale = "en" | "ja";
type Evidence = ReverseEngineeringExample["evidence"];

const PILL: Record<Evidence, string> = {
  reproduced: ui.pillOk,
  documented: ui.pillAccent,
  author_demo: ui.pillWarn,
  analysis_method: ui.pill,
};

const RISK_JA: Record<ReverseEngineeringExample["risk_level"], string> = { low: "低", medium: "中", high: "高" };

/** What each badge does and doesn't promise, shown right above the cards. */
const LEGEND_EN: Record<Evidence, string> = {
  reproduced: "Someone other than the author built it too, and we link both write-ups.",
  documented: "There is public code or a guide you can read. It does not mean Hackshop built or tested it: open an entry to see what was checked.",
  author_demo: "The author showed it working. There is not enough detail to repeat it yet.",
  analysis_method: "Saved firmware or signal files you can inspect. It is not proof of anything running on a device.",
};

export function evidenceLabel(kind: Evidence, locale: Locale): string {
  return locale === "ja" ? evidence[kind][0] : evidenceLabels[kind];
}

/** Lists only the badges that are used on the page. */
export function EvidenceLegend({ kinds, locale }: { kinds: Evidence[]; locale: Locale }) {
  return (
    <dl className={styles.legend}>
      {kinds.map((kind) => (
        <div key={kind}>
          <dt>
            <span className={PILL[kind]}>{evidenceLabel(kind, locale)}</span>
          </dt>
          <dd>{locale === "ja" ? evidence[kind][1] : LEGEND_EN[kind]}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One library entry: picture, badge, title and device. Notes and sources are in its <details>. */
export function EvidenceCard({ example, locale = "en" }: { example: ReverseEngineeringExample; locale?: Locale }) {
  const ja = locale === "ja";
  const href = `${ja ? "/ja" : ""}/reverse-engineering/${example.id}`;
  const picture = teardownPicture(example);
  return (
    <article className={catalogue.card} id={example.id}>
      {picture ? (
        <div className={`${ui.tile} ${catalogue.thumb}`}>
          <img className={ui.originalArtwork} src={picture.src} srcSet={picture.srcSet} sizes="92px" alt=""
            width={picture.width} height={picture.height} loading="lazy" decoding="async" />
        </div>
      ) : null}
      <div className={catalogue.body}>
        <p className={catalogue.pills}>
          <span className={PILL[example.evidence]}>{evidenceLabel(example.evidence, locale)}</span>
        </p>
        <h3 className={catalogue.title}>
          <Link href={href}>{ja ? recordTitle(example) : example.title}</Link>
        </h3>
        <p className={catalogue.meta}>
          {ja ? `${categories[example.category]} ／ ${example.device_name}` : example.device_name}
        </p>
      </div>
      <More label={ja ? "概要・対象機種とリスク" : "What it does, risks and sources"}>
        {ja ? <p>{recordDescription(example)}</p> : (
          <>
            <p>{example.summary}</p>
            <div>
              <h4>Outcome</h4>
              <p>{example.outcome}</p>
            </div>
          </>
        )}
        <div>
          <h4>{ja ? "対象機種" : "Exact target"}</h4>
          {example.exact_models.length > 0 ? (
            <ul>
              {example.exact_models.map((model) => (
                <li key={model}>{model}</li>
              ))}
            </ul>
          ) : (
            <p>{ja ? "詳細な型番は公表されていません。" : "Not published"}</p>
          )}
        </div>
        {ja ? (
          <p className={catalogue.meta}>
            リスク評価：{RISK_JA[example.risk_level]} ／ 公開日：{example.published_at ?? "記載なし"}
          </p>
        ) : (
          <>
            <p className={catalogue.meta}>
              {methodLabels[example.method]} · {example.risk_level} risk · {reproducibilityLabels[example.reproducibility]} ·{" "}
              <time dateTime={example.published_at}>{formatIsoDate(example.published_at)}</time>
            </p>
            {example.warnings.length > 0 ? (
              <div>
                <h4>Before you try it</h4>
                <ul>
                  {example.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
        <div className={catalogue.links}>
          <Link href={href}>{ja ? "記録を読む" : "Full notes"}</Link>
          {ja
            ? null
            : example.sources.map((source) => (
                <a href={source.url} key={source.url} rel="noreferrer" target="_blank">
                  {source.label}
                </a>
              ))}
        </div>
      </More>
    </article>
  );
}
