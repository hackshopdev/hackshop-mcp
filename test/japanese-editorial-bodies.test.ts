import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { editorialPosts } from "../site/lib/editorial";
import raw from "../site/lib/japanese/editorial-bodies.json";

type Article = { sourceSha256: string; bodyHtml: string; faq: { q: string; a: string }[] };
const japanese: Record<string, Article> = raw;
const structuralTags = (html: string) => html.match(/<\/?[a-z][a-z0-9]*/gi);
const attributeLinks = (html: string) => [...html.matchAll(/\b(?:src|href)="([^"]*)"/g)].map(m => m[1]);
const markupTokens = /[⟪⟫‹›]/u;

describe("fully localized Japanese editorials", () => {
  it("covers every published article and every FAQ", () => {
    expect(Object.keys(japanese).sort()).toEqual(editorialPosts.map(post => post.slug).sort());
    for (const post of editorialPosts) {
      const ja = japanese[post.slug];
      const source = JSON.stringify([post.bodyHtml, post.faq ?? []]);
      expect(ja.sourceSha256, post.slug + " English source changed").toBe(createHash("sha256").update(source).digest("hex"));
      expect(ja.faq, post.slug).toHaveLength(post.faq?.length ?? 0);
      expect(ja.bodyHtml, post.slug).toMatch(/[ぁ-ん]/);
      expect(ja.bodyHtml, post.slug).not.toMatch(markupTokens);
      expect(ja.faq.every(item => /[ぁ-ん]/.test(item.q) && /[ぁ-ん]/.test(item.a)), post.slug).toBe(true);
    }
  });

  it("retains the complete original document structure, code, sources and part tables", () => {
    for (const post of editorialPosts) {
      const ja = japanese[post.slug].bodyHtml;
      expect(structuralTags(ja), post.slug).toEqual(structuralTags(post.bodyHtml));
      const enUrls = attributeLinks(post.bodyHtml);
      const jaUrls = attributeLinks(ja);
      expect(jaUrls, post.slug).toHaveLength(enUrls.length);
      for (const [i, href] of enUrls.entries()) {
        // External sources and files retain their location; translated navigation can change locale and origin.
        if (href.startsWith("https://") && !/^https:\/\/(www\.)?hackshop\.dev\//.test(href)) {
          expect(jaUrls[i].replaceAll("&amp;", "&"), post.slug).toBe(href.replaceAll("&amp;", "&"));
        }
      }
      expect(ja.match(/<code[^>]*>[\s\S]*?<\/code>/g)).toEqual(post.bodyHtml.match(/<code[^>]*>[\s\S]*?<\/code>/g));
    }
  });
});
