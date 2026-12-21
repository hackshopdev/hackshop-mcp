import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { japaneseMetadata, japaneseTitle } from "../site/lib/japanese/metadata";
import { dismissDetailsOnEscapeOrOutside } from "../site/lib/ui/dismiss-details";
import { notFoundProperties } from "../site/lib/ui/nav-analytics";

type Handler = (event: unknown) => void;

function fakeDocument() {
  const handlers = new Map<string, Set<Handler>>();
  return {
    addEventListener: (type: string, fn: Handler) => {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type)!.add(fn);
    },
    removeEventListener: (type: string, fn: Handler) => handlers.get(type)?.delete(fn),
    fire: (type: string, event: unknown) => handlers.get(type)?.forEach((fn) => fn(event)),
    count: (type: string) => handlers.get(type)?.size ?? 0,
  };
}

function fakeMenu() {
  const summary = { focus: vi.fn() };
  const inside = { id: "inside" };
  const details = {
    open: true,
    contains: (node: unknown) => node === inside || node === summary,
    querySelector: (selector: string) => (selector === "summary" ? summary : null),
  };
  return { details, summary, inside };
}

const key = (k: string) => ({ key: k, preventDefault: vi.fn() });

describe("Japanese mobile menu dismissal", () => {
  it("closes on Escape and returns focus to the menu button", () => {
    const doc = fakeDocument();
    const { details, summary } = fakeMenu();
    dismissDetailsOnEscapeOrOutside(details as unknown as HTMLDetailsElement, doc as unknown as Document);
    doc.fire("keydown", key("Tab"));
    expect(details.open).toBe(true);
    const esc = key("Escape");
    doc.fire("keydown", esc);
    expect(details.open).toBe(false);
    expect(esc.preventDefault).toHaveBeenCalled();
    expect(summary.focus).toHaveBeenCalledTimes(1);
  });

  it("leaves Escape alone while the menu is closed", () => {
    const doc = fakeDocument();
    const { details, summary } = fakeMenu();
    details.open = false;
    dismissDetailsOnEscapeOrOutside(details as unknown as HTMLDetailsElement, doc as unknown as Document);
    const esc = key("Escape");
    doc.fire("keydown", esc);
    expect(esc.preventDefault).not.toHaveBeenCalled();
    expect(summary.focus).not.toHaveBeenCalled();
  });

  it("closes on a press outside the menu but not inside it", () => {
    const doc = fakeDocument();
    const { details, inside } = fakeMenu();
    dismissDetailsOnEscapeOrOutside(details as unknown as HTMLDetailsElement, doc as unknown as Document);
    doc.fire("mousedown", { target: inside });
    expect(details.open).toBe(true);
    doc.fire("mousedown", { target: { id: "page" } });
    expect(details.open).toBe(false);
  });

  it("removes its listeners on cleanup", () => {
    const doc = fakeDocument();
    const { details } = fakeMenu();
    const cleanup = dismissDetailsOnEscapeOrOutside(details as unknown as HTMLDetailsElement, doc as unknown as Document);
    expect(doc.count("keydown")).toBe(1);
    expect(doc.count("mousedown")).toBe(1);
    cleanup();
    expect(doc.count("keydown")).toBe(0);
    expect(doc.count("mousedown")).toBe(0);
  });

  it("is wired into the Japanese header menu", () => {
    const source = readFileSync(new URL("../site/components/japanese/JapaneseMenu.tsx", import.meta.url), "utf8");
    expect(source).toContain("dismissDetailsOnEscapeOrOutside(ref.current)");
    expect(source).toContain("ref={ref}");
  });
});

describe("tap targets", () => {
  const css = (path: string) => readFileSync(new URL(`../site/${path}`, import.meta.url), "utf8");

  it("keeps the mobile header controls at least 44px tall", () => {
    const header = css("components/SiteHeader.module.css");
    for (const selector of [".cta {", ".menuButton {", ".importButton {"]) {
      const block = header.slice(header.indexOf(selector), header.indexOf("}", header.indexOf(selector)));
      expect(block, selector).toContain("min-height: 44px");
    }
  });

  it("gives the one-letter X footer link a 24px-wide target", () => {
    expect(css("components/SiteFooter.module.css")).toMatch(/\.socials a \{ min-width: 24px; \}/);
  });
});

describe("Japanese 404", () => {
  it("routes unknown /ja URLs to a catch-all that 404s inside the Japanese layout", async () => {
    const page = await import("../site/app/ja/[...rest]/page");
    let thrown: unknown;
    try {
      page.default();
    } catch (error) {
      thrown = error;
    }
    expect(String((thrown as { digest?: string })?.digest)).toContain("404");
    const boundary = readFileSync(new URL("../site/app/ja/[...rest]/not-found.tsx", import.meta.url), "utf8");
    expect(boundary).toContain('export { default } from "../not-found"');
  });

  it("gives the Japanese 404 a Japanese, noindex title with no inherited canonical", async () => {
    const { metadata } = await import("../site/app/ja/[...rest]/layout");
    expect(metadata.title).toBe("ページが見つかりません · Hackshop");
    expect(metadata.robots).toEqual({ index: false });
    expect(metadata.alternates).toEqual({});
    expect(metadata.openGraph).not.toHaveProperty("url");
    expect(metadata.twitter).toMatchObject({ title: "ページが見つかりません · Hackshop" });
  });

  it("shows Japanese copy with links to /ja and /ja/uses and still fires page_not_found", () => {
    const source = readFileSync(new URL("../site/app/ja/not-found.tsx", import.meta.url), "utf8");
    expect(source).toContain("<h1>ページが見つかりません</h1>");
    expect(source).toContain('href="/ja"');
    expect(source).toContain('href="/ja/uses"');
    expect(source).toContain("<NotFoundTracking />");
  });

  it("tags page_not_found with the locale of the missing URL", () => {
    expect(notFoundProperties("/ja/nonexistent", "").locale).toBe("ja");
    expect(notFoundProperties("/ja", "").locale).toBe("ja");
    expect(notFoundProperties("/jargon", "").locale).toBe("en");
    expect(notFoundProperties("/muse/nope", "").locale).toBe("en");
  });
});

describe("Japanese titles", () => {
  it("adds the Hackshop suffix the English titles carry", () => {
    const meta = japaneseMetadata("/tools", "工作ツール", "用途に合わせてツールを選べます。");
    expect(meta.title).toBe("工作ツール · Hackshop");
    expect(meta.openGraph).toMatchObject({ title: "工作ツール · Hackshop" });
  });

  it("never doubles it when the title already names Hackshop", () => {
    expect(japaneseTitle("Hackshop｜AIを、冷蔵庫に。")).toBe("Hackshop｜AIを、冷蔵庫に。");
    expect(japaneseTitle("AIPI Lite の工作・評価 | Hackshop")).toBe("AIPI Lite の工作・評価 | Hackshop");
    expect(japaneseTitle("ハードウェア調査事例集")).toBe("ハードウェア調査事例集 · Hackshop");
  });
});
