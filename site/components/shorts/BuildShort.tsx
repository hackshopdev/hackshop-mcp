import { shortFor } from "@/lib/shorts";
import styles from "./build-short.module.css";

/** The page's vertical film, when it has one. `path` is the English path. */
export function BuildShort({ path, locale }: { path: string; locale: "en" | "ja" }) {
  const film = shortFor(path);
  if (!film) return null;
  const ja = locale === "ja";
  const file = `/shorts/${film.key}`;
  return (
    <section className={styles.short} aria-labelledby="short-film">
      <video controls playsInline preload="none" width={720} height={1280} poster={`${file}.jpg`} aria-label={film.title[locale]}>
        <source src={`${file}.mp4`} type="video/mp4" />
        <a href={`${file}.mp4`}>{ja ? "動画を開く" : "Open the video"}</a>
      </video>
      <div>
        <h2 id="short-film">{film.title[locale]}</h2>
        <p>{ja ? `${film.seconds}秒でわかる紹介動画（英語音声・字幕）。` : `The build in ${film.seconds} seconds, with captions.`}</p>
        <p className={styles.note}>{film.note[locale]}</p>
      </div>
    </section>
  );
}
