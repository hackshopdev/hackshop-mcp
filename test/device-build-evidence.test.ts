import { createClient } from "../site/node_modules/@supabase/supabase-js";
import sharp from "../site/node_modules/sharp";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { encodeNote } from "@/lib/device-builds/report";
import { decodeNote } from "@/lib/device-builds/report-validation";
import { publicBuild, reportSnapshot, type BuildRow } from "@/lib/device-builds/evidence";
import { reviewBuild } from "@/lib/device-builds/review";
import { GET as builds, POST as submit } from "@/app/api/devices/[id]/builds/route";
import { GET as fetchPhoto } from "@/app/api/device-builds/[id]/photos/[n]/route";
import { GET as reviews, POST as rate } from "@/app/api/devices/[id]/reviews/route";

const stubs = vi.hoisted(() => ({ db: vi.fn(), rpc: vi.fn(), notify: vi.fn(), clean: vi.fn(), userId: "" }));
vi.mock("@/lib/device-feedback/store", () => ({ feedbackWriter: stubs.db }));
vi.mock("@/lib/device-builds/photo", async actual => ({
  ...await actual<typeof import("../site/lib/device-builds/photo")>(), cleanPhoto: stubs.clean,
}));
vi.mock("@/lib/device-builds/notify", () => ({ notifyNewBuild: stubs.notify }));
vi.mock("@/lib/ideas/store", () => ({ anonIdeasClient: () => ({ rpc: stubs.rpc }) }));
vi.mock("@/lib/ideas/auth", async actual => ({
  ...await actual<typeof import("../site/lib/ideas/auth")>(), requireIdeasUser: async () => ({ userId: stubs.userId }),
}));

const report = {
  revision: "Test rev. 1", firmware: "fixture-v2", tested_on: "2026-12-11", worked: "Power LED lit.",
  issue: "No image", fix: "Swapped display cable",
};
const rating = { rating: 5, body: "Useful.", report };
const device = "brilliant-labs-halo"; // reference-only, no Hackshop build plan
const ctx = { params: Promise.resolve({ id: device }) };
const origin = "https://synthetic.invalid";
const request = (data: unknown) => new Request(origin, { method: "POST", headers: { origin }, body: JSON.stringify(data) });
function upload(extra: Record<string, string> = {}, duplicates = false, includePhoto = true) {
  const form = new FormData();
  const fields = { title: "Bench test", locale: "ja", body: "追記", maker_name: "Tester", link: "",
    consent: "yes", report: JSON.stringify(report), ...extra };
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  if (duplicates) form.append("report", JSON.stringify(report));
  if (includePhoto) form.append("photos", new Blob(["synthetic"]), "test.jpg");
  return submit(new Request(origin, { method: "POST", body: form, headers: { origin } }), ctx);
}

type TestRow = BuildRow & { author_id: string; status: string; reviewed_by?: string };
let row: TestRow;
let good: Buffer;
let photo: Buffer;
let missing: number;
let downloadType: string;
let downloads: number[];
let cleanupFailed: boolean;
beforeAll(async () => {
  good = await sharp({ create: { width: 500, height: 300, channels: 3, background: "#806633" } }).webp().toBuffer();
});
let review: { body: string; author_id: string; device_id: string; rating: number; updated_at: string };
let uploads: number;
let removals: number;
let emptyWrite: boolean;
const fields = new Set(["title", "id", "link_url", "body", "device_id", "locale", "maker_name", "reviewed_at", "photos"]);
function decision(choice = "0", action = "publish-build") {
  const data = new FormData();
  data.set("id", row.id);
  data.set("action", action);
  data.set("snapshot", reportSnapshot(row));
  data.set("photo_check", choice);
  return data;
}

