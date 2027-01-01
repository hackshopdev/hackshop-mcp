"use client";

import { useEffect, useId, useRef, useState } from "react";
import { lessonEvent } from "./events";
import {
  browserMeasure, fitNotice, noticeFont, noticeSize, reminders, type Measure, type Reminder,
} from "./halo-notice";
import s from "./Halo.module.css";

type Props = { locale: "en" | "ja"; initialDevice?: string };
const device = "brilliant-labs-halo";
const masked = "ph-no-capture ph-mask";

function NoticeIcon({ kind }: { kind: Reminder["id"] | "edit" }) {
  return <g transform="translate(112 56)" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
    strokeLinejoin="round" fill="none">
    {kind === "print" ? <>
      <path d="M6 27V5h20v22M2 27h28M6 11h20M13 11v4l3 3 3-3v-4M11 23h10" />
    </> : kind === "train" ? <>
      <rect x="6" y="3" width="20" height="21" rx="5" />
      <path d="M6 15h20M11 9h10M12 24l-5 5m13-5 5 5M11 20h1m8 0h1" />
    </> : kind === "meeting" ? <>
      <rect x="4" y="6" width="24" height="22" rx="4" />
      <path d="M10 3v6m12-6v6M4 13h24m-17 7 4 4 6-7" />
    </> : <path d="M8 5h16a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5H14l-7 5v-5a5 5 0 0 1-4-5v-9a5 5 0 0 1 5-5Zm2 9h12m-12 5h7" />}
  </g>;
}

/** Original front view. The highlight connects the optical module to an enlarged
 * circular drawing surface. It does not model optical magnification or eye position. */
