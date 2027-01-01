import { compareHardware, compareHardwareQuery } from "../../../../lib/core/directory-compare";
import { buildPlanForDevice } from "../../../../lib/build-plan-data";
import { directoryError, directoryHeaders, directoryParams } from "../http";

export { directoryOptions as OPTIONS } from "../http";

/** A public, cacheable comparison. Personal ownership belongs on the client. */
export function GET(request: Request) {
  if (new URL(request.url).search.length > 2049) return directoryError("Use at most 2048 characters after the question mark.");
  const params = directoryParams(request);
  const ids = params.get("ids");
  if (params.size !== 1 || !ids) return directoryError("Supply only ids, once. Keep personal inventory out of URLs.");
  const parsed = compareHardwareQuery.safeParse({ ids: ids.split(",") });
  if (!parsed.success) return directoryError("Use one to three distinct device IDs separated by commas.");
  const result = compareHardware(parsed.data, buildPlanForDevice);
  if ("isError" in result && result.isError) return directoryError(result.text, result.error_kind === "unknown_device" ? 404 : 400);
  return Response.json(result, {
    headers: { ...directoryHeaders, Link: "<" + result.page_url + '>; rel="alternate"' },
  });
}
