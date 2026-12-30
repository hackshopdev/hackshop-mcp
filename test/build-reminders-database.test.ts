import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

// Runs only against the isolated test database (CI service on 127.0.0.1:55437).
const db = process.env.DISCOVERY_TEST_DATABASE_URL;
const suite = db ? describe : describe.skip;
function sql(statement: string) {
  if (!db || !/^postgresql:\/\/[^/]*127\.0\.0\.1:55437\//.test(db)) throw new Error("Use the isolated test database only");
  return execFileSync("psql", ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", db, "-c", statement], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}
const service = (statement: string) => sql("set role service_role; " + statement);
const ask = (email: string, project: string = randomUUID()) =>
  JSON.parse(service(`select public.request_build_reminder('${project}','${email}','en','raspberry-pi-5',null,'{parts}')`));
const confirm = (token: string) => JSON.parse(service(`select public.confirm_build_reminder('${token}')`));
const claim = () => service("select sent_count from public.claim_build_reminders(100)");
const makeDue = () => sql("update public.build_reminders set next_send_at = now() - interval '1 minute' where status='active'");
const field = (id: string, name: string) => sql(`select ${name} from public.build_reminders where id='${id}'`);

suite("build reminder SQL behavior", () => {
  beforeAll(() => {
    sql("do $$ begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if; if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if; if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls; end if; end $$;");
    sql(readFileSync(new URL("../supabase/migrations/20261230210000_build_reminders.sql", import.meta.url), "utf8"));
  });
  beforeEach(() => { sql("truncate public.build_reminders"); });

  it("keeps the table and functions away from client roles", () => {
    for (const role of ["anon", "authenticated"]) {
      expect(sql(`select has_table_privilege('${role}','public.build_reminders','select')`)).toBe("f");
      expect(sql(`select bool_or(has_function_privilege('${role}', oid, 'execute')) from pg_proc where proname like '%build_reminder%'`)).toBe("f");
    }
  });
  it("never emails an address that didn't confirm", () => {
    const row = ask("a@example.com");
    sql("update public.build_reminders set created_at = now() - interval '3 days'");
    expect(claim()).toBe("");
    expect(confirm(row.browser_token).status).toBe("none");
    expect(confirm(row.email_token).status).toBe("active");
    expect(confirm(row.email_token).status).toBe("active");
    expect(claim()).toBe("");
    makeDue();
    expect(claim()).toBe("1");
  });
  it("sends three at most, and none twice in one run", () => {
    const row = ask("a@example.com");
    confirm(row.email_token);
    for (const n of ["1", "2", "3"]) {
      makeDue();
      expect(claim()).toBe(n);
      expect(claim()).toBe("");
    }
    expect(field(row.id, "status || stop_reason")).toBe("stoppedcomplete");
  });
  it("waits longer after new ticks, not after the same ones, and stops when done", () => {
    const row = ask("a@example.com");
    confirm(row.email_token);
    const update = (done: string, stop = "null") => service(`select public.update_build_reminder('${row.browser_token}','${done}',${stop})`);
    makeDue();
    expect(update("{parts}")).toBe("active");
    expect(field(row.id, "next_send_at < now()")).toBe("t");
    update("{parts,flash}");
    expect(field(row.id, "next_send_at > now() + interval '47 hours'")).toBe("t");
    expect(update("{parts,flash}", "'finished'")).toBe("stopped");
    expect(update("{parts}")).toBe("none");
    expect(claim()).toBe("");
  });
  it("unsubscribes every build for that address and nobody else", () => {
    const one = ask("a@example.com"), two = ask("a@example.com"), other = ask("b@example.com");
    for (const row of [one, two, other]) confirm(row.email_token);
    expect(service(`select public.unsubscribe_build_reminders('${one.email_token}')`)).toBe("2");
    expect(service(`select public.unsubscribe_build_reminders('${one.email_token}')`)).toBe("0");
    expect(confirm(two.email_token).status).toBe("none");
    makeDue();
    expect(claim()).toBe("1");
  });
  it("limits confirmation emails to one address, and keeps one row per build", () => {
    const project = randomUUID();
    const first = ask("a@example.com", project);
    expect(ask("A@Example.com ", project).id).toBe(first.id);
    ask("a@example.com");
    ask("a@example.com");
    expect(ask("a@example.com").status).toBe("limited");
    expect(ask("b@example.com").status).toBe("pending");
    confirm(first.email_token);
    expect(ask("a@example.com", project)).toEqual({ status: "active", browser_token: first.browser_token });
  });
  it("retries a refused email, then gives up after three failures", () => {
    const row = ask("a@example.com");
    confirm(row.email_token);
    makeDue();
    for (let i = 0; i < 3; i++) {
      expect(claim()).toBe("1");
      service(`select public.release_build_reminder('${row.id}', 1)`);
      service(`select public.release_build_reminder('${row.id}', 1)`);
    }
    expect(field(row.id, "status || stop_reason")).toBe("stoppedfailed");
    expect(claim()).toBe("");
  });
  it("does not restart someone who unsubscribed while their email was failing", () => {
    const row = ask("a@example.com");
    confirm(row.email_token);
    makeDue();
    claim();
    service(`select public.unsubscribe_build_reminders('${row.email_token}')`);
    service(`select public.release_build_reminder('${row.id}', 1)`);
    expect(field(row.id, "status")).toBe("stopped");
  });
  it("deletes old addresses", () => {
    ask("a@example.com");
    const done = ask("b@example.com");
    service(`select public.update_build_reminder('${done.browser_token}',null,'turned_off')`);
    sql("update public.build_reminders set created_at = now() - interval '31 days', updated_at = now() - interval '31 days'");
    claim();
    expect(sql("select count(*) from public.build_reminders")).toBe("0");
  });
});
