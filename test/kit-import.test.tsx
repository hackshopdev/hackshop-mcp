import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { KitForm } from "../site/components/kits/KitForm";
import * as kitParser from "../site/lib/kits/parse";
import { readFileSync } from "node:fs";

describe("local kit.md import", () => {
  it("offers a labeled Markdown picker alongside paste, with no automatic submission", () => {
    const form = renderToStaticMarkup(createElement(KitForm));
    expect(form).toMatch(/<input[^>]+type="file"[^>]+accept="[^"]*\.md/);
    expect(form).toMatch(/<label[^>]+for="kit-file"/);
    expect(form).toContain('id="kit-md"');
    expect(form).not.toContain('type="submit"');
  });

  it("reads a real kit from disk and feeds the existing local validator", async () => {
    const file = new File([readFileSync("site/content/kits/plant-thirst-light.md")], "project.MD");
    const selected = await kitParser.readKitFile(file);
    expect(selected.ok).toBe(true);
    if (!selected.ok) throw new Error("Unexpected file error");
    expect(kitParser.parseKit(selected.text).ok).toBe(true);
  });

  it.each([
    [new File([""], "empty.md"), "empty"],
    [new File(["abc"], "private.pdf"), "format"],
    [new File(["a".repeat(60001)], "big.md"), "too_large"],
    [new File(["x".repeat(250000)], "huge.md"), "too_large"],
    [new File(["a\u0000b"], "binary.md"), "format"],
    [new File([new Uint8Array([0xff,0xfe,0xff])], "invalid.md"), "format"],
  ] as const)("rejects unreadable input without echoing private values (case %#)", async (file, error) => {
    expect(await kitParser.readKitFile(file)).toEqual({ ok: false, error });
  });
});
