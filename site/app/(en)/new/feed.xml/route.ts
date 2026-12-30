import { rssResponse } from "@/lib/whats-new/rss";

export const dynamic = "force-static";

export function GET() {
  return rssResponse("en");
}
