import * as planner from "@/lib/plan-api";
import * as privacy from "@/lib/analytics-context";
import { afterEach, describe, expect, it, vi } from "vitest";
import { track } from "@/lib/analytics";
import * as nav from "@/lib/ui/nav-analytics";
import { POST } from "../site/app/api/plan/route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function browser(path: string, options: { domain?: string; gpc?: boolean; dnt?: string; optOut?: boolean; referrer?: string } = {}) {
  const gtag = vi.fn();
  const location = new URL("https://" + (options.domain ?? "www.hackshop.dev") + path);
  const self = { location, gtag, "ga-disable-G-VWF1CCVR6T": options.optOut };
  vi.stubGlobal("window", self);
  vi.stubGlobal("document", { referrer: options.referrer ?? "" });
  vi.stubGlobal("navigator", { globalPrivacyControl: options.gpc, doNotTrack: options.dnt });
  return self;
}

describe("Production-only actions", () => {
  it.each([
    ["/?pb_traffic_type=qa", {}], ["/?utm_source=portfolio_brain_qa", {}], ["/?qa=true", {}],
    ["/?internal_qa=1", {}], ["/", { domain: "preview.vercel.app" }],
    ["/", { gpc: true }], ["/", { dnt: "1" }], ["/", { optOut: true }],
  ] as const)("keeps %s %j out of marketing events", (path, options) => {
    const { gtag } = browser(path, options);
    track("plan_submitted", { answers: 2 });
    expect(gtag).not.toHaveBeenCalled();
  });
  it("attaches structured acquisition without idea text, private IDs, campaign text or pasted links", () => {
    const { gtag } = browser("/ja/projects/private-id?idea=private&utm_campaign=secret", { referrer: "https://www.google.co.jp/search?q=private" });
    track("project_saved", { device_id: "m5stack-sticks3", source: "board_page", idea: "sensitive", filename: "private.md", email: "me@example.org" });
    const props = gtag.mock.calls[0][2];
    expect(props).toMatchObject({ device_id: "m5stack-sticks3", cta_surface: "board_page", first_source: "google", latest_source: "google" });
    expect(JSON.stringify(props)).not.toMatch(/secret|private|example.org|sensitive/);
  });
  it("retains the first source when a share brings a returning visitor back", () => {
    const win = browser("/ja", { referrer: "https://t.co/abc" });
    const storage = new Map<string, string>();
    Object.assign(win, { localStorage: { getItem: (key: string) => storage.get(key), setItem: (key: string, v: string) => storage.set(key,v) } });
    track("plan_submitted");
    win.location.search = "?utm_source=hackshop_share&utm_medium=referral&utm_campaign=build";
    track("plan_results_shown");
    expect(win.gtag.mock.calls[1][2]).toMatchObject({ first_source: "x", latest_source: "hackshop_share", latest_campaign: "build" });
  });
});

describe("One retailer event for normal and middle clicks", () => {
  it("classifies shop links across languages and keeps href, queries and private project paths out", () => {
    expect(nav).toHaveProperty("sellerClick");
    const result = nav.sellerClick("https://www.switch-science.com/products/1234?tag=private", "/ja/projects/private-uuid", "m5stack-stopwatch");
    expect(result).toEqual({ seller: "switch_science", locale: "ja", section: "projects", device_id: "m5stack-stopwatch" });
    expect(nav.sellerClick("https://shop.m5stack.com/products/abc", "/muse/stopwatch")).toMatchObject({ seller: "m5stack", locale: "en", section: "muse" });
    expect(nav.sellerClick("https://www.amazon.com/s?k=private", "/test")).toEqual({ seller: "amazon", locale: "en", section: "other" });
  });
  it("excludes docs, non-product pages, lookalike sellers, credentials and protocol tricks", () => {
    expect(nav).toHaveProperty("sellerClick");
    for (const link of ["https://www.waveshare.com/wiki/Board", "https://docs.m5stack.com/", "https://www.amazon.com.evil.test/",
      "https://github.com/meta", "https://user:token@www.amazon.com/dp/x", "https://www.raspberrypi.com/documentation/",
      "mailto:name@shop.m5stack.com", "//www.waveshare.com/product.htm", "/store"]) {
      expect(nav.sellerClick(link, "/ja/build/id"), link).toBeNull();
    }
  });
});

