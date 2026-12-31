import Link from "next/link";
import ui from "@/components/ui.module.css";
import { MUSE_DESK_ORB_PACKAGE } from "@/lib/models/assemblies/muse-desk-orb";
import { RESPEAKER_VOICE_NODE_PACKAGE } from "@/lib/models/assemblies/respeaker-voice-node";
import type { AssemblyPackage } from "@/lib/models/assembly-package";
import { getBoardModel } from "@/lib/models/boards";
import { modelStepsForDevice } from "@/lib/models/plan-steps";
import { AssemblyExperienceLazy } from "./AssemblyExperienceLazy";
import { ExplodedViewerLazy } from "./ExplodedViewerLazy";

/** Recipes with a guided build of the whole assembly, by board. */
const RECIPE_BUILDS: Record<string, { pkg: AssemblyPackage; intro: string }> = {
  "waveshare-esp32-s3-touch-amoled-1-75c": {
    pkg: MUSE_DESK_ORB_PACKAGE,
    intro:
      "Orbit the finished build, walk the three build steps, and trace power, data and Muse's voice and reply paths. The purchased Orb stays sealed: only its published exterior is shown.",
  },
  "seeed-respeaker-lite-xiao-esp32s3": {
    pkg: RESPEAKER_VOICE_NODE_PACKAGE,
    intro:
      "Orbit the finished build, walk the seven build steps in the order of Seeed's drawing, and trace power, data and Muse's voice and reply paths. The XIAO sits under the board, so the first two steps show it turned over.",
  },
};

/**
 * "See inside" section for build and board pages: the exploded 3D model of
 * the board with part lessons. Renders nothing for boards without a model.
 * Server component; the viewer itself loads on the client.
 */
export function SeeInside({
  deviceId,
  name,
  variant = "standard",
}: {
  deviceId: string;
  name: string;
  variant?: "standard" | "recipe";
}) {
  const recipe = variant === "recipe" ? RECIPE_BUILDS[deviceId] : undefined;
  if (recipe) {
    return (
      <section className={ui.section} aria-labelledby="see-inside-heading" id="see-inside">
        <div className={ui.sectionHead}>
          <p className={ui.eyebrow}>Assembly model</p>
          <h2 id="see-inside-heading">Build the {name}</h2>
          <p>{recipe.intro}</p>
        </div>
        <AssemblyExperienceLazy pkg={recipe.pkg} />
      </section>
    );
  }
  const model = getBoardModel(deviceId);
  if (!model) return null;
  const steps = modelStepsForDevice(deviceId);
  return (
    <section className={ui.section} aria-labelledby="see-inside-heading" id="see-inside">
      <div className={ui.sectionHead}>
        <p className={ui.eyebrow}>See inside</p>
        <h2 id="see-inside-heading">Take the {name} apart</h2>
        <p>
          Drag to turn it, pull the slider to explode it, and tap a part to learn what it does.{" "}
          <Link href={`/models/${deviceId}`}>Open the full 3D view</Link>
        </p>
      </div>
      <ExplodedViewerLazy model={model} steps={steps} variant={variant} />
    </section>
  );
}
