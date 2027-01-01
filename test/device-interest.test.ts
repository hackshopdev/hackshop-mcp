import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "./fixtures/next-server";

const db = vi.hoisted(() => ({ user: vi.fn(), rpc: vi.fn(), select: vi.fn(), eq: vi.fn() }));
vi.mock("@/lib/directory", () => ({
  isDirectoryDeviceId: (id: string) => ["m5stack-stopwatch", "directory-glasses"].includes(id),
}));
vi.mock("@/lib/ideas/auth", async importActual => ({
  ...await importActual<typeof import("@/lib/ideas/auth")>(), requireIdeasUser: db.user,
}));
vi.mock("@/lib/device-feedback/store", () => ({
  feedbackWriter: () => ({ rpc: db.rpc, from: () => ({ select: db.select }) }),
}));

import { GET, PUT } from "@/app/api/devices/[id]/interest/route";
import { GET as list } from "@/app/api/devices/interest/route";

const origin = "https://www.hackshop.dev";
const path = origin + "/api/devices/m5stack-stopwatch/interest";
const context = (id = "m5stack-stopwatch") => ({ params: Promise.resolve({ id }) });
function put(body: unknown, headers: Record<string, string> = {}, id?: string, search = "") {
  return PUT(new Request(path + search, {
    method: "PUT", headers: { origin, "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  }), context(id));
}

describe("device interest API", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    db.user.mockResolvedValue({ userId: "account-a" });
    db.select.mockReturnValue({ eq: db.eq });
  });

  it("returns only observed totals, including actual zeros, with no identity lookup", async () => {
    db.rpc.mockResolvedValue({ data: { own: 0, want: 22, account_id: "secret", mine: "want" } });
    const result = await GET(new Request(path + "?mine=1"), context());
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(await result.json()).toEqual({ own: 0, want: 22 });
    expect(db.rpc).toHaveBeenCalledWith("device_interest_totals", {
      p_device: "m5stack-stopwatch", p_account: null, p_action: "read",
    });
    expect(db.user).not.toHaveBeenCalled();
  });

  it("never invents counts or relays database errors", async () => {
    for (const result of [{ error: "private detail" }, { data: { own: -1, want: 2 } }, { data: null }]) {
      db.rpc.mockResolvedValueOnce(result);
      const response = await GET(new Request(path), context());
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: "unavailable" });
    }
  });

  it("rejects invalid IDs and forged fields before calling storage", async () => {
    expect((await GET(new Request(path), context("made-up-id"))).status).toBe(404);
    expect((await put({ choice: "own" }, {}, "made-up-id")).status).toBe(404);
    for (const body of [
      { choice: "both" }, { choice: "read" }, { choice: "clear" }, {}, { choice: "own", account_id: "other" },
      { choice: "own", device_id: "directory-glasses" }, "{",
    ]) expect((await put(body)).status).toBe(400);
    expect((await put({ choice: "x".repeat(200) })).status).toBe(413);
    expect((await put({ choice: "want" }, { "content-type": "text/plain" })).status).toBe(415);
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("blocks cross-site and marked QA writes before reading the session", async () => {
    for (const headers of [
      { origin: "" }, { origin: "https://other.test" }, { "sec-fetch-site": "cross-site" },
      { "x-hackshop-qa": "1" }, { "user-agent": "HeadlessChrome" }, { referer: origin + "/devices?pb_qa_run=a" },
    ]) expect((await put({ choice: "own" }, headers as Record<string, string>)).status).toBe(403);
    expect((await put({ choice: null }, {}, undefined, "?qa=1")).status).toBe(403);
    expect(db.user).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("requires a verified account for writes and list access", async () => {
    db.user.mockImplementation(() => NextResponse.json({ error: "sign_in_required" }, { status: 401 }));
    expect((await put({ choice: "own" })).status).toBe(401);
    expect((await list()).status).toBe(401);
    expect(db.rpc).not.toHaveBeenCalled();
    expect(db.select).not.toHaveBeenCalled();
  });

  it("sets an explicit final state for switching and removing, including discovery devices", async () => {
    for (const [choice, own, want] of [["own", 1, 3], ["own", 1, 3], ["want", 0, 4], [null, 0, 3]] as const) {
      db.rpc.mockResolvedValueOnce({ data: { own, want, mine: choice, private: "redact" } });
      const response = await put({ choice }, {}, "directory-glasses");
      expect(db.rpc).toHaveBeenLastCalledWith("device_interest_totals", {
        p_device: "directory-glasses", p_account: "account-a", p_action: choice ?? "clear",
      });
      expect(await response.json()).toEqual({ own, want, mine: choice });
    }
    db.rpc.mockResolvedValueOnce({ data: { own: 0, want: 3, mine: "want" } });
    expect((await put({ choice: "own" })).status).toBe(503);
  });

  it("returns only the current member’s supported choices and refuses incomplete data", async () => {
    db.eq.mockResolvedValueOnce({ count: 2, data: [
      { device_id: "directory-glasses", choice: "want", account_id: "account-a" },
      { device_id: "retired", choice: "own" },
    ] });
    const response = await list();
    expect(db.select).toHaveBeenCalledWith("device_id,choice", { count: "exact" });
    expect(db.eq).toHaveBeenCalledWith("account_id", "account-a");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ choices: [{ id: "directory-glasses", choice: "want" }] });
    db.eq.mockResolvedValueOnce({ count: 20, data: [] });
    expect((await list()).status).toBe(503);
  });
});
