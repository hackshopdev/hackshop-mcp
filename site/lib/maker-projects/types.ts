export type MakerLocale = "en" | "ja";

export interface MakerProjectCopy {
  title: string;
  summary: string;
  parts: string[];
  steps: { title: string; text: string }[];
  checks: string[];
  evidence: string;
  downloadLabel?: string;
}

export interface MakerProjectGuide {
  deviceId: string;
  slug: string;
  credit: string;
  sourceLinks: { label: string; labelJa?: string; url: string }[];
  en: MakerProjectCopy;
  ja: MakerProjectCopy;
  download?: string;
}
