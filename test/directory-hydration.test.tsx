import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { GadgetWallPage } from "@/components/gadget-wall/GadgetWallPage";
import { HardwareDirectory } from "@/components/directory/HardwareDirectory";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()), useRouter: () => ({push:()=>{}}), usePathname:()=>"/gadgets", useSearchParams:()=>new URLSearchParams(),
}));

describe.each(["ja", "en"] as const)("directory filter hydration in %s", locale => {
  it("uses the same option order even when the browser sorts feature names differently", () => {
    const page = GadgetWallPage({ locale });
    const directory = page.props.children.find((el: { type: unknown }) => el.type === HardwareDirectory);
    const render = () => renderToStaticMarkup(createElement(HardwareDirectory, directory.props))
      .match(/<option[^>]*>.*?<\/option>/g);
    const server = render();
    expect(server?.length).toBeGreaterThan(300);
    expect(server?.join(" ")).toContain(locale === "ja" ? "視線追跡" : "Eye tracking");
    // Node and Chrome can ship different ICU versions. Reproduce an ordering change
    // without depending on the ICU table installed on this runner.
    const original = String.prototype.localeCompare;
    const sort = vi.spyOn(String.prototype, "localeCompare").mockImplementation(function(this: string, ...args) {
      return -original.apply(this, args);
    });
    try {
      expect(render()).toEqual(server);
    } finally {
      sort.mockRestore();
    }
  });
});
