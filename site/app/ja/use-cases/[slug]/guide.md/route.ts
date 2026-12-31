import { isUseCaseSlug, USE_CASE_SLUGS } from "@/lib/use-cases/slugs";
import { guideMarkdown } from "@/lib/use-cases/guides";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return USE_CASE_SLUGS.map(slug => ({ slug }));
}

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isUseCaseSlug(slug)) return new Response("Not found", { status: 404 });
  return new Response(guideMarkdown(slug, "ja"), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "X-Robots-Tag": "noindex, follow" },
  });
}
