import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ARTICLE_PICTURES, articleLead, articlePictureUrls, withArticlePictures } from "../site/lib/article-pictures";
import { getEditorialPost } from "../site/lib/editorial";
import bodies from "../site/lib/japanese/editorial-bodies.json";

const japanese: Record<string, { bodyHtml: string }> = bodies;
const onDisk = (url: string) => existsSync(join(__dirname, "../site/public", url));
const headings = (html: string) => [...html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)].map((match) => match[1]);

describe("article pictures", () => {
  it("adds every picture in both languages, with a file and a description", () => {
    for (const [slug, blocks] of Object.entries(ARTICLE_PICTURES)) {
      const post = getEditorialPost(slug)!;
      for (const [locale, source] of [["en", post.bodyHtml], ["ja", japanese[slug].bodyHtml]] as const) {
        const html = withArticlePictures(slug, source, locale);
        expect(html.match(/data-article-pictures/g), `${slug} ${locale}`).toHaveLength(blocks.length);
        const wanted = blocks.reduce((sum, block) => sum + (block.kind === "boards" ? block.boards.length : block.kind === "stands" ? block.stands.length : 0), 0);
        const images = [...html.matchAll(/<img [^>]*src="([^"]+)"[^>]*alt="([^"]*)"/g)];
        expect(images, `${slug} ${locale}`).toHaveLength(wanted);
        for (const [, src, alt] of images) {
          expect(onDisk(src), src).toBe(true);
          expect(alt.length).toBeGreaterThan(8);
        }
        // The article text itself is untouched.
        expect(html.replace(/<figure [\s\S]*?<\/figure>/g, "")).toBe(source);
      }
    }
  });

  it("keeps each setup's picture under the heading that names it", () => {
    const post = getEditorialPost("best-muse-gadget-setups")!;
    const titles = headings(post.bodyHtml);
    for (const block of ARTICLE_PICTURES["best-muse-gadget-setups"]) {
      if (block.kind !== "boards" || block.at === "start") continue;
      for (const board of block.boards) expect(titles[block.at]).toContain(board.name);
    }
    const pi = headings(getEditorialPost("muse-on-a-raspberry-pi")!.bodyHtml);
    expect(pi[0]).toBe("What Muse can do on a Raspberry Pi");
    expect(pi[1]).toBe("Which Raspberry Pi to use");
    expect(headings(getEditorialPost("get-something-3d-printed-without-a-printer")!.bodyHtml)[5]).toContain("What file to send");
    expect(headings(getEditorialPost("muse-desk-companion-watcher-vs-waveshare-vs-aipi")!.bodyHtml)[5]).toContain("Guition JC3248W535");
    expect(headings(getEditorialPost("build-an-ai-agent-body-in-an-afternoon")!.bodyHtml)[1]).toBe("Step 1: Pick a board");
  });

  it("lists absolute picture addresses for search engines and leaves other articles alone", () => {
    const urls = articlePictureUrls("muse-on-a-raspberry-pi");
    expect(urls[0]).toBe("https://www.hackshop.dev/renders/raspberry-pi-5/poster.webp");
    expect(new Set(urls).size).toBe(urls.length);
    expect(onDisk(articleLead("best-muse-gadget-setups")!.src)).toBe(true);
    expect(withArticlePictures("no-such-article", "<h2>A</h2>", "en")).toBe("<h2>A</h2>");
  });
});
