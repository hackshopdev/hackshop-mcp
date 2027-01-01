import { z } from "zod";
import type { BuildReport } from "./report";
import { noteFields, noteFits, publicText } from "./report-validation";
import { buildLink } from "./link";

export const MAX_PHOTOS = 3;
export const OWN_PAGE_SIZE = 20;
export const PUBLISHED_PAGE_SIZE = 60;
export function buildPage(value: unknown) {
  return typeof value === "string" && /^[1-9]\d{0,6}$/.test(value) ? Number(value) : 1;
}
/** Vercel refuses request bodies over 4.5 MB. The browser shrinks photos well below this. */
export const MAX_UPLOAD_BYTES = 4_200_000;

export const buildSchema = z.object({
  title: publicText(100).refine(value => value.length >= 3 && !value.includes("\n")),
  ...noteFields,
  maker_name: publicText(60).refine(value => !value.includes("\n")),
  link: z.string().trim().max(600).transform((raw, ctx) => {
    if (!raw) return "";
    const link = buildLink(raw);
    if (link) return link.href;
    ctx.addIssue({ code: "custom", message: "Use a public maker page or YouTube or Vimeo clip." });
    return z.NEVER;
  }),
  locale: z.enum(["en", "ja"]),
  consent: z.literal("yes"),
}).strict().refine(noteFits);

export type BuildPhoto = { w: number; h: number };
export type PublicBuild = {
  id: string; title: string; body: string; maker_name: string; link_url: string | null;
  locale: "en" | "ja"; photos: BuildPhoto[]; reviewed_at: string;
  report?: BuildReport;
  /** A reviewer matched the printed revision in this zero-based photo. */
  checked_photo?: number;
};
export type MyBuild = { id: string; title: string; status: "pending" | "published" | "declined" };

export const isBuildId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
export const photoUrl = (id: string, index: number) => `/api/device-builds/${id}/photos/${index}`;
