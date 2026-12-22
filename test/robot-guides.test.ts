import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { unzipSync } from "three/addons/libs/fflate.module.js";
import { describe, expect, it } from "vitest";
import { voiceParts } from "../site/scripts/robot-guides/voice-steps.js";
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
            expect.objectContaining({ "@type": "HowTo", url: origin + guidePath(g, locale) }),
            expect.objectContaining({ "@type": "VideoObject", contentUrl: origin + g.proof.demo_video.href }),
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
  it("shows the parts each voice assistant step works on", () => {
    const steps = guides.find((g) => g.slug === "voice-assistant")!.en.steps;
    const at = (title: RegExp) => steps.findIndex((s) => title.test(s.title)) + 1;
    const parts = voiceParts as Record<number, string[]>;
    for (const loose of [/audio firmware/, /Flash/, /Pair and test/]) expect(parts[at(loose)]).toEqual(["board", "controller"]);
    expect(parts[at(/speaker shell/)]).toEqual(["speaker"]);
    expect(parts[at(/small plate/)]).not.toContain("board");
    expect(parts[at(/Connect the speaker/)]).not.toContain("screws");
    expect(parts[at(/Fix the microphone board/)]).toContain("screws");
    expect(parts[at(/wide base/)]).toEqual(["plinth"]);
    expect(Object.keys(parts)).toHaveLength(steps.length - 1);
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
    for (const m of meshes.filter((m) => m[2] === "controller"))
      expect(Math.max(...m[5].map((p) => p[2])), m[0]).toBeLessThanOrEqual(bottom);
    expect(range("data-port", 0)[1]).toBeGreaterThan(range("board-212", 0)[1]);
    // Facing the USB-C end, BOOT is to the right of the port, as step 10 says.
    expect(range("boot", 1)[0]).toBeGreaterThan(range("data-port", 1)[1]);
  });
});
