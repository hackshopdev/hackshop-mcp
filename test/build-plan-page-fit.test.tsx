import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { BuildExperience } from "@/components/BuildExperience";
import { EmailBuildChecklist } from "@/components/EmailBuildChecklist";
import BoardPage from "../site/app/(en)/muse/[slug]/page";
import StorePage from "../site/app/(en)/store/page";
import { boardPath } from "@/lib/board-slugs";
import { deviceReference } from "@/lib/device-reference";
import { getBoardModel } from "@/lib/models/boards";
import { allBuildDeviceIds, buildPlanForDevice } from "@/lib/build-plan-data";
import type { BuildPlan } from "@/lib/build-plan/types";
import { buildGuideDescription, buildGuideJsonLd, buildGuideTitle } from "@/lib/seo-schema";
import { buildChecklistEmail } from "@/lib/email-templates";

vi.mock("@/lib/ebay", () => ({ isEbayConfigured: () => false }));
vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {}, replace: () => {}, prefetch: () => {} }),
  usePathname: () => "/build/apple-ipad-mini-4",
  useSearchParams: () => new URLSearchParams(),
}));

const plans = allBuildDeviceIds().map(id => buildPlanForDevice(id)!);
const rendered = new Map<string, string>();
function page(plan: BuildPlan) {
  const id = plan.device_id;
  if (!rendered.has(id)) {
    rendered.set(id, renderToStaticMarkup(createElement(BuildExperience, {
      plan, boardHref: boardPath(id), has3dModel: Boolean(getBoardModel(id)),
    })));
  }
  return rendered.get(id)!;
}

function schema(plan: BuildPlan) {
  return buildGuideJsonLd({
    plan, boardHref: boardPath(plan.device_id), description: buildGuideDescription(plan),
  })["@graph"] as [
    { "@type": string; name: string; totalTime?: string; estimatedCost?: unknown; step?: { url: string }[] },
    { itemListElement: { name: string; item: string }[] },
  ];
}

const text = (html: string) => html.replace(/<[^>]*>/g, " ").replaceAll("&amp;", "&").replace(/\s+/g, " ").trim();
const hero = (plan: BuildPlan) => page(plan).match(/<header[^>]*>[^]*?<\/header>/g)?.find(h => h.includes("data-effort-line")) ?? "";
const nextSteps = (plan: BuildPlan) => page(plan).split("data-next-step-bar")[1]?.split("</section>")[0] ?? "";

