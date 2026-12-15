import { ingestLibraryScan, libraryQueueErrorResponse, requireLibraryIngest } from "../../../../lib/library-queue/store";
import { ScanPayload } from "../../../../lib/library-queue/schema";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 1_000_000;

/** Scan delivery from the weekly local scanner. Ingest-only token: it cannot read or decide. */
export async function POST(request: Request) {
  const denied = requireLibraryIngest(request); if (denied) return denied;
  try {
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) throw new Error("body_too_large");
    const body = await request.text();
    if (Buffer.byteLength(body) > MAX_BYTES) throw new Error("body_too_large");
    let json: unknown; try { json = JSON.parse(body); } catch { throw new Error("invalid_json"); }
    const scan = ScanPayload.safeParse(json);
    if (!scan.success) return Response.json({ error: "invalid_input", issues: scan.error.issues.slice(0, 5).map((issue) => issue.path.join(".") + ": " + issue.message) },
      { status: 400, headers: { "Cache-Control": "no-store" } });
    const result = await ingestLibraryScan(scan.data);
    return Response.json(result, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return libraryQueueErrorResponse(error); }
}
