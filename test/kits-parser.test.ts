import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lintKitText } from "../site/lib/kits/lint";
import { parseKit, partsTotal, slugifyTitle, unwrapKitPaste } from "../site/lib/kits/parse";

const SEED = readFileSync(new URL("../site/content/kits/plant-thirst-light.md", import.meta.url), "utf8");
const FORMAT = readFileSync(new URL("../site/public/kits/format.md", import.meta.url), "utf8");
const FORMAT_HEADER = /```yaml\n([\s\S]*?)```/.exec(FORMAT)![1]!;

const BODY = `
## What it does

A desk helper for homework. A parent or kid points at a page and it answers.

## How it works

A camera takes a photo, a model reads it, and the projector shows the answer. Photos go to the model's API.

## Steps

1. **Mount the camera.** Clamp it above the desk facing down.
   Check: the live view shows the whole page.
2. **Run the app.** Start the kiosk app on the computer.
   Check: the projector shows the start screen.

## Safety and privacy

The projector gets hot. The camera only takes a photo when asked; photos go to the model's API.
`;

function kit(header: string, body = BODY): string {
  return `${header.trim()}\n${body}`;
}

/** The seed with one header line swapped. */
function withLine(from: RegExp, to: string, source = SEED): string {
  expect(source).toMatch(from);
  return source.replace(from, to);
}

function errorsOf(source: string) {
  const result = parseKit(source);
  expect(result.ok).toBe(false);
  return result.ok ? [] : result.errors;
}

describe("parseKit: accepts", () => {
  it("accepts the committed placeholder seed", () => {
    const result = parseKit(SEED);
    expect(result.ok, JSON.stringify(!result.ok && result.errors)).toBe(true);
    if (!result.ok) return;
    expect(result.kit.header.title).toBe("Plant thirst light");
    expect(result.kit.sections.map((s) => s.heading)).toEqual([
      "What it does", "How it works", "Steps", "Safety and privacy", "Wiring", "Tips",
    ]);
    expect(partsTotal(result.kit)).toEqual({ required: 13, optional: 8, unpriced: 0 });
  });

  it("accepts the header example in format.md verbatim (comments, flow maps, free-name endpoints)", () => {
    const result = parseKit(kit(FORMAT_HEADER));
    expect(result.ok, JSON.stringify(!result.ok && result.errors)).toBe(true);
    if (!result.ok) return;
    expect(result.kit.header.cost_usd).toEqual({ min: 320, max: 900 });
    expect(result.kit.header.parts[0]).toMatchObject({ id: "projector", qty: 1, price_usd: 250, optional: false });
    expect(result.kit.header.connections).toEqual([{ from: "webcam", to: "computer", via: "USB-C" }]);
  });

  it("accepts a paste wrapped in a ``` code block, as agents reply", () => {
    expect(parseKit("```markdown\n" + SEED + "```\n").ok).toBe(true);
    expect(unwrapKitPaste("```\n" + SEED + "```")).toBe(SEED.trim() + "\n");
  });

  it("treats empty optional fields (YAML null) as not given", () => {
    expect(parseKit(withLine(/source_url: .*\n/, "source_url:\n")).ok).toBe(true);
  });
});

