import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { planGadget, planGadgetInput } from "../site/lib/core/plan-gadget";
import { loadCoreContext } from "../site/lib/mcp/context";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));

const { RelatedBuilds } = await import("../site/components/GadgetPlanner");

describe("homepage planner: related builds", () => {
  const out = planGadget(planGadgetInput.parse({ idea: "robot lawnmower for my backyard" }), loadCoreContext());
  const water = planGadget(planGadgetInput.parse({ idea: "automatic plant watering system" }), loadCoreContext());

  it("shows community builds with the not-tested note and an external link", () => {
    expect(out.fit).toBe("none");
    const html = renderToStaticMarkup(createElement(RelatedBuilds, { guides: out.see_also.build_guides, ja: false, source: "test", first: true }));
    expect(html).toContain("OpenMower robot lawnmower");
    expect(html).toContain("Community project: not built or tested by Hackshop");
    expect(html).toContain('href="https://github.com/ClemensElflein/OpenMower"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Closer to this idea than any board below");
  });

  it("links Hackshop guides on the site, in Japanese under /ja, with the digital-prototype note", () => {
    const en = renderToStaticMarkup(createElement(RelatedBuilds, { guides: water.see_also.build_guides, ja: false, source: "test", first: false }));
    expect(en).toContain('href="/guides/plant-caretaker"');
    expect(en).toContain("Hackshop digital prototype: designed and simulated in 3D, not physically built");
    const ja = renderToStaticMarkup(createElement(RelatedBuilds, { guides: water.see_also.build_guides, ja: true, source: "test", first: false }));
    expect(ja).toContain('href="/ja/guides/plant-caretaker"');
    expect(ja).toContain("実機は未製作");
    expect(ja).toContain("Hackshop は製作・検証していません");
  });

  it("is wired into the planner results and typed in the client API", () => {
    const source = readFileSync(join(process.cwd(), "site", "components", "GadgetPlanner.tsx"), "utf8");
    expect(source).toMatch(/result\.see_also\?\.build_guides/);
    expect(readFileSync(join(process.cwd(), "site", "lib", "plan-api.ts"), "utf8")).toMatch(/agent_hints\?: string\[\]/);
  });
});
