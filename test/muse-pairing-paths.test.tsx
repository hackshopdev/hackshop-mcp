import { describe, it, expect, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import English from "../site/app/(en)/muse/page";
import Japanese from "../site/app/ja/muse/page";
import { TEMPLATES } from "@/lib/templates";
import { buildPlanForProject } from "@/lib/build-plan-data";
import { createProjectFromPlan } from "@/lib/projects/build";
import { matchingBuild } from "@/lib/ui/project-summary";
import { previewClick, sellerOffer } from "@/lib/ui/nav-analytics";
import { getMusePageData } from "@/lib/muse-page";
import originals from "../site/lib/japanese/originals.json";

vi.mock("server-only", () => ({}));
vi.mock("@/components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("@/components/SiteFooter", () => ({ SiteFooter: () => null }));
vi.mock("@/components/GadgetPlanner", () => ({ GadgetPlanner: () => null }));
vi.mock("@/components/TellMyAgent", () => ({ TellMyAgent: () => null }));
vi.mock("@/components/StartBuildButton", () => ({
  StartBuildButton: (props: { locale: string; source: string; deviceId: string; projectName: string; idea: string }) =>
    createElement("button", { "data-action": [props.source, props.locale, props.deviceId].join("/"),
      "data-translated": /[ぁ-んァ-ン一-龯]/.test(props.projectName) && /[ぁ-んァ-ン一-龯]/.test(props.idea) }, props.projectName),
}));

const anchors = ["build", "caveats", "difficulty-legend", "faq", "print", "sources", "templates",
  "terms", "linux-possible", "pairing", "pairing-esp32", "pairing-screen", "pairing-linux", "pairing-reconnect"];
const copies = {
  en: renderToStaticMarkup(createElement(English)),
  ja: renderToStaticMarkup(createElement(Japanese)),
};

describe.each(["ja", "en"] as const)("Muse deep links in %s", locale => {
  const html = copies[locale];
  const base = locale === "ja" ? "/ja" : "";
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
  it("lands once on each shared section and exposes the two shortcuts in the header", () => {
    for (const anchor of anchors) expect(ids.filter(id => id === anchor), anchor).toHaveLength(1);
    const hero = html.split("</header>")[0];
    expect(hero.includes('href="#pairing"')).toBe(true);
    expect(hero.includes('href="#templates"')).toBe(true);
  });
  it("labels external setup sources separately from shopping links", () => {
    const links = [...html.matchAll(/<a href="(https:[^"]+)" data-shop-reference="true">([^<]+)<\/a>/g)];
    expect(links.map(([, href]) => href?.replaceAll("&amp;", "&"))).toEqual(getMusePageData().sources);
    for (const [, href] of links) {
      const attrs: Record<string, string> = { href: href!, "data-shop-reference": "true" };
      expect(sellerOffer({ getAttribute: name => attrs[name] ?? null }, base + "/muse")).toBeNull();
    }
    expect(links.some(([, , text]) => text.startsWith("https://"))).toBe(false);
    expect(links.find(([, , text]) => text.includes(locale === "ja" ? "Linux の設定とペアリング" : "Linux setup and pairing"))?.[1]).toMatch(/linux\/README\.md$/);
  });
  it("keeps permission, device confirmation and Linux network setup distinct", () => {
    const pairing = html.split('aria-labelledby="pairing"')[1]?.split("</section>")[0] ?? "";
    expect(pairing).toContain("Allow community devices");
    expect(pairing).toContain("Add Device");
    expect(pairing).toContain("MuseGadget-XXXXXX");
    expect(pairing).toContain("MuseGadgetXXXXXX");
    expect(pairing).toContain("sudo musegadget pair");
    expect(pairing).toContain(locale === "ja" ? "10 分以内" : "10 minutes");
    expect(pairing).toContain(locale === "ja" ? "青くゆっくり明滅" : "Pulsing blue");
    expect(pairing).toContain(locale === "ja" ? "青く点灯したまま" : "Steady blue");
    expect(pairing).toContain('href="' + base + '/resources/muse-on-a-raspberry-pi#setup"');
    expect(pairing).toContain('href="' + base + '/tools/does-my-board-run-muse"');
    expect(pairing).not.toMatch(/<input|erase-flash|--sdk-token|5 seconds|5秒/);
  });
  it("links each idea to the same template and device it saves", () => {
    const section = html.split('aria-labelledby="templates"')[1]?.split("</section>")[0] ?? "";
    expect(section).toContain('href="' + base + '/use-cases/muse-assistant#reply-desk"');
    expect(section).toContain('href="' + base + '/templates#agents"');
    const templates = TEMPLATES.filter(t => t.category === "agents");
    expect(templates.length).toBeGreaterThan(0);
    for (const { slug, device_id } of templates) {
      const card = section.split('data-muse-idea="' + slug + '"')[1]?.split("</article>")[0] ?? "";
      expect(card).toContain('href="' + base + '/templates#' + slug + '"');
      expect(card).toContain('href="' + base + '/build/' + device_id + '"');
      expect(card).toContain('data-action="muse_template/' + locale + '/' + device_id + '"');
      if (locale === "ja") expect(card).toContain('data-translated="true"');
      expect(card).toContain('data-plan-preview="muse_template"');
    }
  });
  it("accepts previews of public device plans and rejects private or modified URLs", () => {
    const href = base + "/build/m5stack-sticks3";
    expect(previewClick(href, "muse_template")).toEqual({ locale, cta_surface: "muse_template", device_id: "m5stack-sticks3" });
    expect(previewClick(href + "?idea=secret", "muse_template")).toBeNull();
    expect(previewClick(base + "/projects/secret", "muse_template")).toBeNull();
  });
});

it("gives the Japanese setup reader a non-destructive next step", () => {
  const body = originals.find(item => item.slug === "muse-gadgets-hajimekata")!.bodyHtml;
  for (const anchor of ["pairing-esp32", "pairing-linux", "pairing-screen"]) {
    expect(body.includes('href="/ja/muse#' + anchor + '"')).toBe(true);
  }
  expect(body).toContain("トークンを変更・失効させた場合");
  expect(body).toContain("5秒長押しで初期化");
  expect(body).toContain("機種別の手順とバックアップを確認");
  const flow = body.split('<h2 id="pairing">')[1]?.split("</section>")[0];
  expect(flow).not.toMatch(/5秒|長押しします/);
  expect(body.includes("ボタンを押さずに待つ")).toBe(true);
});

describe.each(["muse_template", "template"])("returning to a plan from %s", source => {
  const plan = buildPlanForProject("m5stack-sticks3", source)!;
  const idea = "A pocket remote";
  const templateTranslation = "ポケットに入る音声リモコン";
  const alternate = source === "template" ? "muse_template" : "template";
  const row = createProjectFromPlan({ plan, source: alternate, idea: templateTranslation });
  const request = { plan, source, idea, templateTranslation };
  it("offers the existing draft on a second surface and in the other language", () => {
    expect(matchingBuild([row], request)?.step).toBe(1);
    expect(matchingBuild([{ ...row, idea }], request)?.step).toBe(1);
    expect(matchingBuild([{ ...row, source }], request)?.step).toBe(1);
  });
  it("never treats another project, changed text, or an account copy as the same preset", () => {
    for (const other of [
      { ...row, source: "use_page:push-to-talk-remote" }, { ...row, source: "device_page" },
      { ...row, idea: "" }, { ...row, idea: templateTranslation + "を改造する" },
      { ...row, synced: true }, { ...row, status: "done" as const }, { ...row, device_ids: ["m5stack-stopwatch"] },
    ]) expect(matchingBuild([other], request)).toBeNull();
    expect(matchingBuild([row], { ...request, templateTranslation: undefined })).toBeNull();
    expect(matchingBuild([row], { ...request, source: "device_page" })).toBeNull();
  });
});
