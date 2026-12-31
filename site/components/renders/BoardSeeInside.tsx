import Link from "next/link";
import { ExplodedViewerLazy } from "@/components/exploded/ExplodedViewerLazy";
import { SeeInside } from "@/components/exploded/SeeInside";
import ui from "@/components/ui.module.css";
import { getBoardModel } from "@/lib/models/boards";
import { modelStepsForDevice } from "@/lib/models/plan-steps";
import { getBoardRender, renderAlt } from "@/lib/renders";

/**
 * "See inside" for Muse board pages. Boards with a studio render get the same
 * section as SeeInside (standard variant) with the render as the viewer's
 * poster; every other board renders SeeInside unchanged. Server component.
 */
export function BoardSeeInside({ deviceId, name }: { deviceId: string; name: string }) {
  const render = getBoardRender(deviceId);
  const model = render ? getBoardModel(deviceId) : null;
  if (!render || !model) return <SeeInside deviceId={deviceId} name={name} />;
  const still = render.poster ?? render.hero;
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
      <ExplodedViewerLazy
        model={model}
        steps={steps}
        variant="standard"
        poster={{ src: still.src, width: still.width, height: still.height, alt: renderAlt(name, render) }}
      />
    </section>
  );
}
