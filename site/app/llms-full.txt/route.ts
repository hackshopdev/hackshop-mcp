import { PRICE_CHECKED, PURCHASE_POLICY } from "../../lib/build-plan";
import { DIFFICULTY_LEVELS } from "../../lib/core/difficulty";
import {
  listCorePrompts,
  listCoreResources,
  listCoreResourceTemplates,
} from "../../lib/core/resources";
import { REVERSE_ENGINEERING_EVIDENCE_NOTE } from "../../lib/core/reverse-engineering";
import { CORE_TOOLS } from "../../lib/core/tools";
import { fieldGuides } from "../../lib/field-guides";
import { GUIDE_SAMPLES, guideList, guidePath } from "../../lib/use-cases/guides";
import { loadCoreContext } from "../../lib/mcp/context";
import type { DeviceEntry } from "../../lib/core/types";

export const dynamic = "force-static";

const SITE_URL = "https://www.hackshop.dev";

const usd = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

function formatUsdRange(min: number | null | undefined, max: number | null | undefined): string {
  if (typeof min !== "number" && typeof max !== "number") return "unknown";
  if (typeof min === "number" && typeof max === "number") {
    return min === max ? `$${usd(min)}` : `$${usd(min)}-$${usd(max)}`;
  }
  const value = min ?? max;
  return `$${usd(value as number)}`;
}

function summarizeBoardFeatures(features: Record<string, boolean | string | number | null>): string {
  const parts: string[] = [];
  if (features.push_to_talk && features.push_to_talk !== "none") {
    parts.push(`voice:${String(features.push_to_talk)}`);
  }
  if (features.images && features.images !== "none") {
    parts.push(`display:${String(features.images)}`);
  }
  if (features.touch === true) parts.push("touch");
  if (features.camera === true) parts.push("camera");
  if (features.air_sensors === true) parts.push("air-sensors");
  if (features.air_sensors === "temperature-humidity") parts.push("temperature-humidity");
  if (features.battery && features.battery !== "no") parts.push(`battery:${String(features.battery)}`);
  if (features.home_tunnel === true) parts.push("home-tunnel");
  if (features.ota === true) parts.push("ota");
  return parts.length > 0 ? parts.join(", ") : "status-only";
}

