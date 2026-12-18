import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// QA (390px, /resources/house-control-hue-home-assistant): ~120px of empty
// space between the tag chips and "RELATED GUIDES". Under 980px the sidebar
// moves above the article and its conversion card is hidden, so the sidebar's
// "Related guides" heading kept the global h2 56px top margin on top of the
// hero's own padding and margin.

const css = readFileSync(join(process.cwd(), "site", "app", "(en)", "resources", "editorial.module.css"), "utf8");

function mediaBlock(query: string): string {
  const start = css.indexOf(`@media(${query}){`);
  expect(start, query).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(start, i + 1);
  }
  return "";
}

it("drops the sidebar heading's top margin once the sidebar stacks above the article", () => {
  expect(mediaBlock("max-width:980px")).toMatch(/\.sidebar h2\{margin-top:0\}/);
});

it("keeps the desktop sidebar heading spacing below the conversion card", () => {
  const desktop = css.replace(/@media\([^)]*\)\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  expect(desktop).not.toMatch(/\.sidebar h2\{[^}]*margin-top:0/);
});
