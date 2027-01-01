import catalog from "../catalog.json";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { GetPartsPanel } from "@/components/GetPartsPanel";
import { HardwareKitStrip } from "@/components/HardwareKitStrip";
import { JapanesePartOffers } from "@/components/japanese/JapanesePartOffers";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { MUSE_STARTER_KIT, PORT_FIX_KIT, MUSE_PICKER_KIT } from "@/lib/hardware-kits";
import { japaneseShoppingList } from "@/lib/japanese/shopping-list";
import { guideMarkdown } from "@/lib/use-cases/guides";
import { deviceReference } from "@/lib/device-reference";
import notes from "../site/components/editorial/catalog-notes.json";
import { sellerOffer, visibleActions } from "@/lib/ui/nav-analytics";

const match = (element: string) => {
  const attrs = Object.fromEntries([...element.matchAll(/([a-z-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
  return { getAttribute: (name: string) => attrs[name] ?? null };
};
const offers = (html: string) => (html.match(/<a [^>]+>/g) ?? []).map(match);

describe("Shopping and making are separate outcomes", () => {
  it.each(["en","ja"] as const)("tracks the same item on impression and click in %s tool cards", locale => {
    const path = (locale === "ja" ? "/ja" : "") + "/tools/muse-board-picker";
    let board = 0, accessory = 0;
    for (const kit of [MUSE_PICKER_KIT, MUSE_STARTER_KIT, PORT_FIX_KIT]) {
      const html = renderToStaticMarkup(createElement(HardwareKitStrip, {
        items: kit, locale, heading: "Hardware", intro: "Tools", surface: "tool:muse-board-picker",
      }));
      if (kit === MUSE_STARTER_KIT) expect(html).toContain("W1-A");
      for (const a of offers(html)) {
        const href = a.getAttribute("href") ?? "";
        if (!href.startsWith("https://")) {
          expect(sellerOffer(a, path)).toBeNull();
          continue;
        }
        const item = a.getAttribute("data-shop-device") || a.getAttribute("data-shop-part");
        expect(item, href).toBeTruthy();
        const part = ["usb-c-data-cable","cp2102-usb-uart-adapter"].includes(item!);
        const search = /amazon\.|ebay\.com/.test(href);
        const click = sellerOffer(a, path);
        expect(click, href).toMatchObject({
          locale, section: "tools", offer_kind: part ? "part" : "board",
          link_type: search ? "search" : "listing",
          ...(part ? { part_id: item } : { device_id: item }),
        });
        if (part) {
          expect(click).not.toHaveProperty("device_id");
          accessory++;
        } else board++;
        const send = vi.fn();
        const record = visibleActions(send,path);
        record(a,0.49);
        expect(send).not.toHaveBeenCalled();
        record(a,0.5);
        record(a,1);
        expect(send.mock.calls).toEqual([["seller_link_viewed",click]]);
        expect(JSON.stringify(click)).not.toMatch(/https:|\?|_nkw|campid|amazon-20/);
      }
    }
    expect(board).toBeGreaterThan(6);
    expect(accessory).toBeGreaterThan(3);
  });

  it("distinguishes a board from its accessories even when the retailer is the same", () => {
    const send = vi.fn();
    const report = visibleActions(send, "/ja/projects/private-id");
    const link = (k:string)=>match('<a data-shop-device="board-name" data-shop-kind="'+k+'" href="https://www.amazon.co.jp/s?k=private">');
    report(link("board"),1);
    report(link("part"),1);
    report(link("part"),1);
    expect(send.mock.calls.map(([,p])=>p.offer_kind)).toEqual(["board","part"]);
    expect(JSON.stringify(send.mock.calls)).not.toContain("private");
    expect(sellerOffer(match('<a data-shop-part="private-value" href="https://www.amazon.co.jp/s?k=private">'),"/tools")).toBeNull();
    expect(sellerOffer(match('<a data-shop-device="aipi-lite" data-shop-kind="board" href="https://example.com/other">'),"/tools")).toBeNull();
  });

  it("keeps STL downloads out of shopping in both saved checklists", () => {
    const plan = buildPlanForDevice("waveshare-esp32-s3-touch-amoled-1-75c")!;
    const item = japaneseShoppingList(plan).items.find(r => r.kind === "printed")!;
    expect(item.printUrl).toMatch(/\.stl$/i);
    const en = renderToStaticMarkup(createElement(GetPartsPanel, {
      plan, projectId: "private-id", projectTitle:"Local", parts:{}, onPartStatus: vi.fn(),
    }));
    const ja = renderToStaticMarkup(createElement(JapanesePartOffers, { item,deviceId: plan.device_id,surface: "project" }));
    for (const html of [en,ja]) {
      const file = offers(html).find(a => a.getAttribute("href") === item.printUrl)!;
      expect(file).toBeTruthy();
      expect(file.getAttribute("download")).not.toBeNull();
      expect(file.getAttribute("target")).toBeNull();
      expect(file.getAttribute("data-shop-device")).toBeNull();
      expect(sellerOffer(file,"/projects")).toBeNull();
    }
  });
});

it("identifies the official Assist guide and the localized K151 destinations", () => {
  expect(guideMarkdown("reuse-an-echo","en")).toContain("Read the Assist setup guide");
  expect(guideMarkdown("reuse-an-echo","ja")).toContain("Assistの公式ガイド");
  expect(guideMarkdown("muse-assistant","en")).toContain("Check K151 hardware and setup");
  expect(guideMarkdown("muse-assistant","ja")).toContain("/ja/resources/stackchan-muse");
});

describe("Reference links for older devices", () => {
  it.each(["ja","en"] as const)("uses the original Versa manual in %s", locale => {
    const src = deviceReference("fitbit-versa",locale)!.sources.find(x => x.kind === "render")!;
    const document = locale === "ja" ? "https://storage.googleapis.com/support-kms-prod/IgJmm6CXhS07xhO75VVWEqrkPiAr5pIE2MCe" : "https://storage.googleapis.com/support-kms-prod/aPbS6cdkChepr3Xoz8DQ3B5hbFEj7Sh0Bo3l";
    expect(src.url).toBe(document);
    expect(src.label).toMatch(locale === "ja" ? /Versa.*マニュアル/ : /Versa.*manual/i);
  });
  it.each(["ja", "en"] as const)("points both the agent and %s reference to the AIDK board schematic", locale => {
    const id = "beken-bk7258-ai-toy-dev-board";
    const schematic = "https://docs.riselink.ai/HW/BK7258/AIDK_AI_TOY_DEV_BOARD_SCH.pdf";
    const links = deviceReference(id, locale)!.sources.filter(x => x.kind === "firmware").map(x => x.url);
    expect(links).toContain(schematic);
    expect(links).toContain("https://github.com/meta/muse-gadget-sdk/blob/main/beken/README.md");
    expect(catalog.find(d => d.id === id)?.firmware_links).toEqual(links);
  });

  it.each(["ja","en"] as const)("describes the first Chromecast's support status before linking to community work in %s", locale => {
    const ref = deviceReference("chromecast-1st-gen",locale)!;
    const links = ref.sources.filter(x => x.kind === "firmware");
    expect(links[0].url).toBe("https://support.google.com/chromecast/answer/7124014");
    expect(links.some(r => r.url.includes("wiki.exotic.org.uk"))).toBe(false);
    expect(notes["chromecast-1st-gen"][locale]).toMatch(locale === "ja" ? /サポート.*終了/ : /ended support/);
  });
});
