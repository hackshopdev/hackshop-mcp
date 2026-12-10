import type { HardwareKitItem } from "@/components/HardwareKitStrip";
import type { EditorialCluster } from "./editorial";

export interface HardwareKitSection {
  eyebrow: string;
  heading: string;
  intro: string;
  items: HardwareKitItem[];
}

const USB_DATA_CABLE: HardwareKitItem = {
  name: "USB-C Data Sync Cable",
  estPrice: "~$8",
  why: "Fixes charge-only cables that power ESP32 LEDs without exposing a COM or /dev/cu.* serial port.",
  amazonQuery: "USB-C data sync cable braided 3ft",
  ebayQuery: "USB C data cable sync",
  buildHref: "/tools/esp32-port-finder",
  buildLabel: "Port finder",
};

const CP2102_ADAPTER: HardwareKitItem = {
  name: "CP2102 USB-to-TTL 3.3V Adapter",
  estPrice: "~$9",
  why: "Silicon Labs UART bridge for serial backups, bootloader dumps, and CH340-free flash recovery.",
  amazonQuery: "CP2102 USB to TTL UART serial adapter 3.3V",
  ebayQuery: "CP2102 USB TTL UART 3.3V",
  buildHref: "/tools/esp32-port-finder",
  buildLabel: "Driver & port guide",
};

const ESP32_S3_DEVKIT: HardwareKitItem = {
  name: "ESP32-S3-DevKitC-1 N8R8",
  estPrice: "~$12",
  why: "Native USB (303a:1001) ESP32-S3 board with 8 MB PSRAM — flashes with zero external bridge drivers.",
  amazonQuery: "ESP32-S3 DevKitC-1 N8R8",
  ebayQuery: "ESP32-S3 DevKitC N8R8",
  buildHref: "/build/espressif-esp32-s3-devkitc-1",
  buildLabel: "Build plan",
};

const DUPONT_PROBE_KIT: HardwareKitItem = {
  name: "Dupont Jumper & Test Clip Kit",
  estPrice: "~$8",
  why: "Solderless TX/RX/GND and BOOT-pin hookups for unpopulated UART headers and chip recovery.",
  amazonQuery: "Dupont jumper wire female to male kit 120pcs",
  ebayQuery: "Dupont jumper wire kit 3.3V",
};

const SENSECAP_WATCHER: HardwareKitItem = {
  name: "Seeed SenseCAP Watcher",
  estPrice: "~$69",
  why: "Full-UI ESP32-S3 companion with animated avatar screen, mic, speaker, camera, and PSRAM tunnel.",
  amazonQuery: "Seeed Studio SenseCAP Watcher",
  ebayQuery: "SenseCAP Watcher Seeed",
  buildHref: "/build/seeed-sensecap-watcher",
  buildLabel: "Build plan",
};

const WAVESHARE_AMOLED: HardwareKitItem = {
  name: "Waveshare ESP32-S3 AMOLED 1.75C",
  estPrice: "~$41",
  why: "Round 1.75\" touch AMOLED in an aluminum housing with mic, speaker, and full Muse UI support.",
  amazonQuery: "Waveshare ESP32-S3 Touch AMOLED 1.75",
  ebayQuery: "Waveshare ESP32-S3 AMOLED 1.75",
  buildHref: "/build/waveshare-esp32-s3-touch-amoled-1-75c",
  buildLabel: "Build plan",
};

const M5_STICKS3: HardwareKitItem = {
  name: "M5Stack StickS3 / StickC Plus2",
  estPrice: "~$22",
  why: "Pocket push-to-talk ESP32 gadget with screen, speaker, mic, and built-in battery.",
  amazonQuery: "M5Stack StickC Plus2 ESP32",
  ebayQuery: "M5Stack StickS3",
  buildHref: "/build/m5stack-sticks3",
  buildLabel: "Build plan",
};

const RETERMINAL_E1001: HardwareKitItem = {
  name: "Seeed reTerminal E1001 (7.5\" E-Paper)",
  estPrice: "~$69",
  why: "High-contrast 7.5\" monochrome e-paper wall/fridge display with ESP32-S3 and long battery standby.",
  amazonQuery: "Seeed Studio reTerminal E1001",
  ebayQuery: "Seeed reTerminal E1001",
  buildHref: "/build/seeed-reterminal-e1001",
  buildLabel: "Build plan",
};

const RASPBERRY_PI_5: HardwareKitItem = {
  name: "Raspberry Pi 5 (4 GB / 8 GB)",
  estPrice: "~$60",
  why: "Full Linux host for Muse Linux SDK, local shell/file tools, and always-on home dashboards.",
  amazonQuery: "Raspberry Pi 5 8GB board",
  ebayQuery: "Raspberry Pi 5 8GB",
  buildHref: "/build/raspberry-pi-5",
  buildLabel: "Build plan",
};

const RASPBERRY_PI_ZERO_2W: HardwareKitItem = {
  name: "Raspberry Pi Zero 2 W",
  estPrice: "~$15",
  why: "Compact $15 Linux SBC with built-in Wi-Fi and BLE for headless sensors or lightweight Muse tasks.",
  amazonQuery: "Raspberry Pi Zero 2 W",
  ebayQuery: "Raspberry Pi Zero 2 W",
  buildHref: "/build/raspberry-pi-zero-2w",
  buildLabel: "Build plan",
};

export const MUSE_PICKER_STARTER_KIT: HardwareKitItem[] = [
  WAVESHARE_AMOLED,
  M5_STICKS3,
  SENSECAP_WATCHER,
  USB_DATA_CABLE,
];

