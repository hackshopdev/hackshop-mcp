/**
 * Bridge to the site's library-queue modules. The site package is CommonJS to tsx,
 * so named ESM imports fail at runtime; read them through the module namespace
 * (same pattern as scripts/discoveries/run.ts) and keep the real types.
 */
import * as schemaNs from "../../site/lib/library-queue/schema.js";
import * as dedupeNs from "../../site/lib/library-queue/dedupe.js";
import * as scoreNs from "../../site/lib/library-queue/score.js";
import * as actionsNs from "../../site/lib/library-queue/actions.js";
import * as hashNs from "../../site/lib/discoveries/hash.js";

const unwrap = <T>(ns: T): T => ((ns as { default?: T }).default ?? ns);
export const schema = unwrap(schemaNs) as typeof import("../../site/lib/library-queue/schema.js");
export const dedupe = unwrap(dedupeNs) as typeof import("../../site/lib/library-queue/dedupe.js");
export const score = unwrap(scoreNs) as typeof import("../../site/lib/library-queue/score.js");
export const actions = unwrap(actionsNs) as typeof import("../../site/lib/library-queue/actions.js");
export const hash = unwrap(hashNs) as typeof import("../../site/lib/discoveries/hash.js");
