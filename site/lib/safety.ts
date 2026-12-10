// Re-export of the shared brick-risk safety rule (site/lib/core/safety.ts,
// a byte-identical mirror of src/core/safety.ts in the npm package). One
// implementation, so the live demo labels risk exactly like the MCP server.
export { applyBrickRiskSafety, type BrickRiskOutput } from "./core/safety";
