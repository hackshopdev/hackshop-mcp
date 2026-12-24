import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { launch, qa as defaultDir, watch } from "./browser.mjs";

const flagship = process.argv.includes("--flagship");
const qa = process.env.BENCH_PROOF ? resolve(process.env.BENCH_PROOF) :
  flagship ? resolve(defaultDir, "../hackshop-w11") : defaultDir;

const origin = new URL(process.env.BENCH_ORIGIN || "http://127.0.0.1:3248");
if (!["127.0.0.1", "localhost"].includes(origin.hostname)) throw Error("Use a local production build.");
const kits = {
  "kippo-a03": "Servo signal", "voice-assistant": "Microphone audio", "co2-pod": "Bus data",
  "macro-pad": "Key 1", "magsafe-dock": "Phone charger lead",
};
const shots = [], traces = [];
mkdirSync(qa, { recursive: true });
const browser = await launch();
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const mobile = width < 500;
    const page = await browser.newPage({
      viewport: { width, height }, deviceScaleFactor: flagship ? 2 : 1, hasTouch: mobile, isMobile: mobile,
      locale: "en-US", reducedMotion: "reduce",
    });
    const check = watch(page);
    await page.route("**/*", route => new URL(route.request().url()).origin === origin.origin ?
      route.continue() : route.fulfill({ status: 204 }));
    const snap = async name => {
      const file = name + "-" + width + "x" + height + ".png";
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), file + " overflow");
      await page.screenshot({ path: join(qa, file), animations: "disabled", scale: "css" });
      check();
      shots.push(file);
      console.log(file);
    };
    await page.goto(origin + "workbench");
    await page.locator('a[href^="/workbench/"] img').first().waitFor();
    await page.evaluate(() => Promise.all([...document.images].filter(img => img.loading !== "lazy").map(img => img.decode())));
    await snap("hub");
    for (const [slug, name] of Object.entries(kits)) {
      await page.goto(origin + "workbench/" + slug);
      const stage = page.locator("#bench-stage");
      const slider = page.getByRole("slider", { name: "Take apart, percent" });
      const settle = async () => {
        // Wait for the next paint before reading the progressive sample count.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        await page.waitForFunction(() => Number(document.querySelector("#bench-stage canvas")?.dataset.samples) >= 16, null, { timeout: 20000 });
        check();
      };
      await page.waitForSelector('#bench-stage[data-state="ready"]', { timeout: 90000 });
      await settle();
      if (flagship) {
        const size = await stage.locator("canvas").evaluate(el => [el.width / el.clientWidth, el.height / el.clientHeight]);
        assert.deepEqual(size, [2, 2], slug + " drawing buffer");
      }
      await snap(slug + "-assembled");
      await slider.press("End");
      await page.waitForSelector('[aria-valuetext="100 percent apart"]');
      await settle();
      const cards = stage.locator("button[data-form]");
      const clear = await cards.evaluateAll(nodes => {
        const bounds = document.getElementById("bench-stage").getBoundingClientRect();
        const rects = nodes.map(node => node.getBoundingClientRect());
        return rects.length > 0 && rects.every((a, i) => a.width && a.height &&
          a.left >= bounds.left && a.top >= bounds.top && a.right <= bounds.right && a.bottom <= bounds.bottom &&
          rects.slice(0, i).every(b => a.left >= b.right || b.left >= a.right || a.top >= b.bottom || b.top >= a.bottom));
      });
      assert(clear, slug + " missing, clipped or overlapping callouts");
      await snap(slug + "-exploded");
      const dot = stage.locator("button[aria-label^='1.']:visible");
      if (await dot.count()) await dot.click();
      await page.getByRole("tab", { name: "Wiring" }).click();
      const wires = page.locator("#panel-wiring ol button");
      const selected = wires.filter({ hasText: name }).first();
      assert(await selected.count(), slug + " missing wire " + name);
      if (mobile) await selected.tap();
      else {
        await selected.click();
        await page.mouse.move(2, 2);
      }
      await page.waitForSelector('[aria-valuetext="0 percent apart"]');
      await settle();
      const tags = stage.locator("[data-role]");
      assert.equal(await tags.count(), 2);
      assert.equal(await stage.locator('button[aria-label^="1."]:visible').count(), 0);
      const valid = await tags.evaluateAll(nodes => {
        const [a, b] = nodes.map(node => node.getBoundingClientRect());
        const box = document.getElementById("bench-stage").getBoundingClientRect();
        return [a, b].every(r => r.x >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom) &&
          (a.bottom <= b.top || b.bottom <= a.top || a.right <= b.x || b.right <= a.x);
      });
      assert(valid, slug + " overlapping or clipped pin cards");
      traces.push({ width, slug, pins: await tags.allTextContents() });
      if (!mobile && flagship) await page.evaluate(() => scrollTo(0, 0));
      await snap(slug + "-wiring");
      if (mobile) {
        const next = stage.getByRole("button", { name: "Next connection" });
        const prior = await tags.allTextContents();
        await next.tap();
        await settle();
        assert.notDeepEqual(await tags.allTextContents(), prior);
        await stage.getByRole("button", { name: "Previous connection" }).tap();
        await settle();
        assert.deepEqual(await tags.allTextContents(), prior);
      }
      await stage.locator("canvas").press("ArrowRight");
      await page.getByRole("button", { name: "Zoom in" }).click();
      await page.getByRole("button", { name: "Reset the view" }).click();
      await page.getByRole("tab", { name: "Print and cost" }).click();
      await settle();
      const total = page.locator("#panel-cost strong").first();
      const before = await total.textContent();
      await page.locator('#panel-cost input[type="checkbox"]').first().check();
      assert.equal(Math.round((Number(before.slice(1)) - Number((await total.textContent()).slice(1))) * 100), 2800);
      if (mobile) await page.getByRole("tablist").evaluate(el => el.parentElement.scrollIntoView({ block: "start" }));
      else await page.evaluate(() => scrollTo(0, 0));
      await page.mouse.move(2, 2);
      if (!flagship) await snap(slug + "-cost");
    }
    check();
    await page.close();
  }
  writeFileSync(join(qa, "browser-qa.json"), JSON.stringify({ deviceScaleFactor: flagship ? 2 : 1, shots, traces, errors: [] }, null, 2));
} finally {
  await browser.close();
}
