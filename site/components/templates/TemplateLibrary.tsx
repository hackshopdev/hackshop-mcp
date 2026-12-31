import Link from "next/link";
import { ProductTile } from "@/components/ProductTile";
import { StartBuildButton } from "@/components/StartBuildButton";
import { deviceNameFor } from "@/lib/build-plan-data";
import { embodimentRecipe } from "@/lib/embodiment-recipes";
import { TEMPLATES, TEMPLATE_CATEGORIES, TEMPLATE_COUNT, type Template } from "@/lib/templates";
import { templatePicture } from "@/lib/template-pictures";
import { formatUsdRange } from "@/lib/tools/sources";
import { plannerHref, type IntakeAnswers } from "@/lib/ui/intake";
import { TemplateTracking } from "./TemplateTracking";
import styles from "./templates.module.css";

const JAPANESE_CATEGORIES: typeof TEMPLATE_CATEGORIES = {
  agents: "AI ガジェット",
  display: "ディスプレイ・時計",
  audio: "オーディオ",
  camera: "カメラ・センサー",
  "smart-home": "スマートホーム",
  robotics: "ロボット",
  network: "ネットワーク",
  compute: "PC・自宅サーバー",
  retro: "レトロゲーム",
};

const LABELS = {
  en: { verified: "Community documented", official: "Official SDK", iffy: "Works with caveats", experimental: "Experimental" },
  ja: { verified: "製作資料あり", official: "公式 SDK 対応", iffy: "条件あり", experimental: "試作案" },
};

const RELATED: Record<string, { path: string; en: string; ja: string }> = {
  "epaper-family-calendar": { path: "calendar-displays", en: "Compare calendar displays", ja: "予定表を表示する機器を比較" },
  "pi-print-server": { path: "print-your-calendar#sample", en: "Try a printable morning calendar", ja: "朝の予定表の印刷を試す" },
  "muse-pocket-remote": { path: "muse-assistant", en: "Which devices can run Muse?", ja: "Muse を使える機器を比較" },
};

type Copy = Pick<Template, "title" | "blurb"> & {
  note?: string;
  plan?: { idea: string; answers?: IntakeAnswers };
};
type Props = { japaneseCopy?: (slug: string) => Copy | undefined };

