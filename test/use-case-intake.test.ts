import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { loadCatalog } from "../src/catalog/load.js";
import { allInStock } from "./helpers/stock.js";
import {
  INTAKE_FLOW,
  INTAKE_QUESTIONS,
  USE_CASE_QUESTION,
  intakeStatus,
} from "../src/core/plan-gadget.js";
import { getCorePrompt } from "../src/core/resources.js";
import { executeCoreTool, intakeGadget } from "../src/core/tools.js";
import { USE_CASES, USE_CASE_SLUGS, inferUseCase } from "../src/core/use-cases.js";
import { setLoadedPlatforms } from "../src/platforms/index.js";
import { Platforms } from "../src/platforms/schema.js";
import { createToolRunner } from "../src/server.js";
import { planGadget, planGadgetInput } from "../src/tools/plan_gadget.js";
import { POST as planPost, GET as planGet } from "../site/app/api/plan/route";
import { loadCoreContext } from "../site/lib/mcp/context";
import { USE_CASES as SITE_USE_CASES } from "../site/lib/uses/data";

const root = process.cwd();
const read = (...parts: string[]) => readFileSync(join(root, ...parts), "utf8");
const { devices } = loadCatalog();
const platforms = Platforms.parse(JSON.parse(read("platforms.json")));
const SITE = "https://www.hackshop.dev";

function run(input: unknown) {
  // Needs, size and price only; test/plan-stock.test.ts covers sold-out boards.
  return planGadget(planGadgetInput.parse(input), allInStock(devices));
}

beforeAll(() => setLoadedPlatforms(platforms));