describe("English catalog build pages", () => {
  it("reserves flash instructions for plans with a real flash step", () => {
    for (const plan of plans) {
      const heading = text(hero(plan).match(/<h1[^>]*>(.*?)<\/h1>/)?.[1] ?? "");
      const isFlash = plan.steps.some(step => step.id === "flash");
      expect(heading.length, plan.device_id).toBeGreaterThan(0);
      expect(/\bflash\b/i.test(heading), plan.device_id).toBe(isFlash);
      if (!plan.platform_id) {
        expect(heading, plan.device_id).toMatch(/^Build with /);
        expect(hero(plan).includes('href="/devices"'), plan.device_id).toBe(true);
        expect(hero(plan).includes('href="/devices/' + plan.device_id + '"'), plan.device_id).toBe(true);
        expect(text(hero(plan)), plan.device_id).not.toMatch(/Muse boards|some Terminal|with cable\/parts|What you buy first/);
        expect(nextSteps(plan), plan.device_id).not.toMatch(/href="\/(?:muse|store|tools\/esp32-port-finder)"/);
        expect(nextSteps(plan).includes('/devices/' + plan.device_id), plan.device_id).toBe(true);
      }
      expect(nextSteps(plan).includes('/tools/esp32-port-finder'), plan.device_id).toBe(plan.platform_id === "muse-esp32");
      expect(nextSteps(plan).includes("/models/" + plan.device_id), plan.device_id).toBe(Boolean(getBoardModel(plan.device_id)));
      if (!boardPath(plan.device_id)) {
        expect(deviceReference(plan.device_id, "en")?.specs.length, plan.device_id).toBeGreaterThan(0);
        expect(nextSteps(plan).includes("/devices/" + plan.device_id + "#specs"), plan.device_id).toBe(true);
      }
    }
  });

  it("describes a research plan instead of promising a finished installation or commands", () => {
    const titles = new Set<string>();
    for (const plan of plans) {
      const title = buildGuideTitle(plan);
      const description = buildGuideDescription(plan);
      const [guide, crumbs] = schema(plan);
      const flash = plan.steps.some(step => step.id === "flash");
      expect(titles.has(title), title).toBe(false);
      titles.add(title);
      expect(description.length, plan.device_id).toBeLessThanOrEqual(160);
      expect(/\bflash\b/i.test(title), plan.device_id).toBe(flash);
      expect(/\bflash\b/i.test(guide.name), plan.device_id).toBe(flash);
      if (!plan.platform_id) {
        expect(title, plan.device_id).toMatch(/^Build with /);
        expect(description, plan.device_id).not.toMatch(/step-by-step|commands|cable\/parts|board \$/i);
        expect(guide["@type"], plan.device_id).toBe("TechArticle");
        expect(guide.estimatedCost).toBeUndefined();
        expect(guide.totalTime).toBeUndefined();
        expect(crumbs.itemListElement[1].item).toBe("https://www.hackshop.dev/devices");
      } else {
        expect(guide["@type"], plan.device_id).toBe("HowTo");
        expect(guide.step?.map(step => step.url)).toEqual(plan.steps.map(s => plan.urls.build_page + "#step-" + s.id));
      }
      expect(crumbs.itemListElement.at(-1)?.item).toBe(plan.urls.build_page);
      expect(crumbs.itemListElement.at(-2)?.item).toBe("https://www.hackshop.dev" + (boardPath(plan.device_id) ?? "/devices/" + plan.device_id));
    }
  });

  it("uses the recorded setup estimate and the actual data cable, leaving missing times unknown", () => {
    for (const plan of plans) {
      const line = text(hero(plan).split("data-effort-line")[1]?.split("</p>")[0] ?? "");
      const [guide] = schema(plan);
      expect(line, plan.device_id).not.toMatch(/30[-–]45|some Terminal/);
      if (plan.est_time_label) expect(line, plan.device_id).toContain(plan.est_time_label);
      else expect(guide.totalTime, plan.device_id).toBeUndefined();
      const cable = plan.parts.find(p => p.required && /data cable/i.test(p.name));
      if (cable) expect(line, plan.device_id).toContain(cable.name);
      if (cable?.name !== "USB-C data cable") expect(line, plan.device_id).not.toMatch(/USB-C data cable/);
    }
  });

  it("shows the first check in search results without cutting a safety instruction in half", () => {
    expect(buildGuideDescription(buildPlanForDevice("apple-ipad-mini-4")!)).toContain("sample");
    expect(buildGuideDescription(buildPlanForDevice("raspberry-pi-ai-hat-plus")!)).toContain("host");
    expect(buildGuideDescription(buildPlanForDevice("home-assistant-voice-pe")!)).toContain("ESP32-S3 only.");
    for (const plan of plans) {
      expect(buildGuideDescription(plan), plan.device_id).not.toMatch(/\b(before|choosing|replaces|after)\.$/i);
    }
  });

  it("leads to a relevant first project or a real source, with risks shown before the parts list", () => {
    const ipad = buildPlanForDevice("apple-ipad-mini-4")!;
    expect(nextSteps(ipad)).toContain('href="/displays/kitchen-calendar#build"');
    const hat = buildPlanForDevice("raspberry-pi-ai-hat-plus")!;
    expect(nextSteps(hat)).toContain('href="https://www.raspberrypi.com/documentation/computers/ai.html"');
    const camera = buildPlanForDevice("atom-cam-2-thingino")!;
    expect(nextSteps(camera)).toContain('href="/firmware/thingino-atom-cam-2"');
    for (const plan of plans.filter(p => !p.platform_id)) {
      expect(hero(plan), plan.device_id).toContain('href="#step-research"');
      for (const warning of plan.warnings) {
        expect(text(hero(plan).split("<aside")[0]), plan.device_id).toContain(warning);
      }
    }
  });
});

