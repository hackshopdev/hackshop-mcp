import { FieldJumps } from "./FieldJumps";
import styles from "./field-contents.module.css";

export function FieldContents({ locale, guide, bodyHtml, sidebar = false }: {
  locale: "en" | "ja"; guide: number; bodyHtml: string; sidebar?: boolean;
}) {
  const entries = Array.from(bodyHtml.matchAll(/<h2 id="([a-z0-9-]+)">([^<]+)<\/h2>/g),
    ([, id, label]) => ({ id, label: label.replaceAll("&amp;", "&") }));
  if (guide === 5 || guide === 10) entries.unshift({ id: "room-sign", label: locale === "ja" ? "10秒テスト" : "Ten-second test" });
  const title = locale === "ja" ? "この記事の目次" : "On this page";
  const links = <FieldJumps locale={locale} guide={guide} entries={entries} title={title} />;
  return sidebar
    ? <div className={styles.outline}><strong>{title}</strong>{links}</div>
    : <details className={styles.outline}><summary>{title}</summary>{links}</details>;
}
