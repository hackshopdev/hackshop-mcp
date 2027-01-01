import { directoryEntries } from "../../lib/core/directory";
import { directoryDetail, DIRECTORY_NOTE, DIRECTORY_ORIGIN } from "../../lib/core/directory-query";
import { directoryHeaders } from "../api/directory/http";

export { directoryOptions as OPTIONS } from "../api/directory/http";

// One immutable public snapshot per release. Do not include account state or counts.
export const dynamic = "force-static";

export function GET() {
  const entries = directoryEntries();
  return Response.json({
    schema_version: 1, total: entries.length, currency: "USD",
    devices: entries.map(directoryDetail), evidence_note: DIRECTORY_NOTE,
  }, { headers: {
    ...directoryHeaders,
    Link: '<' + DIRECTORY_ORIGIN + '/directory.md>; rel="describedby"',
  } });
}
