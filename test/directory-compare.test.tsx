import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DeviceCompare } from "@/components/directory/DeviceCompare";
import { featureKey, featureLabel } from "@/lib/directory-labels";
import type { DirectoryCard } from "@/lib/directory-ui";

function card(id: string, extra: Partial<DirectoryCard> = {}): DirectoryCard {
  return {
    id, name: "Device " + id, brand: "Acme", title: id, form: "board", formLabel: "Board",
    category: "dev", categoryLabel: "Development", modelNumbers: "", checked: "2026-12-30",
    tags: [], chip: null, build: false, price: null, usd: 987.6, usdMax: 1234,
    official: null, repoCount: 0, hasModel: false, hasExploded: false, features: [],
    art: "/directory-art/" + id + ".svg", href: "/devices/" + id, ...extra,
  };
}
function render(items: DirectoryCard[], locale: "en" | "ja") {
  return renderToStaticMarkup(createElement(DeviceCompare, { items, locale, onOpen: vi.fn(), onRemove: vi.fn() }));
}

describe("directory comparison", () => {
  it("uses the supplied price, distinguishes unknowns, and keeps links scoped to each model", () => {
    const html = render([card("a", {
      price: "$24–$30 used", chip: "ESP32-S3", official: "https://example.org/a", hasModel: true,
      build: true, repoCount: 2, features: ["mic", "microphone", "wifi"],
    }), card("b", { official: "javascript:no" })], "en");
    expect(html).toContain('data-devices="2"');
    expect(html).toContain('scope="row"');
    expect(html).toContain("Differences only");
    expect(html).toContain("Remove Device a from comparison");
    expect(html).toContain("$24–$30 used");
    expect(html).not.toMatch(/987|1234|javascript:/);
    expect(html).toContain("Not listed");
    expect(html).toContain("ESP32-S3");
    expect(html).toContain("3D model");
    expect(html).toContain("Build plan");
    expect(html).toContain("Reference only");
    expect(html).toContain("Microphone · Wi-Fi");
    expect(html.match(/Microphone/g)).toHaveLength(1);
    expect(html).toContain('href="https://example.org/a"');
    expect(html).toContain('href="/devices/b"');
    expect(html).not.toContain("<dialog");
  });

  it("localizes three columns, technical labels, actions and the price caveat", () => {
    const html = render([
      card("a", { price: "¥3,100", href: "/ja/devices/a", hasModel: true, hasExploded: true }),
      card("b", { features: ["local-ai", "usb-c"] }), card("c"),
    ], "ja");
    expect(html).toContain('data-devices="3"');
    expect(html).toContain("3Dモデル・分解図");
    expect(html).toContain("ローカルAI");
    expect(html).toContain("USB-C");
    expect(html).toContain("¥3,100");
    expect(html).toContain("違いだけ表示");
    expect(html).toContain("Device cを比較から外す");
    expect(html).toContain('href="/ja/devices/a"');
    expect(html).toContain("最新の価格と在庫");
  });

  it("groups equivalent tags without conflating related specs", () => {
    expect(featureKey("mic")).toBe(featureKey("microphone"));
    expect(featureKey("e-ink")).toBe(featureKey("eink"));
    expect(featureLabel("mic", "ja")).toBe("マイク");
    expect(featureKey("touch")).not.toBe(featureKey("touchscreen"));
    expect(featureLabel("future-feature", "en")).toBe("Future feature");
  });
});
