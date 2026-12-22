import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { OrbFilm } from "../site/components/exploded/OrbFilm";
import { MUSE_DESK_ORB_PACKAGE as pkg } from "../site/lib/models/assemblies/muse-desk-orb";
import { RESPEAKER_VOICE_NODE_PACKAGE as voice } from "../site/lib/models/assemblies/respeaker-voice-node";
import { sampleChoreography } from "../site/lib/models/assembly-package";

function text(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

describe("Orb film driven by the assembly package", () => {
  it("names each package component and its fidelity in the anatomy rail", () => {
    const html = renderToStaticMarkup(createElement(OrbFilm, { model: pkg.model, variant: "orb", assembly: pkg }));
    const rail = [...html.matchAll(/data-film-component="([^"]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]]);
    expect(rail).toEqual([
      ["purchased-orb", "Purchased Orb · sealed"],
      ["printed-stand", "Printed stand · generated CAD"],
      ["data-cable", "USB-C data cable · schematic"],
    ]);
    expect(text(html)).toContain("Concept render · not built yet");
    expect(html).toContain('data-film-state="assembled"');
  });

  it("shows the voice node with the XIAO under the board", () => {
    const html = renderToStaticMarkup(createElement(OrbFilm, { model: voice.model, variant: "voice-node", assembly: voice }));
    expect(html).not.toContain("data-film-component");
    expect(text(html)).toContain("XIAO under the board");
    expect(text(html)).toContain("Concept render · not built yet");
  });

  it("puts the voice node back together in the drawing's order", () => {
    const at = (seconds: number) => sampleChoreography(voice, seconds).amounts;
    for (const amount of Object.values(at(6))) expect(amount).toBeCloseTo(0.86);
    expect(at(8.5)).toMatchObject({ case: 0, deck: 0, board: 0.86, "data-cable": 0.86 });
    expect(at(9.4)).toMatchObject({ board: 0, "board-screws": 0, "data-cable": 0.86 });
    for (const amount of Object.values(at(10.15))) expect(amount).toBe(0);
  });
});
