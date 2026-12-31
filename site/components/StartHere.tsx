import Link from "next/link";
import { PiStartup } from "./PiStartup";
import { StartBuildButton } from "@/components/StartBuildButton";
import { START_HERE } from "@/lib/start-here";
import { boardPriceLabel, type UsesLocale } from "@/lib/uses";
import styles from "./start-here.module.css";

/**
 * The next step on a page people reach from search: pick a board, start the
 * build. `path` is the English path. Renders nothing for other pages.
 */
export function StartHere({ path, locale, placement }: { path: string; locale: UsesLocale; placement: "top" | "end" }) {
  const copy = START_HERE[path];
  if (!copy || (copy.endOnly && placement === "top")) return null;
  const ja = locale === "ja";
  const headingId = `start-here-${placement}`;
  const target = ja ? copy.link?.jaHref ?? copy.link?.href : copy.link?.href;
  const href = ja && target?.startsWith("/") ? "/ja" + target : target;
  return (
    <section className={styles.block} aria-labelledby={headingId} data-start-here={placement}>
      <h2 id={headingId} className={styles.heading}>{copy.heading[locale]}</h2>
      <p className={styles.intro}>{copy.intro[locale]}</p>
      <ul className={styles.list}>
        {copy.options.map(({ deviceId, name, note, owned }) => (
          <li key={deviceId} className={styles.option}>
            <div className={styles.text}>
              <Link data-plan-preview={placement} className={styles.preview} href={`${ja ? "/ja" : ""}/build/${deviceId}`} prefetch={false}>
                <strong>{name}</strong>
              </Link>
              {owned ? null : <span className={styles.price}>{boardPriceLabel(deviceId, locale)}</span>}
              <span className={styles.note}>{note[locale]}</span>
            </div>
            <StartBuildButton
              deviceId={deviceId}
              locale={locale}
              source={`start_${placement}:${path.split("/").pop()}`}
              label={ja ? "始める" : "Start"}
              accessibleLabel={ja ? `${name}で製作を始める` : `Start a build with ${name}`}
              busyLabel={ja ? "作成中…" : undefined}
              className={styles.button}
            />
          </li>
        ))}
      </ul>
      {placement === "top" && path === "/resources/muse-on-a-raspberry-pi" &&
        <PiStartup locale={locale} surface="article" />}
      {copy.link && href ? (
        <p className={styles.more}>
          {href.startsWith("#") ? <a href={href}>{copy.link.label[locale]} {placement === "end" ? "↑" : "↓"}</a> : <Link href={href}>{copy.link.label[locale]} →</Link>}
        </p>
      ) : null}
    </section>
  );
}
