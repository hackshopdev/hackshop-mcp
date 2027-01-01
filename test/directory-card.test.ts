import { it, expect,vi } from "vitest";
import { join } from "node:path";
import { GET } from "../site/app/og/directory/[id]/route";

it("renders a nested gradient device SVG as a real share image in the Next OG runtime", async () => {
  const site = join(process.cwd(),"site");
  const root = vi.spyOn(process, "cwd").mockReturnValue(site);
  try {
    const id = "reachy-mini-wireless";
    const response = await GET(new Request("https://www.hackshop.dev/og/directory/" + id), { params: Promise.resolve({id}) });
    expect(response.headers.get("content-type")).toContain("image/png");
    const data = Buffer.from(await response.arrayBuffer());
    expect(data.readUInt32BE(16)).toBe(1200);
    expect(data.readUInt32BE(20)).toBe(630);
    expect(data.length).toBeGreaterThan(20000);
  } finally {root.mockRestore();}
});
