import { storyUpdated } from "./use-cases/story-trials";
import { originalTile } from "./tile-media";
import playbooksJson from "../firmware-playbooks.json";
import examplesJson from "../reverse-engineering-examples.json";
import {
  FirmwarePlaybookCatalog,
  type FirmwareCompatibility,
  type FirmwareIdentifier,
  type FirmwareIntervention,
  type FirmwarePlaybook,
  type FirmwareRisk,
} from "./core/firmware";
import {
  ReverseEngineeringExampleCatalog,
  type ReverseEngineeringExample,
} from "./core/reverse-engineering";
import {
  MAX_SEO_DESCRIPTION_LENGTH,
  MAX_SEO_TITLE_LENGTH,
  SITE_NAME_SUFFIX,
  SITE_URL,
  formatIsoDate,
  jsonForScript,
  type SeoFaqItem,
} from "./reverse-engineering-pages";

const playbooks = FirmwarePlaybookCatalog.parse(playbooksJson);
const examples = ReverseEngineeringExampleCatalog.parse(examplesJson);

export const INTERVENTION_ORDER: Record<FirmwareIntervention, number> = {
  official_local_api: 0,
  protocol_replacement: 1,
  cloud_replacement: 2,
  stock_firmware_overlay: 3,
  custom_userspace: 4,
  full_replacement: 5,
  research_only: 6,
};

export const interventionLabels: Record<FirmwareIntervention, string> = {
  official_local_api: "Official local API",
  protocol_replacement: "Local protocol replacement",
  cloud_replacement: "Local cloud replacement",
  stock_firmware_overlay: "Stock firmware overlay",
  custom_userspace: "Custom Linux userspace",
  full_replacement: "Full firmware replacement",
  research_only: "Research only",
};

export const compatibilityLabels: Record<FirmwareCompatibility, string> = {
  verified: "Verified",
  community_confirmed: "Community confirmed",
  experimental: "Experimental",
  unsupported: "Unsupported",
  unknown: "Compatibility unpinned",
};

export const compatibilityNotes: Record<FirmwareCompatibility, string> = {
  verified:
    "Exact target behavior is verified when every required hardware identifier matches.",
  community_confirmed:
    "Community-confirmed on the exact listed hardware identifiers. Fails closed if any required identifier is missing or differs.",
  experimental:
    "Experimental port with narrow hardware or firmware coverage. Rehearse recovery before making any write; Hackshop will not mark it safe to prepare automatically.",
  unsupported:
    "Explicitly unsupported. Do not attempt to flash or apply this procedure.",
  unknown:
    "A required target identifier (such as current vendor firmware version) is deliberately unpinned here. Resolve the exact upstream support row before preparing.",
};

export const recoveryLevelLabels: Record<FirmwarePlaybook["recovery"]["level"], string> = {
  software: "Software / media removal",
  factory_reset: "Factory reset & re-pair",
  recovery_partition: "Recovery partition (TWRP / U-Boot)",
  serial: "Serial / TFTP / UART recovery",
  spi_programmer: "External SPI programmer",
  none_known: "No known recovery",
};

export const projectHealthLabels: Record<FirmwarePlaybook["project_health"]["status"], string> = {
  active: "Active upstream",
  maintenance: "Maintenance mode",
  stale: "Stale upstream",
  archived: "Archived upstream",
};

export const cloudAfterLabels: Record<FirmwarePlaybook["cloud_dependency_after"], string> = {
  none: "No vendor cloud required",
  optional: "Vendor cloud optional",
  required: "Vendor cloud still required",
  unknown: "Cloud dependency unconfirmed",
};

export const artifactPolicyLabels: Record<FirmwarePlaybook["proprietary_artifacts_policy"], string> = {
  link_only: "Authoritative upstream links only (no Hackshop binary hosting)",
  user_extracts: "Owner extracts device-specific artifacts privately (no redistribution)",
  redistributable: "Openly redistributable upstream artifacts",
};

