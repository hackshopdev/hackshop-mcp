import { referenceTitle } from "@/lib/build-plan/references";
import { StockPill } from "@/components/StockPill";
import Link from "next/link";
import type { ReactNode } from "react";
import { More } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { DifficultyBadge, DifficultySymbol } from "@/components/DifficultyBadge";
import { ProductTile } from "@/components/ProductTile";
import { StartBuildButton } from "@/components/StartBuildButton";
import ui from "@/components/ui.module.css";
import { boardPath } from "@/lib/board-slugs";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { hasImage } from "@/lib/image-sources";
import type { MuseBoardRow } from "@/lib/muse-page";
import { getBoardRender, renderAlt } from "@/lib/renders";
import { formatUsd } from "@/lib/tools/sources";
import { DIFFICULTY_LEVELS, difficultyFor, type DifficultyLevel } from "@/lib/ui/difficulty";
import { humanNote, plainTierLabel } from "@/lib/ui/labels";
import styles from "./BoardCompare.module.css";

type Locale = "en" | "ja";
type Totals = Map<string, number | null>;

const COPY = {
  en: {
    caption: "Muse Gadgets ESP32 board feature comparison",
    scroll: "Scroll sideways to see every column",
    board: "Board", price: "Price", type: "Type", hard: "How hard", voice: "Voice", images: "Images", touch: "Touch",
    camera: "Camera", air: "Air sensors", tunnel: "Home tunnel", print: "Stand to print",
    start: "Start this build", busy: "Starting…", stand: "Stand", yes: "yes", no: "no",
    noPrice: "Price unknown", withParts: (total: number) => `about ${formatUsd(total)} with cable/parts`,
    withPartsShort: (total: number) => `about ${formatUsd(total)} with parts`,
    details: "Details", works: "What works", dev: "Developer details", build: "Build command",
    steps: "Build steps", page: "Board page", printable: "Printable stand", source: "Dimension source", request: "Request one",
    size: "Size", filament: "Filament", preview: (name: string) => `${name} printable stand preview`,
  },
  ja: {
    caption: "Muse 対応 ESP32 ボードの機能比較",
    scroll: "表は横にスクロールできます",
    board: "ボード", price: "参考価格", type: "種類", hard: "難易度", voice: "対話", images: "画像", touch: "タッチ",
    camera: "カメラ", air: "空気センサー", tunnel: "家庭内接続", print: "印刷用スタンド",
    start: "このビルドを保存", busy: "保存中…", stand: "あり", yes: "あり", no: "なし",
    noPrice: "価格未確認", withParts: (total: number) => `部品込み 約 ${formatUsd(total)}`,
    withPartsShort: (total: number) => `部品込み 約 ${formatUsd(total)}`,
    details: "詳細", works: "できること", dev: "開発者向け情報", build: "ビルドコマンド",
    steps: "製作手順", page: "ボードのページ", printable: "印刷用スタンド", source: "寸法の出典", request: "リクエスト",
    size: "サイズ", filament: "フィラメント", preview: (name: string) => `${name} 用スタンドの形状`,
  },
} as const;

const LEVEL_JA: Record<DifficultyLevel, string> = { green: "初級", blue: "中級", black: "上級" };
const TIER_JA: Record<string, string> = { "full-ui": "画面と音声", status: "ステータス表示" };
const VOICE_JA: Record<NonNullable<MuseBoardRow["voiceLabel"]>, string> = {
  "Text replies": "テキスト応答",
  "Voice in, text replies": "音声入力・テキスト応答",
  "Voice in, no speaker": "音声入力・スピーカーなし",
};
const IMAGE_JA: Record<NonNullable<MuseBoardRow["imageLabel"]>, string> = { Color: "カラー", "B&W": "白黒", Grayscale: "グレースケール" };

function tierText(row: MuseBoardRow, locale: Locale): string {
  return locale === "ja" ? (TIER_JA[row.tier] ?? row.tierLabel) : (plainTierLabel(row.tier) ?? row.tierLabel);
}

/** Estimated cost with cable and parts, from the same build plan as the build page. */
export function boardTotals(rows: MuseBoardRow[]): Totals {
  return new Map(
    rows.map((row) => {
      const total = buildPlanForDevice(row.device.id)?.shopping_list.est_total_usd;
      return [row.device.id, typeof total === "number" ? Math.round(total) : null] as const;
    }),
  );
}

/** What the board can do, in a few words for one line: "voice", "color images", "touch". */
export function boardFeatures(row: MuseBoardRow, locale: Locale): string[] {
  const f = row.board.features;
  const ja = locale === "ja";
  const out: string[] = [];
  if (row.voiceLabel) {
    if (ja) out.push(VOICE_JA[row.voiceLabel]);
    else out.push(row.voiceLabel === "Text replies" ? "text replies" : "voice");
  }
  if (row.imageLabel) out.push(ja ? `${IMAGE_JA[row.imageLabel]}画像` : `${row.imageLabel === "B&W" ? "B&W" : row.imageLabel.toLowerCase()} images`);
  if (f.touch === true) out.push(ja ? "タッチ" : "touch");
  if (f.camera === true) out.push(ja ? "カメラ" : "camera");
  if (f.air_sensors === true) out.push(ja ? "空気センサー" : "air sensors");
  if (f.air_sensors === "temperature-humidity") out.push(ja ? "温湿度センサー" : "temperature and humidity");
  if (f.battery === "yes") out.push(ja ? "バッテリー" : "battery");
  if (f.battery === "optional") out.push(ja ? "バッテリーは任意" : "battery optional");
  return out;
}

