import { z } from "zod";
import { moderateIdea } from "../ideas/moderation";

export const MAX_PHOTOS = 3;
/** Vercel refuses request bodies over 4.5 MB. The browser shrinks photos well below this. */
export const MAX_UPLOAD_BYTES = 4_200_000;

export const buildSchema = z.object({
  title: z.string().trim().min(3).max(100),
  body: z.string().trim().max(1200),
  maker_name: z.string().trim().max(60),
  link: z.string().trim().max(600).refine(raw => {
    if (!raw) return true;
    try {
      const url = new URL(raw);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch { return false; }
  }),
  locale: z.enum(["en", "ja"]),
  consent: z.literal("yes"),
}).strict().refine(value => moderateIdea({ title: value.title, body: value.body, display_name: value.maker_name }).ok);

export type BuildPhoto = { w: number; h: number };
export type PublicBuild = {
  id: string; title: string; body: string; maker_name: string; link_url: string | null;
  locale: "en" | "ja"; photos: BuildPhoto[]; reviewed_at: string;
};
export type MyBuild = { id: string; title: string; status: "pending" | "published" | "declined" };

export const isBuildId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
export const photoUrl = (id: string, index: number) => `/api/device-builds/${id}/photos/${index}`;