export const identifierLabels: Record<FirmwareIdentifier, string> = {
  model_number: "Model number",
  codename: "Codename",
  hardware_revision: "Hardware revision",
  soc: "SoC / MCU",
  sensor: "Image / hardware sensor",
  wifi_module: "Wi-Fi module",
  firmware_version: "Firmware version",
};

export const riskAxisLabels: Record<keyof FirmwarePlaybook["risks"], string> = {
  brick: "Brick risk",
  electrical: "Electrical hazard",
  physical_safety: "Physical safety",
  privacy_security: "Privacy & security",
  warranty_legal: "Warranty & legal",
};

export const familyLabels: Record<string, string> = {
  "zigbee-lighting": "Zigbee lighting & local protocols",
  "bose-soundtouch": "Bose SoundTouch local cloud",
  "robot-vacuum": "Robot vacuums (local control & Valetudo)",
  "amazon-echo": "Amazon Echo (TECHO5 Linux)",
  "openwrt-router": "OpenWrt routers",
  "tasmota-iot": "Tasmota relays & mains IoT",
  "ip-camera": "IP cameras (Thingino & overlays)",
};

export const sourceKindLabels: Record<FirmwarePlaybook["sources"][number]["kind"], string> = {
  official_docs: "Official docs",
  repo: "Repository",
  release: "Release",
  technical_writeup: "Technical write-up",
};

const sortedPlaybooks = [...playbooks].sort(
  (left, right) =>
    INTERVENTION_ORDER[left.intervention] - INTERVENTION_ORDER[right.intervention] ||
    left.family.localeCompare(right.family) ||
    left.title.localeCompare(right.title),
);

const playbookById = new Map(sortedPlaybooks.map((playbook) => [playbook.id, playbook]));

export function allFirmwarePlaybooks(): FirmwarePlaybook[] {
  return sortedPlaybooks;
}

export function allFirmwareSlugs(): string[] {
  return sortedPlaybooks.map((playbook) => playbook.id);
}

export function getFirmwarePlaybookBySlug(slug: string): FirmwarePlaybook | undefined {
  return playbookById.get(slug);
}

export function firmwarePlaybooksByFamily(): Array<{
  family: string;
  label: string;
  playbooks: FirmwarePlaybook[];
}> {
  const order = Object.keys(familyLabels);
  const grouped = new Map<string, FirmwarePlaybook[]>();
  for (const playbook of sortedPlaybooks) {
    const list = grouped.get(playbook.family) ?? [];
    list.push(playbook);
    grouped.set(playbook.family, list);
  }
  const families = [...grouped.keys()].sort((left, right) => {
    const leftIdx = order.indexOf(left);
    const rightIdx = order.indexOf(right);
    if (leftIdx !== -1 && rightIdx !== -1) return leftIdx - rightIdx;
    if (leftIdx !== -1) return -1;
    if (rightIdx !== -1) return 1;
    return left.localeCompare(right);
  });
  return families.map((family) => ({
    family,
    label: familyLabels[family] ?? family.replace(/-/g, " "),
    playbooks: grouped.get(family) ?? [],
  }));
}

export function targetAllowedValues(
  target: FirmwarePlaybook["targets"][number],
  identifier: FirmwareIdentifier,
): string[] {
  const fieldMap: Record<FirmwareIdentifier, keyof typeof target> = {
    model_number: "model_numbers",
    codename: "codenames",
    hardware_revision: "hardware_revisions",
    soc: "socs",
    sensor: "sensors",
    wifi_module: "wifi_modules",
    firmware_version: "firmware_versions",
  };
  return (target[fieldMap[identifier]] as string[]) ?? [];
}

export function highestRisk(risks: FirmwarePlaybook["risks"]): FirmwareRisk {
  const values = Object.values(risks);
  if (values.includes("high")) return "high";
  if (values.includes("medium")) return "medium";
  return "low";
}

function trimClean(text: string, maxLen: number, addEllipsis = false): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const budget = addEllipsis ? maxLen - 1 : maxLen;
  let slice = clean.slice(0, budget);
  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace > Math.floor(budget * 0.55)) {
    slice = slice.slice(0, lastSpace);
  }
  slice = slice.replace(/[,:;—–-]+$/g, "").trim();
  return addEllipsis ? `${slice}…` : slice;
}

