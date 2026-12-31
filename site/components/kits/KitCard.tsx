import Link from "next/link";
import ui from "@/components/ui.module.css";
import { costLabel, kitPath, madeByLabel } from "@/lib/kits/present";
import { categoryJa, difficultyJa, hasJapaneseKit, starterHeaderJa, statusJa } from "@/lib/kits/japanese";
import { KitDiagram } from "./KitDiagram";
import {
  CATEGORY_LABELS,
  DIFFICULTY_LABELS,
  STATUS_LABELS,
  type KitEntry,
  type KitStatus,
} from "@/lib/kits/types";
import styles from "./kits.module.css";

const STATUS_CLASS: Record<KitStatus, string | undefined> = {
  running: styles.statusRunning,
  prototype: styles.statusPrototype,
  idea: styles.statusIdea,
};

export function KitStatusPill({ status, ja = false }: { status: KitStatus; ja?: boolean }) {
  return <span className={`${ui.pill} ${STATUS_CLASS[status] ?? ""}`}>{(ja ? statusJa : STATUS_LABELS)[status]}</span>;
}

export function KitCard({ entry, single = false, locale = "en" }: { entry: KitEntry; single?: boolean; locale?: "ja" | "en" }) {
  const ja = locale === "ja" && hasJapaneseKit(entry);
  const header = ja ? starterHeaderJa(entry) : entry.kit.header;
  const href = (ja ? "/ja" : "") + kitPath(entry.slug);
  const Heading = single ? "h2" : "h3";
  return (
    <article className={styles.card} data-kit-card={entry.slug}>
      <div className={styles.cardBody}>
        <div className={ui.pillRow}>
          <span className={ui.pill}>{(ja ? categoryJa : CATEGORY_LABELS)[header.category]}</span>
          <span className={ui.pill}>{(ja ? difficultyJa : DIFFICULTY_LABELS)[header.difficulty]}</span>
          <KitStatusPill status={header.status} ja={ja} />
        </div>
        <Heading className={styles.cardTitle} id={single ? "kits-heading" : undefined}>
          <Link href={href}>{header.title}</Link>
        </Heading>
        <p className={styles.cardSummary}>{header.summary}</p>
        <div className={styles.cardFoot}>
          <span>
            <span className={styles.cost}>{costLabel(header)}</span> · {header.build_time}
          </span>
          <span>{ja ? "作成　" : "by "}{madeByLabel(header)}</span>
        </div>
        <div className={ui.actions}>
          <Link href={href} className={ui.btnPrimary}>{ja ? "部品と作り方を見る" : "Open kit"}</Link>
          <Link href={`${href}#kit-steps`} className={ui.btnSecondary}>{ja ? "手順に進む" : "View steps"}</Link>
        </div>
      </div>
      {single && header.connections.length > 0 && (
        <Link href={`${href}#kit-diagram`} className={styles.diagramPreview}>
          <KitDiagram title={header.title} parts={header.parts} connections={header.connections} ja={ja} />
          <span>{ja ? "接続図を見る →" : "Open connection diagram →"}</span>
        </Link>
      )}
    </article>
  );
}