function HaloFigure({ display, kind, shown, locale }: {
  display: string; kind: Reminder["id"] | "edit"; shown: boolean; locale: Props["locale"];
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const paint = (name: string) => "url(#" + id + name + ")";
  const ja = locale === "ja";
  const accent = shown ? "#81eed2" : "#ffaf69";
  return <figure className={s.figure}>
    <div className={s.illustration} translate="no">
      <svg className={s.art} viewBox="0 0 680 660" width="680" height="660" role="img"
        aria-label={ja ? "Halo の前枠と、上部にある小型ディスプレイの拡大図" : "Front of Halo with a close-up of the display above one lens"}>
        <defs>
          <linearGradient id={id + "paper"} x1=".1" y1="0" x2=".8" y2="1">
            <stop stopColor="#e5ebe8" /><stop offset=".46" stopColor="#b8d0c7" /><stop offset="1" stopColor="#8ca6a2" />
          </linearGradient>
          <radialGradient id={id + "shadow"}>
            <stop stopColor="#173327" stopOpacity=".5"/><stop offset="1" stopColor="#315248" stopOpacity="0"/>
          </radialGradient>
          <linearGradient id={id + "acetate"} x1=".46" y1="0" x2=".53" y2="1">
            <stop stopColor="#474e55"/><stop offset=".1" stopColor="#232933"/><stop offset=".42" stopColor="#14181e"/>
            <stop offset=".7" stopColor="#2a3035"/><stop offset="1" stopColor="#080d11"/>
          </linearGradient>
          <linearGradient id={id + "glass"} x1="0" y1="0" x2=".82" y2="1">
            <stop stopColor="#abc8c8" stopOpacity=".48"/><stop offset=".45" stopColor="#f5ffff" stopOpacity=".38"/>
            <stop offset=".458" stopColor="#abc8c8" stopOpacity=".14"/><stop offset="1" stopColor="#50767e" stopOpacity=".28"/>
          </linearGradient>
          <linearGradient id={id + "edge"} x1=".3" y1="0" x2=".7" y2="1">
            <stop stopColor="#f8fffa"/><stop offset=".5" stopColor="#75938e"/><stop offset="1" stopColor="#eafff4"/>
          </linearGradient>
          <radialGradient id={id + "screen"} cx=".42" cy=".2" r=".85">
            <stop stopColor="#202e2a"/><stop offset="1" stopColor="#060c0b"/>
          </radialGradient>
        </defs>
        <path fill={paint("paper")} d="M0 0h680v660H0z"/>
        <ellipse cx="340" cy="622" rx="327" ry="32" fill={paint("shadow")} />
        <ellipse cx="432" cy="236" rx="238" ry="217" fill={paint("shadow")} />
        <g transform="translate(234 24) scale(1.5)">
          <circle cx="128" cy="128" r="133" stroke={paint("edge")} strokeWidth="2" fill="#293937"/>
          <circle cx="128" cy="128" r="128" fill={paint("screen")} />
          <g color={accent}><NoticeIcon kind={kind} /></g>
          <text x="128" y="139" textAnchor="middle" fontFamily={noticeFont} fontWeight="600"
            fontSize={noticeSize} fill="#f6fff8" className={masked} data-private="" data-halo-line=""
            style={{ unicodeBidi: "plaintext" }}>{display}</text>
          {shown ? <g stroke={accent} strokeWidth="2" fill="none">
            <circle cx="128" cy="190" r="13" />
            <path d="m122 190 4 4 7-8" strokeLinecap="round" strokeLinejoin="round"/>
          </g> : <path d="M109 190h38" stroke="#88a59d" strokeLinecap="round" strokeWidth="3"/>}
        </g>

        {/* The rims share a bridge. Open temples, lenses and hinges use separate layers. */}
        <path d="M283 475q57-32 114 0l-13 32q-44-28-88 0Z" stroke="#10161b" strokeWidth="3" fill={paint("acetate")}/>
        <path d="M309 470q31-11 62 0" fill="none" stroke="#728184" strokeWidth="3"/>
        {[false, true].map(mirror => <g key={String(mirror)} transform={mirror ? "translate(680 0) scale(-1 1)" : undefined}>
          <path d="m50 453 140 15 78 38q11 16-11 17l-82-26-123 2Z" fill="#2f4141" opacity=".79"/>
          <path d="M70 484q78-3 126 6l55 24" stroke="#829791" strokeWidth="3" fill="none"/>
          <path d="M47 469Q56 411 292 461L277 580Q183 632 90 582Z" fill={paint("glass")} />
          <path fillRule="evenodd" stroke="#151b20" strokeWidth="3" fill={paint("acetate")}
            d="M36 448Q132 423 295 448Q331 457 312 527Q292 618 213 619L129 615Q66 610 48 533L29 483Q21 455 36 448Z
               M73 475Q158 453 270 473Q294 480 282 526L272 557Q260 590 214 595L137 592Q93 588 82 548L67 497Q64 482 73 475Z"/>
          <path d="M40 453Q140 432 287 454M89 570Q111 605 204 599" fill="none" stroke="#85928f" strokeWidth="3" opacity=".65"/>
          <path d="m102 480 30-5 76 75-19 12Z" fill="#effffb" opacity=".17"/>
          <path d="m56 501 13 44" fill="none" stroke="#616971" strokeWidth="4" strokeLinecap="round"/>
          <path d="M34 467h14" stroke="#677271" strokeWidth="5" strokeLinecap="round" />
        </g>)}
        <circle cx="54" cy="466" r="12" fill="#0c1319" stroke="#596367" strokeWidth="2"/>
        <circle cx="54" cy="466" r="6" fill="#285765"/>
        <circle cx="52" cy="464" r="2" fill="#90d3e1"/>
        <rect x="151" y="426" width="59" height="37" rx="8" fill="#0f171a" stroke="#727b7d" strokeWidth="2"/>
        <path d="M157 453h48l-7 24h-33Z" fill="#4a5b59" stroke="#19262b" strokeWidth="3"/>
        <rect x="162" y="436" width="37" height="17" rx="5" fill="#649e9a" />
        <path d="M180 445V247q0-12 12-12h34" fill="none" stroke="#213c34" strokeWidth="6"/>
        <path d="M180 445V247q0-12 12-12h34" fill="none" stroke={accent} strokeWidth="2"/>
        <circle cx="180" cy="445" r="10" fill={accent} stroke="#141b17" strokeWidth="4"/>
      </svg>
      <div className={s.scale} aria-hidden="true">
        <span>{ja ? "描画領域" : "Drawing area"}</span>
        <strong>256 × 256</strong>
      </div>
    </div>
    <figcaption>{ja ? "表示部の拡大イメージ。書体や大きさは実機と異なります。" :
      "Enlarged illustration. The browser font and scale differ from the glasses."}</figcaption>
  </figure>;
}

export function Halo({ locale }: Props) {
  // Starting a new locale discards any custom draft instead of carrying it in a link.
  return <NoticePractice key={locale} locale={locale} />;
}

function NoticePractice({ locale }: Pick<Props, "locale">) {
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";
  const [sample, setSample] = useState<Reminder>(reminders[0]);
  const [draft, setDraft] = useState<string | null>(null);
  const [beforeTrim, setBeforeTrim] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [measure, setMeasure] = useState<Measure>();
  const field = useRef<HTMLInputElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const id = useId();
  const text = draft ?? sample.long[locale];
  const line = fitNotice(text, measure);
  const state = shown && line.state === "fits" ? "shown" : line.state;
  const custom = draft !== null && draft !== sample.short[locale] && draft !== sample.long[locale];

  useEffect(() => {
    setMeasure(() => browserMeasure());
    // Some browsers hold live DOM state when navigating back. Never restore a private draft.
    const discard = () => {
      setDraft(null);
      setBeforeTrim(null);
      setShown(false);
    };
    window.addEventListener("pagehide", discard);
    return () => window.removeEventListener("pagehide", discard);
  }, []);

  function choose(next: Reminder) {
    setSample(next);
    setDraft(null);
    setBeforeTrim(null);
    setShown(false);
    lessonEvent("halo", device, locale, next === sample ? "restart" : "switch", 1);
  }

  function edit(value: string) {
    setDraft(value);
    setBeforeTrim(null);
    setShown(false);
  }

  function shorten() {
    if (state !== "overflow") return;
    if (custom) {
      setBeforeTrim(text);
      setDraft(line.prefix);
    } else {
      setDraft(sample.short[locale]);
      lessonEvent("halo", device, locale, "attempt", 2);
    }
    setShown(false);
  }

  function preview() {
    if (state !== "fits") return;
    setShown(true);
    lessonEvent("halo", device, locale, "finish", 3);
    const area = sheet.current;
    if (area && area.getBoundingClientRect().top < 0) area.scrollIntoView({ block: "start" });
  }

  const feedback = state === "empty"
    ? (ja ? "短い通知を入力するか、例を選びましょう。" : "Type a short notice or choose an example.")
    : state === "overflow" ? custom
      ? (ja ? "末尾が「…」で隠れています。文を短くするか、表示部分だけを残します。" : "The ellipsis hides the end. Edit your line or trim it to the visible part.")
      : (ja ? "「…」の先が読めません。「短くする」で要点だけにしてみましょう。" : "The ellipsis hides the ending. Choose Shorten to keep the main point.")
    : state === "shown"
    ? (ja ? "1行に収まりました。通知の送信はしていません。" : "The whole line is visible. No notification was sent.")
    : (ja ? "最後まで読めます。「通知を試す」で確認しましょう。" : "It fits. Choose Preview notice to check the full line.");

  return <section ref={sheet} className={s.lesson + " " + masked} data-private="" data-halo-lesson={device}
    data-halo-state={state} aria-labelledby={id + "-title"}>
    <div className={s.head}>
      <span>{ja ? "ブラウザーでのシミュレーション" : "Browser simulation"}</span>
      <h2 id={id + "-title"}>{ja ? "通知を1行に収めよう" : "Make one line count"}</h2>
    </div>
    <HaloFigure locale={locale} display={line.display} shown={state === "shown"} kind={custom ? "edit" : sample.id} />
    <div className={s.editor}>
      <div className={s.examples} role="group" aria-label={ja ? "通知の例" : "Sample notices"}>
        {reminders.map(item => <button type="button" key={item.id} data-halo-example={item.id}
          aria-pressed={sample === item && !custom} onClick={() => choose(item)}>{item.label[locale]}</button>)}
      </div>
      <div className={s.label}>
        <label htmlFor={id + "-input"}>{ja ? "通知の文" : "Notice text"}</label>
        <button type="button" data-halo-clear="" disabled={!text} onClick={() => {
          edit("");
          field.current?.focus({ preventScroll: true });
        }}>{ja ? "消去" : "Clear"}</button>
      </div>
      <input type="text" ref={field} id={id + "-input"} className={masked} data-private="" data-halo-input=""
        data-1p-ignore="" data-lpignore="true" translate="no" autoComplete="off" autoCorrect="off"
        autoCapitalize="off" spellCheck={false} maxLength={160} aria-describedby={id + "-privacy " + id + "-help"}
        placeholder={ja ? "例　荷物が到着" : "Try “Parcel ready”"} value={text} onChange={e => edit(e.currentTarget.value)} />
      <p className={s.feedback} role="status" aria-live="polite" id={id + "-help"}>{feedback}</p>
      <div className={s.actions}>
        {state === "overflow" && <button type="button" data-halo-shorten="" onClick={shorten} disabled={!line.prefix}>
          {custom ? (ja ? "表示部分を残す" : "Trim to fit") : (ja ? "短くする" : "Shorten")}
        </button>}
        {beforeTrim !== null && <button type="button" data-halo-undo="" onClick={() => edit(beforeTrim)}>
          {ja ? "元に戻す" : "Undo trim"}
        </button>}
        <button type="button" data-halo-preview="" disabled={state !== "fits"} onClick={preview}>
          {state === "shown" ? (ja ? "確認済み ✓" : "Previewed ✓") : (ja ? "通知を試す" : "Preview notice")}
        </button>
        <button type="button" data-halo-reset="" onClick={() => choose(sample)}>{ja ? "やり直す" : "Reset"}</button>
      </div>
      <p className={s.privacy} id={id + "-privacy"}>{ja ? "入力はこのページ内だけで使い、保存・送信しません。実機には接続しません。" :
        "Your text stays on this page. Nothing is saved or sent to glasses."}</p>
    </div>
    <div className={s.evidence}>
      <h3>{ja ? "丸い表示部のしくみ" : "Inside the round display"}</h3>
      <p>{ja ? "Halo の小型有機ELディスプレイには、256 × 256 画素の円形の描画領域があります。中央を通る行が最も長く取れます。" :
        "Halo’s OLED microdisplay has a circular drawing area of 256 × 256 pixels. A line through its center has the most room."}</p>
      <a className={s.link} href={prefix + "/models/" + device + "#drawing=microdisplay"}
        onClick={() => lessonEvent("halo", device, locale, "inspect", 3)}>
        {ja ? "分解図で表示部を確認" : "Find the display in the drawing"} ↗</a>
      <div className={s.sources}>
        <a href="https://docs.brilliant.xyz/halo/hardware/">{ja ? "Brilliant Labs 公式仕様" : "Brilliant Labs hardware"} ↗</a>
        <a href="https://docs.brilliant.xyz/halo/halo-sdk-lua/">{ja ? "表示 API" : "Display API"} ↗</a>
      </div>
    </div>
  </section>;
}
