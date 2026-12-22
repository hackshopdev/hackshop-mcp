import { createElement, type ReactElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { PathnameContext } from "../site/node_modules/next/dist/shared/lib/hooks-client-context.shared-runtime";
import { expect, it } from "vitest";
import { OrbFilm } from "../site/components/exploded/OrbFilm";
import { HardwarePage } from "../site/components/japanese/HardwareUI";
import { MUSE_DESK_ORB_PACKAGE as pkg } from "../site/lib/models/assemblies/muse-desk-orb";
import { RESPEAKER_VOICE_NODE_FILM_MODEL } from "../site/lib/models/assemblies/respeaker-voice-node-film";

// QA: /ja/builds/*/film had two h1s (the page title and the film's own title).
// Each page should have exactly one.

function render(element: ReactElement, path: string) {
  return renderToStaticMarkup(createElement(PathnameContext.Provider, { value: path }, element));
}
const h1s = (html: string) => (html.match(/<h1[\s>]/g) ?? []).length;

it("the Japanese film pages have one h1: the page title", () => {
  for (const [slug, film] of [
    ["muse-desk-orb", createElement(OrbFilm, { model: pkg.model, variant: "orb", assembly: pkg })],
    ["muse-respeaker-voice-node", createElement(OrbFilm, { model: RESPEAKER_VOICE_NODE_FILM_MODEL, variant: "voice-node" })],
  ] as const) {
    const html = render(createElement(HardwarePage, { title: "設計映像", intro: "" }, film), `/ja/builds/${slug}/film`);
    expect(h1s(html), slug).toBe(1);
  }
});

it("the English film pages keep the film title as their only h1", () => {
  const html = render(createElement(OrbFilm, { model: pkg.model, variant: "orb", assembly: pkg }), "/builds/muse-desk-orb/film");
  expect(h1s(html)).toBe(1);
  expect(html).toContain("<h1>Muse Desk Orb</h1>");
});
