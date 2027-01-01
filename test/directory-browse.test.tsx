import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DeviceCompare } from "@/components/directory/DeviceCompare";
import { DeviceSheet } from "@/components/directory/DeviceSheet";
import { DeviceDetail } from "@/components/device-feedback/DevicePages";
import { GadgetWallPage } from "@/components/gadget-wall/GadgetWallPage";
import { directoryCards } from "@/lib/directory-cards";
import { directoryResults, resetFilter, directoryView, publicDirectoryPath } from "@/lib/directory-ui";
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

  it("finds every visible model by both its name and its exact identifier", () => {
    const missing: string[] = [];
    for (const card of cards) for (const label of [card.name, card.id]) {
      if (!directoryResults(cards, label, resetFilter).some(result => result.id === card.id)) missing.push(label);
    }
    expect(missing).toEqual([]);
  });

  it("offers cards, images and a price list for the whole directory", () => {
    const html = renderToStaticMarkup(createElement(GadgetWallPage, { locale }));
    const modes = html.split('aria-label="' + (base ? "表示形式" : "Display layout") + '"')[1]?.split("</div>")[0];
    expect(modes).toContain('aria-pressed="true"');
    expect(modes).toContain('aria-pressed="false"');
    for (const style of ["cards","images","list"]) expect(modes).toContain('data-layout-mode="' + style + '"');
    expect(html).toContain('aria-controls="directory-kinds"');
    expect(html.split("data-directory-open=").length - 1).toBe(cards.length);
    expect(html).toContain((base ? "旧ギャラリー" : "Original wall") + " · " + cards.filter(c => c.legacy).length);
  });

  it("shows a language switch alongside the directory title before opening a device", () => {
    const page = renderToStaticMarkup(createElement(GadgetWallPage, { locale }));
    const beforeSearch = page.split("</h1>")[1].split('<input type="search"')[0];
    const link = beforeSearch.match(/<a [^>]*data-language-switch="(ja|en)"[^>]*>/)?.[0];
    expect(link).toContain(`href="${base ? "" : "/ja"}/gadgets"`);
    expect(link?.toLowerCase()).toContain(`hreflang="${base ? "en" : "ja"}"`);
  });

  it("opens the other language with just public choices and the same device or comparison", () => {
    const params = { ...resetFilter, kind: "glasses", sort: "az", email: "hidden", search: "private", own: "yes" };
    expect(publicDirectoryPath(locale, params, "list", [halo], false)).toBe(base + "/gadgets?kind=glasses&sort=az&layout=list#view=" + halo);
    expect(publicDirectoryPath(locale, resetFilter, "images", [stick,halo], false)).toBe(base + "/gadgets?layout=images#compare=" + stick + "," + halo);
    expect(publicDirectoryPath(locale, resetFilter, "cards", [], false)).toBe(base + "/gadgets");
    expect(publicDirectoryPath(locale, params, "list", [stick,halo], true)).toBeNull();
  });

  it("normalizes unknown layouts and encodes controller and brand labels safely", () => {
    expect(directoryView("list")).toBe("list");
    expect(directoryView("images")).toBe("images");
    expect(directoryView(null)).toBe("cards");
    expect(directoryView("list#view=" + halo)).toBe("cards");
    expect(publicDirectoryPath(locale, { ...resetFilter, chip:"Wi-Fi + BLE", tags:["camera","cheap"] }, "cards", [], false))
      .toBe(base + "/gadgets?show=camera,cheap&chip=Wi-Fi+%2B+BLE");
  });

  it.each([
    ["Anbernic RG35XX H", []],
    ["RG35XX SP", []],
    ["RG35XX Plus", []],
    ["RG35XX 2024", []],
    ["RG35XX+", []],
    ["Waveshare １．７５ Ｃ", ["waveshare-esp32-s3-touch-amoled-1-75c"]],
    ["Waveshare 1.75", ["waveshare-esp32-s3-touch-amoled-1-75"]],
    ["M5Stack Core2 v1.1", ["m5stack-core2-v1-1"]],
    ["M5Stack Core2 v1.0", ["m5stack-core2-v1-0"]],
    ["M5Stack Cardputer v1.1", ["m5stack-cardputer-v1-1"]],
    ["Halo", [halo]],
    ["ハロー", [halo]],
    ["M5Stack Cardputer-ADV", ["m5stack-cardputer-adv"]],
    ["カードピューター K132-V11", ["m5stack-cardputer-v1-1"]],
    ["K132-ADV K132-V11", []],
    ["Stack-Chan K151-R", []],
    ["Raspberry Pi Zero W", []],
    ["Zero W", []],
    ["Pi Zero 2 W", ["raspberry-pi-zero-2w"]],
    ["ラズベリーパイ４モデルＢ", ["raspberry-pi-4b"]],
    ["ラズパイゼロ２Ｗ", ["raspberry-pi-zero-2w"]],
    ["スタックチャン", ["m5stack-stackchan"]],
    ["ストップウォッチ C152", ["m5stack-stopwatch"]],
    ["CYD", ["sunton-esp32-2432s028r"]],
    ["Muse orb", ["waveshare-esp32-s3-touch-amoled-1-75c"]],
    ["HA Voice PE", ["home-assistant-voice-pe"]],
  ] as const)("shows the right hardware for %s across both layouts", (query, ids) => {
    expect(directoryResults(cards, query, resetFilter).map(d => d.id)).toEqual(ids);
  });

  it.each(["スマートグラス", "smart glasses"])("recognizes %s regardless of the display language", query => {
    expect(directoryResults(cards, query, resetFilter).map(d => d.id)).toEqual(cards.filter(d => d.form === "glasses").map(d => d.id));
  });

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
      expect(html).toContain('download="hackshop-' + id + '.glb"');
    }
  });

  it("links directly to the localized set of devices with a rotation", () => {
    const filter = { ...resetFilter, kind: "rotation" };
    const ids = directoryResults(cards, "", filter).map(d => d.id);
    expect(ids).toEqual(cards.filter(d => d.build).map(d => d.id));
    expect(publicDirectoryPath(locale, filter, "cards", [], false)).toBe(base + "/gadgets?kind=rotation");
    expect(renderToStaticMarkup(createElement(GadgetWallPage, { locale }))).toContain(base ? "回転動画" : "Rotations");
  });

  it("offers an inline rotation for supported devices without loading a clip on open", () => {
    for (const id of ["m5stack-cardputer-adv", "m5stack-stopwatch", "raspberry-pi-5", halo]) {
      const item = cards.find(d => d.id === id)!;
      const html = renderToStaticMarkup(createElement(DeviceSheet, {
        item, items: cards, locale, compare: null, onOpen: () => {}, close: () => {}, privateView: false,
      }));
      expect(html).not.toContain("<video");
      if (item.build) {
        expect(html).toMatch(/<button[^>]*data-play-rotation/);
        expect(html).toContain(locale === "ja" ? "回転動画を再生" : "Play rotation");
        expect(html).toContain('href="/renders/' + id + '/turntable.mp4"');
        expect(html).toContain('download="hackshop-' + id + '-rotation.mp4"');
      } else {
        expect(html).not.toMatch(/data-play-rotation|\.mp4/);
      }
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
