import { describe, expect, it, vi } from "vitest";
import { createClient } from "../site/node_modules/@supabase/supabase-js";
import { createBuild } from "../site/lib/device-builds/store";

const stub = vi.hoisted(() => ({ db: vi.fn() }));
vi.mock("../site/lib/device-feedback/store", () => ({ feedbackWriter: stub.db }));

// Exercise the installed storage/PostgREST client with a synthetic transport.
// Never use a live project, sign in or send a photo over the network.
describe("finished build SDK responses", () => {
  it.each(["normal", "response lost", "no reservation"] as const)("checks the storage and database response when %s", async mode => {
    const calls: string[] = [];
    let id = "";
    const json = (data: unknown) => new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
    const transport: typeof fetch = async (input, init) => {
      const u = new URL(input instanceof Request ? input.url : String(input));
      const op = init?.method ?? "GET";
      if (u.hostname !== "synthetic.invalid") throw new Error("unexpected host");
      if (u.pathname.startsWith("/storage/v1/object/") && op === "POST") {
        calls.push("photo");
        return json({ Key: u.pathname.slice("/storage/v1/object/".length), Id: "synthetic-photo" });
      }
      if (u.pathname !== "/rest/v1/device_builds" || u.searchParams.get("select") !== "id,status")
        throw new Error("unexpected table or response fields");
      if (op === "POST") {
        calls.push("reserve");
        id = JSON.parse(String(init?.body)).id;
        return json([{ id, status: "uploading" }]);
      }
      if (!id || u.searchParams.get("id") !== "eq." + id) throw new Error("missing row identity");
      if (op === "PATCH") {
        calls.push("queue");
        expect(u.searchParams.get("status")).toBe("eq.uploading");
        if (mode === "response lost") throw new Error("simulated interruption");
        if (mode === "no reservation") return json([]);
        return json([{ id, status: "pending" }]);
      }
      if (op === "GET") {
        calls.push("verify");
        expect(u.searchParams.get("author_id")).toBe("eq.test");
        return json(mode === "no reservation" ? [] : [{ id, status: "pending" }]);
      }
      throw new Error("unexpected transport operation");
    };
    stub.db.mockReturnValue(createClient("https://synthetic.invalid", "synthetic", {
      auth: { autoRefreshToken:false, persistSession:false, detectSessionInUrl:false }, global: { fetch:transport },
    }));
    const result = createBuild({
      device_id: "m5stack-stopwatch", author_id: "test", maker_name: "A", title: "test", body:"test", locale:"ja",link_url:null,
    }, [{ data: Buffer.from("example"), size: { w: 10, h: 10 } }]);
    if (mode === "no reservation") await expect(result).rejects.toThrow("build_status_unknown");
    else await expect(result).resolves.toBe("ok");
    expect(calls).toEqual(["reserve","photo","queue", ...(mode === "normal" ? [] : ["verify"])]);
  });
});
