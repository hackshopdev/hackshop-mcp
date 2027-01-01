import { allBuildDeviceIds, buildPlanForProject } from "@/lib/build-plan-data";
import { benchProjects } from "@/lib/bench-projects";
import { hardwareSteps } from "@/lib/japanese/HardwareSteps";
import { STARTABLE_USES, useBuildForProject } from "@/lib/uses/build";
import type { PublicSteps } from "@/lib/projects/next-build";

export const dynamic = "force-static";

/** One cacheable list of public titles. The browser never requests a chosen
 * board, account or project here and doesn't need the complete plan engine. */
export function GET() {
  const records: PublicSteps[] = [];
  function add(device: string, source: string | null) {
    const en = buildPlanForProject(device, source, "en");
    const ja = buildPlanForProject(device, source, "ja");
    if (!en || !ja) return;
    records.push({
      device, source, name: { en: en.useCase?.title ?? en.name, ja: ja.useCase?.title ?? ja.name },
      steps: en.steps.map(step => {
        const japanese = ja.steps.find(other => other.id === step.id);
        const translated = japanese && (japanese.title !== step.title || ja.useCase?.step.id === step.id);
        return { id: step.id, en: step.title, ja: translated ? japanese.title :
          japanese?.title_ja ?? hardwareSteps[step.id]?.[0] ?? step.title };
      }),
    });
  }
  for (const id of allBuildDeviceIds()) {
    add(id, null);
    for (const use of STARTABLE_USES) {
      const source = "use_page:" + use;
      if (useBuildForProject(id, source)) add(id, source);
    }
  }
  for (const bench of benchProjects) add(bench.device, bench.slug);
  return Response.json(records);
}
