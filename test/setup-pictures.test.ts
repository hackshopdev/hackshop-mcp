import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SETUP_BUILDS } from "../site/lib/community/builds";
import { SETUP_PICTURES } from "../site/lib/community/setup-pictures";
import { setupTile } from "../site/lib/tile-media";

describe("full setup pictures", () => {
  it.each(SETUP_BUILDS.map((build) => build.id))("%s has a picture on disk and a description in both languages", (id) => {
    const picture = setupTile(id);
    expect(picture, `add site/public/setups/${id}/{poster,hero}.webp and run index-tile-media.ts`).toBeDefined();
    for (const file of picture!.srcSet.split(", ").map((item) => item.split(" ")[0]))
      expect(existsSync(join(__dirname, "../site/public", file)), file).toBe(true);
    expect(SETUP_PICTURES[id]?.alt.en).toBeTruthy();
    expect(SETUP_PICTURES[id]?.alt.ja).toBeTruthy();
  });
});
