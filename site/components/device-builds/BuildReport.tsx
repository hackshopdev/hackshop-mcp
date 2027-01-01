"use client";

import { useRef } from "react";
import { encodeNote, NOTE_LIMIT, REPORT_LIMITS, type BuildReport } from "@/lib/device-builds/report";
import s from "./report.module.css";

type Locale = "en" | "ja";
const fields = {
  en: {
    revision: "Model and revision", tested_on: "Date tested", firmware: "Firmware or software version",
    worked: "What worked", issue: "What went wrong", fix: "What fixed it", optional: "(optional)",
  },
  ja: {
    revision: "型番とリビジョン", tested_on: "確認日", firmware: "ファームウェア・ソフトウェアのバージョン",
    worked: "うまくいったこと", issue: "困ったこと", fix: "解決方法", optional: "（任意）",
  },
};

export function ReportDetails({ report, checkedPhoto, locale }: {
  report: BuildReport; checkedPhoto?: number; locale: Locale;
}) {
  const ja = locale === "ja";
  const t = fields[locale];
  const checked = checkedPhoto !== undefined;
  return <div className={s.report} data-report-evidence={checked ? "photo_checked" : "reader"}>
    <p className={s.evidence}>{checked
      ? ja ? `写真${checkedPhoto + 1}の型番・リビジョンを確認済み` : `Model and revision verified in photo ${checkedPhoto + 1}`
      : ja ? "投稿者の製作記録" : "Builder’s report"}</p>
    {checked && <p className={s.scope}>{ja ? "動作については投稿者の報告です。編集部では実機を試していません。" :
      "The builder reported the results. Hackshop checked the markings in the photo only."}</p>}
    <dl>
      <dt>{t.revision}</dt><dd>{report.revision}</dd>
      <dt>{t.tested_on}</dt><dd><time dateTime={report.tested_on}>{report.tested_on}</time></dd>
      {report.firmware && <><dt>{t.firmware}</dt><dd>{report.firmware}</dd></>}
      <dt>{t.worked}</dt><dd>{report.worked}</dd>
      {report.issue && <><dt>{t.issue}</dt><dd>{report.issue}</dd>
        <dt>{t.fix}</dt><dd>{report.fix || (ja ? "解決策の記載なし" : "No fix reported")}</dd></>}
    </dl>
  </div>;
}

export function noteTooLong(notes: string, report: BuildReport | null) {
  return encodeNote(notes.trim(), report).length > NOTE_LIMIT;
}

export function BuildReportFields({ mode, locale, report, onChange, notes }: {
  mode: "text" | "photo"; locale: Locale; report: BuildReport | null;
  onChange: (value: BuildReport | null) => void; notes: string;
}) {
  const ja = locale === "ja";
  const t = fields[locale];
  // Keep a collapsed draft only inside this account-keyed component.
  const draft = useRef<BuildReport>({ revision: "", firmware: "", tested_on: "", worked: "", issue: "", fix: "" });
  const update = (key: keyof BuildReport, value: string) => {
    if (report) onChange({ ...report, [key]: value });
  };
  const exceeded = encodeNote(notes.trim(), report).length - NOTE_LIMIT;
  return <div className={s.fields} data-private="" data-report-form={mode}>
    <label className={s.toggle}><input type="checkbox" checked={!!report} aria-controls={`build-report-${mode}`}
      onChange={event => {
        if (report) draft.current = report;
        onChange(event.target.checked ? draft.current : null);
      }} />
      {ja ? "実機の製作記録を添える" : "Include a build report"}
    </label>
    <p className={s.hint}>{mode === "text"
      ? ja ? "型番、動作確認の結果、解決方法を評価と一緒に公開できます。写真は不要です。" :
        "Share the exact model, test result and fix with your public rating. No photo needed."
      : ja ? "実物と型番・リビジョンの印字が読める写真があると、編集部で照合できます。" :
        "For a model check, include a photo of the real build with the model and revision legible."}</p>
    <div id={`build-report-${mode}`} hidden={!report}>
      {report && <div className={s.details}>
        <p>{ja ? "実機で確かめたことだけをお書きください。シリアル番号、個人情報、認証情報は含めないでください。" :
          "Describe what you tested on real hardware. Leave out serial numbers, contact details and access keys."}</p>
        <label>{t.revision}<input type="text" data-field="revision" required autoComplete="off"
          maxLength={REPORT_LIMITS.revision} value={report.revision} onChange={e => update("revision", e.target.value)} /></label>
        <label>{t.tested_on}<input type="date" data-field="tested_on" required min="1900-01-01"
          max={new Date(Date.now() + 14 * 3_600_000).toISOString().slice(0, 10)}
          value={report.tested_on} onChange={e => update("tested_on", e.target.value)} /></label>
        <label>{t.firmware} {t.optional}<input type="text" data-field="firmware" autoComplete="off"
          maxLength={REPORT_LIMITS.firmware} value={report.firmware} onChange={e => update("firmware", e.target.value)} /></label>
        {(["worked", "issue", "fix"] as const).map(key => {
          const required = key === "worked" || (key === "issue" && !!report.fix.trim());
          return <label key={key}>{t[key]}{!required && " " + t.optional}
            <textarea data-field={key} rows={2} maxLength={REPORT_LIMITS[key]} required={required}
              minLength={key === "worked" ? 2 : undefined} value={report[key]} onChange={e => update(key, e.target.value)} />
          </label>;
        })}
      </div>}
    </div>
    {exceeded > 0 && <p role="alert" className={s.limit}>{ja ? `入力内容をあと${exceeded}文字以上短くしてください。` :
      `Shorten your report or notes by at least ${exceeded} characters.`}</p>}
  </div>;
}
