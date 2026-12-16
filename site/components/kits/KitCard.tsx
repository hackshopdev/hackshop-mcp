import Link from "next/link";
import ui from "@/components/ui.module.css";
import { costLabel, kitPath, madeByLabel } from "@/lib/kits/present";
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

export function KitStatusPill({ status }: { status: KitStatus }) {
  return <span className={`${ui.pill} ${STATUS_CLASS[status] ?? ""}`}>{STATUS_LABELS[status]}</span>;
}

export function KitCard({ entry }: { entry: KitEntry }) {
  const { header } = entry.kit;
  return (
    <article className={styles.card} data-kit-card={entry.slug}>
      <div className={ui.pillRow}>
        <span className={ui.pill}>{CATEGORY_LABELS[header.category]}</span>
        <span className={ui.pill}>{DIFFICULTY_LABELS[header.difficulty]}</span>
        <KitStatusPill status={header.status} />
      </div>
      <h3 className={styles.cardTitle}>
        <Link href={kitPath(entry.slug)}>{header.title}</Link>
      </h3>
      <p className={styles.cardSummary}>{header.summary}</p>
      <div className={styles.cardFoot}>
        <span>
          <span className={styles.cost}>{costLabel(header)}</span> · {header.build_time}
        </span>
        <span>by {madeByLabel(header)}</span>
      </div>
    </article>
  );
}
