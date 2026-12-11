import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import deviceNotes from "../site/components/editorial/catalog-notes.json";

describe("device editorials", () => {
  it("includes a distinct English and Japanese note for every catalog device", () => {
    const devices = JSON.parse(readFileSync("catalog.json", "utf8")) as { id: string }[];
    expect(Object.keys(deviceNotes).sort()).toEqual(devices.map(d => d.id).sort());
    const notes = Object.values(deviceNotes);
    expect(new Set(notes.map(n => n.en)).size).toBe(notes.length);
    expect(new Set(notes.map(n => n.ja)).size).toBe(notes.length);
    for (const note of notes) {
      expect(note.en.trim().length).toBeGreaterThan(0);
      expect(note.ja).toMatch(/[ぁ-んァ-ン]/);
    }
  });
});
