import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOOLS } from "../site/lib/tools/catalog";

const site = (path: string) => readFileSync(`site/${path}`, "utf8");
const count = (text: string, pattern: RegExp) => (text.match(pattern) ?? []).length;

describe("design pass", () => {
  it("gives every tool its own picture, in both sizes", () => {
    for (const tool of TOOLS) {
      for (const file of [`${tool.slug}.webp`, `${tool.slug}-960.webp`]) {
        expect(existsSync(`site/public/tools/${file}`), file).toBe(true);
      }
    }
  });

  it("keeps the home page to one project grid and a short row of boards", () => {
    const home = site("app/(en)/page.tsx");
    expect(count(home, /<HomeProjects/g)).toBe(1);
    expect(home).not.toMatch(/<GuideShelf|<BenchProjectLinks|<TopIdeas/);
    const boards = home.match(/POPULAR_BOARDS[^=]*= \[([^\]]+)\]/)?.[1] ?? "";
    expect(count(boards, /"/g) / 2).toBe(4);
    expect(home).toContain('href="/muse#compare"');
  });

  it("moves the build guides and ready-made files to Projects, in both languages", () => {
    const projects = site("components/uses/UsesIndex.tsx");
    expect(projects).toContain("<GuideShelf");
    expect(projects).toContain("<BenchProjectLinks");
    for (const page of ["app/(en)/page.tsx", "app/ja/page.tsx"]) expect(site(page), page).not.toMatch(/<GuideShelf|<BenchProjectLinks/);
  });

  it("does not show internal model names or per-call costs to visitors", () => {
    expect(site("components/DemoForm.tsx")).not.toMatch(/Haiku|\$0\.00/);
  });
});
