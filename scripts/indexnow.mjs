#!/usr/bin/env node
// Tell IndexNow (Bing, Yandex, Seznam, Naver and others) about new pages.
//
//   node scripts/indexnow.mjs                 # dry run: print what would be sent
//   node scripts/indexnow.mjs --send          # POST to api.indexnow.org
//   node scripts/indexnow.mjs --send /a /b    # extra paths or full URLs
//
// The key file is site/public/<key>.txt and is served at the site root, so
// deploy it before the first --send. With no extra arguments the list is the
// /uses section and /body, English and Japanese.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const HOST = "www.hackshop.dev";
export const ENDPOINT = "https://api.indexnow.org/indexnow";
const SITE = `https://${HOST}`;
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The key: the one 32-hex-character .txt file in site/public whose content is its own name. */
export function indexNowKey(publicDir = join(root, "site", "public")) {
  const keys = readdirSync(publicDir)
    .filter((name) => /^[0-9a-f]{32}\.txt$/.test(name))
    .map((name) => name.slice(0, -4))
    .filter((key) => readFileSync(join(publicDir, `${key}.txt`), "utf8").trim() === key);
  if (keys.length !== 1) throw new Error(`Expected one IndexNow key file in ${publicDir}, found ${keys.length}`);
  return keys[0];
}

/** /uses, each use page and /body, English then Japanese, as in the sitemap. */
export function indexNowUrls() {
  const slugs = JSON.parse(readFileSync(join(root, "site", "lib", "uses", "slugs.json"), "utf8"));
  const paths = ["/uses", ...slugs.map((slug) => `/uses/${slug}`), "/body"];
  return paths.flatMap((path) => [SITE + path, `${SITE}/ja${path}`]);
}

export function indexNowPayload(urls = indexNowUrls(), key = indexNowKey()) {
  for (const url of urls) {
    if (new URL(url).host !== HOST) throw new Error(`${url} is not on ${HOST}`);
  }
  return { host: HOST, key, keyLocation: `${SITE}/${key}.txt`, urlList: [...new Set(urls)] };
}

async function main(argv) {
  const send = argv.includes("--send");
  const extra = argv.filter((arg) => !arg.startsWith("--")).map((arg) => (arg.startsWith("/") ? SITE + arg : arg));
  const payload = indexNowPayload(extra.length > 0 ? extra : indexNowUrls());
  if (!send) {
    console.log(`Dry run. Would POST ${payload.urlList.length} URLs to ${ENDPOINT}:`);
    console.log(JSON.stringify(payload, null, 2));
    console.log("Run again with --send to submit.");
    return;
  }
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
  // 200 and 202 mean accepted; 403 means the key file isn't live yet.
  console.log(`${response.status} ${response.statusText}: ${payload.urlList.length} URLs`);
  if (!response.ok) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
