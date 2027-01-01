import { editorialPosts, getEditorialPost } from "@/lib/editorial";
import { editorialCopy } from "@/app/ja/resources/ContentEditorial";
import translations from "@/lib/japanese/editorial-bodies.json";
import { signPath } from "./room-sign";

const site = "https://www.hackshop.dev";
type Locale = "en" | "ja";

export const FIELD_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const fieldGuides = editorialPosts.filter(post => FIELD_NUMBERS.includes(post.number));
export function signDevice(n: number) {
  if (n === 5) return "phone";
  if (n === 10) return "pi";
  return null;
}

// These articles use a deliberately small set of tags. Keep shared copy,
// numbered steps and public destinations identical to the web pages.
function renderText(body: string, canonical: string) {
  let counter: number | null = null;
  return body
    .replace(/<a href="([^"]+)">([^<]+)<\/a>/g, (_, href, label) =>
      "[" + label + "](" + new URL(href.replaceAll("&amp;", "&"), canonical).href + ")")
    .replace(/<h2[^>]*>/g, "\n## ")
    .replaceAll("<h3>", "\n### ")
    .replace(/<\/(?:h2|h3)>/g, "\n\n")
    .replaceAll("<p>", "").replaceAll("</p>", "\n\n")
    .replace(/<\/?strong>/g, "**")
    .replace(/<\/?code>/g, "`")
    .replace(/<ol(?: start="([0-9]+)")?>|<ul>|<li>/g, (tag, start) => {
      if (tag === "<li>") return counter === null ? "- " : counter++ + ". ";
      counter = tag === "<ul>" ? null : Number(start ?? 1);
      return "";
    })
    .replace(/<\/(?:li|ol|ul)>/g, "\n")
    .replaceAll("&amp;", "&")
    .replace(/\n{3,}/g, "\n\n").trim();
}

export function fieldMarkdown(slug: string, locale: Locale) {
  const post = getEditorialPost(slug);
  if (!post || !FIELD_NUMBERS.includes(post.number) || !Object.hasOwn(translations, slug)) return null;
  const ja = locale === "ja";
  const root = site + (ja ? "/ja" : "");
  const page = root + "/resources/" + slug;
  const device = signDevice(post.number);
  const { title, summary } = ja ? editorialCopy(post) : { title: post.title, summary: post.description };
  const body = ja ? translations[slug as keyof typeof translations].bodyHtml : post.bodyHtml;
  return [
    "# " + title, "",
    "[" + (ja ? "記事を開く" : "Read the article") + "](" + page + ") · " + post.updatedAt,
    "",
    summary,
    "",
    ...(device ? [
      ja
        ? `[10秒テスト](${page}#room-sign)を始めると「集中中」になり、タイマーが終わると「空いています」に戻ります。`
        : `Start the [ten-second test](${page}#room-sign). Focus should change back to Available when the timer ends.`,
      ja
        ? `[オフライン用HTML](${site}${signPath(locale)})は端末ごとに独立して動きます。予定表やセンサーとは接続せず、実機の動作確認は利用者が行います。`
        : `The [offline HTML](${site}${signPath(locale)}) runs independently on each device. It has no calendar connection or sensors. Ask the reader to verify it on their hardware.`,
      "",
    ] : []),
    renderText(body, page),
    "",
    ja ? "## 参考資料" : "## Sources",
    "",
    ...post.sources.map(({ label, url }) => "- [" + label + "](" + url + ")"),
    "",
  ].join("\n");
}

export function fieldResponse(slug: string, locale: Locale) {
  const guide = fieldMarkdown(slug, locale);
  return guide ? new Response(guide, {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "X-Robots-Tag": "noindex, follow", "Content-Language": locale },
  }) : new Response("Not found", { status: 404 });
}
