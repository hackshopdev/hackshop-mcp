import { z } from "zod";
import { moderateIdea } from "../ideas/moderation";
import { encodeNote, NOTE_LIMIT, REPORT_LIMITS, REPORT_PREFIX, type BuildReport } from "./report";

export function publicText(max: number) {
  // Multipart encoders convert textarea newlines to CRLF. Restore the value
  // counted by the UI before enforcing field and encoded report limits.
  return z.string().transform(value => value.replace(/\r\n?/g, "\n"))
    .pipe(z.string().trim().max(max)).refine(value =>
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value) &&
    !/\S+@\S+\.\S+|\b(?:api[_-]?key|password|passphrase|secret|token)\s*[:=]\s*\S/i.test(value) &&
    moderateIdea({ title: "", body: value }).ok);
}
const tested = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const time = Date.parse(value + "T00:00:00Z");
  // A local day can begin up to fourteen hours before the UTC day.
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value &&
    value >= "1900-01-01" && time <= Date.now() + 14 * 3_600_000;
});

export const reportSchema = z.object({
  revision: publicText(REPORT_LIMITS.revision).refine(value => !!value && !/[\r\n]/.test(value)),
  tested_on: tested,
  firmware: publicText(REPORT_LIMITS.firmware).refine(value => !/[\r\n]/.test(value)).default(""),
  worked: publicText(REPORT_LIMITS.worked).refine(value => value.length >= 2),
  issue: publicText(REPORT_LIMITS.issue).default(""),
  fix: publicText(REPORT_LIMITS.fix).default(""),
}).strict().refine(value => !value.fix || !!value.issue);

export const noteFields = {
  body: publicText(NOTE_LIMIT).refine(body => !body.startsWith(REPORT_PREFIX)),
  report: reportSchema.optional(),
};
export function noteFits({ body, report }: { body: string; report?: BuildReport }) {
  return encodeNote(body, report).length <= NOTE_LIMIT;
}

const savedNote = z.object({ ...noteFields, report: reportSchema }).strict();
type ReaderNote = { body: string; report?: BuildReport };

export function decodeNote(body: string): ReaderNote {
  if (!body.startsWith(REPORT_PREFIX)) return { body };
  try {
    const parsed = savedNote.safeParse(JSON.parse(body.slice(REPORT_PREFIX.length)));
    if (parsed.success) return parsed.data;
  } catch { /* Ordinary, unversioned notes return above. */ }
  // Don't render malformed envelopes or unrecognized internal fields.
  return { body: "" };
}
