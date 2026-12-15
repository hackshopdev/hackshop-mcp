import styles from "./stopwatch.module.css";

// Real posts by makers running Muse on the StopWatch. Text and links only:
// their photos and videos stay on their posts. Sources checked 2026-12-15
// (scratchpad usecases.json records 7 and 8, plus the two write-ups below).
export const STOPWATCH_RUNNING = [
  {
    href: "https://x.com/AILogDev/status/2132448166549377482",
    author: "@AILogDev",
    where: "X",
    date: "2026-12-14",
    en: "Near-instant voice calls with Muse on the StopWatch, speaking with an Irodori TTS voice.",
    ja: "StopWatch上のMuseと、Irodori TTSの声でほぼ待ち時間なく音声通話。",
  },
  {
    href: "https://x.com/shimokura_vio/status/2130897411883294847",
    author: "@shimokura_vio",
    where: "X",
    date: "2026-12-10",
    en: "Picks up the StopWatch from Switch Science and puts the Muse build from this page on it.",
    ja: "スイッチサイエンスのStopWatchに、このページのMuse用ビルドを入れる楽しさを紹介。",
  },
  {
    href: "https://note.com/mauekusa/n/ne8a1ee1ac1a6",
    author: "Manabu Uekusa",
    where: "note",
    date: null,
    en: "Getting Japanese captions working in Muse.",
    ja: "Museの日本語字幕を表示する。",
  },
  {
    href: "https://zenn.dev/jigjp_engineer/articles/m5stack-stopwatch-watch",
    author: "take20m",
    where: "Zenn",
    date: null,
    en: "Fitting a watchband to the StopWatch with a 3D-printed adapter.",
    ja: "3Dプリントしたアダプターで、StopWatchを腕時計にする。",
  },
] as const;

export function StopwatchRunning({ locale }: { locale: "en" | "ja" }) {
  const ja = locale === "ja";
  return (
    <section className={styles.running} aria-labelledby="see-it-running">
      <h2 id="see-it-running">{ja ? "実機で動いている様子" : "See it running"}</h2>
      <p className={styles.runningIntro}>
        {ja ? "StopWatchでMuseを動かしているメーカーの投稿です。写真や動画は各投稿でご覧ください。" : "Makers running Muse on the StopWatch. Their photos and videos are on the original posts."}
      </p>
      <ul className={styles.runningGrid}>
        {STOPWATCH_RUNNING.map((post) => (
          <li key={post.href}>
            <a className={styles.runningCard} href={post.href} target="_blank" rel="noreferrer" hrefLang="ja">
              <span className={styles.runningMeta}>{post.author} · {post.where}{post.date ? ` · ${post.date}` : ""}</span>
              <span className={styles.runningText}>{ja ? post.ja : post.en}</span>
              <span className={styles.runningCta}>{ja ? "元の投稿を見る ↗" : "Open the original post ↗"}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
