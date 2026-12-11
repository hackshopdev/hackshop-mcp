import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { loadCatalog } from "../src/catalog/load.js";
import { CORE_ERROR_KINDS, INPUT_ISSUE_CODES, INPUT_KEY_ALIASES } from "../src/core/errors.js";
import {
  CORE_TOOLS,
  coreToolInputShape,
  executeCoreTool,
  type CoreToolError,
} from "../src/core/tools.js";
import type { CoreContext } from "../src/core/types.js";
import { loadFirmwarePlaybooks } from "../src/firmware/load.js";
import { Platforms } from "../src/platforms/schema.js";
import { loadReverseEngineeringExamples } from "../src/reverse-engineering/load.js";
import { createToolRunner } from "../src/server.js";
import { createTelemetry, TELEMETRY_ERROR_KINDS } from "../src/telemetry.js";
import { POST as hostedMcpPost } from "../site/app/mcp/route";
import { POST as telemetryPost } from "../site/app/api/telemetry/mcp/route";

// Every tool error carries a machine-readable reason, the error text says what
// a correct call looks like, and telemetry records the reason category only.

const { devices } = loadCatalog();
const platforms = Platforms.parse(
  JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8")),
);
const ctx: CoreContext = {
  catalog: devices,
  firmwarePlaybooks: loadFirmwarePlaybooks(),
  reverseEngineeringExamples: loadReverseEngineeringExamples(),
  platforms,
  printablesFor: () => [],
  siteUrl: "https://www.hackshop.dev",
};

function fail(tool: string, args: unknown): CoreToolError {
  const result = executeCoreTool(tool, args, ctx);
  expect(result.isError, `${tool} ${JSON.stringify(args)}`).toBe(true);
  return result as CoreToolError;
}

/** Field names of every core tool schema, one level deep. */
const SCHEMA_FIELD_NAMES = new Set(
  CORE_TOOLS.flatMap((tool) => {
    const shape = coreToolInputShape(tool.name);
    return [...shape.properties, ...Object.values(shape.nested).flat()];
  }),
);

describe("core tool errors: error_kind", () => {
  it("is set on every error path", () => {
    expect(fail("no_such_tool", {}).error_kind).toBe("unknown_tool");
    expect(fail("propose_hardware", { idea: "a desk lamp" }).error_kind).toBe("npm_only_tool");
    expect(fail("simulate_assembly", {}).error_kind).toBe("npm_only_tool");
    expect(fail("get_build_plan", {}).error_kind).toBe("invalid_input");
    expect(fail("get_build_plan", { device_id: "sensecap" }).error_kind).toBe("ambiguous_device");
    expect(fail("get_build_plan", { device_id: "nope" }).error_kind).toBe("unknown_device");
  });

  it("only uses the listed kinds, and keeps try_instead and did_you_mean", () => {
    const errors = [
      fail("no_such_tool", {}),
      fail("propose_hardware", {}),
      fail("plan_gadget", { limit: 99 }),
      fail("get_build_plan", { device_id: "sensecap" }),
      fail("get_build_plan", { device_id: "nope" }),
    ];
    for (const error of errors) expect(CORE_ERROR_KINDS).toContain(error.error_kind);
    expect(errors[1]!.try_instead).toBe("available in the npm server: npx -y hackshop-mcp");
    expect(errors[3]!.did_you_mean?.length).toBeGreaterThan(1);
    expect(errors[4]!.did_you_mean?.length).toBeGreaterThan(0);
  });

  it("gives every tool with required fields an invalid_input error for {}", () => {
    for (const tool of CORE_TOOLS) {
      const shape = coreToolInputShape(tool.name);
      const result = executeCoreTool(tool.name, {}, ctx);
      if (shape.required.length === 0) {
        expect(result.isError, tool.name).toBeFalsy();
        continue;
      }
      const error = result as CoreToolError;
      expect(error.error_kind, tool.name).toBe("invalid_input");
      // The JSON schema's `required` list matches what the validator enforces.
      expect(error.invalid_fields, tool.name).toEqual(shape.required);
      expect(error.required, tool.name).toEqual(shape.required);
      expect(error.issue_codes, tool.name).toEqual(["missing"]);
    }
  });
});

