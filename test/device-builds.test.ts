import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "../test/fixtures/next-server";
import { buildSchema } from "../site/lib/device-builds/validation";

const mocks = vi.hoisted(() => ({
  user: vi.fn(), clean: vi.fn(), notify: vi.fn(), from: vi.fn(),
  upload: vi.fn(), remove: vi.fn(), download: vi.fn(),
}));
vi.mock("../site/lib/ideas/auth", async importActual => ({
  ...await importActual<typeof import("../site/lib/ideas/auth")>(), requireIdeasUser: mocks.user,
}));
// CI's unit job may run without the site's sharp binary, so decoding is covered in the browser check.
vi.mock("../site/lib/device-builds/photo", () => ({ cleanPhoto: mocks.clean }));
vi.mock("../site/lib/device-builds/notify", () => ({ notifyNewBuild: mocks.notify }));
vi.mock("../site/lib/device-feedback/store", () => ({ feedbackWriter: () => ({
  from: mocks.from, storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove, download: mocks.download }) },
}) }));
import { DELETE, GET, POST } from "../site/app/api/devices/[id]/builds/route";
import { GET as photo } from "../site/app/api/device-builds/[id]/photos/[n]/route";

const calls: Array<[string, ...unknown[]]> = [];
/** Records every step of a Supabase query and answers with `result`. */
function query(result: unknown) {
  const chain: Record<string, unknown> = {
    then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve),
  };
  for (const name of ["select", "insert", "update", "delete", "eq", "neq", "order", "limit", "maybeSingle"])
    chain[name] = (...args: unknown[]) => { calls.push([name, ...args]); return chain; };
  return chain;
}
const url = "https://test.local/api";
const id = "0b9f7a52-6a0e-4a57-9d3c-0a8d3f3f8a11";
const ctx = { params: Promise.resolve({ id: "m5stack-stopwatch" }) };
const fields = { title: "Desk clock", body: "Took an evening.", maker_name: "Aki", link: "", locale: "ja", consent: "yes" };
function send(changes: Record<string, string> = {}, photos = 1, headers: Record<string, string> = { origin: "https://test.local" }) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ ...fields, ...changes })) form.set(key, value);
  for (let i = 0; i < photos; i++) form.append("photos", new Blob(["x"]), "p.jpg");
  return POST(new Request(url, { method: "POST", body: form, headers }), ctx);
}

describe("finished builds", () => {
  beforeEach(() => {
    vi.clearAllMocks(); calls.length = 0;
    mocks.user.mockResolvedValue({ userId: "owner-" + Math.random() });
    mocks.clean.mockResolvedValue({ data: Buffer.from("webp"), size: { w: 1600, h: 1200 } });
    mocks.from.mockImplementation(() => query({ error: null, data: [] }));
    mocks.upload.mockResolvedValue({ error: null }); mocks.remove.mockResolvedValue({ error: null });
  });
  it("needs consent, a title and a safe https link", () => {
    expect(buildSchema.safeParse(fields).success).toBe(true);
    for (const bad of [{ consent: "" }, { title: "a" }, { link: "javascript:alert(1)" }, { link: "http://example.org" },
      { body: "see https://example.org" }, { author_id: "someone" }])
      expect(buildSchema.safeParse({ ...fields, ...bad }).success, JSON.stringify(bad)).toBe(false);
  });
  it("queues a build for review and never publishes it", async () => {
    const receipt = await send({}, 2);
    expect(receipt.status).toBe(200);
    expect(await receipt.json()).toEqual({ received: true });
    const [, row] = calls.find(([name]) => name === "insert")! as [string, Record<string, unknown>];
    expect(row).toMatchObject({ device_id: "m5stack-stopwatch", status: "uploading", locale: "ja", photos: [{ w: 1600, h: 1200 }, { w: 1600, h: 1200 }] });
    expect(mocks.upload).toHaveBeenCalledTimes(2);
    expect(calls.filter(([name]) => name === "update")).toEqual([["update", { status: "pending" }]]);
    expect(mocks.notify).toHaveBeenCalledOnce();
  });
  it("refuses other sites, signed-out visitors, and missing, extra or unreadable photos", async () => {
    expect((await send({}, 1, { origin: "https://evil.example" })).status).toBe(403);
    expect((await send({}, 0)).status).toBe(400);
    expect((await send({}, 4)).status).toBe(400);
    mocks.clean.mockResolvedValueOnce(null);
    expect((await send()).status).toBe(400);
    mocks.user.mockResolvedValueOnce(NextResponse.json({}, { status: 401 }));
    expect((await send()).status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("reports the daily limit and leaves nothing behind when storage fails", async () => {
    mocks.from.mockImplementationOnce(() => query({ error: { message: "build_daily_limit" } }));
    expect((await send()).status).toBe(429);
    expect(mocks.upload).not.toHaveBeenCalled();
    calls.length = 0;
    mocks.upload.mockResolvedValue({ error: new Error("down") });
    expect((await send()).status).toBe(503);
    expect(mocks.remove).toHaveBeenCalledOnce();
    expect(calls.some(([name]) => name === "delete")).toBe(true);
    expect(mocks.notify).not.toHaveBeenCalled();
  });
  it("lists only published builds and keeps the account ID out", async () => {
    expect((await GET(new Request(url), ctx)).status).toBe(200);
    expect(calls).toContainEqual(["eq", "status", "published"]);
    expect(String(calls.find(([name]) => name === "select")![1])).not.toMatch(/author|reviewed_by/);
    expect((await GET(new Request(url), { params: Promise.resolve({ id: "missing" }) })).status).toBe(404);
  });
  it("lets the author alone remove a build with its photos", async () => {
    mocks.user.mockResolvedValue({ userId: "owner-one" });
    const request = () => new Request(`${url}?build=${id}`, { method: "DELETE", headers: { origin: "https://test.local" } });
    mocks.from.mockImplementation(() => query({ error: null, data: null }));
    expect((await DELETE(request(), ctx)).status).toBe(404);
    expect(mocks.remove).not.toHaveBeenCalled();
    mocks.from.mockImplementation(() => query({ error: null, data: { photos: [{ w: 1, h: 1 }] } }));
    expect((await DELETE(request(), ctx)).status).toBe(200);
    expect(mocks.remove).toHaveBeenCalledWith([`${id}/0.webp`]);
    expect(calls.filter(call => call[1] === "author_id").every(call => call[2] === "owner-one")).toBe(true);
  });
  it("serves photos of published builds only", async () => {
    const get = (n: string, build = id) => photo(new Request(url), { params: Promise.resolve({ id: build, n }) });
    expect((await get("0", "../secret")).status).toBe(404);
    expect((await get("9")).status).toBe(404);
    mocks.from.mockImplementation(() => query({ error: null, data: null }));
    expect((await get("0")).status).toBe(404);
    expect(calls).toContainEqual(["eq", "status", "published"]);
    mocks.from.mockImplementation(() => query({ error: null, data: { photos: [{ w: 1, h: 1 }] } }));
    mocks.download.mockResolvedValue({ data: new Blob(["webp"]), error: null });
    const shown = await get("0");
    expect(shown.status).toBe(200);
    expect(shown.headers.get("content-type")).toBe("image/webp");
    expect((await get("1")).status).toBe(404);
  });
});
