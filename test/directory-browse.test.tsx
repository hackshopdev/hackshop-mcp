import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DeviceCompare } from "@/components/directory/DeviceCompare";
import { DeviceSheet } from "@/components/directory/DeviceSheet";
import { DeviceDetail } from "@/components/device-feedback/DevicePages";
import { GadgetWallPage } from "@/components/gadget-wall/GadgetWallPage";
import { directoryCards } from "@/lib/directory-cards";
import { GET as search } from "../site/app/api/directory/route";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()), useRouter: () => ({ push: () => {} }),
  usePathname: () => "/gadgets", useSearchParams: () => new URLSearchParams(),
}));

describe.each(["en", "ja"] as const)("browse and compare in %s", locale => {
  const base = locale === "en" ? "" : "/ja";
  const cards = directoryCards(locale);
  const halo = "brilliant-labs-halo";
  const stick = "m5stack-sticks3";

  it("lets people reach an annotated device from its card without opening a dialog", () => {
    const html = renderToStaticMarkup(createElement(GadgetWallPage, { locale }));
    const tile = html.split('data-id="' + halo + '"')[1].split("</li>")[0];
    expect(tile).toContain('href="' + base + '/models/' + halo + '"');
    expect(tile).toContain('href="' + base + '/devices/' + halo + '"');
  });

  it("starts a comparison with the current device picked instead of opening the same profile again", () => {
    const html = renderToStaticMarkup(createElement(DeviceDetail, { id: halo, locale }));
    expect(html).toContain('href="' + base + '/gadgets#pick=' + halo + '"');
    const supported = renderToStaticMarkup(createElement(DeviceDetail, { id: stick, locale }));
    expect(supported).toContain('href="' + base + '/gadgets#pick=' + stick + '"');
  });

  it("can open the right model while source details are still loading, including the counter's custom file", () => {
    for (const [id, path] of [
      [halo, "/directory-models/brilliant-labs-halo/model.glb"],
      ["m5stack-stopwatch", "/bench/counter/model.glb"],
    ]) {
      const item = cards.find(d => d.id === id)!;
      const html = renderToStaticMarkup(createElement(DeviceSheet, {
        item, items: cards, locale, compare: null, onOpen: () => {}, close: () => {}, privateView: false,
      }));
      expect(html).toContain('href="' + path + '"');
    }
  });

  it("offers illustrated parts and real plans in a comparison without suggesting unsupported builds", () => {
    const items = cards.filter(d => d.id === halo || d.id === stick);
    const html = renderToStaticMarkup(createElement(DeviceCompare, {
      items, locale, onOpen: () => {}, onRemove: () => {},
    }));
    expect(html).toContain('href="' + base + '/models/' + halo + '"');
    expect(html).toContain('href="' + base + '/build/' + stick + '"');
    expect(html).not.toContain('/build/' + halo);
  });
});

describe("following a catalog page", () => {
  it("retains a safe QA flag and drops the individual run label from both navigation paths", async () => {
    const response = search(new Request("https://www.hackshop.dev/api/directory?limit=2&pb_traffic_type=qa&pb_qa_run=sample-run"));
    const page = await response.json();
    const next = new URL(page.next_url);
    expect(next.searchParams.get("qa")).toBe("1");
    expect(next.href).not.toContain("sample-run");
    expect(response.headers.get("Link")).toContain("<" + next.href + '>; rel="next"');
    const second = await search(new Request(next)).json();
    expect(second.matches).toHaveLength(2);
    expect(new URL(second.next_url).searchParams.get("qa")).toBe("1");
  });
  it("keeps public next links public", async () => {
    const page = await search(new Request("https://www.hackshop.dev/api/directory?limit=2")).json();
    expect(new URL(page.next_url).searchParams.has("qa")).toBe(false);
  });
});
