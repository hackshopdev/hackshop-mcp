"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";
import { AGENDA_LIMIT, AGENDA_PREVIEW, agendaRows, dayHeading, fitsAgenda } from "@/lib/use-cases/agenda";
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
  const [day, setDay] = useState("");
  const [hide, setHide] = useState(false);
  const [tooLong, setTooLong] = useState(false);
  const [warning, setWarning] = useState(false);
  const own = text !== days[locale];
  const rows = agendaRows(text, hide, locale);

  function print() {
    if (!rows.length) return;
    setWarning(false);
    track("agenda_print_requested", { locale, paper: mode });
    try { window.print(); }
    catch { setWarning(true); }
  }

  return (
    <section className={s.demo} id="sample" aria-labelledby="sample-heading">
      <div className={s.picker}>
        <h2 id="sample-heading">{ja ? "予定表の紙幅を比べる" : "Try a one-day agenda"}</h2>
        <p>{AGENDA_PREVIEW[locale]}</p>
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
      </div>
      <div id="agenda-preview" className={s.stage} tabIndex={-1} data-paper={mode}>
        <div className={s.sheet + " ph-no-capture"} data-agenda-sheet={mode} data-private>
          <div className={s.topline}>{own ? (ja ? "予定メモ" : "AGENDA") : (ja ? "見本" : "SAMPLE")}</div>
          <h3>{dayHeading(day, locale)}</h3>
          {rows.length ? <ol>{rows.map(({ time, label }, i) =>
            <li key={i}>{time && <strong>{time}</strong>}<span>{label}</span></li>
          )}</ol> : <p>{ja ? "予定を入力してください。" : "Add a line to print."}</p>}
          <div className={s.notes}>{ja ? "メモ" : "Notes"}</div>
        </div>
      </div>
      <div className={s.tools}>
        <details className={s.edit}>
          <summary>{ja ? "日付や予定を編集する" : "Edit the date and events"}</summary>
          <label htmlFor="agenda-day">{ja ? "日付（任意）" : "Date (optional)"}</label>
          <input id="agenda-day" type="date" className="ph-no-capture" data-private autoComplete="off"
            value={day} onChange={e => setDay(e.currentTarget.value)} aria-describedby="agenda-privacy" />
          <label htmlFor="sample-lines">{ja ? "1行に一つずつ入力" : "One event per line"}</label>
          <textarea id="sample-lines" className="ph-no-capture" data-private autoComplete="off" autoCorrect="off"
            spellCheck={false} maxLength={AGENDA_LIMIT} rows={6} value={text}
            onChange={e => { setTooLong(false); setText(e.currentTarget.value); }}
            onPaste={e => {
              const field = e.currentTarget;
              if (!fitsAgenda(field.value.length, field.selectionEnd - field.selectionStart, e.clipboardData.getData("text/plain"))) {
                e.preventDefault();
                setTooLong(true);
              }
            }}
            aria-describedby="agenda-size agenda-privacy" />
          <p id="agenda-size" className="ph-no-capture" data-private>{ja ? "例　９：０５　学校へ出発" : "Example  09:05  Walk to school"} · {text.length}/{AGENDA_LIMIT}</p>
          {tooLong && <p role="alert">{ja
            ? "文字数の上限を超えたため、貼り付けていません。全体で1,200文字以内にしてください。"
            : "Nothing pasted. Shorten the list to fit 1,200 characters in total."}</p>}
          <p id="agenda-privacy">{ja ? "入力はこのページでのみ使います。Hackshopには送信も保存もしません。印刷やPDFの保存先にはご注意ください。"
            : "Your edits stay on this page. Hackshop never sends or saves them. Check the printer or PDF destination before sharing."}</p>
          {(own || day || tooLong) && <button type="button" className={s.reset} onClick={() => {
            setText(days[locale]); setDay(""); setTooLong(false);
          }}>{ja ? "見本に戻す" : "Restore sample"}</button>}
        </details>
        <label className={s.hide}>
          <input type="checkbox" data-agenda-hide checked={hide} onChange={e => setHide(e.currentTarget.checked)} />
          {ja ? "予定名を「予定あり」にして印刷する" : "Replace event names with “Busy” on the printout"}
        </label>
        {(own || day || hide) && <a href="#agenda-preview" className={s.review}>
          {ja ? "変更をプレビュー" : "Review changes"} <span aria-hidden="true">↑</span>
        </a>}
        <button type="button" className={s.print} onClick={print} disabled={!rows.length} data-print-agenda>
          {ja ? "印刷・PDF保存の画面を開く" : "Print or save as PDF"} <span aria-hidden="true">↗</span>
        </button>
        {warning && <p role="alert">{ja ? "ブラウザの印刷メニューからお試しください。" : "Try the Print command in your browser menu."}</p>}
        <p className={s.note}>{ja ? "紙幅は目安です。印刷する場合は、印刷画面でも用紙を選び、余白とページ数を確認してください。"
          : "Widths are approximate. If you print, match your paper in the print dialog and check the margins and page count."}</p>
      </div>
    </section>
  );
}
