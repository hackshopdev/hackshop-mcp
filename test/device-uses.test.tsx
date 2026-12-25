import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { DeviceUses, DeviceUsesLinks } from "../site/components/device-uses/DeviceUses";
import { countUses, deviceUsesLinks, usesForDevice, usesForLibraryPage } from "../site/lib/device-uses";
import { DEVICE_BUILDS, FRAME_BUILDS, FRAME_PAGES, PROJECT_DEVICES, RECORD_DEVICES } from "../site/lib/device-uses/builds";
import { COMMUNITY_BUILDS } from "../site/lib/community/builds";
import { allReverseEngineeringExamples } from "../site/lib/reverse-engineering-pages";
import { COMMUNITY_RECORDS } from "../site/lib/uses/community";

const catalog: { id: string }[] = JSON.parse(readFileSync("catalog.json", "utf8"));
const ids = new Set(catalog.map((device) => device.id));
const locales = ["en", "ja"] as const;
const japanese = /[\u3040-\u30ff\u4e00-\u9fff]/;

describe("how a device has been used", () => {
  it("ties builds only to records and devices that exist", () => {
    for (const [id, devices] of Object.entries(RECORD_DEVICES)) {
      expect(COMMUNITY_RECORDS.some((record) => record.id === Number(id)), id).toBe(true);
      for (const device of devices) expect(ids.has(device), device).toBe(true);
    }
    for (const [id, { devices, ja }] of Object.entries(PROJECT_DEVICES)) {
      expect(COMMUNITY_BUILDS.some((build) => build.id === id), id).toBe(true);
      expect(ja).toMatch(japanese);
      for (const device of devices) expect(ids.has(device), device).toBe(true);
    }
    for (const device of Object.keys(DEVICE_BUILDS)) expect(ids.has(device), device).toBe(true);
    for (const slug of Object.keys(FRAME_PAGES)) {
      expect(allReverseEngineeringExamples().some((example) => example.id === slug), slug).toBe(true);
    }
  });

  it("links every library example from its device, and the device from the example", () => {
    for (const example of allReverseEngineeringExamples()) {
      for (const device of example.catalog_device_ids) {
        for (const locale of locales) {
          const base = locale === "ja" ? "/ja" : "";
          const uses = usesForDevice(device, locale)!;
          expect(uses.pages.map((page) => page.href), device).toContain(`${base}/reverse-engineering/${example.id}`);
          const [link] = deviceUsesLinks([device], locale, `/reverse-engineering/${example.id}`);
          if (countUses(uses) > 1) expect(link).toMatchObject({ href: `${base}/devices/${device}#uses`, count: countUses(uses) - 1 });
          else expect(link).toBeUndefined();
        }
      }
    }
  });

  it("gives every build a maker, a source and text in both languages, without repeats", () => {
    for (const device of catalog) {
      const uses = usesForDevice(device.id, "ja");
      if (!uses) continue;
      expect(new Set(uses.builds.map((build) => build.url)).size, device.id).toBe(uses.builds.length);
      for (const build of uses.builds) {
        expect(build.by.trim(), build.id).not.toBe("");
        expect(build.url, build.id).toMatch(/^https:\/\//);
        expect(build.what, build.id).toMatch(japanese);
      }
      for (const page of uses.pages) expect(page.href).toMatch(/^\/ja\//);
    }
    expect(new Set(FRAME_BUILDS.map((build) => build.url)).size).toBe(FRAME_BUILDS.length);
  });

  it("shows other owners' builds on the photo frame pages, and the other frames", () => {
    for (const slug of Object.keys(FRAME_PAGES)) {
      for (const locale of locales) {
        const uses = usesForLibraryPage(slug, locale)!;
        const html = renderToStaticMarkup(createElement(DeviceUses, { uses, locale }));
        for (const build of uses.builds) expect(html, build.id).toContain(`href="${build.url}"`);
        for (const other of Object.keys(FRAME_PAGES)) {
          const href = `href="${locale === "ja" ? "/ja" : ""}/reverse-engineering/${other}"`;
          if (other === slug) expect(html).not.toContain(href);
          else expect(html).toContain(href);
        }
      }
    }
    expect(usesForLibraryPage("aimor-pf1007l-photo-frame", "en")!.builds[0].hardware.text).toContain("PF1007L");
    expect(usesForLibraryPage("roomba-692-local-mqtt", "en")).toBeNull();
  });

  it("renders nothing for a device without examples", () => {
    expect(usesForDevice("not-a-device", "en")).toBeNull();
    expect(renderToStaticMarkup(createElement(DeviceUses, { uses: usesForDevice("pebble-time", "en"), locale: "en" }))).toBe("");
    expect(renderToStaticMarkup(createElement(DeviceUsesLinks, { deviceIds: ["pebble-time"], locale: "en" }))).toBe("");
  });
});
