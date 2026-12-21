import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { japaneseMetadata, japaneseTitle } from "../site/lib/japanese/metadata";
import { notFoundProperties } from "../site/lib/ui/nav-analytics";
import { dismissOnEscapeOrOutside, hoverPanel, leavePanel, pressPanel } from "../site/lib/ui/nav-disclosure";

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

/** An open panel (its button and links) the way SiteHeaderBar wires it: focus goes back only on Escape. */
function fakePanel() {
  const button = { focus: vi.fn() };
  const inside = { id: "inside" };
  const panel = { open: true };
  const options = {
    contains: (node: unknown) => node === inside || node === button,
    close: (returnFocus: boolean) => {
      panel.open = false;
      if (returnFocus) button.focus();
    },
  };
  return { panel, button, inside, options };
}

const key = (k: string) => ({ key: k, preventDefault: vi.fn() });

describe("header menu dismissal, both languages", () => {
  it("closes on Escape and returns focus to the menu button", () => {
    const doc = fakeDocument();
    const { panel, button, options } = fakePanel();
    dismissOnEscapeOrOutside(options, doc as unknown as Document);
    const tab = key("Tab");
    doc.fire("keydown", tab);
    expect(panel.open).toBe(true);
    expect(tab.preventDefault).not.toHaveBeenCalled();
    const esc = key("Escape");
    doc.fire("keydown", esc);
    expect(panel.open).toBe(false);
    expect(esc.preventDefault).toHaveBeenCalled();
    expect(button.focus).toHaveBeenCalledTimes(1);
  });

  it("closes on a press outside the panel but not inside it, without moving focus", () => {
    const doc = fakeDocument();
    const { panel, button, inside, options } = fakePanel();
    dismissOnEscapeOrOutside(options, doc as unknown as Document);
    doc.fire("mousedown", { target: inside });
    expect(panel.open).toBe(true);
    doc.fire("mousedown", { target: { id: "page" } });
    expect(panel.open).toBe(false);
    expect(button.focus).not.toHaveBeenCalled();
  });

  it("removes its listeners on cleanup, so Escape is left alone while everything is closed", () => {
    const doc = fakeDocument();
    const { button, options } = fakePanel();
    const cleanup = dismissOnEscapeOrOutside(options, doc as unknown as Document);
    expect(doc.count("keydown")).toBe(1);
    expect(doc.count("mousedown")).toBe(1);
    cleanup();
    expect(doc.count("keydown")).toBe(0);
    expect(doc.count("mousedown")).toBe(0);
    const esc = key("Escape");
    doc.fire("keydown", esc);
    expect(esc.preventDefault).not.toHaveBeenCalled();
    expect(button.focus).not.toHaveBeenCalled();
  });

  it("is wired into the one header both languages use, only while a panel is open", () => {
    const read = (path: string) => readFileSync(new URL(`../site/${path}`, import.meta.url), "utf8");
    const bar = read("components/SiteHeaderBar.tsx");
    expect(bar).toMatch(/if \(!openId\) return;[\s\S]{0,80}return dismissOnEscapeOrOutside\(/);
    expect(bar).toMatch(/if \(returnFocus && !elsewhere\)[^\n]*data-disclosure-button="\$\{openId\}"[^\n]*\.focus\(\)/);
    expect(read("components/japanese/JapaneseNavigation.tsx")).toContain('<SiteHeader locale="ja" />');
  });
});

describe("header panels: hover, click and one at a time", () => {
  it("opens on hover and closes when the mouse leaves", () => {
    const open = hoverPanel(null, "projects");
    expect(open?.id).toBe("projects");
    expect(leavePanel(open, "projects")).toBeNull();
  });

  it("keeps a hovered panel open on the first click, and closes it on the next", () => {
    const clicked = pressPanel(hoverPanel(null, "projects"), "projects");
    expect(clicked?.id).toBe("projects");
    expect(leavePanel(clicked, "projects")).toBe(clicked);
    expect(hoverPanel(clicked, "projects")).toBe(clicked);
    expect(pressPanel(clicked, "projects")).toBeNull();
  });

  it("opens and closes with the keyboard alone", () => {
    const open = pressPanel(null, "tools");
    expect(open?.id).toBe("tools");
    expect(pressPanel(open, "tools")).toBeNull();
  });

  it("replaces the open panel, and a late mouse-out never closes the new one", () => {
    const first = pressPanel(null, "projects");
    expect(pressPanel(first, "hardware")?.id).toBe("hardware");
    const hovered = hoverPanel(first, "hardware");
    expect(hovered?.id).toBe("hardware");
    expect(leavePanel(hovered, "projects")).toBe(hovered);
  });
});

describe("tap targets", () => {
  const css = (path: string) => readFileSync(new URL(`../site/${path}`, import.meta.url), "utf8");

  it("keeps the mobile header controls at least 44px tall", () => {
    const header = css("components/SiteHeader.module.css");
    for (const selector of [".header .cta {", ".menuButton {", ".importButton {", ".panelSignIn,", ".menu .item {", ".menuNav .menuUtilities a {"]) {
      const block = header.slice(header.indexOf(selector), header.indexOf("}", header.indexOf(selector)));
      expect(block, selector).toContain("min-height: 44px");
    }
  });

  it("gives the footer's social icons 44px targets and names", () => {
    expect(css("components/SiteFooter.module.css")).toMatch(/\.socials a \{[^}]*width: 44px; height: 44px; \}/);
    expect(css("components/SiteFooter.tsx")).toContain("aria-label={name}");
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
