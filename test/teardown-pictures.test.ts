import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allReverseEngineeringSlugs, getReverseEngineeringExample } from "../site/lib/reverse-engineering-pages";
import { teardownPicture } from "../site/lib/teardown-picture";

describe("teardown pictures", () => {
  it.each(allReverseEngineeringSlugs())("%s has a picture on disk", (slug) => {
    const picture = teardownPicture(getReverseEngineeringExample(slug)!);
    expect(picture, `add site/public/teardowns/${slug}/{poster,hero}.webp and run index-tile-media.ts`).toBeDefined();
    for (const file of picture!.srcSet.split(", ").map((item) => item.split(" ")[0]))
      expect(existsSync(join(__dirname, "../site/public", file)), file).toBe(true);
  });
});
