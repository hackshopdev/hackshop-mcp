import { z } from "zod";
import { PURCHASE_POLICY } from "../build-plan/index.js";
import type { BuildPlan } from "../build-plan/types.js";
import { directoryDetail, DIRECTORY_ORIGIN, findDirectoryEntry } from "./directory-query.js";
import { hardwareComparison } from "./hardware-comparison.js";

// IDs come from public search results. Never fuzzy-match a bill of materials.
const idPattern = "^[a-z0-9][a-z0-9-]*$";
const partPattern = "^[a-z0-9][a-z0-9-]*(/[a-z0-9-]+)?$";
const unique = (values: string[]) => new Set(values).size === values.length;
export const compareHardwareQuery = z.object({
  ids: z.array(z.string().max(120).regex(new RegExp(idPattern))).min(1).max(3).refine(unique, "Use distinct IDs."),
  owned: z.array(z.string().max(320).regex(new RegExp(partPattern))).max(64).refine(unique, "Use distinct ownership keys.").optional(),
}).strict();

export const compareHardwareSchema = {
  type: "object" as const,
  additionalProperties: false,
  properties: {
    ids: {
      type: "array", minItems: 1, maxItems: 3, uniqueItems: true,
      items: { type: "string", pattern: idPattern, maxLength: 120 },
      description: "One to three distinct, exact IDs from search_hardware in display order.",
    },
    owned: {
      type: "array", maxItems: 64, uniqueItems: true,
      items: { type: "string", pattern: partPattern, maxLength: 320 },
      description: "Optional ownership_key values from the compared items. A board uses its exact ID. Each accessory uses its device-specific key. Include a key only if the full quantity is on hand.",
    },
  },
  required: ["ids"],
  examples: [
    { ids: ["m5stack-cardputer-adv", "m5stack-cardputer-v1-1"] },
    { ids: ["raspberry-pi-zero-2w", "raspberry-pi-4b"], owned: ["raspberry-pi-4b"] },
  ],
};

const unknown = {
  isError: true, error_kind: "unknown_device",
  text: "One or more device IDs are unknown. Use exact IDs from search_hardware. No devices were substituted.",
  try_instead: 'search_hardware {"limit":5}',
} as const;

/** One projection for the public HTTP endpoint, hosted tools and stdio.
 * HTTP accepts only IDs. MCP callers may compute a temporary ownership scenario.
 * Never forward private keys to a URL, a saved build or an error message.
 */
export function compareHardware(
  { ids, owned = [] }: z.infer<typeof compareHardwareQuery>,
  planFor: (id: string) => BuildPlan | null,
) {
  const devices = [];
  for (const id of ids) {
    const entry = findDirectoryEntry(id);
    if (!entry) return unknown;
    const plan = entry.support === "build" ? planFor(id) : null;
    if (entry.support === "build" && plan?.device_id !== id) return unknown;
    const { urls, model_check, lesson, lesson_evidence } = directoryDetail(entry);
    devices.push({
      id, name: entry.name, support: entry.support, form: entry.form, chip: entry.chip,
      features: entry.features, model_check, lesson, lesson_evidence,
      comparison: hardwareComparison(entry, plan, owned),
      urls: {
        profile: urls.profile, profile_ja: urls.profile_ja, json: urls.json,
        plan: urls.plan, build: urls.build, build_ja: urls.build ? DIRECTORY_ORIGIN + "/ja/build/" + id : null,
      },
    });
  }
  const keys = new Set(devices.flatMap(({ comparison }) => comparison.items.map(item => item.ownership_key)));
  if (owned.some(key => !keys.has(key))) {
    return {
      isError: true as const, error_kind: "invalid_input" as const,
      text: "Use only ownership_key values from these devices. First call compare_hardware with ids alone, then supply owned.",
      invalid_fields: ["owned"], issue_codes: ["bad_format" as const], required: ["ids"],
      example: compareHardwareSchema.examples[1],
    };
  }
  const hash = (ids.length === 1 ? "#view=" : "#compare=") + ids.join(",");
  return {
    devices,
    page_url: DIRECTORY_ORIGIN + "/gadgets" + hash,
    page_url_ja: DIRECTORY_ORIGIN + "/ja/gadgets" + hash,
    pricing_note: {
      en: "Totals cover missing required parts only. A null total is incomplete. Never quote a subtotal as a full build. If estimated_max_total_usd or japan_estimated_max_total_jpy is present, give the range and explain any in_box checks. The selected variant may differ from a catalog estimate. Yen totals use Japanese offers marked in stock on the dates shown. Confirm prices, tax, shipping and availability.",
      ja: "合計は不足する必須部品のみが対象です。合計がnullなら、小計を製作総額として提示しないでください。上限額があれば価格の幅を示し、付属品の確認事項も伝えてください。対象の仕様がカタログの概算と異なる場合があります。円の合計には確認日に在庫のあった国内販売店の価格を使います。価格、税金、送料、在庫を再確認してください。",
    },
    purchase_policy: PURCHASE_POLICY,
  };
}