beforeEach(({ task }) => {
  vi.clearAllMocks();
  // Keep the server's real per-user rate limiter isolated across tests.
  stubs.userId = "private-owner-" + task.id;
  uploads = 0; removals = 0; emptyWrite = false; photo = good;
  downloads = []; missing = -1; downloadType = "image/webp"; cleanupFailed = false;
  stubs.clean.mockResolvedValue({ size: { w: 500, h: 300 }, data: Buffer.from(photo) });
  // Exercise the real installed PostgREST and Storage SDKs against an
  // in-memory response transport. No network, login, upload or email.
  const transport: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin !== origin) throw new Error("unexpected host");
    const method = init?.method ?? "GET";
    const q = url.searchParams;
    if (url.pathname === "/storage/v1/object/build-photos" && method === "DELETE") {
      expect(row.status).toBe("declined");
      expect(JSON.parse(String(init?.body))).toEqual({ prefixes: row.photos.map((_, i) => row.id + "/" + i + ".webp") });
      removals++;
      if (cleanupFailed) return Response.json({ error: "temporary" }, { status: 403 });
      return Response.json([]);
    }
    if (url.pathname.startsWith("/storage/v1/object/")) {
      const index = Number(url.pathname.split("/").at(-1)?.split(".")[0]);
      expect(url.pathname.endsWith("build-photos/" + row.id + "/" + index + ".webp")).toBe(true);
      if (method === "POST") {
        uploads++;
        return Response.json({ Key: "build-photos/" + row.id + "/0.webp", Id: "test" });
      }
      if (method === "GET") {
        downloads.push(index);
        if (index === missing) return Response.json({ error: "missing" }, { status: 404 });
        return new Response(new Uint8Array(photo), { headers: { "Content-Type": downloadType } });
      }
      throw new Error("unexpected storage request");
    }
    if (url.pathname === "/rest/v1/device_reviews") {
      if (method === "POST") {
        review = JSON.parse(String(init?.body));
        return Response.json([]);
      }
      expect(q.get("author_id")).toBe("eq." + stubs.userId);
      expect(q.get("device_id")).toBe("eq." + device);
      return Response.json([{ ...review, verified: true }]);
    }
    expect(url.pathname).toBe("/rest/v1/device_builds");
    if (method === "GET" && q.has("author_id")) {
      expect(q.get("author_id")).toBe("eq." + stubs.userId);
      expect(q.get("device_id")).toBe("eq." + device);
      expect(q.get("status")).toBe("neq.uploading");
      expect(q.get("order")).toBe("created_at.desc,id.desc");
      expect(q.get("limit")).toBe("21");
      const start = Number(q.get("offset"));
      return Response.json(Array.from({ length: Math.min(21, 23 - start) }, (_, i) =>
        ({ id: String(start + i), title: "Test", status: "published", author_id: "private" })));
    }
    if (q.get("photos->0->>cleanup_pending")) {
      expect(q.get("photos->0->>cleanup_pending")).toBe("eq.true");
      expect(q.get("status")).toBe("eq.declined");
      if (!row.photos[0]?.cleanup_pending) return Response.json([]);
    }
    if (method === "POST") {
      row = JSON.parse(String(init?.body));
      expect(row.status).toBe("uploading");
      return Response.json([{ id: row.id, status: row.status }]);
    }
    if (method === "PATCH") {
      expect(q.get("id")).toBe("eq." + row.id);
      expect(q.get("status")).toBe("eq." + row.status);
      if (emptyWrite) return Response.json([]);
      Object.assign(row, JSON.parse(String(init?.body)));
      return Response.json([{ id: row.id, status: row.status }]);
    }
    if (q.get("status") !== "eq." + row.status) return Response.json([]);
    if (q.get("id")) expect(q.get("id")).toBe("eq." + row.id);
    else {
      expect(q.get("device_id")).toBe("eq." + device);
      for (const col of q.get("select")!.split(",")) expect(fields.has(col)).toBe(true);
    }
    // Even a malformed provider response containing private metadata must
    // not cause account IDs, storage digests or forged badges to surface.
    return Response.json([{ ...row, checked_photo: 24 }]);
  };
  stubs.db.mockReturnValue(createClient(origin, "synthetic", {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }, global: { fetch: transport },
  }));
});

