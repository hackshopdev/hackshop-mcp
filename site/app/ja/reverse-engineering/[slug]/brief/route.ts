import { makerProjects, makerBrief } from "@/lib/maker-projects";
import { benchProjects } from "@/lib/bench-projects";
import { japaneseBenchBrief } from "@/lib/japanese/BenchJapanese";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [...benchProjects, ...makerProjects].map(({ slug }) => ({ slug }));

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const maker = makerProjects.find(item => item.slug === slug);
  if (maker) return new Response(makerBrief(maker, "ja"), { headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Language": "ja" } });
  const project = benchProjects.find(item => item.slug === slug);
  if (!project) return new Response(null, { status: 404 });
  return new Response(japaneseBenchBrief(project), { headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Language": "ja" } });
}