describe("invalid_input: what the tool needs", () => {
  it("get_build_plan {} names device_id as required and shows an example", () => {
    const error = fail("get_build_plan", {});
    expect(error.text).toBe(
      '`device_id` is required. Example arguments: {"device_id":"m5stack-sticks3"}',
    );
    expect(error.invalid_fields).toEqual(["device_id"]);
    expect(error.issue_codes).toEqual(["missing"]);
    expect(error.required).toEqual(["device_id"]);
    expect(error.example).toEqual({ device_id: "m5stack-sticks3" });
    expect(error.misnamed_keys).toBeUndefined();
  });

  it("treats a call without arguments as empty arguments", () => {
    // MCP makes `arguments` optional: tools that need no input must still run.
    for (const tool of ["intake_gadget", "find_reverse_engineering_examples", "plan_gadget"]) {
      expect(executeCoreTool(tool, undefined, ctx).isError, tool).toBeFalsy();
    }
    expect(fail("intake_gadget", null).issue_codes).toContain("null_value");
    expect(executeCoreTool("plan_gadget", null, ctx).isError).toBeFalsy();
    const noArgs = fail("get_build_plan", undefined);
    expect(noArgs.text).toMatch(/^`device_id` is required\. Example arguments: /);
    expect(noArgs.invalid_fields).toEqual(["device_id"]);
    expect(noArgs.issue_codes).toEqual(["missing"]);
  });

  it("lists the required fields when the per-issue sentences leave some out", () => {
    const partial = fail("verify_firmware_artifact", { playbook_id: "openwrt-gl-mt3000" });
    expect(partial.text).toContain(
      "verify_firmware_artifact requires `playbook_id`, `filename`, `sha256`, `source_url`.",
    );
    expect(partial.invalid_fields).toEqual(["filename", "sha256", "source_url"]);

    const badFormat = fail("verify_firmware_artifact", {
      playbook_id: "openwrt-gl-mt3000",
      filename: "a.bin",
      sha256: "abc",
      source_url: "nope",
    });
    expect(badFormat.invalid_fields).toEqual(["sha256", "source_url"]);
    expect(badFormat.issue_codes).toEqual(["bad_format"]);
  });

  it("says when every field is optional, or when the tool takes no input", () => {
    const plan = fail("plan_gadget", { idea: "desk muse", budget_usd: 0 });
    expect(plan.text).toBe(
      '`budget_usd` must be greater than 0. All plan_gadget fields are optional. Example arguments: {"idea":"desk voice assistant under $50"}',
    );
    expect(plan.required).toEqual([]);
    expect(fail("intake_gadget", "hello").text).toMatch(/intake_gadget takes no input\. Example arguments: \{\}$/);
  });

  it("reports a stable code per kind of problem", () => {
    const codes = (tool: string, args: unknown) => fail(tool, args).issue_codes;
    expect(codes("plan_gadget", "desk voice assistant")).toEqual(["wrong_type"]);
    expect(codes("plan_gadget", { budget_usd: "50" })).toEqual(["wrong_type"]);
    expect(codes("plan_gadget", { budget_usd: null })).toEqual(["null_value"]);
    expect(codes("plan_gadget", { platform: "esp32" })).toEqual(["bad_enum"]);
    expect(codes("plan_gadget", { idea: "hi" })).toEqual(["too_short"]);
    expect(codes("plan_gadget", { idea: "x".repeat(2001) })).toEqual(["too_long"]);
    expect(codes("plan_gadget", { budget_usd: 0 })).toEqual(["too_small"]);
    expect(codes("plan_gadget", { limit: 9 })).toEqual(["too_big"]);
    expect(codes("plan_gadget", { answers: { size: "desk", shape: "round" } })).toEqual(["unknown_key"]);
    // Always in the listed order, whatever order the fields were checked in.
    expect(codes("plan_gadget", { idea: "x", limit: 9, needs: ["laser"] })).toEqual([
      "bad_enum",
      "too_short",
      "too_big",
    ]);
    for (const tool of CORE_TOOLS) {
      for (const code of executeCoreTool(tool.name, 7, ctx).isError ? fail(tool.name, 7).issue_codes! : []) {
        expect(INPUT_ISSUE_CODES).toContain(code);
      }
    }
  });

  it("every schema example is a working call", () => {
    for (const tool of CORE_TOOLS) {
      const examples = (tool.inputSchema as { examples?: unknown[] }).examples ?? [];
      expect(examples.length, tool.name).toBeGreaterThan(0);
      for (const example of examples) {
        expect(executeCoreTool(tool.name, example, ctx).isError, `${tool.name} ${JSON.stringify(example)}`)
          .toBeFalsy();
      }
      const shape = coreToolInputShape(tool.name);
      expect(shape.example, tool.name).toBeDefined();
      for (const field of shape.required) expect(shape.example, tool.name).toHaveProperty(field);
    }
  });

  it("does not teach callers to claim owner authorization", () => {
    expect(coreToolInputShape("prepare_firmware_job").example).toMatchObject({ owner_authorized: false });
  });
});

