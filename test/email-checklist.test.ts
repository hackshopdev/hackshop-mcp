import { afterEach, describe, expect, it } from "vitest";
import { POST } from "../site/app/api/email/route";
import { buildPlanForDevice } from "../site/lib/build-plan-data";
import { buildChecklistEmail } from "../site/lib/email-templates";

describe("buildChecklistEmail", () => {
  it("renders parts list, flash warnings, commands, and port finder link for ESP32 boards", () => {
    const plan = buildPlanForDevice("seeed-sensecap-watcher");
    expect(plan).not.toBeNull();
    const email = buildChecklistEmail(plan!);

    expect(email.subject).toContain("SenseCAP Watcher");
    expect(email.text).toContain("PARTS LIST");
    expect(email.text).toContain("BEFORE YOU FLASH");
    expect(email.text).toContain("nvsfactory");
    expect(email.text).toContain("https://www.hackshop.dev/tools/esp32-port-finder");
    expect(email.html).toContain("SenseCAP Watcher");
    expect(email.html).toContain("Before you flash");
    expect(email.html).toContain("/tools/esp32-port-finder");
    expect(email.html).toContain("/build/seeed-sensecap-watcher");
  });

  it("omits ESP32 port finder link for Linux boards", () => {
    const plan = buildPlanForDevice("raspberry-pi-5");
    expect(plan).not.toBeNull();
    const email = buildChecklistEmail(plan!);

    expect(email.subject).toContain("Raspberry Pi 5");
    expect(email.text).not.toContain("/tools/esp32-port-finder");
    expect(email.html).not.toContain("/tools/esp32-port-finder");
    expect(email.html).toContain("/build/raspberry-pi-5");
  });
});

describe("POST /api/email", () => {
  const prevKey = process.env.RESEND_API_KEY;

  afterEach(() => {
    if (prevKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevKey;
  });

  function req(body: unknown) {
    return new Request("https://www.hackshop.dev/api/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  it("silently accepts honeypot submissions", async () => {
    const res = await POST(req({ email: "bot@example.com", device_id: "m5stack-sticks3", company: "SpamCo" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, to: "your email" });
  });

  it("rejects invalid emails and unknown device IDs", async () => {
    const badEmail = await POST(req({ email: "not-an-email", device_id: "m5stack-sticks3" }));
    expect(badEmail.status).toBe(400);
    expect(await badEmail.json()).toEqual({ error: "invalid_email" });

    const badDevice = await POST(req({ email: "builder@example.com", device_id: "does-not-exist" }));
    expect(badDevice.status).toBe(400);
    expect(await badDevice.json()).toEqual({ error: "unknown_device" });
  });

  it("returns 503 when RESEND_API_KEY is not configured", async () => {
    delete process.env.RESEND_API_KEY;
    const res = await POST(
      req({ email: "builder@example.com", device_id: "m5stack-sticks3", ui_surface: "model_page" }),
    );
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "email_not_configured" });
  });
});