describe("Device report storage and publication", () => {
  it("requires an actual stored photo even for a reviewed clip and no revision label", async () => {
    expect((await upload({ link: "https://vimeo.com/1234" })).status).toBe(200);
    const approval = decision("none");
    approval.set("review_link", "yes");
    missing = 0;
    await expect(reviewBuild(approval, "editor")).rejects.toThrow("Photo 1");
    expect(downloads).toEqual([0]);
    expect(row.status).toBe("pending");
    expect(await (await builds(new Request(origin), ctx)).json()).toEqual({ builds: [] });
    await reviewBuild(decision("none", "decline-build"), "editor");
    expect(removals).toBe(1);
    expect(downloads).toEqual([0]);
  });
  it("checks all photos even when only photo 1 could receive a label", async () => {
    await upload();
    row.photos.push({ ...row.photos[0] }, { ...row.photos[0] });
    missing = 2;
    await expect(reviewBuild(decision("0"), "editor")).rejects.toThrow("Photo 3");
    expect(downloads).toEqual([0, 1, 2]);
    expect(row.status).toBe("pending");
    expect(row.photos[0].revision_check).toBeUndefined();
    missing = -1;
    await reviewBuild(decision("0"), "editor");
    expect(publicBuild(row).checked_photo).toBe(0);
    missing = 0;
    await reviewBuild(decision("none", "unpublish-build"), "editor");
    expect(row.status).toBe("pending");
    expect(downloads).toEqual([0, 1, 2, 0, 1, 2]);
  });
  it("decodes legacy uploads without a hash and refuses malformed, empty or mismatched payloads", async () => {
    await upload();
    row.photos = [{ w: 500, h: 300 }];
    row.body = "Legacy build";
    const publish = () => reviewBuild(decision("none"), "editor");
    photo = Buffer.alloc(0);
    await expect(publish()).rejects.toThrow("Photo 1");
    photo = good.subarray(0, good.length - 6);
    await expect(publish()).rejects.toThrow("Photo 1");
    photo = Buffer.from(good);
    photo.fill(0, 30);
    await expect(publish()).rejects.toThrow("Photo 1");
    photo = good;
    downloadType = "text/html";
    await expect(publish()).rejects.toThrow("Photo 1");
    downloadType = "image/webp";
    row.photos[0].w = 490;
    await expect(publish()).rejects.toThrow("Photo 1");
    row.photos[0].w = 500;
    expect(row.status).toBe("pending");
    await publish();
    expect(row.status).toBe("published");
    expect(publicBuild(row).checked_photo).toBeUndefined();
  });
  it("preserves a retry marker on failed private deletion, with a reviewer and matching decline required", async () => {
    await upload();
    cleanupFailed = true;
    const retry = decision("none", "cleanup-build");
    await expect(reviewBuild(retry, "editor")).rejects.toThrow();
    expect(removals).toBe(0);
    expect(await reviewBuild(decision("none", "decline-build"), "editor")).toEqual({ cleanupPending: true });
    expect(row.status).toBe("declined");
    expect(row.photos[0].cleanup_pending).toBe(true);
    expect(publicBuild(row).photos[0]).not.toHaveProperty("cleanup_pending");
    expect(removals).toBe(1);
    retry.set("reviewed_at", "stale");
    await expect(reviewBuild(retry, "editor")).rejects.toThrow();
    retry.set("reviewed_at", row.reviewed_at);
    await expect(reviewBuild(retry, "")).rejects.toThrow();
    expect(removals).toBe(1);
    cleanupFailed = false;
    expect(await reviewBuild(retry, "editor")).toEqual({ cleanupPending: false });
    expect(row.photos[0].cleanup_pending).toBeUndefined();
    expect(row.status).toBe("declined");
    await expect(reviewBuild(retry, "editor")).rejects.toThrow();
    expect(removals).toBe(2);
  });
  it("rejects emails and credentials in titles and bylines before storing a photo", async () => {
    for (const field of ["title", "maker_name"]) for (const value of ["tester@example.travel", "token=private", "line\nbreak"])
      expect((await upload({ [field]: value })).status).toBe(400);
    expect(uploads).toBe(0);
    expect(stubs.notify).not.toHaveBeenCalled();
  });
  it("accepts exactly 1200 LF characters after multipart and report JSON CRLF conversion", async () => {
    const crlf = (s: string) => s.replace(/\n/g, "\r\n");
    const normalized = { ...report, worked: "First\nSecond", issue: "Issue\nNot yet solved" };
    const body = "Notes\n" + "a".repeat(1200 - encodeNote("Notes\n", normalized).length);
    const data = { body: crlf(body), report: JSON.stringify({ ...normalized, worked: crlf(normalized.worked), issue: crlf(normalized.issue) }) };
    expect((await upload(data)).status).toBe(200);
    expect(decodeNote(row.body)).toEqual({ body, report: normalized });
    expect(row.body).toHaveLength(1200);
    expect((await upload({ ...data, body: data.body + "a" })).status).toBe(400);
  });
  it("pages only the signed-in author's own rows, retaining removal IDs and hiding account details", async () => {
    const get = async (page: string) => (await builds(new Request(origin + "?mine=1&page=" + page), ctx)).json();
    const first = await get("1");
    expect(first.has_more).toBe(true);
    expect(first.builds).toHaveLength(20);
    expect(first.builds[19]).toEqual({ id: "19", status: "published", title: "Test" });
    const next = await get("2");
    expect(next.has_more).toBeUndefined();
    expect(next.builds.map((b: { id: string }) => b.id)).toEqual(["20", "21", "22"]);
    expect(await get("-1")).toEqual(first);
    expect(await get("1e12")).toEqual(first);
  });
  it("round trips a text report independently of verified photos and strips provider-only fields", async () => {
    expect((await rate(request(rating), ctx)).status).toBe(200);
    expect(review).toMatchObject({ device_id: device, author_id: stubs.userId });
    expect(decodeNote(review.body)).toEqual({ body: rating.body, report });
    expect(review).not.toHaveProperty("report");
    expect(await (await reviews(new Request(origin + "?mine=1"), ctx)).json()).toEqual({ review: rating });
    stubs.rpc.mockResolvedValue({ error: null, data: { count: 1, average: 5, items: [{ ...review, checked_photo: 0 }] } });
    expect(await (await reviews(new Request(origin), ctx)).json()).toEqual({
      count: 1, average: 5, items: [{ ...rating, updated_at: review.updated_at }],
    });
    expect((await rate(request({ ...rating, checked_photo: 0 }), ctx)).status).toBe(400);
    expect((await rate(request({ ...rating, body: "other", report: undefined }), ctx)).status).toBe(200);
    expect(review.body).toBe("other");
  });

  it("rejects forged approvals, duplicates and malformed JSON before touching photos", async () => {
    for (const extra of [{ checked_photo: "0" }, { report: "[]" }, { report: "{" }, { report: JSON.stringify({ ...report, verified: true }) }])
      expect((await upload(extra)).status).toBe(400);
    expect((await upload({}, true)).status).toBe(400);
    expect(stubs.clean).not.toHaveBeenCalled();
    expect(stubs.notify).not.toHaveBeenCalled();
    expect(uploads).toBe(0);
  });

  it("accepts a public clip only with a photo and refuses private or pre-approved links", async () => {
    const link = "https://youtu.be/abc1234_-xy";
    expect((await upload({ link }, false, false)).status).toBe(400);
    expect((await upload({ link, review_link: "yes" })).status).toBe(400);
    expect((await upload({ link: "https://vimeo.com/87324/secret" })).status).toBe(400);
    expect((await upload({ link: "https://maker.example/blog?access_token=secret" })).status).toBe(400);
    expect(uploads).toBe(0);
    expect(stubs.clean).not.toHaveBeenCalled();
    expect(stubs.notify).not.toHaveBeenCalled();
  });

  it.each([
    ["https://youtu.be/abc1234_-xy?si=discard", "https://www.youtube.com/watch?v=abc1234_-xy"],
    ["https://vimeo.com/87324?share=copy", "https://vimeo.com/87324"],
    ["https://my-workshop.example/blog?p=45&utm_source=discard", "https://my-workshop.example/blog?p=45"],
  ])("requires separate approval for %s and never awards a photo check for the link", async (link, canonical) => {
    expect((await upload({ link })).status).toBe(200);
    expect(row.link_url).toBe(canonical);
    expect(await (await builds(new Request(origin), ctx)).json()).toEqual({ builds: [] });
    await expect(reviewBuild(decision("none"), "editor")).rejects.toThrow("check this public link");
    const approve = decision("none");
    approve.set("review_link", "yes");
    await expect(reviewBuild(approve, row.author_id)).rejects.toThrow("check this public link");
    row.link_url = "https://127.0.0.1/private";
    await expect(reviewBuild(approve, "editor")).rejects.toThrow("Reload");
    const invalid = decision("none");
    invalid.set("review_link", "yes");
    await expect(reviewBuild(invalid, "editor")).rejects.toThrow("check this public link");
    expect(publicBuild(row).link_url).toBeNull();
    row.link_url = canonical;
    await reviewBuild(approve, "editor");
    const result = await (await builds(new Request(origin), ctx)).json();
    expect(result.builds[0]).toMatchObject({ link_url: canonical, maker_name: "Tester", report });
    expect(JSON.stringify(result)).not.toMatch(/discard|review_link|checked_photo|author_id|reviewed_by/);
    await reviewBuild(decision("none", "unpublish-build"), "editor");
    expect(await (await builds(new Request(origin), ctx)).json()).toEqual({ builds: [] });
    await reviewBuild(decision("none", "decline-build"), "editor");
    expect(removals).toBe(1);
  });

  it("checks the exact, immutable uploaded photo and issue report after independent review only", async () => {
    expect((await upload()).status).toBe(200);
    expect(uploads).toBe(1);
    expect(row.status).toBe("pending");
    expect(row.photos[0].sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(row.photos[0].revision_check).toBeUndefined();
    expect(await (await builds(new Request(origin), ctx)).json()).toEqual({ builds: [] });
    const photoRoute = () => fetchPhoto(new Request(origin), { params: Promise.resolve({ id: row.id, n: "0" }) });
    expect((await photoRoute()).status).toBe(404);
    const initialApproval = decision();
    await reviewBuild(initialApproval, "private-editor");
    expect(row.status).toBe("published");
    expect(row.reviewed_by).toBe("private-editor");
    const live = await (await builds(new Request(origin), ctx)).json();
    expect(live.builds).toEqual([{
      id: row.id, title: "Bench test", maker_name: "Tester", report, body: "追記", locale: "ja",
      photos: [{ w: 500, h: 300 }], link_url: null, reviewed_at: row.reviewed_at, checked_photo: 0,
    }]);
    expect(JSON.stringify(live)).not.toMatch(/private-|revision_check|sha256/);
    expect(publicBuild({ ...row, reviewed_at: row.reviewed_at.replace("Z", "+00:00") }).checked_photo).toBe(0);
    for (const patch of [{ device_id: "different" }, { body: encodeNote("changed", report) }, { reviewed_at: "" },
      { id: "other" }, { photos: [{ ...row.photos[0], sha256: "other" }] }])
      expect(publicBuild({ ...row, ...patch }).checked_photo).toBeUndefined();
    const image = await photoRoute();
    expect(image.headers.get("Cache-Control")).toBe("no-store");
    expect(Buffer.from(await image.arrayBuffer())).toEqual(photo);
    photo = Buffer.from("changed after publication");
    expect((await photoRoute()).status).toBe(404);
    await reviewBuild(decision("none", "unpublish-build"), "private-editor");
    expect(row.status).toBe("pending");
    expect(row.photos[0].revision_check).toBeUndefined();
    await expect(reviewBuild(initialApproval, "private-editor")).rejects.toThrow();
    expect((await photoRoute()).status).toBe(404);
  });

  it("won't turn an ordinary publication, self-review, mismatched file or stale choice into verification", async () => {
    await upload();
    await expect(reviewBuild(decision(), stubs.userId)).rejects.toThrow();
    await expect(reviewBuild(decision("2"), "reviewer")).rejects.toThrow();
    const old = decision();
    row.title = "Edited";
    await expect(reviewBuild(old, "reviewer")).rejects.toThrow();
    photo = Buffer.from("wrong bytes");
    await expect(reviewBuild(decision(), "reviewer")).rejects.toThrow();
    await expect(reviewBuild(decision("none"), "reviewer")).rejects.toThrow("Publication stopped");
    expect(row.status).toBe("pending");
    photo = good;
    emptyWrite = true;
    await expect(reviewBuild(decision("none"), "reviewer")).rejects.toThrow("confirm this decision");
    emptyWrite = false;
    await reviewBuild(decision("none"), "reviewer");
    expect(row.status).toBe("published");
    expect(publicBuild(row).checked_photo).toBeUndefined();
    await expect(reviewBuild(decision(), "reviewer")).rejects.toThrow();
  });
  it("only deletes the intended private photos after confirming a matching decline", async () => {
    await upload();
    const stale = decision("none", "decline-build");
    row.body = "Newer notes";
    await expect(reviewBuild(stale, "reviewer")).rejects.toThrow();
    emptyWrite = true;
    await expect(reviewBuild(decision("none", "decline-build"), "reviewer")).rejects.toThrow();
    expect(removals).toBe(0);
    emptyWrite = false;
    await reviewBuild(decision("none", "decline-build"), "reviewer");
    expect(removals).toBe(1);
    expect(row.status).toBe("declined");
    expect(await (await builds(new Request(origin), ctx)).json()).toEqual({ builds: [] });
  });
  it("rejects cross-site report writes and anonymous claims before touching storage", async () => {
    const bad = new Request(origin, { method: "POST", headers: { origin: "https://other.invalid" }, body: JSON.stringify(rating) });
    expect((await rate(bad, ctx)).status).toBe(403);
    const forged = new FormData();
    forged.set("id", "0b9f7a52-6a0e-4a57-9d3c-0a8d3f3f8a11");
    forged.set("action", "publish-build");
    await expect(reviewBuild(forged, "")).rejects.toThrow("Invalid review.");
    expect(stubs.db).not.toHaveBeenCalled();
  });
});
