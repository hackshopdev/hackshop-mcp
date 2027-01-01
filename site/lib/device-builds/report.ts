export type BuildReport = {
  revision: string;
  tested_on: string;
  firmware: string;
  worked: string;
  issue: string;
  fix: string;
};

export const REPORT_LIMITS = { revision: 80, firmware: 80, worked: 240, issue: 200, fix: 200 };
export const NOTE_LIMIT = 1200;
export const REPORT_PREFIX = "[Hackshop build report v1]\n";

/** Both existing feedback tables allow a 1200-character note. This versioned
 * document only holds the author's words. Evidence is recorded separately
 * on the reviewed photo, never in a note a visitor can write. */
export function encodeNote(body: string, report?: BuildReport | null): string {
  return report ? REPORT_PREFIX + JSON.stringify({ body, report }) : body;
}
