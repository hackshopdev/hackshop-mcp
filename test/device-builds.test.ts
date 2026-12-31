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
  let operation = "";
  const chain: Record<string, unknown> = {
    then: (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) =>
      Promise.resolve().then(() => typeof result === "function" ? result(operation) : result).then(resolve, reject),
  };
  for (const name of ["select", "insert", "update", "delete", "eq", "neq", "order", "limit", "maybeSingle"])
    chain[name] = (...args: unknown[]) => { operation ||= name; calls.push([name, ...args]); return chain; };
  return chain;
}
function receipt(status: string) {
  const [, row] = calls.find(([name]) => name === "insert")! as [string, { id: string }];
  return { error: null, data: { id: row.id, status } };
}
function buildStore(overrides: Partial<Record<"insert" | "update" | "select", () => unknown>> = {}) {
  mocks.from.mockImplementation(() => query((operation: string) => {
    if (operation === "insert") return overrides.insert ? overrides.insert() : receipt("uploading");
    if (operation === "update") return overrides.update ? overrides.update() : receipt("pending");
    if (operation === "select" && calls.some(([name]) => name === "insert"))
      return overrides.select ? overrides.select() : receipt("uploading");
    return { error: null, data: [] };
  }));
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
    buildStore();
    mocks.upload.mockImplementation(async (path: string) => ({
      error: null, data: { path, fullPath: "build-photos/" + path },
    }));
    mocks.remove.mockResolvedValue({ error: null });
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
    const update = calls.slice(calls.findIndex(([name]) => name === "update"));
    expect(update).toContainEqual(["eq", "id", row.id]);
    expect(update).toContainEqual(["eq", "status", "uploading"]);
    expect(update).toContainEqual(["select", "id,status"]);
    expect(mocks.notify).toHaveBeenCalledOnce();
  });
  it("does not upload without a matching reservation", async () => {
    buildStore({ insert: () => ({ error: null, data: { id, status: "uploading" } }) });
    expect((await send()).status).toBe(503);
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.notify).not.toHaveBeenCalled();
  });
  it.each([
    ["no rows", () => ({ error: null, data: null })],
    ["wrong row", () => ({ error: null, data: { id, status: "pending" } })],
    ["wrong status", () => receipt("uploading")],
  ] as const)("withholds the receipt and notification when the update returns %s", async (_, update) => {
    buildStore({ update });
    expect((await send()).status).toBe(503);
    expect(mocks.notify).not.toHaveBeenCalled();
  });
  it("recovers a lost update response only from an exact pending readback, without resubmitting", async () => {
    buildStore({ update: () => Promise.reject(new Error("interrupted")), select: () => receipt("pending") });
    const result = await send();
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({ received: true });
    expect(calls.filter(([name]) => name === "update")).toHaveLength(1);
    const readback = calls.slice(calls.findLastIndex(([name]) => name === "select"));
    expect(readback).toContainEqual(["eq", "id", receipt("pending").data.id]);
    expect(readback).toContainEqual(["eq", "device_id", "m5stack-stopwatch"]);
    expect(mocks.notify).toHaveBeenCalledOnce();
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(calls.some(([name]) => name === "delete")).toBe(false);
  });
  it.each([
    ["still uploading", () => receipt("uploading")],
    ["published", () => receipt("published")],
    ["declined", () => receipt("declined")],
    ["different row", () => ({ error: null, data: { id, status: "pending" } })],
    ["missing row", () => ({ error: null, data: null })],
    ["incomplete readback", () => ({ data: receipt("pending").data })],
    ["read unavailable", () => ({ error: new Error("unavailable"), data: null })],
    ["read rejected", () => Promise.reject(new Error("interrupted"))],
  ] as const)("leaves photos and row intact on ambiguous queue write and %s", async (_, select) => {
    buildStore({ update: () => ({ error: new Error("timeout"), data: null }), select });
    expect((await send()).status).toBe(503);
    expect(mocks.notify).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(calls.some(([name]) => name === "delete")).toBe(false);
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
  it.each([null, {}, { fullPath: "unrelated/0.webp" }])("requires a receipt for the expected photo path (%j)", async data => {
    mocks.upload.mockResolvedValueOnce({ error: null, data });
    expect((await send({}, 2)).status).toBe(503);
    expect(calls.some(([name]) => name === "update")).toBe(false);
    expect(mocks.notify).not.toHaveBeenCalled();
    const row = receipt("uploading").data;
    expect(mocks.remove).toHaveBeenCalledWith([row.id + "/0.webp", row.id + "/1.webp"]);
  });
  it("waits for sibling uploads to settle before cleaning up a rejected upload", async () => {
    const order: string[] = [];
    mocks.upload.mockRejectedValueOnce(new Error("upload interrupted")).mockImplementationOnce(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
      order.push("finished");
      return { error: null };
    });
    mocks.remove.mockImplementationOnce(async () => { order.push("removed"); return { error: null }; });
    expect((await send({}, 2)).status).toBe(503);
    expect(order).toEqual(["finished", "removed"]);
    const { data: row } = receipt("uploading");
    expect(mocks.remove).toHaveBeenCalledWith([`${row.id}/0.webp`, `${row.id}/1.webp`]);
    const deletion = calls.slice(calls.findIndex(([name]) => name === "delete"));
    expect(deletion).toContainEqual(["eq", "id", row.id]);
    expect(deletion).toContainEqual(["eq", "status", "uploading"]);
    expect(calls.some(([name]) => name === "update")).toBe(false);
  });
  it.each(["error", "incomplete response", "rejection"])("retains the reservation when photo cleanup fails by %s", async failure => {
    mocks.upload.mockResolvedValueOnce({ error: new Error("upload failed") });
    if (failure === "error") mocks.remove.mockResolvedValueOnce({ error: new Error("cleanup failed") });
    else if (failure === "incomplete response") mocks.remove.mockResolvedValueOnce({});
    else mocks.remove.mockRejectedValueOnce(new Error("cleanup interrupted"));
    expect((await send()).status).toBe(503);
    expect(mocks.remove).toHaveBeenCalledOnce();
    expect(calls.some(([name]) => name === "delete")).toBe(false);
  });
  it.each([
    ["already pending", () => receipt("pending")],
    ["different row", () => ({ error: null, data: { id, status: "uploading" } })],
    ["unknown", () => ({ error: new Error("unavailable"), data: null })],
  ] as const)("skips destructive photo cleanup when the reservation is %s", async (_, select) => {
    buildStore({ select });
    mocks.upload.mockResolvedValueOnce({ error: new Error("upload failed") });
    expect((await send()).status).toBe(503);
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(calls.some(([name]) => name === "delete")).toBe(false);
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