describe("Planner acquisition", () => {
  it("marks browser QA without sending a personalized page URL", async () => {
    browser("/?pb_traffic_type=qa&idea=secret");
    const fetchSpy = vi.fn().mockResolvedValue(Response.json({ picks: [] }));
    vi.stubGlobal("fetch", fetchSpy);
    await planner.requestPlan({ idea: "desk clock" });
    expect(fetchSpy.mock.calls[0][1].headers).toHaveProperty("X-Hackshop-QA", "1");
    expect(JSON.stringify(fetchSpy.mock.calls[0][1].headers)).not.toContain("secret");
  });
  it("flags QA on server requests and omits it from GA4", async () => {
    vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_test_plan");
    vi.stubEnv("GA_MEASUREMENT_PROTOCOL_API_SECRET", "test");
    const fetchSpy = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchSpy);
    const res = await POST(new Request("https://www.hackshop.dev/api/plan?pb_traffic_type=qa", { method:"POST", body: JSON.stringify({idea:"desk clock"}) }));
    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledOnce();
    const properties = JSON.parse(fetchSpy.mock.calls[0][1].body).properties;
    expect(properties).toMatchObject({ qa_traffic: true, is_internal: true });
    expect(JSON.stringify(properties)).not.toContain("desk clock");
  });
  it.each(["sec-gpc","dnt"])("honors %s without changing the actual recommendations", async header => {
    vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_test_plan");
    const fetchSpy = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchSpy);
    const res = await POST(new Request("https://www.hackshop.dev/api/plan", { method:"POST", headers: { [header]: "1" }, body: JSON.stringify({idea:"desk clock"}) }));
    expect((await res.json()).picks.length).toBeGreaterThan(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});


it("scrubs SDK page data and nested initial URL, referrer, text and exception properties before capture", () => {
  browser("/ja/projects/private?idea=private");
  expect(privacy).toHaveProperty("filterBrowserCapture");
  const filtered = privacy.filterBrowserCapture({
    event: "$pageview", uuid: "qa",
    properties: {
      $current_url: "https://www.hackshop.dev/ja/projects/private?idea=private",
      $pathname: "/ja/projects/private", $referrer: "https://www.google.co.jp/?q=private",
      $initial_current_url: "https://www.hackshop.dev/?idea=private",
      $title: "private", $session_id: "known", $exception_list: [{ value: "private" }],
      $elements: [{ text: "private" }], utm_term: "private", $search_engine: "google",
      $set: { $initial_pathname: "/projects/private" }, $session_entry_url: "https://www.hackshop.dev/projects/private",
    },
    $set_once: { $initial_current_url: "https://www.hackshop.dev/?idea=private" },
  });
  expect(filtered?.properties).toMatchObject({ $session_id: "known", $pathname: "/ja/projects", $referrer: "https://www.google.co.jp/" });
  expect(JSON.stringify(filtered)).not.toContain("private");
  expect(privacy.filterBrowserCapture({ event: "$autocapture", uuid: "qa", properties: { $el_text: "private" } })).toBeNull();
});

const address = (path: string) => privacy.googleAddress(new URL("https://www.hackshop.dev" + path));

it("keeps Google's tag off private pages", () => {
  for (const path of ["/inventory", "/ideas/abc", "/ja/search?q=test", "/kits/new", "/contact", "/sign-in", "/something-else/secret"]) {
    expect(address(path), path).toBeNull();
  }
});

it("counts saved builds without their id", () => {
  for (const path of ["/projects", "/projects/abc", "/projects/abc?token=1#step-2"]) {
    expect(address(path), path).toBe("https://www.hackshop.dev/projects");
  }
  expect(address("/ja/projects/abc")).toBe("https://www.hackshop.dev/ja/projects");
});

it.each([
  ["/ja/resources/muse-battery-shouhi?utm_source=x&utm_campaign=uses_ai-charm", "/ja/resources/muse-battery-shouhi?utm_source=x&utm_campaign=uses_ai-charm"],
  ["/muse/stopwatch?utm_source=facebook&utm_medium=social&fbclid=abc", "/muse/stopwatch?utm_source=facebook&utm_medium=social"],
  ["/muse/stopwatch?gclid=abc&srsltid=def&hl=ja-JP", "/muse/stopwatch"],
  ["/builds/muse-desk-orb", "/builds/muse-desk-orb"],
  ["/muse/stopwatch#quickstart", "/muse/stopwatch#quickstart"],
  ["/?idea=hello&utm_source=email@example.com&utm_campaign=secret&constructor=x#token=value", "/"],
])("counts %s as %s", (path, expected) => {
  expect(address(path)).toBe("https://www.hackshop.dev" + expected);
});

it("classifies a QA entry before hydration even when PostHog is unavailable", async () => {
  const win = browser("/ja/tools/does-my-board-run-muse?q=K150&qa=1");
  const dict = new Map<string, string>();
  Object.assign(win, { sessionStorage: { setItem: (k: string, v: string) => dict.set(k, v), getItem: (k: string) => dict.get(k) } });
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN", "");
  await import("../site/instrumentation-client");
  win.location.search = "?board=sticks3";
  track("board_checker_result_viewed", { status: "supported", entry: "link" });
  expect(win.gtag).not.toHaveBeenCalled();
  expect(dict.get("hackshop:qa")).toBe("1");
});

it("keeps QA in this document when storage is blocked without affecting another tab", () => {
  const win = browser("/tools/does-my-board-run-muse?board=sticks3&pb_traffic_type=qa");
  Object.defineProperty(win, "sessionStorage", { get: () => { throw new Error("blocked"); } });
  expect(privacy.isQaSession()).toBe(true);
  win.location.search = "";
  track("plan_preview_clicked");
  expect(win.gtag).not.toHaveBeenCalled();
  const regular = browser("/tools/does-my-board-run-muse?board=sticks3");
  track("plan_preview_clicked");
  expect(regular.gtag).toHaveBeenCalledOnce();
});

it("keeps QA classification in this tab when internal navigation strips the marker", () => {
  const win = browser("/?pb_traffic_type=qa");
  const dict = new Map<string,string>();
  Object.assign(win, { sessionStorage: { setItem: (k: string, v: string) => dict.set(k, v), getItem: (k: string) => dict.get(k) } });
  track("plan_submitted");
  win.location.search = "";
  track("plan_results_shown");
  expect(win.gtag).not.toHaveBeenCalled();
});

it("reports structured planner failures without posting server errors or prompts to analytics", async () => {
  browser("/");
  for (const [status, code] of [[400, "input"], [429, "rate_limit"], [503, "server"]] as const) {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "untrusted user input" }, { status })));
    const err = await planner.requestPlan({idea:"desk voice"}).catch((error: unknown) => error);
    expect(err).toMatchObject({ reason: code });
  }
});

