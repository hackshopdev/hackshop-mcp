import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "../test/fixtures/next-server";
import { reviewSchema, suggestionSchema } from "../site/lib/device-feedback/validation";

const { user, upsert, rpc, eq } = vi.hoisted(() => ({ user: vi.fn(), upsert: vi.fn(), rpc: vi.fn(), eq: vi.fn() }));
vi.mock("../site/lib/ideas/auth", async importActual => ({
  ...await importActual<typeof import("../site/lib/ideas/auth")>(), requireIdeasUser: user,
}));
vi.mock("../site/lib/device-feedback/store", () => ({ feedbackWriter: () => ({ from: () => ({ upsert, delete: () => ({ eq }) }) }) }));
vi.mock("../site/lib/ideas/store", () => ({ anonIdeasClient: () => ({ rpc }) }));
import { DELETE, GET, POST } from "../site/app/api/devices/[id]/reviews/route";
import { POST as suggest } from "../site/app/api/devices/suggestions/route";

const request = (body: unknown) => new Request("https://test.local", { method: "POST", body: JSON.stringify(body) });
const ctx = { params: Promise.resolve({ id: "m5stack-stopwatch" }) };
const review = { rating: 4, body: "Buttons make this easy to use." };
const suggestion = { model: "Example Display", reason: "A desk display with documented GPIO", source: "https://example.org/display" };

describe("device reviews and suggestions", () => {
  beforeEach(() => { vi.clearAllMocks(); user.mockResolvedValue({ userId: "owner-one" }); upsert.mockResolvedValue({ error: null }); });
  it("allows an optional review, valid scores and safe source URLs", () => {
    expect(reviewSchema.safeParse({ rating: 1, body: "" }).success).toBe(true);
    for (const value of [0, 6, 2.5, "5"]) expect(reviewSchema.safeParse({ ...review, rating: value }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...review, body: "buy followers" }).success).toBe(false);
    expect(suggestionSchema.safeParse({ ...suggestion, source: "javascript:alert(1)" }).success).toBe(false);
    expect(suggestionSchema.safeParse({ ...suggestion, source: "" }).success).toBe(true);
  });
  it("publishes a real empty state and distinguishes storage failure", async () => {
    rpc.mockResolvedValueOnce({ data: { count: 0, average: null, items: [] } });
    expect(await (await GET(new Request("https://test.local"), ctx)).json()).toEqual({ count: 0, average: null, items: [] });
    rpc.mockResolvedValueOnce({ error: new Error() });
    expect((await GET(new Request("https://test.local"), ctx)).status).toBe(503);
    expect(user).not.toHaveBeenCalled();
  });
  it("requires sign-in for both writes and the private reviewer lookup", async () => {
    user.mockImplementation(() => NextResponse.json({ error: "sign_in_required" }, { status: 401 }));
    expect((await POST(request(review), ctx)).status).toBe(401);
    expect((await suggest(request(suggestion))).status).toBe(401);
    expect((await DELETE(new Request("https://test.local"), ctx)).status).toBe(401);
    expect((await GET(new Request("https://test.local?mine=1"), ctx)).status).toBe(401);
    expect(upsert).not.toHaveBeenCalled();
  });
  it("updates one rating per device and account and rejects forged identity", async () => {
    expect((await POST(request({ ...review, author_id: "someone-else" }), ctx)).status).toBe(400);
    expect((await POST(request(review), { params: Promise.resolve({ id: "missing" }) })).status).toBe(404);
    expect((await POST(request(review), ctx)).status).toBe(200);
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ author_id: "owner-one", device_id: "m5stack-stopwatch", rating: 4 }), expect.objectContaining({ onConflict: "device_id,author_id" }));
  });
  it("removes only the current account’s rating on the selected device", async () => {
    eq.mockReturnValueOnce({ eq }).mockResolvedValueOnce({ error: null });
    expect((await DELETE(new Request("https://test.local"), ctx)).status).toBe(200);
    expect(eq.mock.calls).toEqual([["device_id", "m5stack-stopwatch"], ["author_id", "owner-one"]]);
  });
  it("stores suggestions privately and deduplicates the model per account", async () => {
    expect((await suggest(request(suggestion))).status).toBe(200);
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ model_key: "example display", author_id: "owner-one" }), { onConflict: "author_id,model_key" });
  });
});
