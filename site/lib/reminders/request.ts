import { benchProjects } from "../bench-projects";
import { buildPlanForProject } from "../build-plan-data";
import { useBuildForProject } from "../uses/build";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

export function emailLooksValid(email: string): boolean {
  return email.length <= 254 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(email);
}

/** Keep `source` only when it names a guide; it can otherwise hold anything a page put there. */
export function guideSource(deviceId: string, source: unknown): string | null {
  const bench = benchProjects.find(item => item.slug === source && item.device === deviceId);
  return bench?.slug ?? useBuildForProject(deviceId, source)?.source ?? null;
}

/** Only step ids that exist in this build's plan. */
export function knownSteps(deviceId: string, source: string | null, done: unknown): string[] | null {
  const plan = buildPlanForProject(deviceId, source);
  if (!plan) return null;
  const ticked = new Set(Array.isArray(done) ? done : []);
  return plan.steps.map((step) => step.id).filter((id) => ticked.has(id));
}

/** Step ids from a page we can't check against a plan: short slugs, at most 40. */
export function stepSlugs(done: unknown): string[] {
  if (!Array.isArray(done)) return [];
  return [...new Set(done.filter((id): id is string => typeof id === "string" && /^[a-z0-9-]{1,60}$/.test(id)))].slice(0, 40);
}

export async function jsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
