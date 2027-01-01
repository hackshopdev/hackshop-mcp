import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { directoryEntries } from "@/lib/directory";
import { FirstExampleLink } from "@/components/FirstExampleLink";
import { checkExample, examples } from "@/lib/ui/first-examples";
import { firstExampleAction, visibleActions } from "@/lib/ui/nav-analytics";

function link(id: string, key: string, href: string) {
  const attrs: Record<string, string> = { "data-example-device": id, "data-first-example": key, href };
  return { getAttribute: (name: string) => attrs[name] ?? null };
}

describe("first steps inside the hardware directory", () => {
  it("links the right translated example and strips measurement hooks in private sheets", () => {
    const destinations = new Set<string>();
    for (const { id, support } of directoryEntries()) {
      for (const locale of ["en", "ja"] as const) {
        const markup = (privateView: boolean) => renderToStaticMarkup(createElement(FirstExampleLink, { id, locale, privateView }));
        const key = checkExample(id);
        if (!key) {
          expect(markup(false), id).toBe("");
          continue;
        }
        expect(support).toBe("build");
        const example = examples[key];
        const href = (locale === "ja" ? "/ja" : "") + example.href;
        destinations.add(href);
        const publicLink = markup(false);
        const privateLink = markup(true);
        for (const link of [publicLink, privateLink]) {
          expect(link).toContain('href="' + href + '"');
          expect(link).toContain(example[locale]);
        }
        expect(publicLink).toContain('data-first-example="' + key + '"');
        expect(publicLink).toContain('data-example-device="' + id + '"');
        expect(privateLink).not.toContain("data-");
      }
    }
    expect(destinations.size).toBe(Object.keys(examples).length * 2);
  });

  it("validates a matching public dialog, language, device and exact destination", () => {
    const id = "raspberry-pi-5";
    const href = "/ja" + examples.pi.href;
    const sample = link(id, "pi", href);
    const hash = "#view=" + id;
    expect(firstExampleAction("/ja/gadgets", sample, hash)).toEqual({
      device_id: id, locale: "ja", cta_surface: "directory_sheet", example: "pi",
    });
    for (const value of ["", "#compare=" + id, "#view=raspberry-pi-4b", hash + "?notes=private", hash + ",x"]) {
      expect(firstExampleAction("/ja/gadgets", sample, value)).toBeNull();
    }
    for (const route of ["/gadgets", "/ja/gadgets/private", "/ja/projects"]) {
      expect(firstExampleAction(route, sample, hash)).toBeNull();
    }
    for (const invalid of [link(id, "tone", href), link(id, "pi", href + "&note=x"), link("unknown", "pi", href)]) {
      expect(firstExampleAction("/ja/gadgets", invalid, hash)).toBeNull();
    }
  });

  it("counts each visible matching device once even when browsing several on the same page", () => {
    const send = vi.fn();
    let hash = "";
    const visit = visibleActions(send, "/gadgets", () => hash);
    const pi = link("raspberry-pi-5", "pi", examples.pi.href);
    const older = link("raspberry-pi-4b", "pi", examples.pi.href);
    visit(pi, 1);
    hash = "#view=raspberry-pi-5";
    visit(pi, 0.49);
    visit(older, 1);
    expect(send).not.toHaveBeenCalled();
    visit(pi, 0.5);
    visit(pi, 1);
    hash = "#view=raspberry-pi-4b";
    visit(older, 1);
    hash = "#view=raspberry-pi-5";
    visit(pi, 1);
    expect(send.mock.calls).toEqual(["raspberry-pi-5", "raspberry-pi-4b"].map(device_id =>
      ["first_example_viewed", { device_id, cta_surface: "directory_sheet", locale: "en", example: "pi" }]));
  });
});
