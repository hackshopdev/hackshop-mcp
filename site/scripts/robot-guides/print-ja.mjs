// Generate the six local Japanese editions after editions.mjs, out of band
// from the Next build. Uses only the shipped web copy, diagrams and stills.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { supplies, xml as e } from "./workshop-ja.mjs";
import plates from "../../lib/robot-guides/plates.json" with { type: "json" };
import { workshopFile } from "../../studio/guide-file.mjs";

const input = fileURLToPath(new URL("../../public/robot-guides", import.meta.url));
const out = process.argv[2] ? resolve(process.argv[2]) : input;
const styles = readFileSync(new URL("print-ja.css", import.meta.url), "utf8");
const pad = n => String(n).padStart(2, "0");
const box = '<span class="box" aria-hidden="true"></span>';
const link = (url, label) => {
  assert(/^https:\/\/|^#/.test(url), url);
  return '<a href="' + e(url) + '">' + e(label) + '</a>';
};

function table(rows, name = "") {
  const row = (cells, tag) => "<tr>" + cells.map(text => "<" + tag + ">" + e(text) + "</" + tag + ">").join("") + "</tr>";
  return '<table class="' + name + '"><thead>' + row(rows[0], "th") + "</thead><tbody>" +
    rows.slice(1).map(cols => row(cols, "td")).join("") + "</tbody></table>";
}

function shopping(items) {
  return '<div class="list' + (items.length >= 8 ? " tight" : "") + '">' + items.map(row => {
    const item = row.url ? link(row.url, row.label) : e(row.label);
    const times = row.steps.length ? "工程 " + row.steps.map(pad).join("・") : "";
    const count = row.count ? "　" + e(row.count) : "";
    return '<div class="item">' + box + '<div><div class="row"><strong>' + item + count +
      (row.optional && row.count !== "任意" ? '<span class="cond">脚を作る場合</span>' : "") +
      '</strong><span class="use">' + times + '</span></div><p class="note">' + e(row.note) + "</p></div></div>";
  }).join("") + "</div>";
}

function html(slug) {
  const folder = resolve(input, slug);
  const read = name => readFileSync(resolve(folder, name), "utf8");
  const viewer = read("viewer.ja.html");
  const inline = viewer.match(/<script id="book" type="application\/json">(.+?)<\/script>/s);
  const book = JSON.parse(inline?.[1] ?? read("sequence.ja.json"));
  const doc = supplies(book, slug);
  const base = "https://www.hackshop.dev/robot-guides/" + slug + "/";
  const uri = "https://www.hackshop.dev/ja/guides/" + slug;
  const listing = (title, n) => '<div class="section"><h2>' + e(title) + '</h2><span class="num">' + n + "</span></div>";
  const photo = (name, alt, extra = "") => {
    assert(/^[a-zA-Z0-9-]+(?:\.ja\.svg|\.jpg)$/.test(name), name);
    const type = name.endsWith(".jpg") ? "jpeg" : "svg+xml";
    const data = readFileSync(resolve(folder, name)).toString("base64");
    return '<img alt="' + e(alt) + '" class="' + extra + '" src="data:image/' + type + ';base64,' + data + '">';
  };
  const pages = [];
  const page = (name, content, css = "") => {
    const n = pages.length + 1;
    pages.push('<section id="p' + n + '" class="page"><header><b>hackshop</b><span>' + e(name) +
      "　/　" + e(book.title) + '</span></header><div class="' + css + '">' + content +
      '</div><footer>' + link(uri, "hackshop.dev/ja/guides/" + slug) +
      '<b>' + pad(n) + ' / 21</b></footer></section>');
  };
  const highlight = (label, value, shade = "") => '<div class="highlight ' + shade + '"><b>' + label + '</b>　' + e(value) + "</div>";
  const record = '<div class="record"><b>作業メモ</b>　確認できたこと・次に試すこと<div class="rule"></div></div>';
  const toc = (n, heading, note) => '<a href="#p' + n + '"><b class="code">' + pad(n) +
    '</b><span>' + heading + '</span><small>' + note + '</small></a>';
  page("製作ガイド", '<p class="kicker">デジタル試作　／　実機未検証</p><h1>' + e(book.title) +
    '</h1><h3>' + e(book.subject) + '</h3>' + photo("poster.jpg", book.alt ?? book.title + "のイメージ図", "photo cover") +
    '<p class="lead">' + e(book.description) + '</p>' +
    highlight("最初に", book.note, "scope") +
    '<div class="index">' + toc(2, "準備と接続", "部品・工具・接続表") +
    toc(5, "製作手順", "全10工程と確認欄") + toc(15, "図面と検証", "寸法図・試験・参考資料") +
    '</div><p class="note" style="margin-top:5mm">写真のような画像もCGです。各ページの下のリンクから最新の手順と3Dモデルを確認できます。</p>');
  page("準備", listing("部品と材料", pad(doc.parts.length)) +
    '<p>手元にあるものにチェックを入れます。型番と付属品を確かめ、必要なものだけを揃えましょう。</p>' +
    shopping(doc.parts) + '<p class="note">価格や在庫は変わります。販売元の最新の掲載内容、送料と税をご確認ください。</p>');
  page("準備", listing("工具と作業環境", pad(doc.tools.length)) +
    '<p>使う工程と注意点を確認し、準備ができたらチェックします。</p>' +
    shopping(doc.tools) + (book.parts.T1 ? highlight("パソコン", book.parts.T1[2]) : "") +
    '<p class="note">各工程に戻るときは、工程番号とチェック欄を目印にしてください。</p>');
  page("準備", listing("接続の確認", pad(doc.connections.length - 1)) + '<p>機種と端子を実物で照合します。接続のタイミングと順番は各工程をご覧ください。</p>' +
    table(doc.connections, "connections") + highlight("組み合わせ", book.match) + highlight("図面の範囲", book.scope, "scope") +
    '<div style="margin-top:7mm"><h3>型番・版・ポートのメモ</h3><div class="lines"></div></div>');

  for (const [i, step] of book.steps.entries()) {
    const file = file => link(base + workshopFile(file, true), file);
    const parts = step.parts.map(key => e(book.parts[key][1])).join("、");
    const tools = step.tools.map(key => e(book.tools[key][0])).join("、");
    const files = step.files.map(file);
    if (step.link) files.push(link(step.link[1], step.link[0]));
    files.push(link("#p" + (15 + doc.plates.indexOf(step.plate)), plates[step.plate][1] + " →"));
    files.push(link(base + "viewer.ja.html#step-" + (i + 1), "3Dで確認"));
    const dense = step.actions.join("").length > 230;
    page("製作手順", '<div class="section"><b class="stepno">' + pad(i + 1) + '</b><h2>' + e(step.title) + '</h2></div>' +
      photo(step.view + ".jpg", step.title + "のCG", "photo") +
      '<div class="spec">' + (parts ? "<div><b>部品</b>" + parts + "</div>" : "") +
      (tools ? "<div><b>工具</b>" + tools + "</div>" : "") +
      '</div><ol class="actions' + (dense ? " dense" : "") + '">' + step.actions.map(action => "<li>" + e(action) + "</li>").join("") + "</ol>" +
      highlight(box + "確認", step.check) + '<div class="files">' + files.join("") + "</div>" + record, "step");
  }
  for (const [i, plate] of doc.plates.entries()) {
    const title = plates[plate][1];
    const related = book.steps.flatMap((step, j) => step.plate === plate
      ? ['<li>' + link("#p" + (5 + j), "工程" + pad(j + 1) + "　" + step.title) +
         '<span class="code">p.' + pad(j + 5) + "</span></li>"] : []);
    page("図面", listing(title, pad(i + 1) + " / 05") +
      '<div class="frame">' + photo(plate + ".ja.svg", title) +
      '</div><div class="files">' + link(base + workshopFile(plate + ".svg", true), "図を拡大して見る（SVG）") + '</div>' +
      '<p class="scale">この図は縮尺が一定ではありません。実寸の確認には別紙の' +
      link(base + "template.pdf", "A4型紙") + 'を100%で印刷し、100 mmの基準線を測ってください。</p>' +
      '<h3>この図を使う工程</h3><ul class="related">' + related.join("") + "</ul>", "diagram");
  }
  page("検証", listing("シミュレーション結果", pad(book.results.length)) +
    '<p>設計上の仮定を使ったデジタル試験です。実機の性能や安全性は未確認です。</p>' +
    table([["試験項目", "結果", "条件と読み方"], ...book.results], "tests") + highlight("検証の範囲", book.limits, "scope") +
    '<div style="margin-top:9mm"><h3>実物で確かめること</h3><p>' + e(book.match) + '</p><div class="lines"></div></div>');
  page("資料", listing("参考資料と製作データ", pad(book.sources.length)) +
    '<p class="note">外部の資料には英語のページもあります。資料の対象機種と版をご確認ください。</p>' +
    book.sources.map(([name, url], i) => '<div class="source"><span class="code">' + pad(i + 1) +
      '</span><div>' + link(url, name) + '<p>' + e(url) + '</p></div></div>').join("") +
    '<div class="files">' + link(base + "checklist.ja.csv", "準備リスト") + link(base + "connections.ja.csv", "接続表") +
    link(uri + "#downloads", "製作データ") + link(base + "notices.txt", "ライセンス") + '</div>' +
    highlight("作業を続ける", "3Dモデルと各工程の確認欄はオンライン版にあります。紙のチェックはオンライン版に反映されません。"));
  assert.equal(pages.length, 21);
  return '<!doctype html><html lang="ja"><meta charset="utf-8"><title>' + e(book.title) +
    ' | hackshop 製作ガイド</title><style>' + styles + '</style><body>' + pages.join("") + '</body></html>';
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
try {
  const page = await browser.newPage({ locale: "ja-JP" });
  const requests = [];
  await page.route(/^https?:/, route => { requests.push(route.request().url()); return route.abort(); });
  await page.emulateMedia({ media: "print" });
  for (const slug of ["3d-scanner", "plant-caretaker", "voice-assistant", "tracking-camera", "camera-rover", "twin-arm-table"]) {
    const folder = resolve(out, slug);
    mkdirSync(folder, { recursive: true });
    await page.setContent(html(slug), { waitUntil: "load" });
    const stats = await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, image => image.decode()));
      const box = el => el.getBoundingClientRect();
      const bad = [];
      let spare = Infinity;
      const sections = [...document.querySelectorAll("section.page")];
      sections.forEach((section, i) => {
        const area = section.querySelector("div");
        const bounds = box(area);
        const footer = box(section.querySelector("footer"));
        const bottom = Math.max(...Array.from(area.children, el => box(el).bottom));
        spare = Math.min(spare, +((footer.top - bottom) * 25.4 / 96).toFixed(2));
        for (const child of area.querySelectorAll("*")) {
          const r = box(child);
          if (r.bottom > footer.top - 2 || r.top < bounds.top - 3 || r.left < bounds.left - 3 || r.right > bounds.right + 3) {
            bad.push([i + 1, child.tagName, child.textContent.trim().slice(0, 24), Math.round(r.bottom - footer.top), Math.round(r.right - bounds.right)]);
          }
        }
      });
      // Separate notes from the last action even on pages with long part lists.
      const records = sections.filter(s => s.querySelector(".record"));
      if (records.length !== 10) bad.push("Missing note area");
      for (const a of document.querySelectorAll("a[href]")) {
        const href = a.getAttribute("href");
        if (href.startsWith("#") && !document.querySelector(href)) bad.push(href);
      }
      return { sections: sections.length, images: document.images.length, links: document.links.length, spare, bad };
    });
    assert.equal(stats.sections, 21);
    assert.equal(stats.images, 16);
    assert.deepEqual(requests, []);
    console.log(slug, JSON.stringify({ ...stats, bad: stats.bad.slice(0, 8) }));
    assert.equal(stats.bad.length, 0, "Review page layout for " + slug);
    const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
    writeFileSync(resolve(folder, "guide.ja.pdf"), pdf);
  }
  await page.close();
} finally {
  await browser.close();
}
