import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { POST as ask } from "../site/app/api/reminders/route";
import { GET as confirmPage, POST as confirm } from "../site/app/api/reminders/confirm/route";
import { GET as stopPage, POST as stop } from "../site/app/api/reminders/stop/route";
import { POST as progress } from "../site/app/api/reminders/progress/route";
import { GET as send } from "../site/app/api/reminders/send/route";
import { allBuildDeviceIds, buildPlanForDevice, buildPlanForProject } from "../site/lib/build-plan-data";
import { benchProjects } from "../site/lib/bench-projects";
import { confirmationEmail, reminderEmail } from "../site/lib/reminders/email";
import { stepSlugs } from "../site/lib/reminders/request";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const TOKEN = "22222222-2222-4222-8222-222222222222";
const BROWSER = "33333333-3333-4333-8333-333333333333";
const pi = buildPlanForDevice("raspberry-pi-zero-2w")!;
const base = {
  id: "44444444-4444-4444-8444-444444444444", project_id: PROJECT, email: "builder@example.com", locale: "en" as const,
  device_id: "raspberry-pi-zero-2w", source: null, done_steps: ["parts"], status: "pending",
  email_token: TOKEN, browser_token: BROWSER, confirm_count: 1, sent_count: 1,
};

let rpc: ReturnType<typeof vi.fn>;
let mails: Array<Record<string, any>>;
let mailOk = true;
const env = { ...process.env };

beforeEach(() => {
  process.env.RESEND_API_KEY = "test";
  process.env.SUPABASE_SECRET_KEY = "test";
  process.env.CRON_SECRET = "cron-test";
  mails = [];
  mailOk = true;
  rpc = vi.fn(async () => ({ data: base, error: null }));
  (globalThis as any).__supabaseCreateClientMock = () => ({ rpc });
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    if (String(url).includes("resend.com")) {
      mails.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify(mailOk ? { id: "m" } : { name: "validation_error" }), { status: mailOk ? 200 : 422 });
    }
    return new Response("{}");
  }));
});
afterEach(() => {
  process.env = { ...env };
  delete (globalThis as any).__supabaseCreateClientMock;
  vi.unstubAllGlobals();
});

