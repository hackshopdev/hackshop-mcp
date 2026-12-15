import { discoveryJson, readDiscoveryBody, requireDiscoveryReviewer, requireSameOrigin } from "../../../../../lib/discoveries/auth";
import { libraryQueueErrorResponse, reviewLibraryItem } from "../../../../../lib/library-queue/store";
import { ReviewAction } from "../../../../../lib/library-queue/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Reviewer action on one lead. Same Clerk allowlist and same-origin rule as the discovery inbox. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const reviewer = await requireDiscoveryReviewer(); if (reviewer instanceof Response) return reviewer;
  const origin = requireSameOrigin(request); if (origin) return origin;
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return discoveryJson({ error: "not_found" }, 404);
  try {
    const input = ReviewAction.safeParse(await readDiscoveryBody(request));
    if (!input.success) return discoveryJson({ error: "invalid_input" }, 400);
    return discoveryJson({ item: await reviewLibraryItem(id, reviewer.userId, input.data) });
  } catch (error) { return libraryQueueErrorResponse(error); }
}
