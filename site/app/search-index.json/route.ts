import { searchEntries } from "@/lib/search/entries";

export const dynamic = "force-static";

/** The list the search page looks through, built once with the site. */
export function GET() {
  return Response.json(searchEntries("en"), { headers: { "X-Robots-Tag": "noindex" } });
}