function ProjectCard({ t, japaneseCopy }: { t: Template } & Props) {
  const ja = Boolean(japaneseCopy);
  const locale = ja ? "ja" : "en";
  const prefix = ja ? "/ja" : "";
  const local = japaneseCopy?.(t.slug);
  const { title, blurb, note } = local ?? { ...t, note: t.viability_note };
  const recipe = embodimentRecipe(t.slug);
  const related = RELATED[t.slug];
  const plan = local?.plan ?? { idea: t.prompt };
  const picture = templatePicture(t);
  const name = picture && deviceNameFor(picture);
  const { min, max } = t.est_cost_usd;
  const from = t.est_setup_hours_min;
  const to = t.est_setup_hours_max;
  const agent = t.category === "agents";
  const save = ja ? "この工作を保存" : "Start this build";
  const viability = LABELS[locale][t.viability];

  return (
    <article id={t.slug} tabIndex={-1} className={styles.card} data-template-id={t.slug} data-template-device={picture}>
      {picture && name && (
        <Link className={styles.device} prefetch={false}
          data-template-action="hardware" data-plan-preview={t.device_id ? "template" : undefined}
          href={`${prefix}/${t.device_id ? "build" : "devices"}/${picture}`}>
          <ProductTile deviceId={picture} name={name} alt="" className={styles.picture}
            sizes="(max-width: 700px) 92vw, 380px" />
          <span>{!t.device_id && (ja ? "機器の例　" : "Example hardware · ")}{name} →</span>
        </Link>
      )}
      <div className={styles.text}>
        <h3 lang={ja && !local ? "en" : undefined}>
          {title}{ja && !local && <span lang="ja">（英語）</span>}
        </h3>
        <p className={styles.meta}>
          <strong className={["iffy", "experimental"].includes(t.viability) ? styles.warning : styles.evidence}>
            {viability}
          </strong>
          <span>{ja ? "難易度" : "Difficulty"} {t.difficulty}/5</span>
          <span>{formatUsdRange(min, max)}</span>
          {to && <span>{from && from !== to ? `${from}–` : ""}{to}{ja ? " 時間" : "h setup"}</span>}
        </p>
        <p lang={ja && !local ? "en" : undefined}>{blurb}</p>
        {note && <p className={styles.note} lang={ja && !local ? "en" : undefined}>{note}</p>}
        {related && (
          <Link className={styles.related} data-template-action="use-case" href={`${prefix}/use-cases/${related.path}`}>
            {related[locale]} →
          </Link>
        )}
        <div className={styles.actions}>
          {recipe && <Link href={`${prefix}/builds/${recipe.slug}`} data-template-action="recipe" className={styles.primary}>
            {ja ? "詳しい作り方" : "See full recipe"} →
          </Link>}
          {t.device_id && <StartBuildButton
            deviceId={t.device_id}
            idea={plan.idea}
            projectName={title}
            locale={locale}
            source="template"
            label={save}
            accessibleLabel={`${save} · ${title}`}
            busyLabel={ja ? "保存中…" : "Starting…"}
            className={recipe ? styles.secondary : styles.primary}
          />}
          <Link prefetch={false} className={t.device_id ? styles.secondary : styles.primary}
            data-template-action={agent ? "compare" : "scout"}
            href={agent
              ? plannerHref(plan, prefix || "/")
              : `/?scout=${encodeURIComponent(t.prompt)}#scout`}>
            {agent
              ? ja ? "ボードを比較する" : "Compare boards"
              : ja ? "この案で機器を探す（英語）" : "Find hardware for this idea"} →
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Both editions share the same deep links, product destinations and build actions. */
export function TemplateLibrary({ japaneseCopy }: Props) {
  const ja = Boolean(japaneseCopy);
  const labels = ja ? JAPANESE_CATEGORIES : TEMPLATE_CATEGORIES;
  const groups = (Object.keys(TEMPLATE_CATEGORIES) as Template["category"][]).map(id => ({
    id, label: labels[id], items: TEMPLATES.filter(t => t.category === id),
  })).filter(group => group.items.length);

  return (
    <TemplateTracking className={styles.library} locale={ja ? "ja" : "en"}>
      <header id="templates" className={styles.intro}>
        <h1>{ja ? "工作テンプレート" : "Project templates"}</h1>
        <p>{ja
          ? `${TEMPLATE_COUNT} 件のアイデアから選んで、使える機器を探せます。Muse の工作は部品と手順を保存できます。`
          : `Explore ${TEMPLATE_COUNT} projects. Find hardware for an idea or save a Muse build with its parts and steps.`}</p>
        <nav id="categories" tabIndex={-1} aria-label={ja ? "工作のカテゴリー" : "Project categories"} className={styles.categories}>
          {groups.map(({ id, label, items }) => (
            <a href={`#${id}`} key={id}>{label} <span>{items.length}</span></a>
          ))}
        </nav>
        <details className={styles.key}>
          <summary>{ja ? "予算と対応状況の見方" : "How to read the estimates and labels"}</summary>
          <p>{ja
            ? "予算は送料と工具を除いた米ドルの概算です。「製作資料あり」は公開された製作例があり、「公式 SDK 対応」はメーカーの SDK で使える機器です。実機での動作確認の範囲は各説明をご覧ください。"
            : "Prices estimate parts in US dollars and exclude shipping and tools. Community documented means there are published instructions. Official SDK means the vendor supports the board. Check each project for what has been tested."}</p>
        </details>
      </header>
      {groups.map(({ id, label, items }) => (
        <section key={id} aria-labelledby={id}>
          <div className={styles.heading}>
            <h2 id={id} tabIndex={-1}>{label}</h2>
            <a href="#categories">{ja ? "カテゴリー一覧" : "All categories"} ↑</a>
          </div>
          <div className={styles.grid}>
            {items.map(t => <ProjectCard key={t.slug} t={t} japaneseCopy={japaneseCopy} />)}
          </div>
        </section>
      ))}
      <footer className={styles.footer}>
        <Link href={ja ? "/ja/kits" : "/kits"}>{ja ? "部品・配線・手順をまとめた入門キット" : "Starter kits with parts, wiring and steps"} →</Link>
        <a href="https://github.com/hackshopdev/hackshop-mcp/issues">{ja ? "GitHub で工作案を提案" : "Suggest a project on GitHub"}</a>
      </footer>
    </TemplateTracking>
  );
}