it("keeps the actual campaign after internal navigation, even with an external document referrer", () => {
  const win = browser("/ja/uses/ai-charm?utm_source=hackshop_share&utm_campaign=uses", { referrer: "https://t.co/external" });
  const storage = new Map<string, string>();
  Object.assign(win, { localStorage: { getItem: (key: string) => storage.get(key), setItem: (key: string, v: string) => storage.set(key,v) } });
  track("use_case_viewed");
  win.location.href = "https://www.hackshop.dev/ja/build/raspberry-pi-4b";
  track("project_saved");
  expect(win.gtag.mock.calls[1][2]).toMatchObject({ first_source: "hackshop_share", latest_source: "hackshop_share", latest_campaign: "uses" });
});

it("guards private History API changes before navigation on browsers without Navigation API", () => {
  expect(privacy).toHaveProperty("guardHistory");
  const observed: string[] = [];
  const url = "https://www.hackshop.dev/";
  const history = {
    pushState: (_state: unknown, _unused: string, route?: string | URL | null) => observed.push(String(route)),
    replaceState: (_state: unknown, _unused: string, route?: string | URL | null) => observed.push(String(route)),
  };
  const original = history.pushState;
  const remove = privacy.guardHistory(history, (route) => {
    if (!privacy.googleAddress(new URL(route, url))) observed.push("suppressed");
  });
  history.pushState({}, "", "/muse/stopwatch");
  history.replaceState(null, "", "/ja/ideas/secret");
  expect(observed).toEqual(["/muse/stopwatch", "suppressed", "/ja/ideas/secret"]);
  remove();
  expect(history.pushState).toBe(original);
});