describe("checklist signup and email contents", () => {
  it("labels the entire signup section for the correct Muse plan", async () => {
    for (const slug of ["raspberry-pi-5", "sticks3"]) {
      const html = renderToStaticMarkup(await BoardPage({ params: Promise.resolve({ slug }) }));
      const section = html.split('id="email-checklist"')[1]?.split("</section>")[0] ?? "";
      if (slug === "raspberry-pi-5") {
        expect(section).not.toMatch(/flash/i);
        expect(section).toContain("setup checklist");
      } else {
        expect(section).toContain("flash checklist");
      }
    }
  });

  it("shows the same connector guidance in the store FAQ and structured data", async () => {
    const html = renderToStaticMarkup(await StorePage());
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">([^]+?)<\/script>/)![1]);
    const question = data[1].mainEntity.find((item: { name: string }) => item.name.includes("ESP32"));
    expect(question.acceptedAnswer.text).toMatch(/Micro-USB/);
    expect(question.acceptedAnswer.text).toMatch(/USB-C/);
    const body = text(html.split("</script>").at(-1)!);
    expect(body).toContain(question.name);
    expect(body).toContain(question.acceptedAnswer.text);
  });

  it("offers the same kind of checklist as the plan and email", () => {
    for (const plan of plans) {
      const flash = plan.steps.some(s => s.id === "flash");
      const form = page(plan).split('data-testid="email-build-checklist"')[1]?.split("</section>")[0] ?? "";
      const email = buildChecklistEmail(plan);
      expect(form, plan.device_id).toContain("/build/" + plan.device_id + "/build.md");
      expect(/flash checklist/i.test(form), plan.device_id).toBe(flash);
      expect(/flash checklist/i.test(email.subject), plan.device_id).toBe(flash);
      for (const body of [email.text, email.html]) {
        expect(body, plan.device_id).toContain(plan.urls.build_page);
        expect(body, plan.device_id).toContain(plan.urls.build_md);
        expect(body.includes("/tools/esp32-port-finder"), plan.device_id).toBe(plan.platform_id === "muse-esp32");
        if (!flash) expect(body, plan.device_id).not.toMatch(/before you flash|build (?:&|&amp;) flash/i);
        if (!plan.platform_id) {
          expect(body, plan.device_id).not.toContain("https://www.hackshop.dev/store");
          expect(body, plan.device_id).toContain("https://www.hackshop.dev/devices/" + plan.device_id);
          for (const link of plan.steps.find(s => s.id === "research")!.links) {
            expect(body.replaceAll("&amp;", "&"), plan.device_id).toContain(link.url);
          }
        }
      }
    }
  });

  it("identifies the source of model instructions and carries the same first test into the email", () => {
    const ipad = buildPlanForDevice("apple-ipad-mini-4")!;
    const email = buildChecklistEmail(ipad);
    const referenceStep = page(ipad).split('id="step-research"')[1].split("</section>")[0];
    for (const content of [text(referenceStep), text(email.html), email.text]) {
      expect(content).toContain("support.apple.com");
      expect(content).not.toContain("Firmware reference 1");
    }
    expect(email.text).toContain(ipad.steps.find(s => s.id === "try")!.body_md);
    expect(text(email.html)).toContain("sample");
  });

  it("uses neutral copy when an English or Japanese page does not specify a plan", () => {
    for (const locale of ["en", "ja"] as const) {
      const form = renderToStaticMarkup(createElement(EmailBuildChecklist, { deviceId: "raspberry-pi-5", locale }));
      expect(form).not.toMatch(/flash|書き込み/i);
      expect(form).toContain("/build/raspberry-pi-5/build.md");
    }
  });

  it("keeps prerequisites in order, links each step and retains the commands for actual setup plans", () => {
    for (const plan of plans) {
      const { text: plain, html } = buildChecklistEmail(plan);
      for (const body of [plain, html]) {
        let previous = -1;
        for (const step of plan.steps) {
          const index = body.indexOf(plan.urls.build_page + "#step-" + step.id);
          expect(index, plan.device_id + "/" + step.id).toBeGreaterThan(previous);
          previous = index;
        }
      }
      for (const command of plan.steps.flatMap(step => step.commands)) {
        expect(plain, plan.device_id).toContain(command);
      }
    }
  });
});