describe("parseKit: header rules", () => {
  it("names the field and says what to change", () => {
    const errors = errorsOf(withLine(/category: home/, "category: bathroom"));
    expect(errors).toContainEqual({ field: "category", message: expect.stringMatching(/one of: home, desk, kitchen/) });
  });

  it("enforces the format string and title, summary and made_by lengths", () => {
    expect(errorsOf(withLine(/format: hackshop-kit\/1/, "format: hackshop-kit/2")).map((e) => e.field)).toContain("format");
    expect(errorsOf(withLine(/title: .*/, "title: Hi")).map((e) => e.field)).toContain("title");
    expect(errorsOf(withLine(/title: .*/, `title: ${"x".repeat(81)}`)).map((e) => e.field)).toContain("title");
    expect(errorsOf(withLine(/summary: .*/, "summary: Too short.")).map((e) => e.field)).toContain("summary");
    expect(errorsOf(withLine(/made_by: .*/, `made_by: ${"y".repeat(41)}`)).map((e) => e.field)).toContain("made_by");
    expect(errorsOf(withLine(/build_time: .*/, `build_time: ${"z".repeat(41)}`)).map((e) => e.field)).toContain("build_time");
  });

  it("requires cost_usd min <= max and prices as numbers", () => {
    expect(errorsOf(withLine(/cost_usd: .*/, "cost_usd: { min: 90, max: 10 }")).map((e) => e.field)).toContain("cost_usd.max");
    const errors = errorsOf(withLine(/price_usd: 5\n/, "price_usd: \"$5\"\n"));
    expect(errors).toContainEqual({ field: "parts[0].price_usd", message: expect.stringMatching(/number of US dollars/) });
  });

  it("requires 1-40 parts with unique slug ids", () => {
    expect(errorsOf(withLine(/  - id: led\n/, "  - id: board\n"))).toContainEqual({
      field: "parts[2].id",
      message: expect.stringMatching(/already used by parts\[0\]/),
    });
    expect(errorsOf(withLine(/  - id: led\n/, "  - id: LED Strip\n")).map((e) => e.field)).toContain("parts[2].id");
    const many = Array.from({ length: 41 }, (_, i) => `  - id: p${i}\n    name: Part ${i}\n    qty: 1\n    role: Does a thing`).join("\n");
    const tooMany = SEED.replace(/parts:\n[\s\S]*?accounts:/, `parts:\n${many}\naccounts:`);
    expect(errorsOf(tooMany).map((e) => e.message)).toContain("Keep parts to 40 items or fewer.");
  });

  it("only allows http(s) URLs", () => {
    const errors = errorsOf(withLine(/url: https:\/\/www\.seeedstudio\.com\S*/, "url: javascript:alert(1)"));
    expect(errors).toContainEqual({ field: "parts[0].url", message: expect.stringMatching(/https:\/\//) });
    expect(errorsOf(withLine(/source_url: .*/, "source_url: ftp://example.com/x")).map((e) => e.field)).toContain("source_url");
  });

  it("requires connection ends to be part ids or short free names", () => {
    const errors = errorsOf(withLine(/    to: wifi\n/, "    to: the big cloud server in the other room\n"));
    expect(errors).toContainEqual({ field: "connections[3].to", message: expect.stringMatching(/isn't a part id/) });
    expect(parseKit(withLine(/    to: wifi\n/, "    to: phone\n")).ok).toBe(true);
  });

  it("reports YAML syntax errors with a line", () => {
    const errors = errorsOf(withLine(/title: .*/, "title: [unclosed"));
    expect(errors[0]!.field).toBe("header");
    expect(errors[0]!.message).toMatch(/doesn't parse/);
  });
});

describe("parseKit: body rules", () => {
  it("requires the four core sections", () => {
    const errors = errorsOf(SEED.replace(/## Safety and privacy[\s\S]*?(?=## Wiring)/, ""));
    expect(errors).toContainEqual({ field: "Safety and privacy", message: 'Add a "## Safety and privacy" section.' });
  });

  it("enforces section order", () => {
    const swapped = SEED.replace("## What it does", "## TEMP").replace("## How it works", "## What it does").replace("## TEMP", "## How it works");
    const errors = errorsOf(swapped);
    expect(errors.some((e) => /Move "## What it does" before "## How it works"/.test(e.message))).toBe(true);
    const tipsFirst = SEED.replace("## Tips", "## Tips_").replace("## Wiring", "## Tips").replace("## Tips_", "## Wiring");
    expect(errorsOf(tipsFirst).some((e) => /Move "## Wiring" before "## Tips"/.test(e.message))).toBe(true);
  });

  it("rejects unknown ## sections and stray text before the first section", () => {
    expect(errorsOf(SEED.replace("## Tips", "## Shopping")).some((e) => /isn't a kit section/.test(e.message))).toBe(true);
    expect(errorsOf(SEED.replace("---\n\n## What it does", "---\nHello there\n\n## What it does")).some((e) => /under a ## section/.test(e.message))).toBe(true);
  });

  it("needs each step to start with a bold name and end with a Check", () => {
    const noCheck = SEED.replace("   Check: the ESPHome dashboard shows the device online, and its log prints a soil voltage once a minute.\n", "");
    expect(errorsOf(noCheck)).toContainEqual({ field: "Steps", message: expect.stringMatching(/^Step 1: End with a line "Check:/) });
    const noBold = SEED.replace("1. **Flash the board.**", "1. Flash the board.");
    expect(errorsOf(noBold)).toContainEqual({ field: "Steps", message: expect.stringMatching(/^Step 1: Start with a bold short name/) });
  });

  it("rejects raw HTML, scripts, images and non-http links, but allows code", () => {
    const tips = (text: string) => SEED.replace("Capacitive sensors last longer", `${text}\n\nCapacitive sensors last longer`);
    for (const bad of ["<script>alert(1)</script>", '<img src="x" onerror="y">', "<div>hi</div>", "<!-- note -->", "![photo](https://example.com/a.png)", "[x](javascript:alert(1))", "[x](ftp://example.com)"]) {
      expect(parseKit(tips(bad)).ok, bad).toBe(false);
    }
    expect(parseKit(tips("Use `#include <Wire.h>` and `<br>` in code.\n\n```cpp\n#include <WiFi.h>\nint x = a < b;\n```")).ok).toBe(true);
    expect(parseKit(tips("See [ESPHome](https://esphome.io/).")).ok).toBe(true);
  });

  it("caps kit.md at 60,000 characters", () => {
    const errors = errorsOf(SEED + "\n" + "word ".repeat(13_000));
    expect(errors[0]!.message).toMatch(/under 60,000 characters/);
  });
});

describe("secrets and personal-details lint", () => {
  // Built from pieces so this file never contains a real-looking secret.
  const cases: Array<[string, string]> = [
    ["anthropic key", "sk-" + "ant-api03-" + "Abc123Def456Ghi789Jkl"],
    ["openai key", "sk-" + "proj-" + "A1b2C3d4E5f6G7h8I9j0"],
    ["github token", "ghp" + "_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"],
    ["slack token", "xox" + "b-1234567890-abcdefghij"],
    ["aws key", "AKIA" + "IOSFODNN7EXAMPLE"],
    ["bearer token", "Authorization: Bearer " + "abc123def456ghi789"],
    ["password", "password: " + "hunter22secret"],
    ["long hex secret", "token " + "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b"],
    ["long base64 secret", "key " + "Zm9vYmFyQmF6UXV4MTIzNDU2Nzg5MEFCQ0RFRkdISUpL"],
    ["jwt", "eyJ" + "hbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U"],
    ["email", "Ask " + "someone" + "@" + "example.com for help"],
    ["ipv4", "Open http://" + "192.168.1.42" + "/ in a browser"],
    ["ipv6", "Point it at " + "fe80::1ff:fe23:4567:890a"],
    ["mac address", "The board's MAC is " + "AA:BB:CC:11:22:33"],
    ["google private calendar", "https://calendar.google.com/calendar/ical/" + "abc%40group.calendar.google.com/private-0123/basic.ics"],
    ["webcal", "webcal://" + "p01-caldav.icloud.com/published/2/abc"],
    ["slack webhook", "https://hooks.slack.com/services/" + "T000/B000/XXXX"],
    ["discord webhook", "https://discord.com/api/webhooks/" + "123/abc"],
    ["home assistant webhook", "http://homeassistant.local:8123/api/webhook/" + "front-door-abc123"],
  ];

  for (const [name, text] of cases) {
    it(`rejects a kit containing ${name}`, () => {
      expect(lintKitText(text).length, name).toBeGreaterThan(0);
      const leaky = SEED.replace("Capacitive sensors last longer", `${text}\n\nCapacitive sensors last longer`);
      const errors = errorsOf(leaky);
      const lint = errors.filter((e) => e.field === "kit");
      expect(lint.length, name).toBeGreaterThan(0);
      expect(lint[0]!.line).toBeGreaterThan(0);
      // The message points at the line but never repeats the secret.
      expect(lint[0]!.message).not.toContain(text.slice(-10));
    });
  }

  it("leaves ordinary kit text alone", () => {
    const ok = [
      "Set the time to 12:30:45 and the version to 1.2.3.",
      "Clone git@github.com:esphome/esphome.git",
      "Buy from https://www.amazon.com/Mini-Projector-Bluetooth-Portable-Compatible/dp/B0CK1234XY",
      "Pinned at https://github.com/esphome/esphome/commit/9f86d081884c7d659a2feaa0c55ad015a3bf4f1b",
      "Set api_key: <your key> and password: YOUR_PASSWORD in secrets.yaml",
      "Authorization: Bearer <your token>",
      "Loopback is 127.0.0.1.",
    ];
    for (const line of ok) expect(lintKitText(line), line).toEqual([]);
  });
});

describe("slugifyTitle", () => {
  it("makes short lowercase slugs", () => {
    expect(slugifyTitle("Homework & Soldering Desk Helper!")).toBe("homework-soldering-desk-helper");
    expect(slugifyTitle("Café crème")).toBe("cafe-creme");
    expect(slugifyTitle("!!!")).toBe("kit");
    expect(slugifyTitle("x".repeat(100)).length).toBe(60);
  });
});
