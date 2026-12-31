"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";
import type { Locale } from "@/lib/ui/nav";
import s from "./agenda.module.css";

const options = ["sheet", "58", "80"] as const;
type Format = typeof options[number];
const days = {
  en: "07:45  Walk to school\n09:00  Design review\n12:30  Lunch with Jo\n16:00  School pickup\n18:30  Make noodles",
  ja: "07:45  学校へ出発\n09:00  デザインの打ち合わせ\n12:30  友人とランチ\n16:00  お迎え\n18:30  夕食はうどん",
};

export function Agenda({ locale }: { locale: Locale }) {
  const ja = locale === "ja";
  const [mode, setMode] = useState<Format>("sheet");
  const [text, setText] = useState(days[locale]);
  const [warning, setWarning] = useState(false);
  const own = text !== days[locale];
  const rows = text.split(/\r?\n/).map(row => row.trim()).filter(Boolean);

  function print() {
    if (!rows.length) return;
    setWarning(false);
    track("agenda_print_requested", { locale, paper: mode });
    try { window.print(); }
    catch { setWarning(true); }
  }

  return (
    <section className={s.demo} id="sample" aria-labelledby="sample-heading">
      <div className={s.tools}>
        <h2 id="sample-heading">{ja ? "予定表を試し刷りする" : "Try a one-day agenda"}</h2>
        <p>{ja ? "紙幅を選ぶと見本が変わります。印刷画面でも同じ用紙を選び、左右が切れないか確認してください。"
          : "Choose a layout, then match the paper in your print dialog. Check both edges before printing."}</p>
        <fieldset className={s.formats} data-agenda-preview="yes">
          <legend>{ja ? "用紙の幅" : "Paper layout"}</legend>
          {options.map(value => (
            <label key={value} className={mode === value ? s.chosen : undefined}>
              <input type="radio" name="agenda-format" value={value} checked={mode === value} onChange={() => {
                setMode(value);
                track("agenda_layout_selected", { locale, paper: value });
              }} />
              {value === "sheet" ? (ja ? "A4・レター" : "A4 / Letter") : value + " mm"}
            </label>
          ))}
        </fieldset>
        <details className={s.edit}>
          <summary>{ja ? "予定を自分で書き換える" : "Edit the sample day"}</summary>
          <label htmlFor="sample-lines">{ja ? "1行に一つずつ入力" : "One event per line"}</label>
          <textarea id="sample-lines" className="ph-no-capture" data-private autoComplete="off" autoCorrect="off"
            spellCheck={false} maxLength={1200} rows={6} value={text} onChange={e => setText(e.currentTarget.value)}
            aria-describedby="agenda-privacy" />
          <p id="agenda-privacy">{ja ? "入力はこのページでのみ使います。Hackshopには送信も保存もしません。印刷やPDFの保存先にはご注意ください。"
            : "Your edits stay on this page. Hackshop never sends or saves them. Check the printer or PDF destination before sharing."}</p>
          {own && <button type="button" className={s.reset} onClick={() => setText(days[locale])}>{ja ? "見本に戻す" : "Restore sample"}</button>}
        </details>
        <button type="button" className={s.print} onClick={print} disabled={!rows.length} data-print-agenda>
          {ja ? "印刷・PDF保存の画面を開く" : "Print or save as PDF"} <span aria-hidden="true">↗</span>
        </button>
        {warning && <p role="alert">{ja ? "ブラウザの印刷メニューからお試しください。" : "Try the Print command in your browser menu."}</p>}
        <p className={s.note}>{ja ? "カレンダー連携は不要です。レシート幅はレイアウトの目安です。" : "No calendar connection needed. Receipt widths are layout previews."}</p>
      </div>
      <div className={s.stage} data-paper={mode}>
        <div className={s.sheet + " ph-no-capture"} data-agenda-sheet={mode} data-private>
          <div className={s.topline}>{own ? (ja ? "予定メモ" : "AGENDA") : (ja ? "見本" : "SAMPLE")}</div>
          <h3>{ja ? "今日の予定" : "Today’s plan"}</h3>
          {rows.length ? <ol>{rows.map((row, i) => {
            const parts = /^([0-2]?\d[:：][0-5]\d)\s+(.+)$/.exec(row);
            return <li key={i}>{parts && <strong>{parts[1]}</strong>}<span>{parts ? parts[2] : row}</span></li>;
          })}</ol> : <p>{ja ? "予定を入力してください。" : "Add a line to print."}</p>}
          <div className={s.notes}>{ja ? "メモ" : "Notes"}</div>
        </div>
      </div>
    </section>
  );
}
