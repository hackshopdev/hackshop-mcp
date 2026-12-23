import type { Kit } from "./types";

export const WORKBENCH_UPDATED = "2026-12-22";

type Slugged = Pick<Kit, "slug">;
export const kitPath = (kit: Slugged) => `/workbench/${kit.slug}`;
export const modelUrl = (kit: Slugged) => `/workbench/${kit.slug}/kit.glb`;
export const posterUrl = (kit: Slugged) => `/workbench/${kit.slug}/poster.webp`;
