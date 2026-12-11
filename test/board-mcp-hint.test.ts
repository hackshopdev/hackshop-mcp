import { expect, it } from "vitest";
import { loadCoreContext } from "../site/lib/mcp/context";
import * as prompts from "../site/lib/agent-prompts.js";
import { executeCoreTool } from "../src/core/tools.js";

it("shows named arguments an agent can use to get the advertised board plan", () => {
  const hint = prompts.buildPlanToolHint("m5stack-stopwatch");
  const match = hint.match(/^get_build_plan\((.+)\)$/);
  expect(match).toBeTruthy();
  const args = JSON.parse(match![1]);
  expect(args).toEqual({ device_id: "m5stack-stopwatch" });
  const result = executeCoreTool("get_build_plan", args, loadCoreContext());
  expect(result).toHaveProperty("output.device_id", "m5stack-stopwatch");
});
