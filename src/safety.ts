// The V1 brick-risk safety rule lives in ./core/safety.ts (mirrored
// byte-for-byte to site/lib/core/safety.ts). This module re-exports it so the
// npm server, the hosted MCP and the site all apply one rule and cannot drift.
// P0: tested as a release gate in test/safety.test.ts.
//
// Rule:
//   - llm-inferred + (handheld | sbc): strip score, replace with "unknown" label
//   - llm-inferred + other categories:  keep score, append disclaimer
//   - vendor-docs:                      keep score, label as an estimate
//   - founder-verified | community-reported: keep score, no disclaimer
export { applyBrickRiskSafety, type BrickRiskOutput } from "./core/safety.js";
