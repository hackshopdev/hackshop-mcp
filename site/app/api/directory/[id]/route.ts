import { directoryEntryMarkdown } from "../../../../lib/core/directory-markdown";
import { directoryDetail, findDirectoryEntry } from "../../../../lib/core/directory-query";
import { directoryError, directoryHeaders, directoryParams, markdownResponse } from "../http";

export { directoryOptions as OPTIONS } from "../http";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (directoryParams(request).size) return directoryError("Use /api/directory for filtered results.");
  const { id } = await params;
  const entry = findDirectoryEntry(id.replace(/\.(md|json)$/, ""));
  if (!entry) return directoryError("Unknown device ID. Search /api/directory for an exact ID.", 404);
  const detail = directoryDetail(entry);
  const markdown = id.endsWith(".md");
  const alternative = markdown ? detail.urls.json : detail.urls.markdown;
  const link = '<' + detail.urls.profile + '>; rel="canonical", <' + alternative + '>; rel="alternate"';
  if (markdown) return markdownResponse(directoryEntryMarkdown(entry), link);
  return Response.json(detail, { headers: { ...directoryHeaders, Link: link } });
}
