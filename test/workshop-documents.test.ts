import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guides, copyFor } from "../site/lib/robot-guides";
import { workshopFile } from "../site/studio/guide-file.mjs";
import labels from "../site/lib/robot-guides/plates.json";

function copyDeltas(svg: string) {
  return [...svg.matchAll(/<text [^>]+>([^<]*)<\/text>/g)].map(match =>
    (match[1].match(/\d+(?:\.\d+)?/g) ?? []).sort());
}

describe("Japanese workshop documents", () => {
  it("keeps the fabrication formats and full-size template unchanged", () => {
    for (const name of ["template.pdf", "step.3mf", "control.step", "pad.stl", "kit.zip", "print.zip", "lab.bin", "guide.ja.pdf"])
      expect(workshopFile(name, true)).toBe(name);
    for (const name of ["guide.pdf", "parts.csv", "checklist.csv", "connections.csv", "V1.csv", "ports.svg"]) {
      expect(workshopFile(name, false)).toBe(name);
      expect(workshopFile(name, true)).toBe(name.replace(".", ".ja."));
    }
  });

  for (const guide of guides) {
    const dir = "site/public" + guide.root + "/";
    const read = (name: string) => readFileSync(dir + name, "utf8");
    const book = copyFor(guide, "ja");
    it("matches every Japanese part, tool, connection and drawing for " + guide.slug, () => {
      const checklist = read("checklist.ja.csv");
      expect(checklist.startsWith("\ufeff")).toBe(true);
      expect(checklist).toContain("準備済み");
      for (const [id, [, name]] of Object.entries(book.parts)) {
        if (id !== "T1") expect(checklist).toContain('"' + name + '"');
      }
      for (const [name] of Object.values(book.tools)) expect(checklist).toContain('"' + name + '"');
      expect(checklist.trim().split("\r\n")).toHaveLength(1 + Object.keys(book.parts).filter(id => id !== "T1").length + Object.keys(book.tools).length);
      const numbers = (csv: string) => csv.trim().split(/\r?\n/).map(row => row.match(/\d+(?:\.\d+)?/g));
      expect(numbers(read("connections.ja.csv"))).toEqual(numbers(read("connections.csv")));
      const plates = new Set(book.steps.map(step => step.plate));
      expect(plates.size).toBe(5);
      for (const plate of plates) {
        const original = read(plate + ".svg");
        const ja = read(plate + ".ja.svg");
        expect(ja).toContain('xml:lang="ja"');
        expect(ja).toContain("<title>" + labels[plate as keyof typeof labels][1] + "</title>");
        expect(copyDeltas(ja)).toEqual(copyDeltas(original));
        const shapes = (text: string) => text.match(/<(?:path|line|circle|rect|ellipse|polygon|polyline) [^>]+>/g);
        expect(shapes(ja)).toEqual(shapes(original));
      }
      for (const step of book.steps) for (const file of step.files) {
        if (file.endsWith(".csv")) expect(read(workshopFile(file, true))).toMatch(/[ぁ-んァ-ン一-龯]/);
      }
    });

    it("ships a separate 21-page PDF for " + guide.slug, () => {
      const pdf = readFileSync(dir + "guide.ja.pdf").toString("latin1");
      expect(pdf.startsWith("%PDF-")).toBe(true);
      expect(pdf).toContain("/Lang (ja)");
      expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(21);
      expect(pdf).toContain("/ja/guides/" + guide.slug);
      expect(pdf).toContain("/connections.ja.csv");
      expect(pdf).toContain("/checklist.ja.csv");
    });
  }

  it("carries each OpenScan V1 source, hash and dimension from the original CAD report", () => {
    const dir = "site/public/robot-guides/3d-scanner/";
    const csv = readFileSync(dir + "V1.ja.csv", "utf8");
    const refs = JSON.parse(readFileSync(dir + "cad.json", "utf8")).references;
    const rows = csv.trim().split("\r\n").slice(1);
    expect(rows).toHaveLength(refs.length);
    for (const [i, row] of rows.entries()) {
      const ref = refs[i];
      for (const field of [ref.href, ref.sha256, ref.ja, ref.howJa, ...ref.bounds.map(String)]) expect(row).toContain(field);
    }
  });
});
