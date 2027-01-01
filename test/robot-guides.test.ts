import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { unzipSync } from "three/addons/libs/fflate.module.js";
import { describe, expect, it } from "vitest";
import { guideSteps, picks } from "../site/scripts/robot-guides/guide-steps.js";
import sitemap from "../site/app/sitemap";
import { buildProofIssues } from "../site/lib/build-proof";
import { guides, guidePath, copyFor, guideSchema } from "../site/lib/robot-guides";

const origin = "https://www.hackshop.dev";
describe("robot build guide publishing", () => {
  it("publishes each language and all projects exactly once", () => {
    expect(guides.map((g) => g.slug).sort()).toEqual([
      "3d-scanner",
      "camera-rover",
      "plant-caretaker",
      "tracking-camera",
      "twin-arm-table",
      "voice-assistant",
    ]);
    const list = sitemap();
    for (const prefix of ["", "/ja"]) {
      for (const suffix of ["", ...guides.map((g) => "/" + g.slug)]) {
        const entries = list.filter((e) => e.url === origin + prefix + "/guides" + suffix);
        expect(entries).toHaveLength(1);
        expect(entries[0].alternates?.languages?.ja).toBe(origin + "/ja/guides" + suffix);
        if (suffix) {
          expect(entries[0].images).toHaveLength(1);
          expect(entries[0].videos).toHaveLength(1);
        }
      }
    }
  });
  for (const g of guides)
    it(g.slug + " has real resources, localized instructions and digital proof", () => {
      expect(buildProofIssues(g.proof)).toEqual([]);
      expect(g.proof.finished_build_photo).toEqual({ status: "unavailable", reason: "not-built" });
      for (const path of [
        g.proof.interactive_3d.source_href,
        g.proof.demo_video.href,
        g.proof.demo_video.poster_href,
        g.root + "/viewer.html",
        g.root + "/detail.jpg",
        g.root + "/guide.pdf",
        g.root + "/checklist.csv",
        g.root + "/template.pdf",
      ]) {
        expect(existsSync("site/public" + path), path).toBe(true);
      }
      for (const locale of ["ja", "en"] as const) {
        const copy = copyFor(g, locale);
        expect(copy.steps).toHaveLength(10);
        expect(guideSchema(g, locale)["@graph"]).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              "@type": "HowTo", url: origin + guidePath(g, locale),
              datePublished: "2026-12-12", dateModified: "2027-01-01",
            }),
            expect.objectContaining({
              "@type": "VideoObject", contentUrl: origin + g.proof.demo_video.href,
              uploadDate: "2026-12-12T00:00:00-06:00",
            }),
          ]),
        );
        for (const step of copy.steps) {
          expect(step.actions.length).toBeGreaterThan(0);
          expect(step.check).toBeTruthy();
          if (locale === "ja") expect(step.title).toMatch(/[ぁ-龠]/);
          for (const tool of step.tools) expect(copy.tools[tool]).toBeDefined();
          for (const part of step.parts) expect(copy.parts[part]).toBeDefined();
          for (const file of [step.view + ".jpg", step.plate + ".svg", ...step.files])
            expect(existsSync("site/public" + g.root + "/" + file), file).toBe(true);
        }
      }
      const base = "site/public" + g.root + "/";
      expect(readFileSync(base + "viewer.html", "utf8")).toContain('content="noindex');
      const print = JSON.parse(readFileSync(base + "print.json", "utf8"));
      expect(print.project).toBe(g.slug);
      expect(print.physicalTest).toBe(false);
      expect(existsSync(base + "print.zip")).toBe(true);
      for (const p of print.parts) {
        expect(p.quantity).toBeGreaterThan(0);
        expect(p.layer * p.layers).toBeCloseTo(p.bounds[2]);
        expect(existsSync(base + "print-" + p.id + ".jpg")).toBe(true);
        for (const ext of ["stl", "step", "3mf"]) {
          expect(
            createHash("sha256")
              .update(readFileSync(base + p.id + "." + ext))
              .digest("hex"),
          ).toBe(p.sha256[ext]);
        }
      }
      if (["voice-assistant", "tracking-camera", "3d-scanner", "plant-caretaker"].includes(g.slug)) {
        const meshes = JSON.parse(gunzipSync(readFileSync(base + "model.bin")).toString());
        expect(meshes.filter((m: string[]) => m[4] === "print").map((m: string[]) => m[0])).toEqual(
          print.parts.map((p: { id: string }) => "print-" + p.id),
        );
        expect(JSON.parse(readFileSync(base + "sequence.json", "utf8")).steps).toEqual(g.en.steps);
        return;
      }
      expect(
        gunzipSync(readFileSync(base + "model.bin"))
          .subarray(0, 4)
          .toString(),
      ).toBe("glTF");
      expect(
        gunzipSync(readFileSync(base + "lab.bin"))
          .toString()
          .includes('id="' + (g.slug === "camera-rover" ? "panel" : "demo") + '"'),
      ).toBe(true);
    });
  it("ships the voice assistant kit with the same files the page serves", () => {
    const base = "site/public/robot-guides/voice-assistant/";
    const kit = unzipSync(new Uint8Array(readFileSync(base + "kit.zip")));
    for (const name of ["guide.pdf", "sequence.json", "checklist.csv", "notices.txt", "stack.svg", "template.pdf"])
      expect(Buffer.from(kit[name]).equals(readFileSync(base + name)), name).toBe(true);
  });
  type Part = { name: string; group: string };
  type View = { show: string[]; fit?: string[]; flip?: boolean; pose?: Record<string, unknown> };
  type Viewer = { all: View; simulate: View; steps: Record<number, View>; apart: Record<string, number[]> };
  const viewers = guideSteps as Record<string, Viewer>;
  const partsOf = (slug: string): Part[] =>
    JSON.parse(gunzipSync(readFileSync(`site/public/robot-guides/${slug}/model.bin`)).toString()).map(
      ([name, , group]: string[]) => ({ name, group }),
    );

  it.each(Object.keys(viewers))("names only parts that are in the %s model", (slug) => {
    const parts = partsOf(slug);
    const viewer = viewers[slug];
    const steps = guides.find((g) => g.slug === slug)!.en.steps;
    for (const step of Object.keys(viewer.steps)) expect(Number(step)).toBeLessThanOrEqual(steps.length);
    for (const view of [viewer.all, viewer.simulate, ...Object.values(viewer.steps)]) {
      const names = [...view.show, ...(view.fit ?? []), ...Object.keys(view.pose ?? {})];
      for (const name of names) expect(parts.some((part) => picks(name, part)), name).toBe(true);
      // The camera frames parts that are on screen.
      const shown = parts.filter((part) => view.show.some((name) => picks(name, part)));
      for (const name of view.fit ?? []) expect(shown.some((part) => picks(name, part)), name).toBe(true);
    }
    for (const name of Object.keys(viewer.apart)) expect(parts.some((part) => picks(name, part)), name).toBe(true);
  });

  it("shows the parts each voice assistant step works on", () => {
    const steps = guides.find((g) => g.slug === "voice-assistant")!.en.steps;
    const at = (title: RegExp) => viewers["voice-assistant"].steps[steps.findIndex((s) => title.test(s.title)) + 1];
    for (const loose of [/audio firmware/, /Flash/, /Pair and test/]) {
      expect(at(loose).show).toEqual(expect.arrayContaining(["board", "xiao"]));
      expect(at(loose).show).not.toContain("driver");
      expect(at(loose).flip).toBe(true);
    }
    expect(at(/speaker shell/).show).toContain("driver");
    expect(at(/speaker shell/).show).not.toContain("small-plate");
    expect(at(/small plate/).show).not.toContain("board");
    expect(at(/Connect the speaker/).show).not.toContain("screws");
    expect(at(/Fix the microphone board/).show).toContain("screws");
    expect(at(/wide base/).show).toEqual(["plinth"]);
  });

  it("builds the tracking camera from the bottom up", () => {
    const parts = partsOf("tracking-camera");
    const shows = (step: number, name: string) =>
      parts.filter((p) => picks(name, p)).every((p) => viewers["tracking-camera"].steps[step].show.some((n) => picks(n, p)));
    for (const early of ["#pt-22", "#pt-23"]) expect(shows(3, early), early).toBe(true);
    for (const later of ["#pt-0", "#pt-3", "tilt"]) expect(shows(3, later), later).toBe(false);
    expect(shows(4, "#pt-0")).toBe(true);
    expect(shows(4, "tilt")).toBe(false);
    expect(shows(5, "tilt")).toBe(true);
  });

  it("keeps the plant stake out of the soil until the hoses are routed", () => {
    for (const step of [3, 4, 5, 6]) expect(viewers["plant-caretaker"].steps[step].show).not.toContain("fork");
    expect(viewers["plant-caretaker"].steps[3].show).toContain("tray");
  });
  it("hangs the voice assistant's XIAO under the board, with its USB-C out of the right end", () => {
    const meshes: [string, string, string, number, string, number[][]][] = JSON.parse(
      gunzipSync(readFileSync("site/public/robot-guides/voice-assistant/model.bin")).toString(),
    );
    const range = (name: string, axis: number) => {
      const v = meshes.filter((m) => m[0] === name).flatMap((m) => m[5].map((p) => p[axis]));
      return [Math.min(...v), Math.max(...v)];
    };
    const [bottom] = range("board-212", 2);
    for (const m of meshes.filter((m) => ["xiao", "lead"].includes(m[2])))
      expect(Math.max(...m[5].map((p) => p[2])), m[0]).toBeLessThanOrEqual(bottom + 0.02);
    expect(range("xiao-usb", 0)[1]).toBeGreaterThan(range("board-212", 0)[1]);
    // Facing the USB-C end, BOOT is to the right of the port, as step 10 says.
    expect(range("xiao-boot", 1)[0]).toBeGreaterThan(range("xiao-usb", 1)[1]);
  });
});
