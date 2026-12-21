import Link from "next/link";
import { categories, evidence, recordTitle } from "@/app/ja/reverse-engineering/ContentEvidence";
import { More } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { ProductTile } from "@/components/ProductTile";
import ui from "@/components/ui.module.css";
import type { ReverseEngineeringCategory, ReverseEngineeringExample } from "@/lib/core/reverse-engineering";
import { evidenceLabels, formatIsoDate, methodLabels, reproducibilityLabels } from "@/lib/reverse-engineering-pages";
import { originalTile, tileHasPhoto } from "@/lib/tile-media";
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
  const deviceId = example.catalog_device_ids.find((id) => originalTile(id) || tileHasPhoto(id));
  return (
    <article className={catalogue.card} id={example.id}>
      {deviceId ? (
        <ProductTile deviceId={deviceId} name={example.device_name} className={catalogue.thumb} alt="" sizes="92px" />
      ) : (
        <span className={`${catalogue.thumb} ${catalogue.iconThumb}`} aria-hidden="true">
          <CategoryIcon category={example.category} />
        </span>
      )}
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
      <More label={ja ? "対象機種とリスク" : "What it does, risks and sources"}>
        {ja ? null : (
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

const ICONS: Partial<Record<ReverseEngineeringCategory, string>> = {
  display: "M4 5h16v11H4zM9 20h6M12 16v4",
  speaker: "M7 3h10v18H7zM12 11a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M12 6.5v.01",
  bulb: "M9 17h6M10 20.5h4M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3",
  input: "M3 7h18v10H3zM7 11v.01M11 11v.01M15 11v.01M8 14h8",
  wearable: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M9.5 7.5 10 3h4l.5 4.5M9.5 16.5 10 21h4l.5-4.5",
  router: "M4 14h16v6H4zM8 17v.01M12 10v4M8.5 7.5a5 5 0 0 1 7 0",
  sensor: "M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2M8.5 15.5a5 5 0 0 1 0-7M15.500 8.500a5 5 0 0 1 0 7M5.600 18.400a9 9 0 0 1 0-12.800M18.400 5.600a9 9 0 0 1 0 12.800",
  handheld: "M7 3h10v18H7zM11 18h2",
};
/** A plug, for appliances and anything else without its own icon. */
const FALLBACK_ICON = "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4";

function CategoryIcon({ category }: { category: ReverseEngineeringCategory }) {
  return (
    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[category] ?? FALLBACK_ICON} />
    </svg>
  );
}
