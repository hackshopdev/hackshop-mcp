import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRateLimiter,
  envLimit,
  HOUR_MS,
  takePaidRouteSlot,
} from "../site/lib/ideas/rate-limit";

// Paid-generation routes (/api/diagram -> gpt-image-2, /api/howto -> Anthropic)
// must refuse with 429 + Retry-After once a caller or the whole route is over
// its hourly allowance, and must not leak upstream error text.

const imageGenerate = vi.hoisted(() => vi.fn());
const generateText = vi.hoisted(() => vi.fn());

// The routes resolve these from site/node_modules, so mock the resolved
// entry files (a bare "openai" here would resolve from the root instead).
vi.mock("../site/node_modules/openai/index.mjs", () => ({
  default: class {
    images = { generate: imageGenerate };
  },
}));
vi.mock("../site/node_modules/ai/dist/index.mjs", () => ({ generateText }));
vi.mock("../site/node_modules/@ai-sdk/anthropic/dist/index.mjs", () => ({
  anthropic: (model: string) => ({ model }),
}));

function post(url: string, body: unknown, ip: string): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("paid route limiter", () => {
  it("allows N calls per IP, then returns 429 with Retry-After", async () => {
    const now = 1_000_000;
    const limits = { perIp: createRateLimiter(3, HOUR_MS) };
    for (let i = 0; i < 3; i++) expect(takePaidRouteSlot(limits, "1.1.1.1", now)).toBeNull();

    const refused = takePaidRouteSlot(limits, "1.1.1.1", now + 60_000);
    expect(refused?.status).toBe(429);
    expect(refused?.headers.get("Retry-After")).toBe(String((HOUR_MS - 60_000) / 1000));
    expect(await refused?.json()).toMatchObject({ retry_after_seconds: 3540 });

    // Other IPs are unaffected; the window resets after an hour.
    expect(takePaidRouteSlot(limits, "2.2.2.2", now)).toBeNull();
    expect(takePaidRouteSlot(limits, "1.1.1.1", now + HOUR_MS)).toBeNull();
  });

  it("enforces a global ceiling across IPs without spending the caller's quota", () => {
    const now = 5_000_000;
    const limits = {
      perIp: createRateLimiter(10, HOUR_MS),
      global: createRateLimiter(2, HOUR_MS),
    };
    expect(takePaidRouteSlot(limits, "1.1.1.1", now)).toBeNull();
    expect(takePaidRouteSlot(limits, "2.2.2.2", now)).toBeNull();

    const refused = takePaidRouteSlot(limits, "3.3.3.3", now);
    expect(refused?.status).toBe(429);
    expect(Number(refused?.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(limits.perIp.remaining("3.3.3.3", now)).toBe(10);
  });

  it("reads positive integer limits from the environment", () => {
    vi.stubEnv("HACKSHOP_TEST_LIMIT", "25");
    expect(envLimit("HACKSHOP_TEST_LIMIT", 200)).toBe(25);
    vi.stubEnv("HACKSHOP_TEST_LIMIT", "-1");
    expect(envLimit("HACKSHOP_TEST_LIMIT", 200)).toBe(200);
    vi.stubEnv("HACKSHOP_TEST_LIMIT", "abc");
    expect(envLimit("HACKSHOP_TEST_LIMIT", 200)).toBe(200);
    vi.unstubAllEnvs();
  });
});

describe("/api/diagram", () => {
  beforeEach(() => {
    vi.resetModules();
    imageGenerate.mockReset();
    imageGenerate.mockResolvedValue({ data: [{ b64_json: "cG5n" }] });
    vi.stubEnv("OPENAI_API_KEY", "test-key");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("returns 429 after 10 generations per IP per hour", async () => {
    const { POST } = await import("../site/app/api/diagram/route");
    for (let i = 0; i < 10; i++) {
      const res = await POST(post("http://x/api/diagram", { idea: `lamp idea ${i}` }, "9.9.9.9"));
      expect(res.status).toBe(200);
    }
    const res = await POST(post("http://x/api/diagram", { idea: "lamp idea 10" }, "9.9.9.9"));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(imageGenerate).toHaveBeenCalledTimes(10);

    // A cached idea is free and still served.
    const cached = await POST(post("http://x/api/diagram", { idea: "lamp idea 0" }, "9.9.9.9"));
    expect(cached.status).toBe(200);
    expect(await cached.json()).toMatchObject({ cached: true });
  });

  it("caps generations across all IPs at the configured global ceiling", async () => {
    vi.stubEnv("HACKSHOP_DIAGRAM_GLOBAL_PER_HOUR", "3");
    const { POST } = await import("../site/app/api/diagram/route");
    for (let i = 0; i < 3; i++) {
      const res = await POST(post("http://x/api/diagram", { idea: `clock ${i}` }, `10.0.0.${i}`));
      expect(res.status).toBe(200);
    }
    const res = await POST(post("http://x/api/diagram", { idea: "clock 3" }, "10.0.0.99"));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBeTruthy();
    expect(imageGenerate).toHaveBeenCalledTimes(3);
  });

  it("does not return the upstream error message", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    imageGenerate.mockRejectedValue(new Error("Incorrect API key provided: sk-proj-abc123"));
    const { POST } = await import("../site/app/api/diagram/route");
    const res = await POST(post("http://x/api/diagram", { idea: "weather frame" }, "8.8.8.8"));
    expect(res.status).toBe(502);
    const text = await res.text();
    expect(text).not.toContain("sk-proj");
    expect(text).not.toContain("Incorrect API key");
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});

describe("/api/howto", () => {
  beforeEach(() => {
    vi.resetModules();
    generateText.mockReset();
    generateText.mockResolvedValue({ text: "1. Do the thing" });
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("returns 429 after 30 generated guides per IP per hour", async () => {
    const { POST } = await import("../site/app/api/howto/route");
    const device_id = "electric-objects-eo1";
    for (let i = 0; i < 30; i++) {
      const res = await POST(post("http://x/api/howto", { device_id, idea: `idea ${i}` }, "7.7.7.7"));
      expect(res.status).toBe(200);
    }
    const res = await POST(post("http://x/api/howto", { device_id, idea: "idea 30" }, "7.7.7.7"));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(generateText).toHaveBeenCalledTimes(30);
  });
});
