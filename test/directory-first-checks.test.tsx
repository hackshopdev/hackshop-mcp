import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { DeviceDetail } from "@/components/device-feedback/DevicePages";
import EnglishBuild from "../site/app/(en)/build/[deviceId]/page";
import JapaneseBuild from "../site/app/ja/build/[deviceId]/page";
import { allBuildDeviceIds, buildPlanForDevice } from "@/lib/build-plan-data";
import { directoryDevice } from "@/lib/directory";
import { records } from "../src/directory-data/index.js";
import { firstCheck } from "../src/build-plan/first-check.js";
import { checkExample, examples } from "@/lib/ui/first-examples";
import { firstExampleAction, visibleActions } from "@/lib/ui/nav-analytics";
import catalog from "../catalog.json";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/devices",
  useSearchParams: () => new URLSearchParams(),
}));

describe("a concrete first task before the parts list", () => {
  it("publishes the same safe first task in the site, standalone directory and research checklist", () => {
    const written = new Map(records.map(r => [r.id, r]));
    const seen = new Set<string>();
    const linked = new Set<string>();
    const fallback = firstCheck({ id: "outside-catalog" })[0];
    for (const d of catalog) {
      const [en, ja] = firstCheck(d);
      expect(en, d.id).not.toBe(fallback);
      expect(ja, d.id).toMatch(/[ぁ-ん]/);
      expect(written.get(d.id)?.firstStep, d.id).toEqual({en, ja});
      expect(directoryDevice(d.id)?.firstStep, d.id).toEqual({en, ja});
      const plan = buildPlanForDevice(d.id)!;
      if (!plan.platform_id) {
        const step = plan.steps.find(s => s.id === "try");
        expect(step?.body_md?.startsWith(en), d.id).toBe(true);
        expect(step?.body_ja?.startsWith(ja), d.id).toBe(true);
      }
      seen.add(en);
      const example = checkExample(d.id);
      if (example) linked.add(example);
    }
    expect(seen.size).toBeGreaterThan(40);
    expect([...linked].sort()).toEqual(Object.keys(examples).sort());
  });
  it("separates the TV boxes from handhelds and sends Flashback readers to their own forum", () => {
    for (const id of ["atari-flashback","valve-steam-link"]) {
      const record = directoryDevice(id)!;
      expect(record.category).toBe("other");
      expect(record.form).toBe("box");
    }
    expect(directoryDevice("atari-flashback")?.docs).toBe("https://forums.atariage.com/forum/69-atgames-flashback-and-portable-consoles/");
  });

  it.each(["en","ja"] as const)("makes the first check available on both %s paths before the hero image", async locale => {
    const render = locale === "ja" ? JapaneseBuild : EnglishBuild;
    const pre = locale === "ja" ? "/ja" : "";
    for (const id of allBuildDeviceIds()) {
      const note = directoryDevice(id)!.firstStep[locale];
      const expected = renderToStaticMarkup(createElement("span", null, note)).slice(6,-7);
      const example = checkExample(id);
      for (const html of [
        renderToStaticMarkup(createElement(DeviceDetail, { id, locale })),
        renderToStaticMarkup(await render({params:Promise.resolve({deviceId:id})})),
      ]) {
        const start = html.indexOf('<h1');
        const end = html.indexOf('<img', start);
        const intro = html.slice(start, end < 0 ? undefined : end);
        expect(intro.split("data-first-check=").length, id).toBe(2);
        if (intro.includes("data-checklist-kind=")) {
          expect(intro.indexOf("data-private"), id).toBeGreaterThan(intro.indexOf("data-checklist-offer="));
        }
        if (intro.includes("data-model-check=")) {
          expect(intro.indexOf("data-first-check="), id).toBeLessThan(intro.indexOf("data-plan-preview="));
        }
        expect(intro.includes(expected), id).toBe(true);
        expect(intro.includes("data-checklist-offer="), id).toBe(true);
        if (example) {
          expect(intro.includes('href="' + pre + examples[example].href + '"'), id).toBe(true);
          expect(intro.includes('data-first-example="' + example + '"'), id).toBe(true);
        } else {
          expect(intro.includes("data-first-example="), id).toBe(false);
        }
      }
    }
  }, 25000);

  it("counts only the approved sample for the device path and never reports typed text or an arbitrary location", () => {
    const props = {device_id: "raspberry-pi-5", cta_surface: "ja_build", example: "pi", locale: "ja"};
    const page = "/ja/build/raspberry-pi-5";
    const el = (key = "pi", href = "/ja" + examples.pi.href, id = "raspberry-pi-5") => ({
      getAttribute: (name: string) => ({"data-first-example":key,"data-example-device":id,href} as Record<string,string>)[name] ?? null,
    });
    expect(firstExampleAction(page, el())).toEqual(props);
    for (const bad of [el("notes"),el("pi", "/ja/private?email=private"),el("pi", examples.pi.href),el("pi",undefined,"raspberry-pi-4b"),el("__proto__"),el("echo", "/ja"+examples.echo.href)]) {
      expect(firstExampleAction(page, bad)).toBeNull();
    }
    expect(firstExampleAction("/ja/projects/private", el())).toBeNull();
    const send = vi.fn();
    const check = visibleActions(send, page);
    check(el(), .49);
    check(el("unknown"), 1);
    expect(send).not.toHaveBeenCalled();
    check(el(), 1);
    check(el(), .8);
    expect(send).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith("first_example_viewed", props);
  });
});