export function buildFirmwareTitle(playbook: FirmwarePlaybook): string {
  const maxPrefix = MAX_SEO_TITLE_LENGTH - SITE_NAME_SUFFIX.length;
  const title = playbook.title.trim();
  if (title.length <= maxPrefix) {
    return `${title}${SITE_NAME_SUFFIX}`;
  }
  return `${trimClean(title, maxPrefix, false)}${SITE_NAME_SUFFIX}`;
}

export function buildFirmwareDescription(playbook: FirmwarePlaybook): string {
  const target = playbook.targets[0];
  const required = target
    ? ` Requires exact ${target.required_identifiers.map((id) => identifierLabels[id].toLowerCase()).join(", ")}.`
    : "";
  const combined = `${playbook.summary.trim()}${required}`;
  if (combined.length <= MAX_SEO_DESCRIPTION_LENGTH) return combined;
  if (playbook.summary.trim().length <= MAX_SEO_DESCRIPTION_LENGTH) return playbook.summary.trim();
  return trimClean(playbook.summary, MAX_SEO_DESCRIPTION_LENGTH, true);
}

export function buildFirmwareFaqs(playbook: FirmwarePlaybook): SeoFaqItem[] {
  const primaryTarget = playbook.targets[0];
  const deviceLabel = primaryTarget?.marketing_name ?? playbook.title;

  const targetSummary = playbook.targets
    .map((target) => {
      const parts = target.required_identifiers.map((identifier) => {
        const values = targetAllowedValues(target, identifier);
        const label = identifierLabels[identifier];
        return values.length > 0
          ? `${label}: ${values.join(" / ")}`
          : `${label}: must be verified against current upstream matrix`;
      });
      return `${target.marketing_name} (${parts.join("; ")})`;
    })
    .join(" ");

  const backupSummary = playbook.backup.required
    ? `Yes — backups are required before modifying the device: ${playbook.backup.artifacts.join("; ")}. Verify that ${playbook.backup.verification.join("; ").toLowerCase()}.`
    : `Full flash backups are not strictly required for this least-invasive path, though you should save: ${playbook.backup.artifacts.join("; ")}.`;

  return [
    {
      q: `Which exact hardware identifiers are required for ${playbook.title}?`,
      a: `Compatibility fails closed unless every required identifier matches: ${targetSummary}. ${primaryTarget?.note ?? ""}`.trim(),
    },
    {
      q: `What backup and recovery path is needed for ${deviceLabel}?`,
      a: `${backupSummary} Recovery level is "${recoveryLevelLabels[playbook.recovery.level]}": ${playbook.recovery.instructions}`,
    },
    {
      q: `Does ${deviceLabel} still depend on vendor cloud services afterward?`,
      a: `Cloud dependency after this ${interventionLabels[playbook.intervention].toLowerCase()} playbook is "${cloudAfterLabels[playbook.cloud_dependency_after]}". Capabilities change from ${playbook.capabilities_before.join(", ")} to ${playbook.capabilities_after.join(", ")}.`,
    },
    {
      q: `Can an AI agent flash ${deviceLabel} automatically?`,
      a: `No. Destructive actions in Hackshop firmware playbooks are strictly human-run only, and Hackshop never redistributes proprietary firmware binaries (${artifactPolicyLabels[playbook.proprietary_artifacts_policy]}). Use check_firmware_compatibility and get_firmware_playbook via MCP to verify exact identifiers and prepare a checklist, then execute hardware steps yourself.`,
    },
  ];
}

export function buildFirmwareAgentPrompt(playbook: FirmwarePlaybook): string {
  const required = [
    ...new Set(playbook.targets.flatMap((target) => target.required_identifiers)),
  ].join(", ");
  return (
    `Use the Hackshop MCP server (https://www.hackshop.dev/mcp) to run check_firmware_compatibility and get_firmware_playbook ` +
    `for playbook_id "${playbook.id}" (${playbook.title}). ` +
    `If you don't have the Hackshop tools, read https://www.hackshop.dev/firmware/${playbook.id} instead. ` +
    `First ask me for the exact observed device identifiers (${required}) and fail closed if anything is missing or mismatched. ` +
    `Walk me through prerequisites, required backups, recovery preparation, and validation checks. ` +
    `Never execute destructive flashing commands automatically or source unverified binaries—keep all destructive steps human-run only.`
  );
}