function buildLlmsFullText(): string {
  const ctx = loadCoreContext(SITE_URL);
  const catalogById = new Map<string, DeviceEntry>(
    ctx.catalog.map((device) => [device.id, device]),
  );

  const lines: string[] = [];

  lines.push("# hackshop (hackshop-mcp) — Full Reference");
  lines.push("");
  lines.push(
    "hackshop maps a natural-language project idea to hackable, repurposable, or protocol-native hardware, plans Muse agent-body builds with exact parts and flash warnings, indexes source-linked reverse-engineering examples, and provides fail-closed exact-model firmware playbooks.",
  );
  lines.push("");

  lines.push("## Core Endpoints & Discovery");
  lines.push("");
  lines.push(`- Hosted MCP (stateless, POST only, CORS *): ${SITE_URL}/mcp`);
  lines.push(`- Hardware directory and all IDs: ${SITE_URL}/directory.md (English: ${SITE_URL}/gadgets, Japanese: ${SITE_URL}/ja/gadgets)`);
  lines.push(`- Directory JSON: GET ${SITE_URL}/api/directory?q=ESP32&has_repo=true&limit=3 or search_hardware. Full record: ${SITE_URL}/api/directory/{id}.json or .md. Only entries with has_build=true have Hackshop plans.`);
  lines.push(`- Planner API (deterministic, no LLM): POST ${SITE_URL}/api/plan (OpenAPI: ${SITE_URL}/openapi.json)`);
  lines.push(`- Build plan JSON: ${SITE_URL}/build/<device_id>/plan.json`);
  lines.push(`- Build brief Markdown: ${SITE_URL}/build/<device_id>/build.md`);
  lines.push(`- Muse boards: ${SITE_URL}/muse`);
  lines.push(`- Store catalog JSON (parts price review ${PRICE_CHECKED}): ${SITE_URL}/store.json`);
  lines.push(`- Firmware playbooks: ${SITE_URL}/firmware`);
  lines.push(`- Reverse-engineering library: ${SITE_URL}/reverse-engineering`);
  lines.push(`- Cheap display design starters: ${SITE_URL}/displays`);
  lines.push(`- Kitchen Calendar guide for iPad mini 4 A1538 or A1550: ${SITE_URL}/displays/kitchen-calendar`);
  lines.push(`  Safari shows the next three events from a private Google Calendar via an awake Mac. No flashing or reset required. Concept animation, simulated feed tests only. Physical fit and live sync unverified. Never request a secret iCal URL in chat.`);
  lines.push(`  Brief: ${SITE_URL}/kitchen-calendar/Build-brief.md · A4 plans: ${SITE_URL}/kitchen-calendar/Kitchen-Calendar-Plans.pdf · Python helper, STL pair and Blender scene: ${SITE_URL}/kitchen-calendar/Kitchen-Calendar.zip`);
  lines.push(`- Sticky Calendar guide for the Seeed reTerminal Sticky (SSD1677 or SSD2677 panel): ${SITE_URL}/displays/sticky-calendar`);
  lines.push(`  Open MIT firmware (PlatformIO, ESP32-S3) shows today and the next days from up to three private iCal feeds on the 3.97-inch e-paper. Evidence: compiles; parser tests pass; host render; not yet run on a physical Sticky by Hackshop. Back up the full flash before flashing. Never request a secret iCal URL in chat. Sticky Calendar runs independently of Muse. The separate Muse build for this device is experimental.`);
  lines.push(`  Firmware: https://github.com/hackshopdev/hackshop-mcp/tree/main/firmware/sticky-calendar · Settings template: ${SITE_URL}/sticky-calendar/config.example.txt`);
  lines.push(`- Concise agent summary: ${SITE_URL}/llms.txt`);
  lines.push(`- Agent operating manual: ${SITE_URL}/agents.md`);
  lines.push(
    `- Discovery manifests: ${SITE_URL}/.well-known/mcp.json, ${SITE_URL}/.well-known/mcp/server-card.json, ${SITE_URL}/.well-known/agent-card.json, ${SITE_URL}/.well-known/agent.json, ${SITE_URL}/.well-known/ai-agent.json, ${SITE_URL}/.well-known/glama.json, ${SITE_URL}/.well-known/security.txt`,
  );
  lines.push("- Local npm package: `npx -y hackshop-mcp` (MIT, https://github.com/hackshopdev/hackshop-mcp)");
  lines.push("");

  lines.push("## What to try first / 目的から探す");
  lines.push("");
  lines.push("For a goal, use find_build_guides. For an exact device, use search_hardware with its id. Start with first_step.");
  lines.push("Match model_check.marking including its suffix before suggesting a demo. For a match, link to current.profile or current.profile_ja. If the reader has the other model, follow other.profile or other.profile_ja and look up other.id. Ask when uncertain.");
  lines.push(`Find browser lessons at ${SITE_URL}/lessons, ${SITE_URL}/ja/lessons or ${SITE_URL}/api/directory?has_lesson=true. Pass has_lesson=true to search_hardware, then use an exact ID for lesson.steps and lesson_evidence. Keep the ?device= query when sharing Pi links. Separate simulated progress from external test reports and any physical build claim.`);
  lines.push(`Lesson availability is independent of build support. GET ${SITE_URL}/api/directory?has_lesson=true&has_build=false for reference-only practice. Brilliant Labs Halo offers a one-line notice preview at ${SITE_URL}/lessons/halo or ${SITE_URL}/ja/lessons/halo. No text is saved or sent to glasses. Its guide opens the microdisplay illustration, with no Muse setup or firmware steps.`);
  lines.push(`Compare exact revisions using compare_hardware with an ids array or GET ${SITE_URL}/api/directory/compare?ids=m5stack-cardputer-adv,m5stack-cardputer-v1-1. Keep ownership out of URLs. Filter ${SITE_URL}/api/directory/parts locally for private selections. A subtotal excludes any unpriced items, so disclose gaps and check prices again.`);
  lines.push("When first_example is present, keep the fragment in page_url or page_url_ja. Let the reader start any audio or printing. A preview cannot confirm that a device works.");
  for (const guide of guideList("en")) {
    const en = SITE_URL + guide.href;
    const ja = SITE_URL + guidePath(guide.slug, "ja");
    const { label, anchor } = GUIDE_SAMPLES[guide.slug];
    lines.push(`- ${guide.title} · ${en}/guide.md · 日本語 ${ja}/guide.md`);
    lines.push(`  - [${label.en}](${en}${anchor}) · [${label.ja}](${ja}${anchor})`);
  }
  lines.push("");

  lines.push("## Hardware field guides");
  for (const post of fieldGuides) {
    const path = "/resources/" + post.slug;
    lines.push(`- ${post.title} · ${SITE_URL}${path}/guide.md · 日本語 ${SITE_URL}/ja${path}/guide.md`);
  }
  lines.push("");
  lines.push("## MCP Tools, Resources & Prompts");
  lines.push("");
  lines.push("### Hosted MCP Tools");
  for (const tool of CORE_TOOLS) {
    lines.push(`- \`${tool.name}\`: ${tool.description}`);
  }
  lines.push("");
  lines.push("### Local npm-only Tools (`npx -y hackshop-mcp`)");
  lines.push("- `propose_hardware`: Open-ended hardware repurposing scout (uses MCP host sampling or optional `ANTHROPIC_API_KEY`).");
  lines.push("- `simulate_assembly`: Physics simulation check for multi-part robot/mechanical assemblies.");
  lines.push("");
  lines.push("### Resources & Templates");
  for (const resource of listCoreResources()) {
    lines.push(`- \`${resource.uri}\` — ${resource.description}`);
  }
  for (const template of listCoreResourceTemplates()) {
    lines.push(`- \`${template.uriTemplate}\` — ${template.description}`);
  }
  for (const prompt of listCorePrompts()) {
    lines.push(`- Prompt \`${prompt.name}\` — ${prompt.description}`);
  }
  lines.push("");

  lines.push("## Agent Platforms & Board Matrix");
  lines.push("");
  lines.push(
    `Board difficulty levels: green = ${DIFFICULTY_LEVELS.green.label} (${DIFFICULTY_LEVELS.green.short.toLowerCase()}); blue = ${DIFFICULTY_LEVELS.blue.label} (${DIFFICULTY_LEVELS.blue.short.toLowerCase()}); black = ${DIFFICULTY_LEVELS.black.label} (${DIFFICULTY_LEVELS.black.short.toLowerCase()}). Prices are board-only estimates before shipping and tax. See each board for its price review date.`,
  );
  lines.push("");

  for (const platform of ctx.platforms) {
    lines.push(`### ${platform.name} (${platform.id})`);
    lines.push(`- Vendor: ${platform.vendor} | License: ${platform.license} | Verified: ${platform.last_verified}`);
    lines.push(`- Toolchain: ${platform.toolchain}`);
    lines.push(`- Docs: ${platform.docs_url} | Repo: ${platform.sdk_repo}`);
    lines.push(`- Summary: ${platform.summary}`);
    lines.push("");

    for (const board of platform.boards) {
      const device = catalogById.get(board.device_id);
      const name = device?.name ?? board.device_id;
      const price = formatUsdRange(device?.est_used_price_usd_min, device?.est_used_price_usd_max);
      const diff = board.difficulty
        ? `${board.difficulty.level} (${board.difficulty.why})`
        : "unspecified";
      const chip = board.chip ?? "linux/other";
      const fits = board.fits?.join(", ") || "general";
      const features = summarizeBoardFeatures(board.features);

      lines.push(`#### ${name} (\`${board.device_id}\`)`);
      lines.push(
        `- Support: ${board.support} | Tier: ${board.tier} | Chip: ${chip} | Fits: ${fits} | Est. price: ${price}${board.eol ? " (EOL)" : ""}`,
      );
      lines.push(`- Difficulty: ${diff}`);
      lines.push(`- Features: ${features}`);
      lines.push(`- Build command: \`${board.build}\``);
      lines.push(`- Plan JSON: ${SITE_URL}/build/${board.device_id}/plan.json | Brief: ${SITE_URL}/build/${board.device_id}/build.md`);
      lines.push(`- Note: ${board.note}`);
      if (device?.price_checked) lines.push(`- Board price checked ${device.price_checked}`);
      if (board.price_note) lines.push(`- Price note: ${board.price_note}`);
      if (board.flash?.warning) lines.push(`- Flash warning: ${board.flash.warning}`);
      if (board.flash?.port) lines.push(`- Flash port: ${board.flash.port}`);
      if (board.flash?.backup) {
        lines.push(
          `- Required backup: ${board.flash.backup.what} (\`${board.flash.backup.commands.join(" && ")}\`)`,
        );
      }
      if (board.flash?.never && board.flash.never.length > 0) {
        lines.push(`- Never do: ${board.flash.never.join(" | ")}`);
      }
      if (board.flash?.duration_note) lines.push(`- Flash duration: ${board.flash.duration_note}`);
      lines.push("");
    }
  }

  lines.push("## Firmware Playbooks Summary");
  lines.push("");
  lines.push(
    "All firmware playbooks enforce fail-closed exact target matching (`check_firmware_compatibility`) and keep destructive flashing strictly human-run (`human_run_only`). Never upload or redistribute proprietary firmware, keys, certificates, serials, calibration data or identity partitions.",
  );
  lines.push("");

  for (const pb of ctx.firmwarePlaybooks ?? []) {
    const targets = pb.targets
      .map((t) => {
        const ids = [...t.model_numbers, ...t.codenames, ...t.hardware_revisions].join("/");
        return ids ? `${t.marketing_name} (${ids})` : t.marketing_name;
      })
      .join("; ");
    lines.push(`### ${pb.title} (\`${pb.id}\`)`);
    lines.push(
      `- Device ID: \`${pb.device_id}\` | Family: ${pb.family} | Intervention: ${pb.intervention} | Compatibility: ${pb.compatibility} | Brick risk: ${pb.risks.brick} | Recovery: ${pb.recovery.level} | Cloud after: ${pb.cloud_dependency_after}`,
    );
    lines.push(`- Exact targets: ${targets}`);
    lines.push(`- Health (${pb.project_health.checked_at}): ${pb.project_health.status} — ${pb.project_health.note}`);
    lines.push(`- Summary: ${pb.summary}`);
    lines.push(`- Page: ${SITE_URL}/firmware/${pb.id} | MCP resource: \`hackshop://firmware/${pb.id}\``);
    lines.push("");
  }

  lines.push("## Reverse-Engineering Examples Summary");
  lines.push("");
  lines.push(REVERSE_ENGINEERING_EVIDENCE_NOTE);
  lines.push("");

  for (const ex of ctx.reverseEngineeringExamples ?? []) {
    const priceText = ex.price
      ? `${formatUsdRange(ex.price.min_usd, ex.price.max_usd)} (${ex.price.condition}, ${ex.price.availability}, checked ${ex.price.checked_at}, device-only)`
      : "unpriced";
    lines.push(`### ${ex.title} (\`${ex.id}\`)`);
    lines.push(
      `- Device: ${ex.device_name}${ex.exact_models.length > 0 ? ` [${ex.exact_models.join(", ")}]` : ""}`,
    );
    lines.push(
      `- Category: ${ex.category} | Method: ${ex.method} | Evidence: ${ex.evidence} | Reproducibility: ${ex.reproducibility} | Risk: ${ex.risk_level} | Price: ${priceText}`,
    );
    lines.push(`- Summary: ${ex.summary}`);
    if (ex.warnings.length > 0) {
      lines.push(`- Warnings: ${ex.warnings.join(" | ")}`);
    }
    lines.push(`- Page: ${SITE_URL}/reverse-engineering/${ex.id} | MCP resource: \`hackshop://reverse-engineering/${ex.id}\``);
    lines.push("");
  }

  lines.push("## Hardware Catalog Index");
  lines.push("");
  lines.push(
    `Total catalog entries: ${ctx.catalog.length}. Use \`assess_hackability\` or \`get_build_plan\` for full firmware links and setup steps.`,
  );
  lines.push("");
  for (const device of ctx.catalog) {
    const price = formatUsdRange(device.est_used_price_usd_min, device.est_used_price_usd_max);
    lines.push(
      `- \`${device.id}\` — ${device.name} (${device.category}) | difficulty ${device.hack_difficulty}/5 | brick risk ${device.brick_risk}/5 | est. ${price} | tags: ${device.idea_fit_tags.join(", ")}`,
    );
  }
  lines.push("");

  lines.push("## Purchase Policy & Safety");
  lines.push("");
  lines.push(PURCHASE_POLICY);
  lines.push("");
  lines.push(
    "- Never expose real Muse SDK tokens; use `mgst_YOUR_TOKEN` as the placeholder.",
  );
  lines.push(
    "- Controls tagged `data-agent-danger` delete user data in browser localStorage and require explicit confirmation.",
  );
  lines.push(`- Contact: ${SITE_URL}/contact`);
  lines.push("");

  return lines.join("\n");
}

const BODY = buildLlmsFullText();

export async function GET() {
  return new Response(BODY, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