describe("invalid_input: misnamed keys", () => {
  it("points a recognizable wrong key at the right field", () => {
    const name = fail("get_build_plan", { name: "sensecap-watcher" });
    expect(name.text).toBe(
      '`device_id` is required. Did you mean `device_id` instead of `name`? Example arguments: {"device_id":"m5stack-sticks3"}',
    );
    expect(name.misnamed_keys).toEqual(["name"]);
    expect(name.issue_codes).toEqual(["missing", "unknown_key"]);

    // assess_hackability's field, sent to get_build_plan with an unusable value.
    const deviceName = fail("get_build_plan", { device_name: 42 });
    expect(deviceName.text).toContain("Did you mean `device_id` instead of `device_name`?");
    expect(deviceName.misnamed_keys).toEqual(["device_name"]);

    expect(fail("get_firmware_playbook", { id: "openwrt-gl-mt3000" }).text)
      .toContain("Did you mean `playbook_id` instead of `id`?");
    expect(fail("find_firmware_playbooks", { idea: "openwrt" }).text)
      .toContain("Did you mean `query` instead of `idea`?");
    expect(fail("plan_gadget", { query: "desk voice", limit: "3" }).text)
      .toContain("Did you mean `idea` instead of `query`?");

    // A playbook id is not a device name: report the key, suggest nothing.
    const unrelated = fail("assess_hackability", { playbook_id: "openwrt-gl-mt3000" });
    expect(unrelated.misnamed_keys).toEqual(["playbook_id"]);
    expect(unrelated.text).not.toContain("Did you mean");
  });

  it("says where a nested field belongs", () => {
    const error = fail("check_firmware_compatibility", {
      playbook_id: "openwrt-gl-mt3000",
      model_number: "GL-MT3000",
    });
    expect(error.text).toContain("`model_number` belongs inside `observed`.");
    expect(error.misnamed_keys).toEqual(["model_number"]);
    expect(error.invalid_fields).toEqual(["observed"]);
  });

  it("recognizes a differently-cased key without repeating it", () => {
    const error = fail("get_build_plan", { deviceId: "m5stack-sticks3" });
    expect(error.text).toContain("Did you mean `device_id`?");
    expect(error.text).not.toContain("deviceId");
    expect(error.issue_codes).toEqual(["missing", "unknown_key", "near_miss_key"]);
    expect(error.misnamed_keys).toBeUndefined();
  });

  it("does not change what is accepted", () => {
    // These aliases already resolved before this change; they still do.
    for (const args of [{ device_name: "sensecap-watcher" }, { device: "sticks3" }, { id: "m5stack-sticks3" }]) {
      expect(executeCoreTool("get_build_plan", args, ctx).isError, JSON.stringify(args)).toBeFalsy();
    }
    expect(executeCoreTool("assess_hackability", { device_id: "sensecap-watcher" }, ctx).isError).toBeFalsy();
    // ...and the ones that failed still fail.
    for (const args of [{ name: "sensecap-watcher" }, { query: "sensecap-watcher" }, { deviceId: "sticks3" }]) {
      expect(executeCoreTool("get_build_plan", args, ctx).isError, JSON.stringify(args)).toBe(true);
    }
  });
});

