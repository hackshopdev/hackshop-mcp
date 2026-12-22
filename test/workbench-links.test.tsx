import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";

import sitemap from "@/app/sitemap";
import { WorkbenchBand } from "@/components/workbench/WorkbenchBand";
import { NAV_GROUPS } from "@/lib/ui/nav";
import { searchEntries } from "@/lib/search/entries";
import { prepare, search } from "@/lib/search/match";
import { KITS, kitPath, modelUrl, posterUrl, WORKBENCH_UPDATED } from "@/lib/workbench";

const site = path.resolve(__dirname, "../site");
const finds = (query: string) => search(prepare(searchEntries("en")), query).entries.map((entry) => entry.href);
const read = (file: string) => readFileSync(path.join(site, file), "utf8");
const paths = ["/workbench", ...KITS.map(kitPath)];

describe("the ways into the 3D workbench", () => {
  it("is in the Projects menu, in English only", () => {
    const link = NAV_GROUPS.find((group) => group.id === "projects")!.links.find((item) => item.href === "/workbench");
    expect(link).toMatchObject({ label: { en: "3D workbench" }, englishOnly: true });
  });

  it("is in the sitemap, one dated entry per page", () => {
    const entries = sitemap();
    for (const p of paths) {
      const found = entries.filter((entry) => entry.url === `https://www.hackshop.dev${p}`);
      expect(found, p).toHaveLength(1);
      expect(new Date(found[0].lastModified!).toISOString().slice(0, 10)).toBe(WORKBENCH_UPDATED);
    }
  });

  it("comes up in site search", () => {
    for (const kit of KITS) expect(finds(kit.name).slice(0, 3), kit.name).toContain(kitPath(kit));
    expect(finds("3D workbench")[0]).toBe("/workbench");
  });

  it("shows on the home page, the guides and the kits page", () => {
    for (const file of ["app/(en)/page.tsx", "components/robot-guides/Guides.tsx", "components/kits/KitsFeed.tsx"]) expect(read(file), file).toContain("<WorkbenchBand");
    const band = renderToStaticMarkup(WorkbenchBand({}));
    for (const p of paths) expect(band).toContain(`href="${p}"`);
  });

  it("is described to agents as digital prototypes", () => {
    for (const file of ["public/llms.txt", "public/agents.md"]) {
      const line = read(file).split("\n").find((text) => text.includes("https://www.hackshop.dev/workbench"));
      expect(line, file).toMatch(/digital prototypes/i);
    }
  });
});

describe("workbench files", () => {
  it.each(KITS.map((kit) => [kit.slug, kit] as const))("%s has a model and a poster of a sensible size", (_slug, kit) => {
    for (const [url, limit] of [[modelUrl(kit), 2_600_000], [posterUrl(kit), 160_000]] as const) {
      const file = path.join(site, "public", url);
      expect(existsSync(file), url).toBe(true);
      expect(statSync(file).size, url).toBeLessThan(limit);
    }
  });
});
