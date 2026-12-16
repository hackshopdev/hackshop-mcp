import { getKit } from "@/lib/kits/store";

export const dynamic = "force-dynamic";

/** GET /kits/<slug>/kit.md: the kit exactly as written, for agents. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = await getKit(slug);
  if (!entry) {
    return new Response("Kit not found. See https://www.hackshop.dev/kits\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return new Response(entry.markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": entry.source === "seed" ? "public, s-maxage=3600" : "public, s-maxage=300, stale-while-revalidate=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
