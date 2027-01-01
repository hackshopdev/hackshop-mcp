import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { GadgetWallPage } from "@/components/gadget-wall/GadgetWallPage";
import { DeviceDetail, deviceMetadata, directoryParams } from "@/components/device-feedback/DevicePages";
import { cleanIds, directoryResults, resetFilter } from "@/lib/directory-ui";
import { directoryCards } from "@/lib/directory-cards";
import { directoryEntries, newDevices } from "@/lib/directory";
import { allGalleryItems } from "@/lib/gallery";
import { publicShareTarget } from "@/lib/public-share";
import { EXPLODED_MODELS } from "@/lib/models/boards";
import sitemap from "../site/app/sitemap";
import { searchEntries } from "@/lib/search/entries";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()), useRouter: () => ({push:()=>{}}), usePathname:()=>"/devices", useSearchParams:()=>new URLSearchParams(),
}));

const all = directoryEntries();
const files = (path:string) => resolve("site/public/"+path);
const slugs = new Set(directoryParams().map(d => d.id));
const urls = new Set(sitemap().map(e => e.url));
it("has unique, safe IDs, cited prices and original art for every new entry", () => {
  expect(newDevices.length).toBeGreaterThanOrEqual(239);
  expect(slugs.size).toBe(all.length);
  for (const d of all) {
    expect(d.id).toMatch(/^[a-z0-9][a-z0-9-]{0,119}$/);
    expect(d.hasExploded).toBe(EXPLODED_MODELS.some(m => m.deviceId === d.id));
    if (d.hasModel) expect(existsSync(files(new URL(d.urls.model!).pathname)), d.id).toBe(true);
    expect(d.summary.en.length).toBeGreaterThan(12);
    expect(d.summary.ja).toMatch(/[ぁ-んァ-ン一-龯]/);
    if (d.support === "build") continue;
    for (const source of [d.official,...d.repos.map(r => r.url),...(d.priceUsd == null ? [] : [d.priceSource])]) {
      expect(source, d.id).toMatch(/^https:\/\//);
      expect(new URL(source!).username).toBe("");
    }
    expect(d.urls.build).toBeNull();
    expect(d.urls.plan).toBeNull();
    const art = readFileSync(files("directory-art/"+d.id+".svg"),"utf8");
    expect(art).toContain('viewBox="0 0 640 480"');
    expect(art).not.toMatch(/<script|<image|<foreignObject|onload\s*=|(?:href|src)=["']https?:/i);
    expect(d.checked).toMatch(/^20\d\d-\d\d-\d\d$/);
    expect(Number.isFinite(Date.parse(d.checked))).toBe(true);
  }
});

describe.each(["en","ja"] as const)("hardware directory %s", locale => {
  const cards=directoryCards(locale);
  const base = locale === "ja" ? "/ja" : "";
  const ids = cards.map(item=>item.id);
  it("renders discoverable anchors for the complete directory and gallery, even with JavaScript off", () => {
    const html=renderToStaticMarkup(createElement(GadgetWallPage,{locale}));
    expect(new Set(ids)).toEqual(slugs);
    expect((html.match(/data-directory-open=/g)||[]).length).toBe(all.length);
    const gallery=allGalleryItems(locale);
    expect(new Set(gallery.map(i=>i.id))).toEqual(new Set(all.filter(i=>i.hasModel).map(i=>i.id)));
    for (const d of gallery) {
      expect(d.model).toBe(new URL(all.find(r => r.id===d.id)!.urls.model!).pathname);
      expect(existsSync(files(d.poster)),d.id).toBe(true);
    }
    const index = new Set(searchEntries(locale).map(i=>i.href));
    for (const d of newDevices) {
      const href=base+"/devices/"+d.id;
      expect(html).toContain('href="'+href+'"');
      expect(index.has(href),href).toBe(true);
      expect(urls.has("https://www.hackshop.dev"+href),href).toBe(true);
      expect(deviceMetadata(d.id,locale).alternates?.canonical).toBe(href);
    }
  });
  it("never invents a build for a reference-only model", () => {
    for (const id of ["reachy-mini-wireless","brilliant-labs-halo","omi-pendant","xgo-duck","seeed-respeaker-clip"]) {
      const html=renderToStaticMarkup(createElement(DeviceDetail,{id,locale}));
      expect(html).toContain("/api/directory/"+id+".md");
      expect(html).toContain("/gallery#view="+id);
      expect(html).not.toContain("/build/"+id);
    }
  });
  it("composes code, local terms, support, feature aliases and budget filters without inventing prices", () => {
    const results=(query:string,filter={})=>directoryResults(cards,query,{...resetFilter,...filter});
    expect(results("K132-ADV").map(d=>d.id)).toContain("m5stack-cardputer-adv");
    expect(results("スタックチャン").map(d=>d.id)).toContain("m5stack-stackchan");
    expect(results("Halo",{kind:"glasses"}).map(d=>d.id)).toContain("brilliant-labs-halo");
    expect(results("",{kind:"drawing"}).length).toEqual(EXPLODED_MODELS.length);
    expect(results("",{kind:"reference"}).length).toBe(newDevices.length);
    expect(results("",{kind:"build"}).every(d => !!d.legacy)).toBe(true);
    expect(results("",{kind:"3d"}).length).toBe(allGalleryItems(locale).length);
    expect(results("",{kind:"repo"}).length).toBe(all.filter(d=>d.repos.length>0).length);
    expect(results("",{budget:"50"}).every(d => d.usdMax != null && d.usdMax<=50)).toBe(true);
    expect(results("",{feature:"mic"})).toEqual(results("",{feature:"microphone"}));
  });
  it("supports direct comparison links made only of directory IDs", () => {
    const two=ids.slice(0,2);
    expect(cleanIds("#compare="+two.join(","),cards)).toEqual(two);
    expect(publicShareTarget(base+"/gadgets#compare="+two.join(","))?.locale).toBe(locale);
    for (const hash of ["#view=../../x","#compare=unlisted,"+ids[0],"#compare="+ids.slice(0,4).join(","),"#view=foo?email=test"]) {
      expect(cleanIds(hash,cards)).toEqual([]);
    }
    expect(publicShareTarget(base+"/gadgets?search=private")).toBeNull();
  });
});