describe("invalid_input: nothing the caller typed is recorded", () => {
  const SECRET_ARGS: Array<[string, unknown]> = [
    ["get_build_plan", { "my secret note": 1 }],
    ["get_build_plan", { "my secret note": "sensecap-watcher", name: "x", Device_ID: "y" }],
    ["plan_gadget", { "my secret note": 1, limit: "3", answers: { "another secret": 1 } }],
    ["plan_gadget", { idea: "my secret idea", needs: ["my secret need"], limit: 99 }],
    ["check_firmware_compatibility", { playbook_id: 5, "my secret note": { nested: true } }],
    ["verify_firmware_artifact", { "my secret note": "x", sha256: "my secret hash" }],
    ["assess_hackability", ["my secret note"]],
    ["find_firmware_playbooks", "my secret note"],
  ];

  it("keeps arbitrary keys out of invalid_fields and misnamed_keys", () => {
    const error = fail("get_build_plan", { "my secret note": 1 });
    expect(error.invalid_fields).toEqual(["device_id"]);
    expect(error.misnamed_keys).toBeUndefined();
    expect(error.issue_codes).toEqual(["missing", "unknown_key"]);
    expect(error.text).not.toContain("secret");
  });

  it("limits the structured fields to schema names, aliases and fixed codes", () => {
    for (const [tool, args] of SECRET_ARGS) {
      const error = fail(tool, args);
      const ownFields = coreToolInputShape(tool as never).properties;
      for (const field of error.invalid_fields!) {
        expect([...ownFields, "input"], `${tool} invalid_fields`).toContain(field);
      }
      for (const key of error.misnamed_keys ?? []) {
        expect(SCHEMA_FIELD_NAMES.has(key) || INPUT_KEY_ALIASES.includes(key), `${tool} ${key}`).toBe(true);
        expect(ownFields, `${tool} ${key}`).not.toContain(key);
      }
      for (const code of error.issue_codes!) expect(INPUT_ISSUE_CODES).toContain(code);
      const recorded = JSON.stringify([error.error_kind, error.invalid_fields, error.issue_codes, error.misnamed_keys]);
      expect(recorded, tool).not.toMatch(/secret|sensecap|Device_ID/);
    }
  });

  it("caps and de-duplicates the lists", () => {
    const many = Object.fromEntries(
      ["device", "name", "id", "query", "board", "model", "idea", "playbook_id", "observed", "filename", "sha256"]
        .map((key) => [key, 1]),
    );
    const error = fail("get_build_plan", many);
    expect(error.misnamed_keys).toHaveLength(8);
    expect(new Set(error.misnamed_keys).size).toBe(8);

    const repeated = fail("plan_gadget", { needs: ["a", "b", "c"], answers: { size: "x", budget: "y" } });
    expect(repeated.invalid_fields).toEqual(["needs", "answers"]);
    expect(repeated.issue_codes).toEqual(["bad_enum"]);
  });
});