const ESP32_BENCH_SLUGS = new Set([
  "safe-firmware-flashing-a-preflight-and-recovery-checklist",
  "brick-risk-field-guide-flash-recover-or-walk-away",
  "used-hardware-hackability-checklist",
  "how-to-read-an-fcc-id-and-identify-the-hardware-inside",
  "used-market-triage-what-to-ask-before-buying-hack-hardware",
  "protocol-native-hardware-zigbee-z-wave-matter-mqtt-or-wi-fi",
  "firmware-project-health-five-signals-beyond-github-stars",
]);

const MUSE_ESP32_SLUGS = new Set([
  "best-muse-gadget-setups",
  "muse-desk-companion-watcher-vs-waveshare-vs-aipi",
  "give-your-ai-agent-a-body",
  "build-an-ai-agent-body-in-an-afternoon",
  "ai-agent-hardware-parts-explained",
  "push-to-talk-vs-always-listening-ai-devices",
  "where-should-your-ai-agent-live-desk-pocket-wall-hidden",
  "first-hardware-project-for-beginners",
  "let-your-agent-pick-its-own-body-mcp",
]);

/**
 * Select a non-intrusive hardware & bench-gear affiliate kit for high-intent
 * ESP32, port-recovery, flashing, and Muse companion editorial guides.
 */
export function hardwareKitForEditorialPost(post: {
  slug: string;
  tags: string[];
  cluster?: EditorialCluster;
}): HardwareKitSection | null {
  const haystack = `${post.slug} ${post.tags.join(" ")}`.toLowerCase();
  if (haystack.includes("3d-print") || haystack.includes("3d print")) {
    return null;
  }

  if (post.slug === "muse-family-calendar-e-paper") {
    return {
      eyebrow: "Recommended hardware",
      heading: "E-paper & USB bench parts for this build",
      intro:
        "Everything needed for a wall or fridge Muse calendar: an e-paper ESP32-S3 display, a verified USB-C data cable, and a fallback dev board.",
      items: [RETERMINAL_E1001, USB_DATA_CABLE, WAVESHARE_AMOLED],
    };
  }

  if (
    post.slug === "muse-on-a-raspberry-pi" ||
    post.slug === "raspberry-pi-5-beginner-project-a-local-first-home-dashboard"
  ) {
    return {
      eyebrow: "Recommended hardware",
      heading: "Raspberry Pi & USB essentials for this guide",
      intro:
        "Verified SBC picks and reliable cabling if you are starting a fresh local-first or Muse Linux setup.",
      items: [RASPBERRY_PI_5, RASPBERRY_PI_ZERO_2W, USB_DATA_CABLE],
    };
  }

  if (ESP32_BENCH_SLUGS.has(post.slug)) {
    return {
      eyebrow: "Bench & recovery gear",
      heading: "ESP32 flashing, serial port & recovery bench kit",
      intro:
        "Non-intrusive bench essentials that prevent charge-only cable failures, driver headaches, and one-shot serial bricking.",
      items: [USB_DATA_CABLE, CP2102_ADAPTER, ESP32_S3_DEVKIT, DUPONT_PROBE_KIT],
    };
  }

  if (MUSE_ESP32_SLUGS.has(post.slug)) {
    return {
      eyebrow: "Recommended hardware",
      heading: "Top ESP32 boards & cables featured in this guide",
      intro:
        "Compare seller stock before buying. Each board links to its Hackshop build plan with exact flash commands and caveats.",
      items: [WAVESHARE_AMOLED, SENSECAP_WATCHER, M5_STICKS3, USB_DATA_CABLE],
    };
  }

  if (/esp32|serial|uart|port|flash|brick|fcc/.test(haystack)) {
    return {
      eyebrow: "Bench & recovery gear",
      heading: "ESP32 flashing, serial port & recovery bench kit",
      intro:
        "Non-intrusive bench essentials that prevent charge-only cable failures, driver headaches, and one-shot serial bricking.",
      items: [USB_DATA_CABLE, CP2102_ADAPTER, ESP32_S3_DEVKIT, DUPONT_PROBE_KIT],
    };
  }

  if (post.cluster === "muse" || post.cluster === "agent-body") {
    return {
      eyebrow: "Recommended hardware",
      heading: "Top ESP32 boards & cables featured in this guide",
      intro:
        "Compare seller stock before buying. Each board links to its Hackshop build plan with exact flash commands and caveats.",
      items: [WAVESHARE_AMOLED, SENSECAP_WATCHER, M5_STICKS3, USB_DATA_CABLE],
    };
  }

  return null;
}

/**
 * Select a compact recovery & target hardware strip for a firmware playbook page.
 */
export function hardwareKitForFirmwarePlaybook(playbook: {
  id: string;
  title: string;
  summary: string;
  targets: Array<{ marketing_name: string; model_number?: string }>;
}): HardwareKitSection {
  const primary = playbook.targets[0];
  const items: HardwareKitItem[] = [];
  if (primary) {
    const query = [primary.marketing_name, primary.model_number].filter(Boolean).join(" ");
    items.push({
      name: `Used ${primary.marketing_name}`,
      why: primary.model_number
        ? `Confirm exact label (${primary.model_number}) with the seller before buying hardware for this playbook.`
        : "Verify exact hardware revision and bootloader state with the seller before buying.",
      amazonQuery: query,
      ebayQuery: query,
    });
  }
  items.push(CP2102_ADAPTER, USB_DATA_CABLE, DUPONT_PROBE_KIT);
  return {
    eyebrow: "Bench & target hardware",
    heading: "Serial recovery cables & bench tools",
    intro:
      "Confirm exact board voltage (most UART headers are 3.3 V) and back up stock flash before connecting or writing firmware.",
    items: items.slice(0, 4),
  };
}
