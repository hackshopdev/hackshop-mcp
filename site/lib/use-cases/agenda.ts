import type { Locale } from "@/lib/ui/nav";

export const AGENDA_LIMIT = 1200;

export const AGENDA_PREVIEW = {
  en: "Switch between A4 / Letter, 58 mm and 80 mm. Compare line breaks in the same sample day without printing or connecting a calendar.",
  ja: "A4・レター、58 mm、80 mmを切り替えると、同じ予定表で改行位置を見比べられます。印刷せずに、架空の予定だけで試せます。",
};

// Use the same units and line breaks as textarea.maxLength. Never cut a pasted
// schedule at the limit without telling someone their last appointment is gone.
export function fitsAgenda(length: number, selected: number, paste: string) {
  return length - selected + paste.replace(/\r\n?/g, "\n").length <= AGENDA_LIMIT;
}

export function agendaRows(text: string, hide: boolean, locale: Locale) {
  const busy = locale === "ja" ? "予定あり" : "Busy";
  return text.split(/\r\n?|\n/).map(row => row.trim()).filter(Boolean).map(row => {
    const [head] = row.split(/\s/, 1);
    // Normalize just a leading clock token. Keep the original spelling of every
    // name, code and free-form line. A masked line never falls back to user text.
    const clock = /^[0-9０-９:：]+$/u.test(head) ? head.normalize("NFKC") : "";
    const time = /^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(clock) ? clock : "";
    const label = hide ? busy : time ? row.slice(head.length).trimStart() : row;
    return { time, label };
  });
}

export function dayHeading(value: string, locale: Locale) {
  // This is a calendar date, not an instant in the printer's time zone.
  const fallback = locale === "ja" ? "今日の予定" : "Today’s plan";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
  const day = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== value) return fallback;
  return new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-US", {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC",
  }).format(day);
}