export function buildFirmwareHubAgentPrompt(): string {
  return (
    "Use the Hackshop MCP server (https://www.hackshop.dev/mcp) to call find_firmware_playbooks for my hardware, " +
    "then run check_firmware_compatibility and get_firmware_playbook before suggesting any procedure. " +
    "If you don't have the Hackshop tools, start from https://www.hackshop.dev/firmware instead. " +
    "Prefer the least-invasive local-control path, fail closed on missing model/revision identifiers, " +
    "and keep every destructive step human-run only."
  );
}

export function getRelatedFirmwarePlaybooks(
  playbook: FirmwarePlaybook,
  limit = 4,
): FirmwarePlaybook[] {
  const tags = new Set(playbook.tags);
  return sortedPlaybooks
    .filter((candidate) => candidate.id !== playbook.id)
    .map((candidate) => {
      let score = 0;
      if (candidate.family === playbook.family) score += 5;
      if (candidate.intervention === playbook.intervention) score += 2;
      for (const tag of candidate.tags) {
        if (tags.has(tag)) score += 1;
      }
      return { candidate, score };
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.candidate.title.localeCompare(right.candidate.title),
    )
    .slice(0, limit)
    .map((entry) => entry.candidate);
}

export function getRelatedReverseEngineeringForPlaybook(
  playbook: FirmwarePlaybook,
): ReverseEngineeringExample[] {
  return examples.filter((example) => example.catalog_device_ids.includes(playbook.device_id));
}

export function buildFirmwareHubJsonLd(entries: FirmwarePlaybook[]) {
  const canonical = `${SITE_URL}/firmware`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${canonical}#collection`,
        url: canonical,
        name: "Firmware playbooks & local control · Hackshop",
        description:
          "Curated local-control, cloud-replacement, and firmware playbooks with fail-closed hardware matching, required backups, and human-run safety boundaries.",
        isPartOf: { "@id": `${SITE_URL}/#site` },
        mainEntity: { "@id": `${canonical}#items` },
      },
      {
        "@type": "ItemList",
        "@id": `${canonical}#items`,
        name: "Curated firmware and local-control playbooks",
        numberOfItems: entries.length,
        itemListElement: entries.map((playbook, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: playbook.title,
          url: `${SITE_URL}/firmware/${playbook.id}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Hackshop", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Firmware playbooks",
            item: canonical,
          },
        ],
      },
    ],
  };
}

export function buildFirmwareDetailJsonLd(playbook: FirmwarePlaybook, faqs: SeoFaqItem[]) {
  const canonical = `${SITE_URL}/firmware/${playbook.id}`;
  const risk = highestRisk(playbook.risks);
  const picture = originalTile(playbook.device_id);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        headline: playbook.title,
        description: buildFirmwareDescription(playbook),
        url: canonical,
        mainEntityOfPage: canonical,
        datePublished: playbook.last_verified,
        dateModified: storyUpdated(playbook.id, "firmware", playbook.last_verified),
        ...(picture ? { image: `${SITE_URL}${picture.src}` } : {}),
        proficiencyLevel:
          risk === "high" ? "Expert" : risk === "medium" ? "Intermediate" : "Beginner",
        keywords: playbook.tags.join(", "),
        about: {
          "@type": "Thing",
          name: playbook.targets[0]?.marketing_name ?? playbook.title,
        },
        author: { "@type": "Organization", name: "Hackshop", url: SITE_URL },
        publisher: { "@type": "Organization", name: "Hackshop", url: SITE_URL },
        citation: playbook.sources.map((source) => source.url),
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.a,
          },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Hackshop", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Firmware playbooks",
            item: `${SITE_URL}/firmware`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: playbook.title,
            item: canonical,
          },
        ],
      },
    ],
  };
}

export { formatIsoDate, jsonForScript };
