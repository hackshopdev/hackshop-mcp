import { describe, expect, it } from "vitest";
import config from "../site/next.config";
import { getMusePageData } from "@/lib/muse-page";

describe("Recover exact public guide names", () => {
  it("resolves only known misspellings to an exact page in the requested language", async () => {
    const redirects = await config.redirects!();
    for (const prefix of ["", "/ja"]) {
      for (const [source, destination] of [
        ["/muse/waveshare-s3-175c", "/muse/waveshare-amoled-1-75c"],
        ["/muse/waveshare-amoled-175c", "/muse/waveshare-amoled-1-75c"],
        ["/uses/plan-radar", "/uses/plane-radar"],
        ["/resources/muse-gadgets-getting-started", prefix ? "/resources/muse-gadgets-hajimekata" : "/muse#build"],
      ]) {
        const rows = redirects.filter(r => r.source === prefix + source);
        expect(rows).toEqual([{ source: prefix + source, destination: prefix + destination, permanent: true }]);
        expect(redirects.some(r => r.source === prefix + destination)).toBe(false);
      }
      for (const page of ["/muse/waveshare-amoled-1-75", "/models/a", "/projects/unknown", "/muse/fake-board"]) {
        expect(redirects.some(r => r.source === prefix + page)).toBe(false);
      }
    }
  });
  it("gives the starter guide a read-only prompt before any device access", () => {
    const brief = getMusePageData().esp32.platform.agent_quickstart;
    expect(brief).toContain("exact model");
    expect(brief).toContain("backup");
    expect(brief).toContain("approval");
    expect(brief).not.toMatch(/curl |--disable-sandbox|flash it\./);
  });
});
