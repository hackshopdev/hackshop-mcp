// Browser prompts need the default setup path, not the entire platform database.
// Match devicePlan() and the MCP runner: first platform wins for shared boards.
import { readFileSync, writeFileSync } from "node:fs";

const rows = new Map();
const platforms = JSON.parse(readFileSync(new URL("../platforms.json", import.meta.url), "utf8"));
for (const { boards, sdk_path } of platforms) {
  for (const { device_id } of boards) {
    if (!rows.has(device_id)) rows.set(device_id, sdk_path);
  }
}
const paths = Object.fromEntries([...rows].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
writeFileSync(new URL("../site/lib/agent-paths.json", import.meta.url), JSON.stringify(paths, null, 2) + "\n");
