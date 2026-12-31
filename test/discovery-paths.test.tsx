import { createElement } from "../site/node_modules/react";
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { googleAddress, analyticsPath } from "@/lib/analytics-context";
import { Project } from "@/components/robot-guides/Guides";
import { guides } from "@/lib/robot-guides";
import { SETUP_BUILDS } from "@/lib/community/builds";
import { languagePaths } from "@/lib/japanese/paths";

const publicPaths = ["/gadgets", "/new", "/use-cases", "/use-cases/muse-assistant", "/use-cases/calendar-displays",
  "/use-cases/print-your-calendar", ...SETUP_BUILDS.map(b => "/community/builds/" + b.id)];
const domain = "https://www.hackshop.dev";
describe.each(["en", "ja"] as const)("Public discovery in %s", locale => {
  const prefix = locale === "ja" ? "/ja" : "";
  it("keeps all public routes measurable across both editions without user data", () => {
    for (const path of publicPaths) {
      const target = prefix + path;
      expect(analyticsPath(target), target).toBe(target);
      expect(googleAddress(new URL(domain + target + "?email=private")), target).toBe(domain + target);
      expect(languagePaths(target)?.[locale]).toBe(target);
    }
  });
  it("keeps private values and unknown subpaths out", () => {
    for (const path of ["/gadgets/private-title", "/new/private-title", "/community/builds/private-title",
      "/use-cases/private-title", "/use-cases/muse-assistant/private-title"]) {
      expect(analyticsPath(prefix + path)).not.toContain("private-title");
      expect(googleAddress(new URL(domain + prefix + path))).toBeNull();
    }
    expect(languagePaths(prefix + "/use-cases/private-title")).toBeNull();
  });
  it("gives each part and tool a distinct, persistent check including the scanner's printer and print", () => {
    for (const g of guides) {
      const html = renderToStaticMarkup(createElement(Project, { g, locale }));
      const checks = [...html.matchAll(/id="check-([^"]+)"/g)].map(m => m[1]);
      expect(checks.length, g.slug).toBeGreaterThan(1);
      expect(new Set(checks).size, g.slug).toBe(checks.length);
      for (const id of checks) expect(html.includes('for="check-' + id + '"')).toBe(true);
    }
  });
});
it("keeps the public #see-inside anchor on the section and labels it with a distinct heading", () => {
  for (const file of ["renders/BoardSeeInside", "exploded/SeeInside"]) {
    const source = readFileSync("site/components/" + file + ".tsx", "utf8");
    expect(source).toContain('aria-labelledby="see-inside-heading" id="see-inside"');
    expect(source).toContain('<h2 id="see-inside-heading">');
  }
});

it("keeps a shared public destination when changing edition and discards opaque fragments", async () => {
  const { sharedFragment } = await import("@/lib/lang/shared-fragment");
  const known = (id: string) => ["display", "epaper-family-calendar", "pi-print-server", "sample", "step-2", "view=raspberry-pi-5"].includes(id);
  expect(sharedFragment("/ja/templates", "#display", known)).toBe("#display");
  for (const section of ["kit-parts", "kit-wiring", "kit-steps", "kit-diagram", "kit-agent", "kit-how"]) {
    expect(sharedFragment("/ja/kits/plant-thirst-light", "#" + section, id => id === section)).toBe("#" + section);
  }
  expect(sharedFragment("/kits/plant-thirst-light", "#private-name", () => true)).toBe("");
  expect(sharedFragment("/kits/draft", "#kit-steps", () => true)).toBe("");
  expect(sharedFragment("/templates", "#pi-print-server", known)).toBe("#pi-print-server");
  expect(sharedFragment("/ja/use-cases/print-your-calendar", "#sample", known)).toBe("#sample");
  expect(sharedFragment("/ja/templates", "#private-name", known)).toBe("");
  expect(sharedFragment("/ja/community/builds/kicad-mcp-server", "#step-2", known)).toBe("#step-2");
  expect(sharedFragment("/ja/projects/secret", "#display", known)).toBe("");
  expect(sharedFragment("/ja/templates", "#display?token=secret", known)).toBe("");
});