describe("use-case-first intake", () => {
  it("asks what the person wants their AI to do before any hardware question", () => {
    expect(USE_CASE_QUESTION.id).toBe("use_case");
    expect(USE_CASE_QUESTION.question).toBe("What do you want your AI to do for you?");
    expect(USE_CASE_QUESTION.question_ja).toBe("AIに何をしてほしいですか？");
    expect(INTAKE_FLOW.map((question) => question.id)).toEqual(["use_case", "size", "interaction", "sensing", "budget"]);
    // The four hardware questions are unchanged for the site planner and old callers.
    expect(INTAKE_QUESTIONS.map((question) => question.id)).toEqual(["size", "interaction", "sensing", "budget"]);
    expect(USE_CASE_QUESTION.options.map((option) => option.value)).toEqual([...USE_CASE_SLUGS, "something-else"]);
    for (const option of USE_CASE_QUESTION.options) {
      expect(option.label_ja, option.value).toBeTruthy();
    }
  });

  it("keeps the core use-case table in step with the /uses pages", () => {
    const slugs = JSON.parse(read("site", "lib", "uses", "slugs.json")) as string[];
    expect([...USE_CASE_SLUGS]).toEqual(slugs);
    const ids = new Set(devices.map((device) => device.id));
    for (const useCase of USE_CASES) {
      const page = SITE_USE_CASES.find((candidate) => candidate.slug === useCase.slug);
      expect(page, useCase.slug).toBeDefined();
      expect(useCase.featured_device_id, useCase.slug).toBe(page!.featured);
      expect(ids.has(useCase.featured_device_id), useCase.featured_device_id).toBe(true);
    }
  });

  it("intake_gadget returns the use-case question first with each page and featured board", () => {
    const out = intakeGadget();
    expect(out.questions.map((question) => question.id)).toEqual(["use_case", "size", "interaction", "sensing", "budget"]);
    expect(out.instruction).toMatch(/^Start with what the human wants their AI to do/);
    expect(out.instruction).toMatch(/`use_case`/);
    expect(out.use_cases.map((useCase) => useCase.slug)).toEqual([...USE_CASE_SLUGS]);
    const fridge = out.use_cases.find((useCase) => useCase.slug === "fridge-calendar")!;
    expect(fridge).toMatchObject({
      page_url: `${SITE}/uses/fridge-calendar`,
      page_url_ja: `${SITE}/ja/uses/fridge-calendar`,
      featured: { device_id: "seeed-reterminal-e1001", build_page_url: `${SITE}/build/seeed-reterminal-e1001` },
    });
    expect(out.answers_shape.use_case).toEqual([...USE_CASE_SLUGS, "something-else"]);
    expect(out.example.arguments).toMatchObject({ use_case: "desk-buddy" });

    const hosted = executeCoreTool("intake_gadget", {}, loadCoreContext());
    expect(hosted.isError).toBeFalsy();
    const hostedOut = (hosted as { output: typeof out }).output;
    expect(hostedOut.use_cases.find((useCase) => useCase.slug === "desk-buddy")?.featured.name).toBe("M5Stack CoreS3");
  });

  it("plan_gadget({}) asks the use-case question first", () => {
    const out = run({});
    expect(out.intake.missing).toEqual(["use_case", "size", "interaction", "sensing", "budget"]);
    expect(out.questions[0]?.id).toBe("use_case");
    expect(out.use_case).toBeNull();
  });

  it("maps a chosen use case to its page and featured board and seeds the plan", () => {
    const expected: Record<string, { size: string; first: string }> = {
      "fridge-calendar": { size: "wall", first: "seeed-reterminal-e1001" },
      "desk-buddy": { size: "desk", first: "m5stack-cores3" },
      "ai-charm": { size: "pocket", first: "waveshare-esp32-s3-touch-amoled-1-75c" },
      "muse-stopwatch": { size: "pocket", first: "m5stack-stopwatch" },
      "claude-lamp": { size: "desk", first: "m5stack-stickc-plus2" },
      "push-to-talk-remote": { size: "pocket", first: "m5stack-sticks3" },
    };
    for (const [slug, want] of Object.entries(expected)) {
      const out = run({ use_case: slug });
      expect(out.use_case, slug).toMatchObject({
        slug,
        matched_from: "input",
        page_url: `${SITE}/uses/${slug}`,
        page_url_ja: `${SITE}/ja/uses/${slug}`,
        featured: { device_id: want.first },
      });
      expect(out.inferred_size, slug).toBe(want.size);
      expect(out.picks[0]?.device_id, slug).toBe(want.first);
      expect(out.intake.missing, slug).not.toContain("use_case");
      expect(out.intake.missing, slug).not.toContain("size");
      expect(out.agent_hints.join(" "), slug).toContain(`${SITE}/uses/${slug}`);
    }
    // Boards the planner doesn't offer link to their /devices page and say why they're missing.
    for (const slug of ["pocket-muse-phone", "agent-status-board", "plane-radar", "touchscreen-chess"]) {
      const out = run({ use_case: slug });
      expect(out.use_case?.featured.build_page_url, slug).toMatch(new RegExp(`^${SITE}/devices/`));
      expect(out.picks.some((pick) => pick.device_id === out.use_case?.featured.device_id), slug).toBe(false);
      expect(out.agent_hints.join(" "), slug).toMatch(/planner doesn't offer it/);
      expect(out.agent_hints.join(" "), slug).not.toMatch(/another answer ruled it out/);
    }
    for (const [slug, first] of [["room-air-sensor", "seeed-sensecap-indicator"], ["morning-printer", "raspberry-pi-zero-2w"]] as const) {
      const out = run({ use_case: slug });
      expect(out.use_case?.featured.build_page_url, slug).toBe(`${SITE}/build/${first}`);
      expect(out.picks.map((pick) => pick.device_id), slug).toContain(first);
    }
    // The use case answers where it lives and how you talk to it; the rest is still asked.
    expect(run({ use_case: "desk-buddy" }).intake.missing).toEqual(["sensing", "budget"]);
  });

  it("routes the old Echo use case to the firmware path, not a new board", () => {
    const out = run({ use_case: "old-echo-muse-speaker" });
    expect(out.use_case?.featured.device_id).toBe("amazon-echo-show-5-2nd-gen-techo5");
    expect(out.out_of_scope).toContain("device-reuse");
    const firmware = out.see_also.tools.find((tool) => tool.tool === "find_firmware_playbooks");
    expect(firmware).toBeDefined();
  });

  it("lets later answers and explicit fields refine a use case", () => {
    const out = run({ use_case: "desk-buddy", answers: { sensing: "camera", budget: "under-100" } });
    expect(out.intake).toMatchObject({ complete: true, missing: [] });
    expect(out.inferred_needs).toEqual(expect.arrayContaining(["voice", "camera"]));
    expect(out.budget_usd).toBe(100);
    // A camera is a hard need the CoreS3 can't meet, so the featured board doesn't jump the queue.
    expect(out.picks[0]?.needs_met).toContain("camera");
    const pocket = run({ use_case: "desk-buddy", size: "pocket" });
    expect(pocket.inferred_size).toBe("pocket");
  });

  it("accepts the use case inside answers too, and 'something-else'", () => {
    const viaAnswers = run({ answers: { use_case: "fridge-calendar" } });
    expect(viaAnswers.use_case?.slug).toBe("fridge-calendar");
    const other = run({ use_case: "something-else" });
    expect(other.use_case).toBeNull();
    expect(other.intake.missing).not.toContain("use_case");
    expect(other.agent_hints.join(" ")).toMatch(/own words/);
  });

  it("rejects an unknown use case with the valid slugs", async () => {
    const runTool = createToolRunner({ devices, platforms });
    const result = await runTool("plan_gadget", { use_case: "toaster" });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/use_case/);
    expect(result.text).toMatch(/fridge-calendar/);
  });

  it("suggests a use case from the idea in English or Japanese without changing the plan", () => {
    const cases: Array<[string, string | null]> = [
      ["a family calendar on the fridge", "fridge-calendar"],
      ["冷蔵庫に家族の予定を表示したい", "fridge-calendar"],
      ["a Stack-chan style desk buddy", "desk-buddy"],
      ["スタックチャンみたいな机の相棒", "desk-buddy"],
      ["a tiny AI charm for my keychain", "ai-charm"],
      ["キーホルダーにAIを付けたい", "ai-charm"],
      ["Muse on the M5Stack StopWatch", "muse-stopwatch"],
      ["ストップウォッチでMuseを使いたい", "muse-stopwatch"],
      ["a lamp that lights up when Claude needs me", "claude-lamp"],
      ["Claudeに呼ばれたら光るランプ", "claude-lamp"],
      ["a push-to-talk remote", "push-to-talk-remote"],
      ["ボタンひとつで話せるリモコン", "push-to-talk-remote"],
      ["reuse my old Echo Show as a Muse speaker", "old-echo-muse-speaker"],
      ["古いEchoをMuseのスピーカーにしたい", "old-echo-muse-speaker"],
      ["a CO2 monitor for my office", "room-air-sensor"],
      ["部屋の二酸化炭素を見たい", "room-air-sensor"],
      ["a pocket Muse phone on the ESP32-P4", "pocket-muse-phone"],
      ["a thermal printer that prints my day", "morning-printer"],
      ["レシートプリンターで朝の予定を印刷", "morning-printer"],
      ["an LED matrix status board for my Claude Code agents", "agent-status-board"],
      ["a radar of the planes flying over my house", "plane-radar"],
      ["家の上を飛ぶ飛行機を表示したい", "plane-radar"],
      ["chess on a cheap touch screen", "touchscreen-chess"],
      ["タッチ画面でチェスをしたい", "touchscreen-chess"],
      ["a reading lamp for my bedroom", null],
    ];
    for (const [idea, slug] of cases) expect(inferUseCase(idea), idea).toBe(slug);

    const idea = "a family calendar on the fridge";
    const out = run({ idea });
    expect(out.use_case).toMatchObject({ slug: "fridge-calendar", matched_from: "idea" });
    // A suggestion only: the same picks as before use cases existed.
    expect(out.inferred_needs).not.toContain("e-ink");
  });

  it("counts the idea, a use case or full hardware answers as answering the first question", () => {
    expect(intakeStatus({ size: "any" }).missing[0]).toBe("use_case");
    expect(intakeStatus({ size: "any", idea: "a desk buddy" }).missing).not.toContain("use_case");
    expect(intakeStatus({ size: "desk", needs: ["voice"], budget_usd: 60 })).toEqual({ complete: true, missing: [] });
  });

  it("/api/plan takes use_case in POST and GET", async () => {
    const post = await planPost(new Request(`${SITE}/api/plan`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.41" },
      body: JSON.stringify({ use_case: "muse-stopwatch" }),
    }));
    expect(post.status).toBe(200);
    expect((await post.json()).use_case.slug).toBe("muse-stopwatch");
    const get = await planGet(new Request(`${SITE}/api/plan?use_case=claude-lamp`, {
      headers: { "X-Forwarded-For": "198.51.100.42" },
    }));
    expect((await get.json()).use_case.slug).toBe("claude-lamp");
  });

  it("the plan-muse-gadget prompt starts from what the person wants, and idea is optional", () => {
    const prompt = getCorePrompt("plan-muse-gadget", {})!;
    const text = prompt.messages[0]!.content.text;
    expect(text).toContain("What do you want your AI to do for you?");
    expect(text).toContain(`${SITE}/uses`);
    expect(text.indexOf("What do you want your AI to do")).toBeLessThan(text.indexOf("plan_gadget"));
    expect(text).toMatch(/`use_case`/);
  });

  it("server instructions tell agents to ask the use-case question first", () => {
    for (const file of [read("src", "server.ts"), read("site", "lib", "mcp", "server.ts")]) {
      expect(file).toMatch(/first ask what the human wants their AI to do/);
      expect(file).toMatch(/use_case/);
    }
  });
});
