import { directoryInputSchema, directoryQuery, searchDirectory, DIRECTORY_ORIGIN } from "../../../lib/core/directory-query";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type",
  "Access-Control-Expose-Headers": "Link",
  "X-Content-Type-Options": "nosniff",
};

export const directoryHeaders = {
  ...cors,
  "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=3600",
};

export function directoryOptions() {
  return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Max-Age": "86400" } });
}

export function directoryError(message: string, status = 400) {
  return Response.json({
    error: status === 404 ? "unknown_device" : "invalid_query",
    message, guide: DIRECTORY_ORIGIN + "/directory.md",
  }, { status, headers: { ...cors, "Cache-Control": "no-store" } });
}

export function markdownResponse(text: string, link: string) {
  return new Response(text, {
    headers: { ...directoryHeaders, "Content-Type": "text/markdown; charset=utf-8", Link: link },
  });
}

export function directoryParams(request: Request) {
  const { searchParams } = new URL(request.url);
  // The proxy has already marked QA for analytics. No action or access changes.
  if (searchParams.getAll("qa").length === 1 && ["1", "true"].includes(searchParams.get("qa") ?? "")) {
    searchParams.delete("qa");
  }
  if (searchParams.getAll("pb_traffic_type").length === 1 && searchParams.get("pb_traffic_type") === "qa") {
    searchParams.delete("pb_traffic_type");
    if (searchParams.getAll("pb_qa_run").length === 1 && /^[a-z0-9_-]{1,80}$/i.test(searchParams.get("pb_qa_run") ?? "")) {
      searchParams.delete("pb_qa_run");
    }
  }
  return searchParams;
}

// Avoid Number("") === 0 and Boolean("false") === true. Never echo arbitrary
// field names, caller values or the request host in error messages.
export function directoryResponse(request: Request) {
  const url = new URL(request.url);
  const searchParams = directoryParams(request);
  if (url.search.length > 2049) return directoryError("Use at most 2048 characters after the question mark.");
  const properties = directoryInputSchema.properties;
  const values: Record<string, unknown> = Object.create(null);
  for (const [name, raw] of searchParams) {
    if (!Object.hasOwn(properties, name)) return directoryError("Unknown filter. See the directory guide for accepted parameters.");
    if (Object.hasOwn(values, name)) return directoryError("Use each filter once. Combine features with commas.");
    const { type } = properties[name as keyof typeof properties];
    if (type === "boolean") {
      if (raw !== "true" && raw !== "false") return directoryError(name + " must be true or false.");
      values[name] = raw === "true";
    } else if (type === "integer" || type === "number") {
      const pattern = type === "integer" ? /^\d+$/ : /^(?:\d+\.?\d*|\.\d+)$/;
      if (!pattern.test(raw)) return directoryError(name + " must be a nonnegative " + (type === "integer" ? "integer." : "number."));
      values[name] = Number(raw);
    } else {
      values[name] = raw;
    }
  }
  const parsed = directoryQuery.safeParse(values);
  if (!parsed.success) {
    const problem = parsed.error.issues[0];
    const field = problem?.path[0] ?? "Query";
    // Keep reflected values out of error responses, including Zod's received enum.
    if (field === "currency") return directoryError("Currency must be USD.");
    if (field === "sort") return directoryError("sort must be name, price_asc or price_desc.");
    return directoryError(field + " — " + (problem?.message ?? "Invalid filter."));
  }

  const page = searchDirectory(parsed.data);
  let nextUrl: string | null = null;
  if (page.next_offset !== null) {
    // Preserve the QA exclusion across pages without copying a run identifier.
    if (url.searchParams.has("qa") || url.searchParams.get("pb_traffic_type") === "qa") {
      searchParams.set("qa", "1");
    }
    searchParams.set("offset", String(page.next_offset));
    nextUrl = DIRECTORY_ORIGIN + "/api/directory?" + searchParams.toString();
  }
  const link = ['<' + DIRECTORY_ORIGIN + '/directory.md>; rel="describedby"'];
  if (nextUrl) link.push('<' + nextUrl + '>; rel="next"');
  return Response.json({ ...page, next_url: nextUrl }, {
    headers: { ...directoryHeaders, Link: link.join(", ") },
  });
}
