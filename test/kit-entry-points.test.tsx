import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { KitsFeed } from "../site/components/kits/KitsFeed";
import { KitDetail } from "../site/components/kits/KitDetail";
import NewKit from "../site/app/(en)/kits/new/page";
import { seedKitBySlug } from "../site/lib/kits/seeds";

vi.mock("../site/node_modules/next/navigation", () => ({
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/kits/new",
}));

const seed = seedKitBySlug("plant-thirst-light")!;
const renderFeed = (entry = seed) => renderToStaticMarkup(
  createElement(KitsFeed, { kits: [entry], plans: [], source: "live" })
);

describe("Starter kits entry points", () => {
  it("puts the actual project before sharing, links to steps, and offers the Japanese edition", () => {
    const html = renderFeed();
    expect(html).toContain(">Starter kits</h1>");
    expect(html.indexOf("data-kit-card")).toBeLessThan(html.indexOf('href="/kits/new"'));
    expect(html).toContain('href="/kits/plant-thirst-light#kit-steps"');
    expect(html).toContain('href="/ja/kits"');
    expect(html).not.toContain("Explore this kit");
    expect(html).toMatch(/<h2[^>]+id="kits-heading"[^>]*><a[^>]*>Plant thirst light<\/a><\/h2>/);
  });

  it("retains native anchors in a kit body when they name an available hardware section", () => {
    const sections = [...seed.kit.sections, { heading: "Troubleshooting", markdown: "[check parts](#parts) [kit](#kit-diagram) [unused](#accounts)" }];
    const html = renderToStaticMarkup(createElement(KitDetail, { entry: { ...seed, kit: { ...seed.kit, sections } } }));
    expect(html).toContain('href="#kit-parts">check parts</a>');
    expect(html).toContain('href="#kit-diagram">kit</a>');
    expect(html).not.toContain('href="#kit-accounts"');
  });

  it("links directly to parts, safety and instructions before the agent prompt", () => {
    const html = renderToStaticMarkup(createElement(KitDetail, { entry: seed }));
    for (const id of ["kit-parts", "kit-safety", "kit-steps", "kit-wiring"]) {
      expect(html.includes(`href="#${id}"`), id).toBe(true);
      expect(html.split(`id="${id}"`), id).toHaveLength(2);
    }
    expect(html.indexOf(">Steps</h2>")).toBeLessThan(html.indexOf("Build this with my agent"));
  });

  it("offers an example file and privacy guidance before local preview with no automatic submission", () => {
    const html = renderToStaticMarkup(createElement(NewKit));
    expect(html).toMatch(/<a [^>]*download="kit.md"[^>]*href="\/kits\/plant-thirst-light\/kit.md"/);
    expect(html).toContain("private links");
    expect(html.indexOf("private links")).toBeLessThan(html.indexOf('id="kit-file"'));
    expect(html).not.toContain('type="submit"');
    expect(html.indexOf("<main")).toBeGreaterThan(html.indexOf("<header"));
    expect(html.indexOf("</main>")).toBeLessThan(html.lastIndexOf("<footer"));
  });

  it("keeps markup-like kit titles inside a single structured-data payload", () => {
    const title = "Tool </script><i>kit</i>";
    const entry = { ...seed, kit: { ...seed.kit, header: { ...seed.kit.header, title } } };
    for (const html of [renderFeed(entry), renderToStaticMarkup(createElement(KitDetail, { entry }))]) {
      const data = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
      expect(data && JSON.stringify(JSON.parse(data))).toContain(title);
    }
  });

  it("offers one self-check per numbered step and retains nested notes without counting them", () => {
    const sections = seed.kit.sections.map(section => section.heading === "Steps"
      ? { ...section, markdown: section.markdown.replace("2. **Wire", "   - Keep this note\n2. **Wire") }
      : section);
    const html = renderToStaticMarkup(createElement(KitDetail, { entry: { ...seed, kit: { ...seed.kit, sections } } }));
    expect(html).toContain("Keep this note");
    expect(html.match(/type="checkbox"/g)).toHaveLength(4);
    expect(html).toContain('aria-label="Mark step 1 checked"');
    expect(html).toContain('aria-label="Mark step 4 checked"');
    expect(html).toContain("0 of 4 steps checked");
    expect(html).toContain("this browser");
  });

  it("renders only actual web links in kit body copy", () => {
    const sections = [...seed.kit.sections, { heading: "Troubleshooting", markdown: "[empty]() [local](/made-up) [manual](https://example.org/manual) [steps](#steps)" }];
    const html = renderToStaticMarkup(createElement(KitDetail, { entry: { ...seed, kit: { ...seed.kit, sections } } }));
    expect(html).not.toContain('href=""');
    expect(html).not.toContain('href="/made-up"');
    expect(html).toContain('href="https://example.org/manual"');
    expect(html).toContain('href="#kit-steps">steps</a>');
  });
});
