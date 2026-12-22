import { Children, createElement, isValidElement, type ReactNode } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import InventoryPage from "../site/app/(en)/inventory/page";
import { InventoryEditor } from "../site/components/InventoryEditor";
import { originalTile } from "../site/lib/tile-media";

function findEditor(node: ReactNode): Parameters<typeof InventoryEditor>[0] | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Partial<Parameters<typeof InventoryEditor>[0]> & { children?: ReactNode }>(child)) continue;
    if (child.type === InventoryEditor) return child.props as Parameters<typeof InventoryEditor>[0];
    const nested = findEditor(child.props.children);
    if (nested) return nested;
  }
}

describe("inventory pictures", () => {
  it("shows every catalog device with the picture the gallery uses, and keeps every device selectable", () => {
    const props = findEditor(InventoryPage());
    expect(props).toBeDefined();
    const html = renderToStaticMarkup(createElement(InventoryEditor, props!));
    const pictures = [...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((match) => match[1]);
    expect(pictures).toEqual(props!.devices.map((device) => originalTile(device.id)?.src));
    expect(html).not.toContain("/api/img");
    for (const device of props!.devices) {
      const escapedName = renderToStaticMarkup(createElement("span", null, device.name)).slice(6, -7);
      expect(html, device.id).toContain(escapedName);
    }
    expect((html.match(/<button /g) ?? []).length).toBe(props!.devices.length);
  });
});
