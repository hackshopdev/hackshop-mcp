"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import { track } from "@/lib/analytics";
import {
  BOARDS,
  SDK_DEVICES_README_URL,
  SDK_ESP32_README_URL,
  SDK_LINUX_README_URL,
  SDK_REPO_URL,
  STATUS_LABEL,
  UNKNOWN_BOARD_CHECKS,
  boardById,
  normalize,
  searchBoards,
  sureMatch,
  whatWorks,
  type BoardEntry,
  type SupportStatus,
} from "@/lib/tools/board-lookup";
import { BOARD_PRICES, BOARD_PRICES_CHECKED_LABEL } from "@/lib/tools/board-prices";
import { FAMILY_LABEL } from "@/lib/tools/serial-ports";
import { CopyCommand } from "../_components/CopyCommand";
import { japaneseFeatures } from "./UtilitiesBoardCopy";
import shared from "../tools.module.css";
import styles from "./checker.module.css";

export interface ResolvedLink {
  deviceId: string;
  name: string;
  boardPage: string | null;
  buildPage: string | null;
  setupGuideJa?: string;
  warning?: { en: string; ja?: string };
}

export type CheckerEntry = BoardEntry & { sdkCaveat?: string };

type Selection = { kind: "board"; entry: CheckerEntry } | { kind: "unknown"; query: string } | { kind: "choose"; query: string } | null;

const GROUPS: Array<{ title: string; test: (entry: BoardEntry) => boolean }> = [
  { title: "ESP32 boards on the SDK list", test: (e) => e.family === "esp32" && e.status === "supported" },
  { title: "Experimental boards", test: (e) => e.status === "experimental" },
  { title: "Raspberry Pi and Linux", test: (e) => e.family === "linux" },
  { title: "Popular boards that aren't listed", test: (e) => e.status === "not-listed" },
];

const NO_BOARDS: BoardEntry[] = [];
const statusNames = { supported: "対応", experimental: "試験対応", "not-listed": "SDK 一覧に記載なし" };

const STATUS_CLASS: Record<SupportStatus, string> = {
  supported: styles.statusSupported ?? "",
  experimental: styles.statusExperimental ?? "",
  "not-listed": styles.statusNotListed ?? "",
};

