import { build } from "esbuild";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { launch, site, watch } from "../browser.mjs";

/** A loopback-only stage. The browser clock never drives the animation. */
export async function capture(entry, onPage) {
  const script = (await build({
    absWorkingDir: site, entryPoints: ["scripts/workbench/flagship/" + entry],
    write: false, tsconfig: "tsconfig.json", platform: "browser", bundle: true, minify: true,
  })).outputFiles[0].contents;
  const browser = await launch();
  const token = randomUUID();
  let sink, next = 0;
  const server = createServer(async (req, res) => {
    try {
      if (req.url === "/") return res.end("<!doctype html><link rel=icon href=data:,><script src=/stage.js></script>");
      if (req.url === "/stage.js") return res.writeHead(200, { "Content-Type": "text/javascript" }).end(script);
      if (/^\/workbench\/[a-z0-9-]+\/kit\.glb$/.test(req.url)) return res.end(readFileSync(join(site, "public", req.url)));
      if (req.method !== "POST" || !sink || req.url !== "/" + token + "/" + next) return res.writeHead(404).end();
      for await (const data of req) if (!sink.write(data)) await once(sink, "drain");
      next++;
      if (next % 180 === 0) console.log(next, "frames");
      res.end();
    } catch (error) {
      console.error(error);
      res.writeHead(500).end();
    }
  });
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    const check = watch(page);
    await page.goto("http://127.0.0.1:" + server.address().port);
    await onPage(page, async encoder => {
      sink = encoder.stdin;
      next = 0;
      await page.evaluate(key => window.stream(key), token);
      check();
      return next;
    });
    check();
  } finally {
    server.close();
    await browser.close();
  }
}
