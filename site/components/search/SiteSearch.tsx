"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { modelGuideFor, prepare, search, type PreparedEntry, type SearchEntry, type SearchKind } from "@/lib/search/match";
import { originalTile, setupTile } from "@/lib/tile-media";
import styles from "./search.module.css";

const SHOWN = 40;
const COPY = {
  en: {
    label: "Search Hackshop",
    placeholder: "A project, device or model number",
    loading: "Loading…",
    failed: "Search could not load. Reload the page, or use the menu above.",
    count: (n: number) => `${n} result${n === 1 ? "" : "s"}`,
    closest: "Nothing matches every word. These are the closest.",
    none: "Nothing found. Try a brand, a model number or a shorter word.",
    more: (n: number) => `Show ${n} more`,
    try: "Try",
    examples: ["StickS3", "e-paper", "Zigbee", "Cheap Yellow Display", "Roomba", "family calendar display", "old phone ideas", "print my morning calendar"],
    kinds: {
      page: "Page", project: "Project", guide: "Build guide", board: "Muse board", device: "Device", teardown: "Teardown",
      firmware: "Firmware", community: "Community build", article: "Article", tool: "Tool",
    } satisfies Record<SearchKind, string>,
  },
  ja: {
    label: "Hackshop を検索",
    placeholder: "やりたいこと、機器名、型番",
    loading: "読み込み中…",
    failed: "検索を読み込めませんでした。ページを再読み込みするか、上のメニューをご利用ください。",
    count: (n: number) => `${n} 件`,
    closest: "すべての語に一致するページはありません。近いものを表示しています。",
    none: "見つかりませんでした。メーカー名、型番、短い言葉でお試しください。",
    more: (n: number) => `さらに ${n} 件を表示`,
    try: "例",
    examples: ["StickS3", "電子ペーパー", "Zigbee", "Roomba", "カレンダーを表示", "古いスマホの使い道", "朝の予定を印刷"],
    kinds: {
      page: "ページ", project: "プロジェクト", guide: "製作ガイド", board: "Muse ボード", device: "機器", teardown: "分解・解析",
      firmware: "ファームウェア", community: "公開作品（説明は英語）", article: "記事", tool: "ツール",
    } satisfies Record<SearchKind, string>,
  },
};

const REMEMBER = "hackshop:search";
function remembered(): string {
  try {
    return sessionStorage.getItem(REMEMBER) ?? "";
  } catch {
    return "";
  }
}

export function SiteSearch({ locale }: { locale: "en" | "ja" }) {
  const t = COPY[locale];
  const [query, setQuery] = useState("");
  const [pages, setPages] = useState<PreparedEntry[] | "failed" | null>(null);
  const [all, setAll] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLUListElement>(null);
  const slow = useDeferredValue(query);

  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search).get("q") ?? remembered());
    // Select after the restored words are in the box, so typing replaces them.
    input.current?.focus();
    const select = window.requestAnimationFrame(() => {
      if (document.activeElement === input.current) input.current?.select();
    });
    let gone = false;
    fetch(locale === "ja" ? "/ja/search-index.json" : "/search-index.json")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((entries: SearchEntry[]) => { if (!gone) setPages(prepare(entries)); })
      .catch(() => { if (!gone) setPages("failed"); });
    return () => { gone = true; window.cancelAnimationFrame(select); };
  }, [locale]);

  const change = (value: string) => {
    setQuery(value);
    setAll(false);
    // Kept in this tab so Back returns to it. Not in the address: page view
    // analytics record that, and what people search for is theirs.
    try {
      sessionStorage.setItem(REMEMBER, value);
    } catch {
      // Private windows: the search still works, Back starts empty.
    }
  };

  const result = useMemo(() => (Array.isArray(pages) && slow.trim() ? search(pages, slow) : null), [pages, slow]);
  const shown = result ? result.entries.slice(0, all ? undefined : SHOWN) : [];
  const help = result && !result.exact ? modelGuideFor(slow, locale) : null;
  const status = pages === "failed" ? t.failed
    : !slow.trim() ? ""
    : !result ? t.loading
    : help ? help.message
    : !result.entries.length ? t.none
    : result.exact ? t.count(result.entries.length) : t.closest;

  return (
    <>
      <form className={styles.form} role="search" action={locale === "ja" ? "/ja/search" : "/search"} onSubmit={event => {
        event.preventDefault();
        if (query !== slow) return;
        const first = results.current?.querySelector("a");
        first?.focus({ preventScroll: true });
        first?.scrollIntoView({ block: "nearest" });
      }}>
        <label className="sr-only" htmlFor="site-search">{t.label}</label>
        <input id="site-search" name="q" data-private="" className="ph-no-capture" type="search" ref={input} value={query} placeholder={t.placeholder} autoComplete="off"
          autoCapitalize="none" spellCheck={false} enterKeyHint="search" onFocus={(event) => event.target.select()} onChange={(event) => change(event.target.value)} />
      </form>
      {!query.trim() && (
        <p className={styles.examples}>
          <span>{t.try}</span>
          {t.examples.map((example) => <button type="button" key={example} onClick={() => change(example)}>{example}</button>)}
        </p>
      )}
      <p className={styles.status} role="status">{status}
        {help && (!shown.length || help.href.startsWith("https://")) && <> <a href={help.href} rel="noreferrer">{help.label}</a></>}</p>
      {shown.length > 0 && (
        <ul ref={results} className={styles.results}>
          {shown.map((entry) => {
            const picture = entry.picture ? originalTile(entry.picture) ?? setupTile(entry.picture) : undefined;
            return (
              <li key={entry.href}>
                <Link href={entry.href} prefetch={false}
                  onClick={() => track("site_search_opened", { kind: entry.kind, locale })}>
                  {picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={picture.src} alt="" width={96} height={72} loading="lazy" decoding="async" />
                  ) : <span className={styles.blank} aria-hidden="true" />}
                  <span className={styles.body}>
                    <span className={styles.kind}>{t.kinds[entry.kind]}</span>
                    <span className={styles.title} lang={locale === "ja" && entry.kind === "community" ? "en" : undefined}>{entry.title}</span>
                    {entry.text && <span className={styles.text} lang={locale === "ja" && entry.kind === "community" ? "en" : undefined}>{entry.text}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {result && result.entries.length > shown.length && (
        <button type="button" className={styles.more} onClick={() => setAll(true)}>{t.more(result.entries.length - shown.length)}</button>
      )}
    </>
  );
}
