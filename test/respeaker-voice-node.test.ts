import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assemblyInstruction, assemblyIntro, assemblyLabel } from "../site/components/exploded/assembly-copy";
import { assemblyPackageIssues, resolvePresentation } from "../site/lib/models/assembly-package";
import { RESPEAKER_VOICE_NODE_PACKAGE as pkg } from "../site/lib/models/assemblies/respeaker-voice-node";

const part = (id: string) => pkg.model.parts.find((candidate) => candidate.id === id)!;
const bounds = (id: string) => [part(id).position[2] - part(id).size[2] / 2, part(id).position[2] + part(id).size[2] / 2];

describe("reSpeaker Voice Node self-assembly", () => {
  it("is a consistent package with its CAD files in place", () => {
    expect(assemblyPackageIssues(pkg)).toEqual([]);
    for (const { stl } of pkg.model.parts) if (stl) expect(existsSync(`site/public${stl}`), stl).toBe(true);
  });

  it("matches the size and board CAD that Seeed publishes", () => {
    expect(pkg.model.outer).toEqual({ w: 91.1, h: 42.4, t: 88.4, shape: "box" });
    expect(part("respeaker-cad").stl).toBe("/cad/seeed-respeaker-lite-xiao-esp32s3/respeaker-lite-v1.1.stl");
    expect(part("respeaker-cad").approx).not.toBe(true);
    expect(pkg.model.sources).toContain("https://files.seeedstudio.com/wiki/respeakerv3/ReSpeakerLitev1.1.step");
    // Feet on the table, board face at the top.
    expect(bounds("foot-1")[0]).toBeCloseTo(-44.2);
    expect(bounds("xiao")[1]).toBeCloseTo(44.2 - 1.5);
  });

  it("hangs the XIAO and the speaker plug under the board, clear of the small plate", () => {
    const deck = bounds("small-plate")[1]!;
    for (const id of ["xiao", "xiao-shield", "xiao-usb-c", "xiao-boot", "speaker-plug"]) {
      expect(bounds(id)[1], id).toBeLessThan(44.2 - 1.4);
      expect(bounds(id)[0], id).toBeGreaterThan(deck);
    }
  });

  it("follows Seeed's order: test the loose board, build the case, fit the board last", () => {
    expect(pkg.steps.map((step) => step.id)).toEqual([
      "attach-antenna",
      "flash-xiao",
      "build-case",
      "fit-small-plate",
      "connect-speaker",
      "fix-board",
      "connect-power",
    ]);
    const hidden = (index: number, id: string) =>
      resolvePresentation(pkg, pkg.steps[index]!.stateId).components[id]!.emphasis === "hidden";
    expect(hidden(0, "case")).toBe(true);
    expect(hidden(2, "board")).toBe(true);
    expect(hidden(3, "board")).toBe(true);
    expect(hidden(4, "board")).toBe(false);
    expect(hidden(4, "board-screws")).toBe(true);
    expect(hidden(5, "board-screws")).toBe(false);
    expect(pkg.steps[1]!.instruction).toMatch(/small XIAO/);
    expect(pkg.states.filter((state) => state.flip).map((state) => state.id)).toEqual(["step-antenna", "step-flash"]);
  });

  it("does not imply that Muse speaker playback is verified", () => {
    expect(part("speaker").lesson).toMatch(/not yet verified/i);
    expect(pkg.systems.find((system) => system.id === "spoken-out")?.support).toBe("requires-integration");
    expect(pkg.evidence.physical).toBe("not-built");
  });

  it("has Japanese for everything the panel says", () => {
    const labels = [
      ...pkg.components.map((component) => component.name),
      ...pkg.groups.map((group) => group.label),
      ...pkg.edges.flatMap((edge) => [edge.label, edge.detail]),
      ...pkg.states.map((state) => state.label),
      ...pkg.systems.flatMap((system) => [system.label, system.note]),
      ...pkg.steps.flatMap((step) => [step.label, ...step.checks]),
    ];
    for (const label of labels) expect(assemblyLabel(label, true), label).not.toBe(label);
    for (const step of pkg.steps) expect(assemblyInstruction(step, true), step.id).not.toBe(step.instruction);
    for (const key of ["build", "assembled", "evidence"] as const) expect(assemblyIntro(pkg.id, key, true)).not.toBe("");
  });
});
