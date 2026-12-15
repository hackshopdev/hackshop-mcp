import { requireDiscoveryReviewer } from "../../../../../lib/discoveries/auth";
import { exportApproved, libraryQueueErrorResponse } from "../../../../../lib/library-queue/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Approved leads with their stored drafts and issue bodies, for fulfillment outside the website. */
export async function GET() {
  const reviewer = await requireDiscoveryReviewer(); if (reviewer instanceof Response) return reviewer;
  try {
    const { items } = await exportApproved();
    const manifest = {
      schema_version: 1, exported_at: new Date().toISOString(), note: "Approved selections only. Not verified, merged or published.",
      items: items.map((item) => ({ id: item.id, version: item.version, dedupe_key: item.dedupe_key, title: item.title,
        decided_at: item.decided_at, note: item.note, publish_artifact: item.publish_artifact })),
    };
    return new Response(JSON.stringify(manifest, null, 2), { headers: {
      "Content-Type": "application/json", "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="library-queue-approved-${manifest.exported_at.slice(0, 10)}.json"`,
      "X-Robots-Tag": "noindex",
    } });
  } catch (error) { return libraryQueueErrorResponse(error); }
}
