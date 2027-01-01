/**
 * Render the public share cards as web layouts. Run from site with
 * CHROMIUM_PATH=/usr/bin/chromium node scripts/lesson-cards.mjs.
 * Chromium, Liberation Sans and Noto Sans CJK JP are installed on the QA host.
 * No navigation, remote fonts or third-party requests.
 */
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../public/", import.meta.url));
const cards = [
  ["index", "", "Interactive|hardware lessons", "実機なしで試せる|ハードウェア講座", "5 exercises · 7 devices", "5つの講座 · 7機種"],
  ["raspberry-pi-zero-2w", "Raspberry Pi Zero 2 W", "Which USB port|is for power?", "電源専用の端子は|どっち？"],
  ["raspberry-pi-4b", "Raspberry Pi 4 Model B", "Find the right|ports on a Pi 4B", "Pi 4Bの端子を|探そう"],
  ["raspberry-pi-5", "Raspberry Pi 5", "Find the right|ports on a Pi 5", "Pi 5の端子を|探そう"],
  ["m5stack-cardputer-adv", "Cardputer ADV · K132-ADV", "Fix a typo|on tiny keys", "小さなキーで|入力を直そう"],
  ["m5stack-cardputer-v1-1", "Cardputer v1.1 · K132-V11", "Which Cardputer|do you have?", "Cardputerの|型番を見分けよう", "Compare revisions", "機種を比較"],
  ["m5stack-stackchan", "M5Stack Stack-Chan", "Make Stack-Chan|turn and nod", "スタックチャンを|振り向かせよう"],
  ["m5stack-stopwatch", "M5Stack StopWatch · C152", "Run a pocket|counter", "小さなカウンターで|部品を数えよう"],
  ["brilliant-labs-halo", "Brilliant Labs Halo", "Fit a message|on one line", "Haloの通知を|1行にまとめよう"],
];
async function asset(id) {
  const vector = ["m5stack-cardputer-v1-1", "brilliant-labs-halo"].includes(id);
  const path = vector ? "directory-art/" + id + ".svg" : "renders/" + id + "/poster.webp";
  const image = await readFile(root + path);
  return "data:image/" + (vector ? "svg+xml" : "webp") + ";base64," + image.toString("base64");
}
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH, headless:true });
try {
  const page = await browser.newPage({ viewport:{width:1200,height:630}, deviceScaleFactor:1 });
  await page.route(/^https?:/, route => route.abort());
  for (const lang of ["en", "ja"]) {
    const out = root + "social/" + lang + "/lessons/";
    await mkdir(out, { recursive: true });
    const ja = lang === "ja";
    for (const [id, name, enTitle, jaTitle, enAction, jaAction] of cards) {
      const title = ja ? jaTitle : enTitle;
      const action = ja ? jaAction ?? "ブラウザーで体験" : enAction ?? "Try it in your browser";
      const ids = id === "index" ? ["raspberry-pi-zero-2w","m5stack-cardputer-adv","m5stack-stackchan","m5stack-stopwatch"] : [id];
      const images = await Promise.all(ids.map(asset));
      await page.setContent('<!doctype html><html lang="' + lang + '"><meta charset="utf-8"><style>' + style() +
        '</style><main><div class="brand"><i></i>hackshop</div><div class="copy"><span>' +
        (name || (ja ? "ブラウザーで体験" : "Try it in your browser")) + '</span><h1>' + title.split("|").join("<br>") +
        '</h1></div><footer>' + action + ' <b>→</b></footer></main><aside class="' + (id==="index"?"collection":"single") + '">' +
        images.map(img => '<img alt="" src="' + img + '">').join("") + '</aside></html>');
      const valid = await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(img => img.decode()));
        const h = document.querySelector("h1");
        while (h.scrollWidth > h.offsetWidth && parseInt(getComputedStyle(h).fontSize) > 42) {
          h.style.fontSize = parseInt(getComputedStyle(h).fontSize) - 1 + "px";
        }
        return document.documentElement.scrollWidth === 1200 && document.documentElement.scrollHeight === 630 &&
          h.scrollWidth <= h.offsetWidth && h.getBoundingClientRect().bottom < 494 &&
          document.querySelector("span").getBoundingClientRect().right < 608;
      });
      if (!valid) throw Error("Check line fit in " + lang + "/" + id);
      await page.screenshot({ path:out + id + ".jpg", type:"jpeg", quality:92 });
    }
  }
  console.log("Rendered " + cards.length * 2 + " bilingual lesson share cards at 1200 × 630");
} finally {
  await browser.close();
}

function style() {
  return `
*{box-sizing:border-box}
body{display:grid;grid-template-columns:592px 1fr;gap:8px;align-items:center;
  margin:0;height:630px;padding-right:30px;background:#0c110f;color:#f7f8f5;
  font:600 28px/1.2 'Liberation Sans', 'Noto Sans CJK JP',sans-serif}
main{height:100%;display:grid;grid-template-rows:92px 1fr 92px;padding:26px 24px 26px 50px;align-items:center}
.brand,footer{display:flex;align-items:center;gap:14px}
.brand{font-size:40px;letter-spacing:-1.5px}
i{display:inline-block;width:20px;height:20px;border-radius:5px;background:#ff8200}
span{font-size:26px;color:#c8d5cf;white-space:nowrap}
h1{font-size:70px;line-height:1.06;letter-spacing:-2.3px;margin:19px 0 0;white-space:nowrap;width:518px}
html:lang(ja) h1{line-height:1.26;letter-spacing:-.04em}
footer{border-top:1.5px solid #3e4943;color:#ffab53;padding-top:23px;gap:22px;margin-right:36px}
b{font-size:42px}
aside{width:570px;height:570px;display:grid;gap:12px;align-content:center}
img{display:block;width:100%;border-radius:25px}
.collection{grid-template-columns:1fr 1fr}
.collection img{height:265px;object-fit:cover;border-radius:17px}
.single img{height:450px;object-fit:cover}
`;
}
