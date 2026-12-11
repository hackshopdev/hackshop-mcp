import { makerProjects, makerBrief } from "@/lib/maker-projects";
import { benchProjects, planForBench } from "@/lib/bench-projects";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return [...benchProjects, ...makerProjects].map(({ slug }) => ({ slug }));
}
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const maker = makerProjects.find(item => item.slug === slug);
  if (maker) return new Response(makerBrief(maker, "en"), { headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Language": "en" } });
  const project = benchProjects.find((item) => item.slug === slug);
  if (!project) return new Response(null, { status: 404 });
  return new Response(planForBench(project).agent_brief_md, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
