import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { directoryEntries } from "../src/core/directory.js";
import { directoryEntryMarkdown } from "../src/core/directory-markdown.js";
import { directoryDetail, directoryQuery, searchDirectory } from "../src/core/directory-query.js";
import { directoryDetail as siteDetail } from "@/lib/core/directory-query";
import { checkExample, examples } from "@/lib/ui/first-examples";
import { USE_CASE_SLUGS } from "@/lib/use-cases/slugs";
import { GET as fullGuide } from "../site/app/llms-full.txt/route";

const origin = "https://www.hackshop.dev";
const devices = directoryEntries();

describe("First examples for hardware readers and agents", () => {
  it("returns both public URLs and labels wherever a profile has a next action", () => {
    const found = new Set<string>();
    for (const entry of devices) {
      const { first_example: example } = directoryDetail(entry);
      const key = checkExample(entry.id);
      expect(siteDetail(entry).first_example).toEqual(example);
      if (!key) {
        expect(example, entry.id).toBeNull();
        continue;
      }
      const { href, en, ja } = examples[key];
      expect(entry.support).toBe("build");
      const reply = href.startsWith("/use-cases/muse-assistant#reply-");
      expect(example).toEqual({
        ...(reply ? { note: {
          en: expect.stringContaining("doesn’t connect to Muse or save a project"),
          ja: expect.stringContaining("Museへの接続やプロジェクトの保存"),
        } } : {}),
        id: key, label: { en, ja }, page_url: origin + href,
        page_url_ja: origin + "/ja" + href, kind: expect.stringMatching(/^(preview|setup|comparison|sound_test)$/),
      });
      found.add(key);
      const md = directoryEntryMarkdown(entry);
      for (const [text, url] of [[en, origin + href], [ja, origin + "/ja" + href]]) {
        expect(md).toContain("[" + text + "](" + url + ")");
      }
      if (reply) {
        expect(md).toContain("doesn’t connect to Muse or save a project");
        expect(md).toContain("Museへの接続やプロジェクトの保存");
      }
      if (key === "fridge") expect(md).toContain("カレンダーとは同期しません");
      if (key === "pocket") expect(md).toContain("bench counter");
      if (key === "tone") expect(md).toContain("再生");
    }
    expect([...found].sort()).toEqual(Object.keys(examples).sort());
  });
  it.each([
    ["waveshare-esp32-s3-touch-amoled-1-75c", "preview", "reply-charm"],
    ["seeed-reterminal-e1001", "preview", "reply-fridge"],
    ["raspberry-pi-zero-2w", "setup", "setup"],
    ["amazon-echo-dot-2nd-gen-echocli", "sound_test", "speaker-test"],
    ["hp-t620-plus", "comparison", "compare"],
  ])("includes the action on an exact lookup of %s", (id, kind, fragment) => {
    const result = searchDirectory(directoryQuery.parse({ id }));
    expect(result.matches).toMatchObject([{
      id, first_example: { kind, page_url_ja: expect.stringContaining("#" + fragment) },
    }]);
  });
  it("omits unsupported combinations, reference profiles and bulk results", () => {
    const c = devices.find(d => d.id === "waveshare-esp32-s3-touch-amoled-1-75c")!;
    expect(directoryDetail({ ...c, support: "reference" }).first_example).toBeNull();
    const plain = devices.find(d => d.id === "waveshare-esp32-s3-touch-amoled-1-75")!;
    expect(directoryEntryMarkdown(plain)).not.toContain("#reply-charm");
    const results = searchDirectory(directoryQuery.parse({ q: "M5Stack" }));
    expect(results.total).toBeGreaterThan(0);
    for (const row of results.matches) expect(row).not.toHaveProperty("first_example");
  });
  it("documents the optional next action with the four bilingual article handoffs", async () => {
    const full = await (await fullGuide()).text();
    for (const slug of USE_CASE_SLUGS) for (const prefix of ["", "/ja"]) {
      expect(full).toContain(origin + prefix + "/use-cases/" + slug + "/guide.md");
    }
    for (const file of ["agents.md", "llms.txt"]) {
      expect(readFileSync("site/public/" + file, "utf-8")).toContain("first_example");
    }
    const schema = JSON.parse(readFileSync("site/public/openapi.json", "utf-8")).components.schemas;
    const record = schema.DirectoryDetail.allOf[1];
    expect(record.properties.first_example.properties.note.$ref).toBe("#/components/schemas/DirectoryText");
    expect(record.properties.first_example.type).toEqual(["object", "null"]);
    expect(record.properties.first_example.required).toEqual(["id", "kind", "label", "page_url", "page_url_ja"]);
  });
});