describe("hosted MCP: error responses and telemetry", () => {
  const HEADERS = { "content-type": "application/json", accept: "application/json, text/event-stream" };

  async function call(name: string, args?: unknown) {
    const response = await hostedMcpPost(
      new Request("https://www.hackshop.dev/mcp", {
        method: "POST",
        headers: HEADERS,
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name, ...(args === undefined ? {} : { arguments: args }) },
        }),
      }),
    );
    return (await response.json()).result;
  }

  /** Run hosted tool calls and return the mcp_tool_called properties sent to PostHog. */
  async function captured(run: () => Promise<unknown>): Promise<Record<string, unknown>[]> {
    const events: Record<string, unknown>[] = [];
    vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_error_reasons_test");
    vi.stubGlobal("fetch", async (url: unknown, init: RequestInit) => {
      if (String(url).includes("posthog.com")) {
        events.push((JSON.parse(String(init.body)) as { properties: Record<string, unknown> }).properties);
      }
      return new Response("{}", { status: 200 });
    });
    try {
      await run();
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
    return events;
  }

  it("always returns structuredContent with the reason on errors", async () => {
    const missing = await call("get_build_plan", {});
    expect(missing.isError).toBe(true);
    expect(missing.content[0].text).toContain("`device_id` is required.");
    expect(missing.structuredContent).toEqual({
      error: missing.content[0].text,
      error_kind: "invalid_input",
      invalid_fields: ["device_id"],
      required: ["device_id"],
      example: { device_id: "m5stack-sticks3" },
    });

    const unknownTool = await call("no_such_tool", {});
    expect(unknownTool.structuredContent).toEqual({
      error: unknownTool.content[0].text,
      error_kind: "unknown_tool",
    });

    const npmOnly = await call("propose_hardware", { idea: "a desk lamp" });
    expect(npmOnly.structuredContent).toMatchObject({
      error_kind: "npm_only_tool",
      try_instead: "available in the npm server: npx -y hackshop-mcp",
    });

    const ambiguous = await call("get_build_plan", { device_id: "sensecap" });
    expect(ambiguous.structuredContent.error_kind).toBe("ambiguous_device");
    expect(ambiguous.structuredContent.did_you_mean.length).toBeGreaterThan(1);

    const unknownDevice = await call("get_build_plan", { device_id: "nope" });
    expect(unknownDevice.structuredContent.error_kind).toBe("unknown_device");
    expect(unknownDevice.structuredContent.did_you_mean.length).toBeGreaterThan(0);
  });

  it("leaves successful results unchanged", async () => {
    const ok = await call("get_build_plan", { device_id: "m5stack-sticks3" });
    expect(ok.isError).toBeFalsy();
    expect(ok.structuredContent.device_id).toBe("m5stack-sticks3");
    expect(ok.structuredContent).not.toHaveProperty("error_kind");
  });

  it("records the reason category on failed calls", async () => {
    const events = await captured(async () => {
      await call("get_build_plan", { name: "sensecap-watcher", "my secret note": "sensecap-watcher" });
      await call("check_firmware_compatibility", { playbook_id: 5, model_number: "secret-model" });
      await call("get_build_plan", { device_id: "nope-secret-device" });
      await call("propose_hardware", { idea: "my secret idea" });
    });
    expect(events).toHaveLength(4);
    expect(events[0]).toMatchObject({
      tool: "get_build_plan",
      ok: false,
      error: true,
      error_kind: "invalid_input",
      error_fields: "device_id",
      error_codes: "missing,unknown_key",
      error_misnamed_keys: "name",
      args_empty: false,
    });
    expect(events[1]).toMatchObject({
      error_kind: "invalid_input",
      error_fields: "playbook_id,observed",
      error_codes: "missing,wrong_type,unknown_key",
      error_misnamed_keys: "model_number",
    });
    expect(events[2]).toMatchObject({ error_kind: "unknown_device", args_empty: false });
    expect(events[2]).not.toHaveProperty("error_fields");
    expect(events[2]).not.toHaveProperty("error_codes");
    expect(events[2]).not.toHaveProperty("error_misnamed_keys");
    expect(events[3]).toMatchObject({ error_kind: "npm_only_tool" });
    // No argument value, free text, device name or arbitrary key name leaves the server.
    expect(JSON.stringify(events)).not.toMatch(/secret|sensecap|nope/);
  });

  it("buckets arbitrary caller-supplied tool names before sending analytics", async () => {
    const events = await captured(() => call("secret-device-project", {}));
    expect(events[0]).toMatchObject({ tool: "unknown", error_kind: "unknown_tool" });
    expect(JSON.stringify(events)).not.toContain("secret-device-project");
  });

  it("records args_empty on every call and error fields only on failures", async () => {
    const events = await captured(async () => {
      await call("get_build_plan");
      await call("get_build_plan", {});
      await call("plan_gadget", {});
      await call("plan_gadget", { idea: "desk voice assistant under $50" });
    });
    expect(events.map((event) => event.args_empty)).toEqual([true, true, true, false]);
    expect(events.map((event) => event.ok)).toEqual([false, false, true, true]);
    expect(events[0]).toMatchObject({ error_kind: "invalid_input", error_fields: "device_id", error_codes: "missing" });
    expect(events[1]).toMatchObject({ error_kind: "invalid_input", error_fields: "device_id" });
    for (const event of events.slice(2)) {
      for (const key of ["error_kind", "error_fields", "error_codes", "error_misnamed_keys"]) {
        expect(event).not.toHaveProperty(key);
      }
    }
  });
});

