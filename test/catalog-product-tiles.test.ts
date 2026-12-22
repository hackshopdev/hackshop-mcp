import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { expect, it } from "vitest";
import catalog from "../site/catalog.json";
import { ProductTile } from "../site/components/ProductTile";
import { IMAGE_SOURCES } from "../site/lib/image-sources";
import { originalTile } from "../site/lib/tile-media";
import index from "../site/lib/tile-media.json";

it("keeps the lightweight client index in sync with catalog artwork and the photo fallback", () => {
  for (const device of catalog) expect(originalTile(device.id), device.id).toBeDefined();
  expect(index.photos).toEqual(Object.keys(IMAGE_SOURCES).sort());
});

it("uses original art even on models with no vendor photo and honors image priority", () => {
  const markup = renderToStaticMarkup(createElement(ProductTile, {deviceId: "arduino-uno-r3", name: "Arduino Uno R3", priority: true, hasPhoto: false}));
  expect(markup).toContain("/renders/arduino-uno-r3/poster.webp");
  expect(markup).toContain("/renders/arduino-uno-r3/hero.webp");
  expect(markup).toMatch(/fetchpriority="high"/i);
  expect(markup).not.toContain("/api/img");
  expect(originalTile("geekmagic-smalltv-ultra")?.src).toBe("/renders/geekmagic-smalltv-ultra/poster.webp");
});

it("requests photos for mapped legacy models and skips requests for unknown or photo-less IDs", () => {
  const tile = (deviceId: string, hasPhoto?: boolean) => renderToStaticMarkup(createElement(ProductTile, {deviceId, name: "Example", hasPhoto}));
  expect(tile("limesdr-mini-2")).toContain("/api/img?slug=limesdr-mini-2");
  expect(tile("limesdr-mini-2", false)).not.toContain("<img");
  expect(tile("unknown-device")).not.toContain("<img");
});
