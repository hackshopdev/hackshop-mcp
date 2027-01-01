import { z } from "zod";
import { moderateIdea } from "../ideas/moderation";
import type { BuildReport } from "../device-builds/report";
import { noteFields, noteFits } from "../device-builds/report-validation";

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  ...noteFields,
}).strict().refine(noteFits);

export const suggestionSchema = z.object({
  model: z.string().trim().min(2).max(140),
  reason: z.string().trim().min(5).max(1200),
  source: z.string().trim().max(600).refine(raw => {
    if (!raw) return true;
    try {
      const url = new URL(raw);
      return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
    } catch { return false; }
  }),
}).strict().refine(value => moderateIdea({ title: value.model, body: value.reason }).ok);

export type Review = { rating: number; body: string; updated_at: string; report?: BuildReport };
export type ReviewPage = { count: number; average: number | null; items: Review[] };
