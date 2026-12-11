import { buildShoppingList } from "./build-plan/index";
import type { BuildPlan, BuildPlanPart } from "./build-plan/types";
import type { BuildProofBundle } from "./build-proof";

import { benchBrief, type BenchProject } from "./core/bench-projects";
export { benchProjects, benchResourceUri, type BenchProject } from "./core/bench-projects";

const origin = "https://www.hackshop.dev";

export function proofForBench(project: BenchProject): BuildProofBundle {
  const base = `/bench/${project.key}`;
  const source = "https://github.com/hackshopdev/hackshop-mcp/blob/main/scripts/blender/bench-projects.py";
  return {
    maturity: "digital-prototype",
    interactive_3d: { href: `/reverse-engineering/${project.slug}#assembly`, authoring: "blender", browser: "threejs", source_href: source },
    demo_video: { href: `${base}/demo.mp4`, kind: "concept-animation", duration_seconds: 16, poster_href: `${base}/poster.webp`, resolution: { width: 1920, height: 1080 }, shows_real_hardware: false, source_href: source },
    finished_build_photo: { status: "unavailable", reason: "not-built" },
  };
}

export function planForBench(project: BenchProject): BuildPlan {
  const guide = `${origin}/reverse-engineering/${project.slug}`;
  const parts: BuildPlanPart[] = project.parts.map((part, i) => ({
    id: i === 0 ? "board" : "setup", qty: 1, required: true, name: part.name, note: part.note,
    kind: i === 0 ? "board" : "part", buy_url: i === 0 ? part.source : null, info_url: part.source,
    search_url: null, search: null, est_price_usd: part.unitPrice ?? null,
  }));
  const shopping = buildShoppingList({ device: { id: project.device, name: parts[0].name, buy_url: project.parts[0].source, firmware_links: [] }, board: null, parts, printables: [], siteUrl: origin });
  return {
    device_id: project.device, name: project.title, platform_id: null, tier_label: null,
    summary: project.summary, est_cost_label: null, est_time_label: null, parts,
    shopping_list: { ...shopping, price_checked: "2026-12-11" },
    steps: project.steps.map((step, i) => ({
      id: `bench-${i+1}`, title: step.title, why: step.text, body_md: "", commands: [],
      links: step.link ? [{ ...step.link, url: new URL(step.link.url, origin).href }] : [],
    })),
    assembly: [], try_saying: [], caveats: [], warnings: [], difficulty: null, flash: null, terms: null,
    urls: { build_page: guide, build_md: `${guide}/brief`, muse_page: null },
    agent_brief_md: benchBrief(project),
  };
}