let ip = 0;
const post = (path: string, body?: unknown) => new Request("https://www.hackshop.dev" + path, {
  method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": `10.0.0.${ip++}` },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const input = { email: " Builder@Example.com ", project_id: PROJECT, device_id: "raspberry-pi-zero-2w", source: "my private words", done: ["parts", "nonsense"], locale: "en" };

describe("asking for build reminders", () => {
  it("sends only a confirmation, and never gives the browser the token that confirms", async () => {
    const res = await ask(post("/api/reminders", input));
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, status: "pending", token: BROWSER });
    expect(JSON.stringify(body)).not.toContain(TOKEN);
    expect(JSON.stringify(body)).not.toContain("builder@example.com");
    expect(rpc).toHaveBeenCalledWith("request_build_reminder", {
      p_project: PROJECT, p_email: "builder@example.com", p_locale: "en", p_device: "raspberry-pi-zero-2w", p_source: null, p_done: ["parts"],
    });
    expect(mails).toHaveLength(1);
    expect(mails[0].to).toEqual(["builder@example.com"]);
    expect(mails[0].text).toContain(`/api/reminders/confirm?token=${TOKEN}`);
    expect(mails[0].headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
  });
  it("sends nothing for bots, bad input, limited addresses or reminders already on", async () => {
    expect((await ask(post("/api/reminders", { ...input, company: "x" }))).status).toBe(200);
    expect((await ask(post("/api/reminders", { ...input, email: "nope" }))).status).toBe(400);
    expect((await ask(post("/api/reminders", { ...input, email: "a@b.co,c@d.co" }))).status).toBe(400);
    expect((await ask(post("/api/reminders", { ...input, device_id: "nope" }))).status).toBe(400);
    expect((await ask(post("/api/reminders", { ...input, project_id: "nope" }))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({ data: { status: "limited" }, error: null });
    expect((await ask(post("/api/reminders", input))).status).toBe(429);
    rpc.mockResolvedValueOnce({ data: { status: "active", browser_token: BROWSER }, error: null });
    expect(await (await ask(post("/api/reminders", input))).json()).toMatchObject({ status: "active" });
    expect(mails).toHaveLength(0);
  });
  it("says so when the email or the database fails", async () => {
    mailOk = false;
    expect((await ask(post("/api/reminders", input))).status).toBe(502);
    rpc.mockResolvedValueOnce({ data: null, error: { code: "XX", message: "x" } });
    expect((await ask(post("/api/reminders", input))).status).toBe(503);
  });
});

describe("the links in the emails", () => {
  it("change nothing when opened, only when the button is pressed", async () => {
    for (const [path, page] of [["confirm", confirmPage], ["stop", stopPage]] as const) {
      for (const lang of ["", "&lang=ja"]) {
        const res = await page(new Request(`https://www.hackshop.dev/api/reminders/${path}?token=${TOKEN}${lang}`));
        expect(res.status).toBe(200);
        expect(await res.text()).toContain('<form method="post"');
      }
    }
    expect(rpc).not.toHaveBeenCalled();
    const ok = await confirm(post(`/api/reminders/confirm?token=${TOKEN}`));
    expect(await ok.text()).toContain(`/projects/${PROJECT}?board=raspberry-pi-zero-2w#step-2`);
    rpc.mockResolvedValueOnce({ data: { status: "none" }, error: null });
    expect((await confirm(post(`/api/reminders/confirm?token=${TOKEN}`))).status).toBe(400);
  });
  it("unsubscribes in one click, and again without complaint", async () => {
    for (const count of [1, 0]) {
      rpc.mockResolvedValueOnce({ data: count, error: null });
      const res = await stop(new Request(`https://www.hackshop.dev/api/reminders/stop?token=${TOKEN}`, { method: "POST", body: "List-Unsubscribe=One-Click" }));
      expect(res.status).toBe(200);
      expect(await res.text()).toContain("unsubscribed");
    }
    rpc.mockResolvedValueOnce({ data: null, error: { code: "XX" } });
    expect((await stop(post(`/api/reminders/stop?token=${TOKEN}`))).status).toBe(503);
  });
});

it("passes progress on and accepts only the two stop reasons", async () => {
  rpc.mockResolvedValue({ data: "active", error: null });
  await progress(post("/api/reminders/progress", { token: BROWSER, done: ["parts", "<b>", 4], stop: "unsubscribed" }));
  expect(rpc).toHaveBeenLastCalledWith("update_build_reminder", { p_token: BROWSER, p_done: ["parts"], p_stop: null });
  await progress(post("/api/reminders/progress", { token: BROWSER, stop: "finished" }));
  expect(rpc).toHaveBeenLastCalledWith("update_build_reminder", { p_token: BROWSER, p_done: null, p_stop: "finished" });
  expect((await progress(post("/api/reminders/progress", { token: "x" }))).status).toBe(400);
});

describe("the daily send", () => {
  const cron = (auth?: string) => send(new Request("https://www.hackshop.dev/api/reminders/send", { headers: auth ? { authorization: auth } : {} }));
  it("needs the cron secret", async () => {
    expect((await cron()).status).toBe(401);
    expect((await cron("Bearer wrong")).status).toBe(401);
    delete process.env.CRON_SECRET;
    expect((await cron("Bearer ")).status).toBe(401);
    expect((await cron("Bearer undefined")).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("sends what is due and hands back what the mail service refused", async () => {
    rpc.mockResolvedValueOnce({ data: [{ ...base, status: "active" }], error: null });
    expect(await (await cron("Bearer cron-test")).json()).toEqual({ ok: true, claimed: 1, sent: 1, failed: 0 });
    expect(mails[0].subject).toContain(pi.steps[1].title);
    mailOk = false;
    rpc.mockResolvedValueOnce({ data: [{ ...base, status: "active" }], error: null }).mockResolvedValueOnce({ data: null, error: null });
    expect(await (await cron("Bearer cron-test")).json()).toEqual({ ok: true, claimed: 1, sent: 0, failed: 1 });
    expect(rpc).toHaveBeenLastCalledWith("release_build_reminder", { p_id: base.id, p_sent: 1 });
  });
  it("runs from vercel.json", () => {
    expect(JSON.parse(readFileSync("site/vercel.json", "utf8")).crons).toContainEqual({ path: "/api/reminders/send", schedule: "0 0 * * *" });
  });
});

describe("reminder emails", () => {
  it("can be written for every build, in both languages, at every stage", () => {
    const builds = [
      ...allBuildDeviceIds().map((device_id) => ({ device_id, source: null as string | null })),
      ...benchProjects.map((item) => ({ device_id: item.device, source: item.slug as string | null })),
    ];
    for (const build of builds) {
      const ids = buildPlanForProject(build.device_id, build.source)!.steps.map((step) => step.id);
      // The page's step ids must survive the progress endpoint's filter.
      expect(stepSlugs(ids)).toEqual(ids);
      for (const locale of ["en", "ja"] as const) {
        for (let done = 0; done <= ids.length; done++) {
          const row = { ...base, ...build, locale, done_steps: ids.slice(0, done), sent_count: Math.min(done + 1, 3) };
          const mail = reminderEmail(row)!;
          expect(mail.subject).not.toMatch(/undefined|null|[\r\n]/);
          expect(mail.text).not.toMatch(/undefined|null\b/);
          expect(mail.text).toContain(`/api/reminders/stop?token=${TOKEN}`);
          expect(mail.text).toContain(done < ids.length ? `#step-${done + 1}` : "#build-status");
          if (locale === "ja") expect(mail.text).toContain(`/ja/projects/${PROJECT}?board=`);
        }
        expect(confirmationEmail({ ...base, ...build, locale })!.html).toContain("/api/reminders/confirm?token=");
      }
    }
  });
});