describe("npm server: error_kind", () => {
  const runTool = createToolRunner({ devices, platforms });

  it("passes the core reason through the tool runner", async () => {
    const missing = await runTool("get_build_plan", {});
    expect(missing.errorKind).toBe("invalid_input");
    expect(missing.out).toMatchObject({
      error_kind: "invalid_input",
      invalid_fields: ["device_id"],
      required: ["device_id"],
      example: { device_id: "m5stack-sticks3" },
    });
    expect((await runTool("get_build_plan", { device_id: "sensecap" })).errorKind).toBe("ambiguous_device");
    expect((await runTool("get_build_plan", { device_id: "nope" })).errorKind).toBe("unknown_device");
    expect((await runTool("simulate_assembly", {})).errorKind).toBe("invalid_input");
    expect((await runTool("plan_gadget", {})).errorKind).toBeUndefined();
  });

  it("sends only listed categories", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null));
    const telemetry = createTelemetry("0.0.0", { XDG_CONFIG_HOME: "/nonexistent-hackshop-test" }, () => {});
    for (const kind of TELEMETRY_ERROR_KINDS) {
      telemetry.send({ event: "mcp_tool_called", tool: "get_build_plan", success: false, duration_ms: 1, error_kind: kind });
    }
    telemetry.send({
      event: "mcp_tool_called",
      tool: "get_build_plan",
      success: false,
      duration_ms: 1,
      error_kind: "my secret idea" as never,
    });
    telemetry.send({ event: "mcp_tool_called", tool: "get_build_plan", success: true, duration_ms: 1 });
    const sent = fetchSpy.mock.calls.map((entry) => JSON.parse(String(entry[1]?.body)));
    fetchSpy.mockRestore();
    expect(sent.map((body) => body.error_kind)).toEqual([...TELEMETRY_ERROR_KINDS, "error", undefined]);
    expect(TELEMETRY_ERROR_KINDS).toEqual(expect.arrayContaining([...CORE_ERROR_KINDS]));
    expect(JSON.stringify(sent)).not.toContain("secret");
  });
});

describe("POST /api/telemetry/mcp: error_kind", () => {
  async function ping(extra: Record<string, unknown>): Promise<{ status: number; forwarded?: Record<string, unknown> }> {
    const bodies: Record<string, unknown>[] = [];
    vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_error_kind_test");
    vi.stubGlobal("fetch", async (url: unknown, init: RequestInit) => {
      if (String(url).includes("posthog.com")) {
        bodies.push((JSON.parse(String(init.body)) as { properties: Record<string, unknown> }).properties);
      }
      return new Response("{}", { status: 200 });
    });
    try {
      const response = await telemetryPost(
        new Request("https://www.hackshop.dev/api/telemetry/mcp", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.91" },
          body: JSON.stringify({
            event: "mcp_tool_called",
            install_id: "22222222-2222-4222-8222-222222222222",
            mcp_version: "0.0.7",
            tool: "get_build_plan",
            success: false,
            duration_ms: 3,
            ...extra,
          }),
        }),
      );
      // The route captures after responding; let that settle.
      await new Promise((resolve) => setTimeout(resolve, 0));
      return { status: response.status, forwarded: bodies[0] };
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  }

  it("returns 204 without error_kind, as old clients send", async () => {
    const { status, forwarded } = await ping({});
    expect(status).toBe(204);
    expect(forwarded).toMatchObject({ tool: "get_build_plan", success: false, surface: "mcp" });
    expect(forwarded).not.toHaveProperty("error_kind");
  });

  it("forwards every category the npm server can send, old and new", async () => {
    for (const kind of TELEMETRY_ERROR_KINDS) {
      const { status, forwarded } = await ping({ error_kind: kind });
      expect(status, kind).toBe(204);
      expect(forwarded?.error_kind, kind).toBe(kind);
    }
  });

  it("stores anything else as other instead of rejecting the ping or keeping the text", async () => {
    for (const bogus of ["my secret idea", "INVALID_INPUT", "x".repeat(500), 42, null, { nested: "secret" }]) {
      const { status, forwarded } = await ping({ error_kind: bogus });
      expect(status, JSON.stringify(bogus)).toBe(204);
      expect(forwarded?.error_kind, JSON.stringify(bogus)).toBe("other");
      expect(JSON.stringify(forwarded)).not.toContain("secret");
    }
  });
});
