import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { instructions, sources, sourcesFor } from "../site/components/kitchen-calendar/instructions";

const read = (name: string) => readFileSync(join(name === "Start-Here.ja.html" ? "site/scripts/kitchen-calendar" : "site/public/kitchen-calendar", name), "utf8");
const displayFiles = ["Calendar.html", "display.py", "requirements.txt"];
const google = (lang: string) => "https://support.google.com/calendar/answer/37648?hl=" + lang;

describe.each(["en", "ja"])("Kitchen Calendar handoff in %s", (lang) => {
  const ja = lang === "ja";
  const { steps, questions } = instructions(ja);
  const privacy = ja ? /暗号化されていないHTTP/ : /unencrypted HTTP/;
  const secret = ja ? "iCal 形式の非公開 URL" : "Secret address in iCal format";
  const tomorrow = ja ? /明日.{0,20}16:30/ : /tomorrow.{0,20}16:30/i;

  it("keeps guide anchors and puts privacy before the first calendar connection", () => {
    expect(steps.map(step => step.id)).toEqual(["identify", "mac", "safari", "print", "fit"]);
    const [identify, mac, safari, print, fit] = steps.map(step => step.text + " " + step.more);
    expect(identify).toMatch(/A1538.*A1550/);
    expect(mac).toMatch(privacy);
    expect(mac).toContain(ja ? "マイカレンダーの設定" : "Settings for my calendars");
    expect(mac).toContain(secret);
    expect(mac.search(privacy)).toBeLessThan(mac.indexOf(secret));
    expect(mac).toMatch(tomorrow);
    for (const name of ["ZIP", ...displayFiles]) expect(mac).toContain(name);
    expect(safari).toContain("16:30");
    expect(print).toMatch(/A1538.*A1550/);
    expect(print).toMatch(ja ? /印刷は不要/ : /skip printing/i);
    expect(fit).toMatch(/16:30.*17:00/);
    const faq = questions.flat().join(" ");
    for (const word of ["iCloud", "--stable", "Mac", "Google", "Safari", "@fhlcreative"]) {
      expect(faq).toContain(word);
    }
    expect(faq).toMatch(ja ? /未検証|未実施/ : /not been|untested/);
  });

  it("offers the official menu for each language, retaining English source access", () => {
    const links = sourcesFor(ja).map(([, , href]) => href);
    expect(links).toContain(google(lang));
    expect(links).toContain("https://support.apple.com/" + (ja ? "ja-jp" : "en-us") + "/108043");
    if (ja) expect(links.filter(href => href.includes("support.apple.com/")).every(href => href.includes("/ja-jp/"))).toBe(true);
    expect(sourcesFor(false)).toEqual(sources);
  });

  it("gives agents the full kit, a safe lookup, and one observable schedule change", () => {
    const brief = read(ja ? "Build-brief.ja.md" : "Build-brief.md");
    for (const name of [
      "Kitchen-Calendar.zip", ja ? "Start-Here.ja.html" : "Start Here.html",
      ...displayFiles, "Print/Kitchen-Calendar-Plans.pdf", "Print/Slot-test.stl",
      "Print/Kitchen-foot-print-twice.stl", "--lan", "--lang " + lang, "--stable",
      "https://www.hackshop.dev/mcp", "hackshop://reverse-engineering/ipad-mini-4-browser-dashboard",
      'find_reverse_engineering_examples({"query":"A1538"})', "@fhlcreative", "MIT", google(lang),
    ]) expect(brief, name).toContain(name);
    expect(brief).toMatch(privacy);
    expect(brief).toMatch(tomorrow);
    expect(brief).toMatch(/16:30.*17:00/);
    expect(brief).toContain("A1550");
    expect(brief).not.toMatch(/\/private-[^\s]+|http:\/\/192\.168\./);
  });
});

describe("Japanese offline quickstart", () => {
  it("uses kit-relative files, resolves local anchors, and works without remote assets", () => {
    const html = read("Start-Here.ja.html");
    expect(html).toContain('<html lang="ja">');
    expect(html).not.toMatch(/<(script|img|iframe|link|form)\b|@import|url\(|data:image/i);
    expect(html).toMatch(/@media print\s*\{[\s\S]*background:\s*(white|#fff)/);
    const hrefs = Array.from(html.matchAll(/href="([^"]+)"/g), m => decodeURIComponent(m[1]));
    for (const fragment of hrefs.filter(href => href.startsWith("#"))) {
      expect(html).toContain('id="' + fragment.slice(1) + '"');
    }
    for (const href of ["Calendar.html", "Build-brief.ja.md", "Start Here.html#assembly",
      "Print/Kitchen-Calendar-Plans.pdf", "Print/Slot-test.stl", "Print/Kitchen-foot-print-twice.stl",
      "LICENSE", google("ja")]) expect(hrefs).toContain(href);
  });

  it("separates offline tests from a private Mac setup and an optional stand", () => {
    const html = read("Start-Here.ja.html");
    for (const text of [
      "16:30", "17:00", "長い", "予定なし", "iCal 形式の非公開 URL", "暗号化されていないHTTP",
      "python3 -m venv .venv", "source .venv/bin/activate", "python3 -m pip install -r requirements.txt",
      "python3 display.py --lan 192.168.1.8 --lang ja", "Control-C", "Safari", "--stable",
      "A1538", "A1550", "50 mm", "112 mm", "印刷は不要", "未検証", "@fhlcreative",
    ]) expect(html, text).toContain(text);
    expect(html.indexOf("暗号化されていないHTTP")).toBeLessThan(html.indexOf("iCal 形式の非公開 URL"));
  });
});