it("recognizes a ChatGPT referral with the standard tagged source and no Referer header", () => {
  const { gtag } = browser("/?utm_source=chatgpt.com");
  track("plan_submitted");
  expect(gtag.mock.calls[0][2]).toMatchObject({ first_source:"chatgpt",latest_source:"chatgpt" });
});

it("retains the fixed share campaign when a reader follows a Muse example link", () => {
  const win = browser("/ja/use-cases/muse-assistant?utm_source=hackshop_share&utm_medium=referral&utm_campaign=muse_example#reply-charm");
  track("muse_example_viewed");
  expect(win.gtag.mock.calls[0][2]).toMatchObject({
    first_source: "hackshop_share", first_campaign: "muse_example",
    latest_source: "hackshop_share", latest_campaign: "muse_example",
  });
  expect(JSON.stringify(win.gtag.mock.calls)).not.toContain("#reply-charm");
});

it("recognizes each catalog purchase URL without counting vendor docs", async () => {
  const catalog = (await import("../catalog.json")).default;
  for (const row of catalog) {
    if (!("buy_url" in row) || !row.buy_url) continue;
    expect(nav.sellerClick(row.buy_url, "/build/" + row.id, row.id), row.id).toMatchObject({ device_id: row.id });
  }
  for (const href of ["https://www.home-assistant.io/blog/news", "https://www.home-assistant.io/integrations/x", "https://aipi.com/faq"]) {
    expect(nav.sellerClick(href, "/muse")).toBeNull();
  }
});

it("counts each visible action once per page and product without disclosing the link", () => {
  const report = vi.fn();
  const exposure = nav.visibleActions(report, "/ja/projects/private-id");
  const item = { "data-shop-device": "m5stack-sticks3", href: "https://akizukidenshi.com/catalog/g/123?token=private" };
  const tag = (attributes: Record<string, string>) => ({ getAttribute: (k: string) => attributes[k] ?? null });
  exposure(tag(item), 0.01);
  expect(report).not.toHaveBeenCalled();
  exposure(tag(item), 0.75);
  exposure(tag(item), 1);
  exposure(tag({ ...item, "data-shop-device": "m5stack-stopwatch" }), 1);
  exposure(tag({ "data-public-share": "build" }), 1);
  exposure(tag({ "data-public-share": "build" }), 1);
  exposure(tag({ "data-public-share": "private" }), 1);
  expect(report.mock.calls).toEqual([
    ["seller_link_viewed", { seller: "akizuki", locale: "ja", section: "projects", device_id: "m5stack-sticks3" }],
    ["seller_link_viewed", { seller: "akizuki", locale: "ja", section: "projects", device_id: "m5stack-stopwatch" }],
    ["share_control_viewed", { surface: "build", locale: "ja" }],
  ]);
  expect(JSON.stringify(report.mock.calls)).not.toMatch(/private|token|akizukidenshi/);
});

