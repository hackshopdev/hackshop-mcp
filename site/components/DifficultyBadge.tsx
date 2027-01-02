import { DIFFICULTY_LEVELS, type Difficulty, type DifficultyLevel } from "@/lib/ui/difficulty";
import styles from "./DifficultyBadge.module.css";

// Ski-slope difficulty: green circle, blue square, black diamond (CSS only).
// The label is real text, so the badge's accessible name includes it; `why`
// shows as a tooltip, or inline with showWhy on board and build pages.
export function DifficultyBadge({
  difficulty,
  showWhy = false,
  compact = false,
  className,
}: {
  difficulty: Difficulty | null | undefined;
  showWhy?: boolean;
  /** Symbol and level only ("Beginner"); the rest stays in the accessible name. */
  compact?: boolean;
  className?: string;
}) {
  if (!difficulty) return null;
  const level = DIFFICULTY_LEVELS[difficulty.level];
  if (!level) return null;
  const why = difficulty.why || level.description;
  return (
    <span className={`${styles.wrap} ${showWhy ? styles.wrapWithWhy : ""} ${className ?? ""}`}>
      <span className={`${styles.badge} ${styles[difficulty.level]}`} title={why} data-difficulty={difficulty.level}>
        <DifficultySymbol level={difficulty.level} />
        {compact ? (
          <span>
            {level.label}
            <span className={styles.srOnly}> · {level.short}</span>
          </span>
        ) : (
          <span>{level.text}</span>
        )}
      </span>
      {showWhy && why ? <span className={styles.why}>{why}</span> : null}
    </span>
  );
}

export function DifficultySymbol({ level }: { level: DifficultyLevel }) {
  return <span className={`${styles.symbol} ${styles[`${level}Symbol`]}`} aria-hidden="true" />;
}

const JAPANESE_LEVELS = {
  green: { text: "初級 · 工具不要", description: "データ通信対応の USB-C ケーブルを使います。分解やバックアップは不要です。" },
  blue: { text: "中級 · 追加の手順あり", description: "最初の書き込み前のバックアップ、専用のポート、追加部品などが必要です。" },
  black: { text: "上級 · 経験者向け", description: "はんだ付けや分解、改造が必要です。慣れていない場合は完成品も検討してください。" },
} satisfies Record<DifficultyLevel, { text: string; description: string }>;

// Small "How hard is it?" key for pages that show many badges.
export function DifficultyLegend({ className, locale = "en" }: { className?: string; locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const levels = ja ? JAPANESE_LEVELS : DIFFICULTY_LEVELS;
  return (
    <section className={`${styles.legend} ${className ?? ""}`} aria-labelledby="difficulty-legend">
      <h3 id="difficulty-legend">{ja ? "難易度の目安" : "How hard is it?"}</h3>
      <ul>
        {(Object.keys(DIFFICULTY_LEVELS) as DifficultyLevel[]).map((level) => (
          <li key={level}>
            <DifficultySymbol level={level} />
            <span>
              <strong>{levels[level].text}{ja ? "" : "."}</strong> {levels[level].description}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
