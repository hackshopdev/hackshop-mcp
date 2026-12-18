import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { KitDiagram } from "../site/components/kits/KitDiagram";
import { DIAGRAM, layoutDiagram } from "../site/lib/kits/diagram";
import { parseKit } from "../site/lib/kits/parse";
import type { KitConnection, KitPart } from "../site/lib/kits/types";

const part = (id: string, name = id): KitPart => ({ id, name, qty: 1, role: "test", optional: false });

const SEED = parseKit(readFileSync(new URL("../site/content/kits/plant-thirst-light.md", import.meta.url), "utf8"));
if (!SEED.ok) throw new Error("seed must parse");
const { parts, connections } = SEED.kit.header;

describe("kit connections diagram", () => {
  it("is deterministic: the same kit gives the same layout and SVG", () => {
    expect(layoutDiagram(parts, connections)).toEqual(layoutDiagram(parts, connections));
    const render = () => renderToStaticMarkup(createElement(KitDiagram, { parts, connections, title: "Plant" }));
    expect(render()).toBe(render());
  });

  it("draws every connection and every endpoint, left to right", () => {
    const layout = layoutDiagram(parts, connections)!;
    expect(layout.edges).toHaveLength(connections.length);
    expect(layout.nodes.map((n) => n.id).sort()).toEqual(["board", "led", "soil-sensor", "usb-power", "wifi"]);
    const node = (id: string) => layout.nodes.find((n) => n.id === id)!;
    // Sources sit left of what they feed.
    expect(node("soil-sensor").layer).toBeLessThan(node("board").layer);
    expect(node("board").layer).toBeLessThan(node("led").layer);
    expect(node("wifi").isPart).toBe(false);
    expect(node("board").isPart).toBe(true);

    const html = renderToStaticMarkup(createElement(KitDiagram, { parts, connections, title: "Plant" }));
    for (const c of connections) expect(html).toContain(`data-kit-edge="${c.from}-&gt;${c.to}"`);
    expect((html.match(/data-kit-node=/g) ?? []).length).toBe(5);
    expect(html).toContain("3 jumper wires");
    expect(html).toContain("Seeed Studio XIAO");
    expect(html).not.toMatch(/<script/);
  });

  it("keeps boxes inside the canvas and apart from each other", () => {
    const layout = layoutDiagram(parts, connections)!;
    for (const n of layout.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(0);
      expect(n.y).toBeGreaterThanOrEqual(0);
      expect(n.x + DIAGRAM.nodeWidth).toBeLessThanOrEqual(layout.width);
      expect(n.y + DIAGRAM.nodeHeight).toBeLessThanOrEqual(layout.height);
    }
    for (const a of layout.nodes) for (const b of layout.nodes) {
      if (a === b) continue;
      const overlap = a.x < b.x + DIAGRAM.nodeWidth && b.x < a.x + DIAGRAM.nodeWidth &&
        a.y < b.y + DIAGRAM.nodeHeight && b.y < a.y + DIAGRAM.nodeHeight;
      expect(overlap, `${a.id} overlaps ${b.id}`).toBe(false);
    }
  });

  it("handles cycles and same-column links without dropping any edge", () => {
    const cyc: KitConnection[] = [
      { from: "a", to: "b", via: "x" },
      { from: "b", to: "c" },
      { from: "c", to: "a", via: "back" },
      { from: "a", to: "phone" },
    ];
    const layout = layoutDiagram([part("a"), part("b"), part("c")], cyc)!;
    expect(layout.edges).toHaveLength(4);
    expect(layout.edges.filter((e) => e.loop)).toHaveLength(1);
    expect(layout.edges.every((e) => /^M[\d.]+,[\d.]+ C/.test(e.path))).toBe(true);
    expect(layoutDiagram([part("a"), part("b"), part("c")], cyc)).toEqual(layout);
  });

  it("returns nothing for a kit without connections", () => {
    expect(layoutDiagram(parts, [])).toBeNull();
    expect(renderToStaticMarkup(createElement(KitDiagram, { parts, connections: [], title: "x" }))).toBe("");
  });

  it("does not depend on the order parts are listed in", () => {
    expect(layoutDiagram([...parts].reverse(), connections)).toEqual(layoutDiagram(parts, connections));
  });
});