function boardHref(id: string, locale: Locale): string {
  return `${locale === "ja" ? "/ja" : ""}${boardPath(id) ?? `/build/${id}`}`;
}

function Difficulty({ id, locale }: { id: string; locale: Locale }) {
  const difficulty = difficultyFor(id);
  if (!difficulty) return locale === "ja" ? null : <NoValue locale={locale} />;
  if (locale === "en") return <DifficultyBadge difficulty={difficulty} compact />;
  return (
    <span className={ui.pill}>
      <DifficultySymbol level={difficulty.level} />
      {LEVEL_JA[difficulty.level]}
    </span>
  );
}

function TierPill({ row, locale }: { row: MuseBoardRow; locale: Locale }) {
  return (
    <>
      <span className={row.tier === "full-ui" ? ui.pillAccent : ui.pill}>{tierText(row, locale)}</span>
      {row.board.eol ? (
        <span className={ui.pillWarn}>{locale === "ja" ? "生産終了" : "End of life"}</span>
      ) : null}
    </>
  );
}

function priceText(row: MuseBoardRow, locale: Locale): string {
  return row.priceLabel === "Price unknown" ? COPY[locale].noPrice : row.priceLabel;
}

/** The comparison table. Phones get the board cards instead (same rows, same order). */
export function BoardTable({ rows, totals, locale }: { rows: MuseBoardRow[]; totals: Totals; locale: Locale }) {
  const t = COPY[locale];
  return (
    <div className={styles.table}>
      <p className={styles.scrollHint} aria-hidden="true">
        {t.scroll} →
      </p>
      <div className={styles.scroller} role="region" aria-label={t.caption} tabIndex={0}>
        <table>
          <caption className={ui.srOnly}>{t.caption}</caption>
          <thead>
            <tr>
              {[t.board, t.price, t.type, t.hard, t.voice, t.images, t.touch, t.camera, t.air, t.tunnel, t.print].map((label) => (
                <th scope="col" key={label} className={[t.images, t.touch, t.camera].some((short) => short === label) ? styles.short : undefined}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const id = row.device.id;
              const f = row.board.features;
              const total = totals.get(id);
              return (
                <tr key={id}>
                  <th scope="row">
                    <Link href={boardHref(id, locale)}>{row.device.name}</Link>
                    <StartBuildButton className={styles.start} deviceId={id} source="muse_table" label={t.start} busyLabel={t.busy} />
                  </th>
                  <td className={row.priceLabel === "Price unknown" ? styles.dim : styles.price}>
                    {priceText(row, locale)}
                    {total ? <span className={styles.total}>{t.withPartsShort(total)}</span> : null}
                    <StockPill stock={row.device.stock} deviceId={row.device.id} ja={locale === "ja"} short />
                  </td>
                  <td>
                    <span className={catalogue.pills}>
                      <TierPill row={row} locale={locale} />
                    </span>
                  </td>
                  <td>
                    <Difficulty id={id} locale={locale} />
                  </td>
                  <td>{row.voiceLabel ? (locale === "ja" ? VOICE_JA[row.voiceLabel] : row.voiceLabel) : <NoValue locale={locale} />}</td>
                  <td className={styles.short}>{row.imageLabel ? (locale === "ja" ? IMAGE_JA[row.imageLabel] : row.imageLabel) : <NoValue locale={locale} />}</td>
                  <YesNo value={f.touch === true} locale={locale} />
                  <YesNo value={f.camera === true} locale={locale} />
                  {f.air_sensors === "temperature-humidity"
                    ? <td>{locale === "ja" ? "温湿度のみ" : "Temperature and humidity only"}</td>
                    : <YesNo value={f.air_sensors === true} locale={locale} />}
                  <YesNo value={f.home_tunnel === true} locale={locale} />
                  <td>{row.printables.some(part => part.part === "desk-stand")
                    ? <a href={`#stand-${id}`}>{t.stand}</a> : <NoValue locale={locale} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** One compact card per board; notes, links and print files are in its <details>. */
export function BoardCard({ row, total, locale }: { row: MuseBoardRow; total: number | null; locale: Locale }) {
  const t = COPY[locale];
  const ja = locale === "ja";
  const { id, name } = row.device;
  const render = getBoardRender(id);
  const href = boardHref(id, locale);
  const difficulty = difficultyFor(id);
  const level = difficulty ? (ja ? LEVEL_JA[difficulty.level] : DIFFICULTY_LEVELS[difficulty.level].label) : null;
  const note = ja ? "" : humanNote(row.device.notes);
  const list = boardFeatures(row, locale).join(ja ? "・" : ", ");
  const features = list.charAt(0).toUpperCase() + list.slice(1);
  return (
    <article className={`${catalogue.card} ${catalogue.pictured}`} id={id}>
      <ProductTile
        deviceId={id}
        name={name}
        hasPhoto={hasImage(id)}
        className={catalogue.thumb}
        alt={ja ? name : render ? renderAlt(name, render) : name}
        sizes="(max-width: 640px) 92px, 400px"
      />
      <div className={catalogue.body}>
        <h3 className={catalogue.title}>
          <Link href={href}>{name}</Link>
        </h3>
        <p className={`${catalogue.price} ${row.priceLabel === "Price unknown" ? catalogue.priceUnknown : ""}`}>
          {priceText(row, locale)}
          {total ? <span className={catalogue.priceNote}>{t.withParts(total)}</span> : null}
        </p>
        <p className={catalogue.meta}>
          {[tierText(row, locale), row.board.eol && !row.device.stock ? (ja ? "生産終了" : "End of life") : null, level].filter(Boolean).join(" · ")}
        </p>
        <StockPill stock={row.device.stock} deviceId={row.device.id} ja={ja} />
      </div>
      <More
        label={
          <>
            {features ? <span className={catalogue.moreFacts}>{features}</span> : null}
            <span className={catalogue.moreCue}>{t.details}</span>
          </>
        }
      >
        {note ? <p>{note}</p> : null}
        {ja ? null : (
          <div>
            <h4>{t.works}</h4>
            <ul>
              {row.whatWorks.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}
        <div className={ui.actions}>
          <StartBuildButton className={ui.btnPrimary} deviceId={id} source="muse_card" label={t.start} busyLabel={t.busy} />
          <Link className={ui.btnSecondary} href={`${ja ? "/ja" : ""}/build/${id}`}>
            {t.steps}
          </Link>
        </div>
        <div className={catalogue.links}>
          {boardPath(id) ? <Link href={href}>{t.page}</Link> : null}
          {row.device.firmware_links.map((link) => (
            <a href={link} key={link}>
              {linkLabel(link, ja)}
            </a>
          ))}
        </div>
        <details className={styles.dev}>
          <summary>{t.dev}</summary>
          {ja ? null : <p>{row.board.note}</p>}
          <h4>{t.build}</h4>
          <pre>
            <code>{row.board.build}</code>
          </pre>
        </details>
        <Printables row={row} locale={locale} />
      </More>
    </article>
  );
}

function Printables({ row, locale }: { row: MuseBoardRow; locale: Locale }): ReactNode {
  const t = COPY[locale];
  const ja = locale === "ja";
  const { name } = row.device;
  if (row.printables.length === 0) {
    if (ja) return null;
    return (
      <p className={catalogue.meta}>
        {row.fabricationNote}
        {row.fabricationNote.startsWith("No printable stand yet") ? (
          <>
            {" "}
            <a href={`https://github.com/hackshopdev/hackshop-mcp/issues/new?title=${encodeURIComponent(`Printable stand for ${name}`)}`}>
              {t.request}
            </a>
          </>
        ) : null}
      </p>
    );
  }
  return row.printables.map((part) => (
    <div className={styles.print} key={part.urls.fab} id={part.part === "desk-stand" ? `stand-${row.device.id}` : undefined}>
      <h4>{t.printable}</h4>
      <img src={part.urls.svg} alt={t.preview(name)} loading="lazy" decoding="async" width={400} height={300} />
      <p className={catalogue.meta}>
        {[part.bboxLabel ? `${t.size}: ${part.bboxLabel}` : null, part.estimatedMassLabel ? `${t.filament}: ${part.estimatedMassLabel}` : null]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className={catalogue.links}>
        <a href={part.urls.stl}>STL</a>
        <a href={part.urls.step}>STEP</a>
        <a href={part.urls.fab}>fab.json</a>
      </div>
      {part.caveat && !ja ? <p className={catalogue.meta}>{part.caveat}</p> : null}
      {part.sourceUrl && part.sourceHost ? (
        <p className={catalogue.meta}>
          {t.source}: <a href={part.sourceUrl}>{part.sourceHost}</a>
        </p>
      ) : null}
    </div>
  ));
}

function YesNo({ value, locale }: { value: boolean; locale: Locale }) {
  return (
    <td>
      {value ? (
        <>
          <span className={styles.check} aria-hidden="true">
            ✓
          </span>
          <span className={ui.srOnly}>{COPY[locale].yes}</span>
        </>
      ) : (
        <NoValue locale={locale} />
      )}
    </td>
  );
}

function NoValue({ locale }: { locale: Locale }) {
  return (
    <>
      <span className={styles.dim} aria-hidden="true">
        –
      </span>
      <span className={ui.srOnly}>{COPY[locale].no}</span>
    </>
  );
}

function linkLabel(url: string, ja: boolean): string {
  if (url.includes("muse-gadget-sdk")) return "Muse SDK";
  const title = referenceTitle(url, ja ? "ja" : "en");
  if (title) return title;
  if (url.startsWith("https://github.com/")) return new URL(url).pathname.split("/")[2];
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Docs";
  }
}
