import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Project } from "../site/components/robot-guides/Guides";
import { guides } from "../site/lib/robot-guides";
import { sellerOffer, visibleActions } from "../site/lib/ui/nav-analytics";

describe("robot guide shopping", () => {
  it.each(["en", "ja"] as const)("reports individual product choices, excluding guides and files in %s", locale => {
    const targets = new Map<string, string>();
    for (const g of guides) {
      const path = (locale === "ja" ? "/ja" : "") + "/guides/" + g.slug;
      const html = renderToStaticMarkup(createElement(Project, { g, locale }));
      const send = vi.fn();
      const visible = visibleActions(send, path);
      for (const a of html.match(/<a [^>]+>/g) ?? []) {
        const attrs = Object.fromEntries([...a.matchAll(/([a-z-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
        const el = { getAttribute: (key: string) => attrs[key] ?? null };
        const href = attrs.href ?? "";
        const click = sellerOffer(el, path);
        if (!click) {
          expect(attrs["data-shop-part"] ?? attrs["data-shop-device"], href).toBeUndefined();
          continue;
        }
        const id = click.part_id ?? click.device_id;
        expect(id, href).toMatch(/^[a-z0-9-]+$/);
        expect(click).toMatchObject({ section: "guides", locale, link_type: href.includes("ebay.com") ? "search" : "listing" });
        expect(JSON.stringify(click)).not.toMatch(/https:|\?|_nkw|variant=/);
        visible(el, 0.5);
        visible(el, 1);
        expect(send.mock.calls.filter(([,p]) => p.seller === click.seller && p.part_id === click.part_id && p.device_id === click.device_id))
          .toEqual([["seller_link_viewed", click]]);
        targets.set(href, id);
      }
      if (g.slug === "twin-arm-table") {
        expect(html).toContain(locale === "ja" ? "2027年1月1日" : "1 Jan 2027");
        expect(html).toContain(locale === "ja" ? "660米ドル" : "$660");
        expect(html).toContain(locale === "ja" ? "299米ドル" : "$299");
        expect(html).not.toContain("269.10");
        expect(html.split('id="checklist"')[1]!.split('id="assembly"')[0]).toContain("SO-101-Assembled-Kit-Pro-p-6691.html");
      }
    }
    expect(targets.size).toBe(12);
    expect(new Set(targets.values()).size).toBe(10);
    expect(targets.get("https://openscan.eu/products/openscan-mini?variant=48001911390553")).toBe("openscan-mini-v1-full");
    expect(targets.get("https://openscan.eu/products/openscan-mini?variant=48002040463705")).toBe("openscan-mini-v1-print");
    expect(targets.get("https://www.seeedstudio.com/SO-ARM101-Bimanual-Robot-Arm-Kit.html")).toBe("so-arm101-bimanual");
    expect(targets.get("https://www.seeedstudio.com/SO-101-Assembled-Kit-Pro-p-6691.html")).toBe("so-arm101-pair");
    for (const [url, id] of targets) {
      if (url.includes("K128") || url.includes("m5stack-cores3")) expect(id).toBe("m5stack-cores3");
      if (url.includes("watering-unit")) expect(id).toBe("m5stack-u101");
      if (url.includes("T18R0C2")) expect(id).toBe("hellermanntyton-t18r0c2");
      if (url.includes("ebay.com") || url.includes("adafruit.com")) expect(id).toBe("irobot-create-3");
      if (url.includes("ReSpeaker-Lite")) expect(id).toBe("respeaker-lite-full-kit");
      if (url.includes("pan-tilt")) expect(id).toBe("waveshare-2-axis-pan-tilt");
    }
  });
});