export function BoardChecker({
  links,
  sdkBoards = NO_BOARDS,
  locale = "en",
}: {
  locale?: "en" | "ja";
  links: Record<string, ResolvedLink[]>;
  /** The SDK's other listed ESP32 boards, without a detailed entry (UtilitiesInputs.sdkListBoards). */
  sdkBoards?: CheckerEntry[];
}) {
  const ja = locale === "ja";
  const boards = useMemo(() => [...BOARDS, ...sdkBoards], [sdkBoards]);
  const [query, setQuery] = useState("");
  const [selection, setSelection] = useState<Selection>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const focusResult = useRef(false);
  const inputId = useId();
  const listId = useId();

  const matches = useMemo(() => (query.trim() ? searchBoards(query, boards).slice(0, 8) : []), [query, boards]);

  const syncUrl = (params: Record<string, string>) => {
    try {
      const search = new URLSearchParams(params).toString();
      window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
    } catch {
      // ignore
    }
  };

  const pick = (entry: CheckerEntry) => {
    setSelection({ kind: "board", entry });
    setQuery(entry.name);
    syncUrl({ board: entry.id });
    focusResult.current = true;
    track("tool_result_shown", { tool: "board_checker", status: entry.status });
  };

  const submit = () => {
    const text = query.trim();
    if (!text) return;
    const sure = sureMatch(text, boards);
    if (sure) {
      pick(sure);
      return;
    }
    if (matches.length > 0) {
      setSelection({ kind: "choose", query: text });
      syncUrl({ q: text });
      focusResult.current = true;
      track("tool_result_shown", { tool: "board_checker", status: "choose" });
      return;
    }
    setSelection({ kind: "unknown", query: text });
    syncUrl({ q: text });
    focusResult.current = true;
    track("tool_result_shown", { tool: "board_checker", status: "unknown" });
  };

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromId = boardById(params.get("board"), boards);
      if (fromId) {
        setSelection({ kind: "board", entry: fromId });
        setQuery(fromId.name);
        return;
      }
      const q = params.get("q")?.trim();
      if (q) {
        setQuery(q);
        const sure = sureMatch(q, boards);
        setSelection(sure
          ? { kind: "board", entry: sure }
          : { kind: searchBoards(q, boards).length > 0 ? "choose" : "unknown", query: q });
      }
    } catch {
      // ignore malformed URLs
    }
  }, [boards]);

  useEffect(() => {
    if (!focusResult.current) return;
    focusResult.current = false;
    headingRef.current?.focus();
  }, [selection]);

  const showList = query.trim() !== "" && (selection === null || (selection.kind === "board" ? selection.entry.name !== query : selection.query !== query));

  return (
    <div className={styles.checker} id="check" data-testid="board-checker">
      <div className={shared.panel}>
        <form
          className={styles.searchForm}
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <label className={shared.fieldLabel} htmlFor={inputId}>
            {ja ? "お使いのボードはどれですか？" : "Which board do you have?"}
          </label>
          <div className={styles.searchRow}>
            <input
              id={inputId}
              className={shared.textInput}
              type="search"
              autoComplete="off"
              spellCheck={false}
              placeholder={ja ? "例：ラズパイ５、スタックチャン" : "e.g. SenseCAP Watcher, StickS3, Raspberry Pi 4"}
              value={query}
              onChange={(event) => {
                // Never leave a different model's install command visible while editing.
                if (selection) { setSelection(null); syncUrl({}); }
                setQuery(event.target.value);
              }}
              aria-controls={listId}
              aria-describedby={`${inputId}-hint`}
            />
            <button type="submit" className={styles.checkButton}>
              {ja ? "対応を調べる" : "Check"}
            </button>
          </div>
          <p className={shared.hint} id={`${inputId}-hint`}>
            {ja ? "機種名や型番を入力して候補を選びます。Zero W と Zero 2 W、3B と 3B+ などの違いにご注意ください。" : "Type a name, model or chip. Press Enter or pick the exact revision, including any + or W suffix."}
          </p>
        </form>

        <div id={listId}>
          {showList ? (
            matches.length > 0 ? (
              <ul className={styles.matches} aria-label={ja ? "一致するボード" : "Matching boards"}>
                {matches.map((entry) => (
                  <li key={entry.id}>
                    <button type="button" className={styles.match} onClick={() => pick(entry)}>
                      <span>{entry.name}</span>
                      <span className={`${styles.status} ${STATUS_CLASS[entry.status]}`}>{ja ? statusNames[entry.status] : STATUS_LABEL[entry.status]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.noMatch}>{ja ? "SDK 一覧に一致する機種がありません。型番と表記を確認してください。" : "No board by that name on the SDK lists. Press Check for what to look for."}</p>
            )
          ) : null}
        </div>

        <details className={styles.browse}>
          <summary>{ja ? `全 ${boards.length} 機種を見る` : `Browse all ${boards.length} boards`}</summary>
          {GROUPS.map((group, index) => {
            const entries = boards.filter(group.test);
            return (
              <div key={group.title} className={styles.group}>
                <h3>
                  {ja ? ["SDK 対応 ESP32", "試験対応ボード", "Raspberry Pi と Linux", "SDK 未掲載"][index] : group.title} <span>({entries.length})</span>
                </h3>
                <ul>
                  {entries.map((entry) => (
                    <li key={entry.id}>
                      <button type="button" className={styles.browseItem} onClick={() => pick(entry)}>
                        {entry.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </details>
      </div>

      <div aria-live="polite">
        {selection?.kind === "board" ? (
          <BoardResult entry={selection.entry} links={links[selection.entry.id] ?? []} headingRef={headingRef} locale={locale} />
        ) : null}
        {selection?.kind === "choose" && selection.query === query.trim() ? (
          <article className={styles.result} data-testid="checker-choose">
            <h2 ref={headingRef} tabIndex={-1}>{ja ? `「${selection.query}」に近いボード` : `Which one is it? “${selection.query}” isn’t an exact match.`}</h2>
            <p>{ja ? "次の中にお使いのボードがあれば選んでください。なければ、正確な型番を入力してください。名前が似ていても、Muse が動くとは限りません。" : "Pick yours if it’s here. If it isn’t, type the full model name; a similar name doesn’t mean Muse runs on it."}</p>
            <ul className={styles.matches} aria-label={ja ? "近いボード" : "Close matches"}>
              {matches.map((entry) => (
                <li key={entry.id}>
                  <button type="button" className={styles.match} onClick={() => pick(entry)}>
                    <span>{entry.name}</span>
                    <span className={`${styles.status} ${STATUS_CLASS[entry.status]}`}>{ja ? statusNames[entry.status] : STATUS_LABEL[entry.status]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </article>
        ) : null}
        {selection?.kind === "unknown" && <UnknownResult query={selection.query} headingRef={headingRef} ja={ja} />}
      </div>
    </div>
  );
}

function LinuxSetup({ entry, locale }: { entry: BoardEntry; locale: "en" | "ja" }) {
  const ja = locale === "ja";
  const pi = entry.id.startsWith("raspberry-pi-");
  const setup = (ja ? "/ja" : "") + "/resources/muse-on-a-raspberry-pi#setup";
  return <section className={styles.section}>
    <h3>{ja ? "インストール前の確認" : "Before installing"}</h3>
    {pi && <Link className={styles.primaryLink} href={setup}>
      {ja ? "ラズパイのセットアップ手順を読む" : "Follow the Raspberry Pi setup guide"}
    </Link>}
    <p>{ja
      ? <>まず <a href={SDK_LINUX_README_URL + "#install"}>Linux SDK の手順（英語）</a>に従い、対象の端末に <code>install.sh</code> をダウンロードして内容を確認します。</>
      : <>Follow the <a href={SDK_LINUX_README_URL + "#install"}>Linux SDK instructions</a> to download and review <code>install.sh</code> on the target machine.</>}</p>
    <p>{ja
      ? <><strong>USER</strong> を、sudo 権限のない既存の専用ユーザー名に置き換えてください。Muse はそのユーザーの権限で、毎回の確認なしにコマンドを実行したり、ファイルを読み書き・削除したりできます。</>
      : <>Replace <strong>USER</strong> with an existing dedicated account without sudo access. Muse can use that account’s permissions to run commands and read, change or delete files without asking each time.</>}</p>
    <p>{ja
      ? <>対話式の端末で実行し、入力が非表示の欄でのみ <a href="https://gadgets.muse.ai/settings/sdk-tokens">SDK トークン</a>を入力します。コマンドには含めないでください。</>
      : <>Use an interactive terminal. Enter your <a href="https://gadgets.muse.ai/settings/sdk-tokens">SDK token</a> only at the hidden prompt to keep it out of command history.</>}</p>
    {entry.build && <>
      <h3>{ja ? "インストールコマンド" : "Install command"}</h3>
      <CopyCommand command={entry.build} locale={locale} label="Linux install command" />
    </>}
    <p>{ja
      ? "ペアリングが始まったら、10 分以内に Muse アプリでコミュニティデバイスを許可し、端末に表示された名前を選びます。接続後、まずは稼働時間を聞いてみましょう。"
      : "When pairing opens, allow community devices in the Muse app and choose the displayed name within 10 minutes. Ask Muse for the machine’s uptime to check the connection."}</p>
    <p><Link href={(ja ? "/ja" : "") + "/muse#pairing-linux"}>
      {ja ? "10 分を過ぎたらもう一度ペアリングする" : "Reopen pairing after the 10-minute window"}
    </Link></p>
  </section>;
}

function FirmwareSetup({ entry, warning, locale }: {
  entry: CheckerEntry;
  warning?: ResolvedLink["warning"];
  locale: "en" | "ja";
}) {
  const ja = locale === "ja";
  const esp32 = entry.family === "esp32";
  const c5 = entry.id === "esp32-c5-devkitc-1";
  const notes = [
    ...(ja && entry.sdkCaveat ? [entry.sdkCaveat] : []),
    ...(ja && warning && !warning.ja ? [warning.en] : []),
    ...(entry.buildNote ? [entry.buildNote] : []),
    ...entry.flashNotes,
  ];
  const caution = ja ? warning?.ja : warning?.en;
  return <section className={styles.section}>
    <h3>{ja ? "ビルドと書き込みの前に" : "Before building or flashing"}</h3>
    <p>{ja
      ? "型番とリビジョンを照合し、初回の書き込み前に元のファームウェアと必要なデータをバックアップしてください。復旧方法が分からない場合は書き込まないでください。"
      : "Check the exact model and revision, then back up the original firmware and any data you need before the first flash. Stop if you don’t know how to recover the device."}</p>
    {caution && <p className={styles.caution}>{caution}</p>}
    {esp32 && <>
      {entry.id === "sdk-espressif-esp-mosaico" ? <p className={styles.caution}>{ja
        ? "ESP-Mosaico は SDK 指定の ESP-IDF master と Vibe Mode を使います。esptool や idf.py flash で書き込まないでください。"
        : "ESP-Mosaico requires the ESP-IDF master revision in the SDK guide and Vibe Mode. Never flash it with esptool or idf.py flash."}</p>
        : <p>{ja
          ? "SDK の標準手順では macOS または Linux で ESP-IDF 6.0.3 を使います。書き込みにはデータ通信対応の USB ケーブル、ペアリングには Muse アプリを用意します。"
          : "The SDK’s standard setup uses ESP-IDF 6.0.3 on macOS or Linux. Have a USB data cable for flashing and the Muse app for pairing."}</p>}
      <p>{ja
        ? <>SDK の <code>esp32</code> フォルダで実行します。<a href={SDK_ESP32_README_URL + "#2-build"}>SDK の準備手順（英語）</a>に従い、SDK トークンは自分だけが読める <code>~/.config/muse-gadgets/sdkconfig.sdk_token</code> に保存します。検索欄やチャットには貼らないでください。</>
        : <>Run the command in the SDK’s <code>esp32</code> folder. Follow the <a href={SDK_ESP32_README_URL + "#2-build"}>SDK build instructions</a> to store your SDK token in <code>~/.config/muse-gadgets/sdkconfig.sdk_token</code>, readable only by you. Keep it out of search and chat.</>}</p>
      {c5 && <p>{ja
        ? <>C5 の初回ビルドには、SDK の手順でトークン用ファイルを指定する <code>SDKCONFIG_DEFAULTS</code> 付きのコマンドを使ってください。</>
        : <>For the first C5 build, use the command with <code>SDKCONFIG_DEFAULTS</code> in the linked SDK instructions to include the token file.</>}</p>}
    </>}
    {ja && entry.id === "beken-bk7258-ai-toy" && <p className={styles.caution}>
      初回起動時に SD NAND が初期化されます。下のバックアップには含まれないため、先に SD カードのファイルを別の場所に保存します。ビルドには Linux x86_64 が必要です。USB TO UART 端子を使い、実際のポート名を確認してください。
    </p>}
    {ja && entry.id === "seeed-xiao-nrf54l15-sense" && <p className={styles.caution}>
      更新で録音が消えるため、先にアプリに取り込んでください。Zephyr の環境を準備し、SDK トークンは専用の設定ファイルに保存します。コマンドには書かないでください。
    </p>}
    {notes.length > 0 && <>
      {ja && <h3>この機種の注意事項（英語）</h3>}
      <ul className={styles.notes} lang={ja ? "en" : undefined}>
        {notes.map(note => <li key={note}>{note}</li>)}
      </ul>
    </>}
    {entry.port && <p className={styles.port}>
      {!ja && <>USB port · {FAMILY_LABEL[entry.port]}.{" "}</>}
      <Link href={(ja ? "/ja" : "") + "/tools/esp32-port-finder?board=" + entry.id}>
        {ja ? "この機種の USB ポートを探す" : "Find it on your computer"}
      </Link>
    </p>}
    {entry.backup && <div className={styles.backup}>
      <h3>{ja ? "書き込み前のバックアップ" : "Back up before flashing"}</h3>
      {entry.backup.includes("PORT") && <p className={styles.backupLabel}>{ja
        ? <><code>PORT</code> を確認したポート名に置き換え、バックアップが保存されたことを確認してください。</>
        : <>Replace <code>PORT</code> with the verified port name and check that the backup was saved.</>}</p>}
      <CopyCommand command={entry.backup} locale={locale} label="backup command" />
    </div>}
    {entry.build && <div className={styles.build}>
      <h3>{c5 ? (ja ? "初回設定後の再ビルド" : "Rebuild after C5 setup") : (ja ? "ビルドコマンド" : "Build command")}</h3>
      <CopyCommand command={entry.build} locale={locale} label="build command" />
    </div>}
    {esp32 && <p><Link href={(ja ? "/ja" : "") + "/muse#pairing"}>
      {ja ? "書き込み後のペアリングとランプの見方" : "Read the status light and pair after flashing"}
    </Link></p>}
  </section>;
}

export function BoardResult({
  entry,
  links,
  headingRef,
  locale,
}: {
  entry: CheckerEntry;
  links: ResolvedLink[];
  headingRef: RefObject<HTMLHeadingElement | null>;
  locale: "en" | "ja";
}) {
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";
  const price = !ja && entry.deviceIds.map(id => BOARD_PRICES[id]).find(Boolean);
  // A generic Linux result can have several plans. Never infer one from a similar model.
  const matched = entry.status === "not-listed" ? [] : links.filter(link => entry.deviceIds.includes(link.deviceId));
  const primary = matched.length === 1 ? matched[0] : null;
  return (
    <article className={styles.result} data-testid="checker-result">
      <div className={styles.resultHead}>
        <span className={`${styles.status} ${styles.statusLarge} ${STATUS_CLASS[entry.status]}`}>
          {ja ? statusNames[entry.status] : STATUS_LABEL[entry.status]}
        </span>
        <h2 ref={headingRef} tabIndex={-1}>{entry.name}</h2>
        {!ja && <p className={styles.verdict}>{entry.verdict}</p>}
        {entry.chip || entry.display || entry.memory ? (
          <p className={styles.specs}>{[entry.chip, entry.display, entry.memory].filter(Boolean).join(" · ")}</p>
        ) : null}
      </div>

      <dl className={styles.works}>
        {ja ? japaneseFeatures(entry).map(([label, value]) => (
          <div key={label} className={styles.workRow}><dt>{label}</dt><dd>{value}</dd></div>
        )) : whatWorks(entry).map((row) => (
          <div key={row.label} className={styles.workRow}>
            <dt>{row.label}</dt>
            <dd>
              <span
                className={row.ok === true ? styles.yes : row.ok === false ? styles.no : styles.neutral}
                aria-hidden="true"
              >
                {row.ok === true ? "✓" : row.ok === false ? "✕" : "•"}
              </span>
              {row.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className={styles.actions}>
        {matched.map(link => {
          const href = link.buildPage ?? link.boardPage;
          if (!href) return null;
          return <Link key={link.deviceId} href={prefix + href} prefetch={false}
            data-plan-preview={link.buildPage ? "board_checker" : undefined}
            className={primary ? styles.primaryLink : styles.secondaryLink}>
            {ja ? <>{link.name} の{link.buildPage ? "製作手順と部品表を見る" : "機種別情報を見る"}</>
              : primary && link.buildPage ? "See the build steps" : link.name}
          </Link>;
        })}
        {ja && primary?.setupGuideJa && <Link className={styles.secondaryLink} href={primary.setupGuideJa}>
          日本語のセットアップ手順を読む
        </Link>}
        {!ja && primary?.buildPage && primary.boardPage && <Link className={styles.secondaryLink} href={primary.boardPage}>
          Board details
        </Link>}
        <a className={styles.secondaryLink} href={entry.sdkUrl}
          target={ja ? undefined : "_blank"} rel={ja ? undefined : "noopener noreferrer"}>
          {ja ? "SDK の対応機能と注意事項を確認（英語）" : "Muse SDK docs"}
        </a>
      </div>
      {matched.length === 0 && entry.status !== "not-listed" && entry.family !== "linux" && (
        <p className={shared.hint}>{ja
          ? "この機種の製作手順はまだありません。上の SDK 資料で機種固有の条件を確認してください。"
          : "Hackshop doesn’t have a build page for this board yet. The SDK docs cover it."}</p>
      )}

      {entry.family === "linux" ? <>
        {entry.flashNotes.length > 0 && <section className={styles.section}>
          <h3>{ja ? "補足（英語）" : "Good to know"}</h3>
          <ul className={styles.notes} lang={ja ? "en" : undefined}>{entry.flashNotes.map(note => <li key={note}>{note}</li>)}</ul>
        </section>}
        <LinuxSetup entry={entry} locale={locale} />
      </> : entry.status !== "not-listed" && <FirmwareSetup entry={entry} locale={locale} warning={primary?.warning} />}

      {price && (
        <p className={styles.price}>
          <strong>Price:</strong> {price.label} at{" "}
          <a href={price.source} target="_blank" rel="noopener noreferrer">
            {price.seller}
          </a>
          {price.note ? ` (${price.note.replace(/\.$/, "")})` : ""}. {BOARD_PRICES_CHECKED_LABEL}.
        </p>
      )}
      {!ja && entry.status === "not-listed" && <UnknownChecks />}
    </article>
  );
}

function UnknownResult({
  query,
  headingRef,
  ja,
}: {
  query: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  ja: boolean;
}) {
  const pi = normalize(query).startsWith("raspberry pi");
  if (pi || ja) return <article className={styles.result} data-testid="checker-result">
    <div className={styles.resultHead}>
      <h2 ref={headingRef} tabIndex={-1}>{ja ? `「${query}」は一覧にありません` : `No exact listing for “${query}”`}</h2>
      <p>{ja
        ? "基板に印刷された機種名と型番を末尾まで確認し、もう一度検索してください。別の機種の手順は使わないでください。"
        : "Check the full model and suffix printed on your board. Only use instructions that match your model."}</p>
    </div>
    {pi && <a href={SDK_LINUX_README_URL}>{ja ? "Linux SDK の対応機種を見る（英語）" : "Check the Linux SDK’s list of models"}</a>}
  </article>;
  return (
    <article className={styles.result} data-testid="checker-result">
      <div className={styles.resultHead}>
        <span className={`${styles.status} ${styles.statusLarge} ${styles.statusNotListed}`}>Not listed</span>
        <h2 ref={headingRef} tabIndex={-1}>
          {query}
        </h2>
        <p className={styles.verdict}>
          That name isn&apos;t on the Muse SDK board lists. It may still work if it&apos;s close to a listed board.
          Check these:
        </p>
      </div>
      <UnknownChecks />
    </article>
  );
}

function UnknownChecks() {
  return (
    <div className={styles.section}>
      <h3>What to check</h3>
      <ol className={styles.checks}>
        {UNKNOWN_BOARD_CHECKS.map((check) => (
          <li key={check.title}>
            <strong>{check.title}.</strong> {check.body}
          </li>
        ))}
      </ol>
      <p className={shared.hint}>
        To add a board, the SDK says to copy the closest board&apos;s settings file and change the chip, button
        pin, status light and flash size.{" "}
        <a href={SDK_DEVICES_README_URL} target="_blank" rel="noopener noreferrer">
          How to add a board
        </a>{" "}
        ·{" "}
        <a href={SDK_REPO_URL} target="_blank" rel="noopener noreferrer">
          Muse Gadgets SDK on GitHub
        </a>
      </p>
    </div>
  );
}
