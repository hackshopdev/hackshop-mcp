import { directoryMarkdown } from "../../lib/core/directory-markdown";
import { DIRECTORY_ORIGIN } from "../../lib/core/directory-query";
import { markdownResponse } from "../api/directory/http";

export { directoryOptions as OPTIONS } from "../api/directory/http";

export function GET() {
  return markdownResponse(directoryMarkdown(), '<' + DIRECTORY_ORIGIN + '/gadgets>; rel="canonical"');
}