it("counts only recognized Japanese guide choices and their real exposure", () => {
  const path = "/ja/resources/muse-battery-shouhi";
  expect(nav.guideChoice(path, "/ja/uses/ai-charm")).toEqual({ locale: "ja", guide: "battery", choice: "charm_build" });
  expect(nav.guideChoice(path, "#phone")).toMatchObject({ choice: "phone" });
  expect(nav.guideChoice("/ja/projects/private", "#phone")).toBeNull();
  expect(nav.guideChoice(path, "/ja/uses/ai-charm?notes=secret")).toBeNull();
  expect(nav.guideChoice(path, "#private-id")).toBeNull();
  const send = vi.fn();
  const report = nav.visibleActions(send, path);
  const element = { getAttribute: (attr: string) => attr === "data-guide-nav" ? "battery" : null };
  report(element, 0.49);
  expect(send).not.toHaveBeenCalled();
  report(element, 1);
  report(element, 0.72);
  expect(send).toHaveBeenCalledOnce();
  expect(send).toHaveBeenCalledWith("guide_shortcuts_viewed", { guide: "battery", locale: "ja" });
});
it("reports a fixed model choice for the round board guide", () => {
  const page = "/ja/resources/muse-charm-jisaku";
  expect(nav.guideChoice(page, "#model")).toEqual({ locale: "ja", guide: "charm", choice: "model" });
  expect(nav.guideChoice(page, "#model-input-123")).toBeNull();
  expect(nav.guideChoice("/ja/resources/muse-battery-shouhi", "#model")).toBeNull();
});
it("keeps public use case guides measurable without including reader input", () => {
  const path = "/ja/use-cases/print-your-calendar";
  const send = vi.fn();
  const view = nav.visibleActions(send, path);
  view({ getAttribute: k => k === "data-public-share" ? "use-cases" : null }, 1);
  view({ getAttribute: k => k === "data-agenda-preview" ? "yes" : null }, 1);
  view({ getAttribute: k => k === "data-agenda-preview" ? "yes" : null }, 1);
  expect(send.mock.calls).toEqual([
    ["share_control_viewed", { locale: "ja", surface: "use-cases" }],
    ["agenda_preview_viewed", { locale: "ja" }],
  ]);
  const win = browser(path + "?utm_source=hackshop_share&utm_medium=referral&utm_campaign=use-cases");
  track("agenda_print_requested", { locale: "ja", paper: "sheet" });
  expect(win.gtag.mock.calls[0][2]).toMatchObject({ latest_source: "hackshop_share", latest_campaign: "use-cases" });
});

it.each(["en", "ja"])("counts the visible %s Echo control once without implying playback", locale => {
  const root = (locale === "ja" ? "/ja" : "") + "/use-cases/";
  const send = vi.fn();
  const visible = nav.visibleActions(send, root + "reuse-an-echo");
  const play = { getAttribute: (key: string) => key === "data-play-tone" ? "" : null };
  nav.visibleActions(send, root + "unrelated")(play, 1);
  visible(play, 0.49);
  visible({ getAttribute: () => null }, 1);
  expect(send).not.toHaveBeenCalled();
  visible(play, 0.5);
  visible(play, 1);
  expect(send.mock.calls).toEqual([["speaker_test_viewed", { locale }]]);
});

it("gives Japanese readers a direct route to the question they searched for", () => {
  expect(nav.guideChoice("/ja/resources/muse-battery-shouhi", "/ja/resources/muse-charm-jisaku")).toMatchObject({ choice: "charm_guide" });
  const starter = "/ja/resources/muse-gadgets-hajimekata";
  for (const [href, choice] of [
    ["/ja/use-cases/muse-assistant#compare", "by_task"],
    ["/ja/tools/does-my-board-run-muse", "compatibility"],
    ["#settings", "settings"],
    ["#pairing", "pairing"],
    ["/ja/uses/ai-charm", "charm_build"],
  ]) {
    expect(nav.guideChoice(starter, href)).toEqual({ locale: "ja", guide: "starter", choice });
  }
});

it.each(["gadgets", "models", "devices", "inside_hackshop"])("preserves fixed directory campaign %s while omitting arbitrary content", campaign => {
  const win = browser("/ja/models/brilliant-labs-halo?utm_source=x&utm_campaign=" + campaign + "&utm_content=private#drawing=microdisplay");
  track("board_drawing_opened", { entry: "link", locale: "ja" });
  expect(privacy.googleAddress(win.location)).toBe("https://www.hackshop.dev/ja/models/brilliant-labs-halo?utm_source=x&utm_campaign=" + campaign);
  win.location.href = "https://www.hackshop.dev/ja/gadgets";
  track("directory_device_opened", { entry: "card" });
  expect(win.gtag.mock.calls[1][2]).toMatchObject({ first_source: "x", first_campaign: campaign, latest_campaign: campaign, entry: "card" });
  expect(JSON.stringify(win.gtag.mock.calls)).not.toMatch(/private|microdisplay/);
});
