import {
  difficultyLine,
  difficultySummary,
} from "../core/difficulty.js";
import type {
  AssemblyStep,
  AssemblyVerify,
  BuildPlan,
  BuildPlanPart,
  BuildPlanStep,
  DeviceEntry,
  FlashOverlay,
  Platform,
  PlatformBoard,
  PlatformBoardPart,
  Printable,
  ShoppingList,
} from "./types.js";
import {
  amazonSearchUrl,
  boardSlug,
  buyLinksFor,
  ebayNewestUrl,
  ebayQueryFor,
  retailerLabel,
  sellerSelection,
  type AffiliateTags,
  type BuyOption,
} from "./buy-links.js";
import { lessonForDevice } from "../core/hardware-lessons.js";
import { lessonEvidence } from "../core/lesson-evidence.js";
import { firstCheck, modelRequirement } from "./first-check.js";
import { referenceTitle } from "./references.js";

/**
 * The one purchase policy. Every agent-facing doc (agents.md, llms.txt,
 * .well-known files, store.json, build plans) quotes this text.
 */
export const PURCHASE_POLICY =
  "hackshop never buys anything. Your agent can help you buy the parts: it shows you the exact items, sellers and total, then asks \"Place this order for $<total> at <seller>?\" and waits for a clear yes before it checks out. If it can't check out on a site, or the site doesn't allow automated checkout (Amazon and eBay don't), it gives you the link to buy yourself.";

/** The phrase every copy of the policy must contain. */
export const PURCHASE_CONFIRM_PHRASE = "Place this order for $<total> at <seller>?";

/** Base parts price review. A board can have its own, more recent review. */
export const PRICE_CHECKED = "2026-12-24";

const SHIPPING_NOTE =
  `Prices are estimates checked on ${PRICE_CHECKED} unless a separate board date is shown. Shipping and tax are extra. M5Stack, Waveshare and Seeed often ship from China (1 to 3 weeks); Amazon or a US reseller is usually faster.`;

const DEFAULT_LIST_PORTS =
  "ls /dev/cu.usbmodem* /dev/cu.usbserial* 2>/dev/null || ls /dev/ttyACM* /dev/ttyUSB* 2>/dev/null";

/** A healthy boot logs this line (esp32/AGENTS.md, "Monitor"). */
export const HEALTHY_BOOT_LOG = "link.main: Muse Gadget starting";

const WEB_FLASHER_LABEL = "Install from your browser (web flasher)";

const STORE_SITE_URL = "https://www.hackshop.dev";

export function buildPlan(input: {
  device: DeviceEntry;
  platform: Platform | null;
  board: PlatformBoard | null;
  printables: Printable[];
  siteUrl: string;
  affiliate?: AffiliateTags;
  /** Firmware playbooks to link when the device has no Muse board to build. */
  playbooks?: PlaybookLink[];
}): BuildPlan {
  const playbooks = input.platform
    ? []
    : (input.playbooks ?? []).filter((playbook) => playbook.device_id === input.device.id);
  const urls = buildUrls(input.device.id, input.siteUrl, input.platform !== null);
  const tierLabel = input.platform && input.board
    ? tierLabelFor(input.platform, input.board)
    : null;
  const parts = buildParts(input.device, input.board, input.printables);
  const shopping_list = buildShoppingList({
    device: input.device,
    board: input.board,
    parts,
    printables: input.printables,
    siteUrl: input.siteUrl,
    affiliate: input.affiliate,
  });
  const trySaying = input.board?.try_saying ?? [];
  const caveats = input.platform && input.board
    ? platformCaveatsFor(input.platform, input.board)
    : [];
  const terms = input.platform
    ? { summary: input.platform.terms.summary, url: input.platform.terms.url }
    : null;
  const flash = input.platform?.sdk_path === "esp32" ? input.board?.flash ?? null : null;
  const reflash = input.platform ? null : reflashWarning(input.device, playbooks);
  const warnings = [...(flash?.warning ? [flash.warning] : []), ...(reflash ? [reflash] : [])];
  const difficulty = difficultySummary(input.board?.difficulty);
  const summary = buildSummary(input.device, input.platform, tierLabel);
  const steps = buildSteps({
    device: input.device,
    platform: input.platform,
    board: input.board,
    parts,
    printables: input.printables,
    trySaying,
    urls,
    playbooks: playbooks.map((playbook) => playbookLink(playbook, input.siteUrl)),
  });
  const assembly = buildAssembly({
    device: input.device,
    platform: input.platform,
    board: input.board,
    parts,
    printables: input.printables,
    trySaying,
  });
  const lesson = lessonForDevice(input.device.id);
  const planBase = {
    device_id: input.device.id,
    ...(lesson ? { lesson, lesson_evidence: lessonEvidence(input.device.id) } : {}),
    comparison_url: normalizeSiteUrl(input.siteUrl) + "/api/directory/compare?ids=" + encodeURIComponent(input.device.id),
    name: input.device.name,
    platform_id: input.platform?.id ?? null,
    tier_label: tierLabel,
    summary,
    est_cost_label: moneyRange(input.device.est_used_price_usd_min, input.device.est_used_price_usd_max),
    est_time_label: hoursRange(input.device.est_setup_hours_min, input.device.est_setup_hours_max),
    parts,
    shopping_list,
    steps,
    assembly,
    try_saying: trySaying,
    caveats,
    warnings,
    difficulty,
    flash,
    terms,
    urls,
  };

  return {
    ...planBase,
    agent_brief_md: buildAgentBrief({
      ...planBase,
      device: input.device,
      platform: input.platform,
    }),
  };
}

export interface PlaybookLink {
  id: string;
  device_id: string;
  title: string;
  risks: { brick: string };
}

function playbookLink(playbook: PlaybookLink, siteUrl: string): { label: string; url: string } {
  return {
    label: `Firmware playbook: ${playbook.title}`,
    url: `${normalizeSiteUrl(siteUrl)}/firmware/${playbook.id}`,
  };
}

/** The brick risk of reflashing a device Hackshop has no Muse build for. */
function reflashWarning(device: DeviceEntry, playbooks: PlaybookLink[]): string | null {
  const high = (device.brick_risk ?? 0) >= 4 || playbooks.some((playbook) => playbook.risks.brick === "high");
  if (!high) return null;
  return "Changing the firmware on this device can brick it, and it is a job for experts. Only try it on one you already own and can afford to lose: match the exact model, make and read back every backup, and have the recovery path ready first." +
    (playbooks.length > 0 ? " Follow the firmware playbook linked under Steps, and leave every destructive step to the human." : "");
}

export function buildUrls(
  deviceId: string,
  siteUrl: string,
  includeMusePage: boolean,
): BuildPlan["urls"] {
  const base = normalizeSiteUrl(siteUrl);
  return {
    build_page: `${base}/build/${deviceId}`,
    build_md: `${base}/build/${deviceId}/build.md`,
    muse_page: includeMusePage ? `${base}/muse` : null,
  };
}

export function platformCaveatsFor(platform: Platform, board: PlatformBoard): string[] {
  const homeTunnel = board.features.home_tunnel;
  const caveats = platform.caveats.filter((caveat) => {
    const lower = caveat.toLowerCase();
    const psramNoTunnel =
      lower.includes("without psram") ||
      lower.includes("without the home-network tunnel");
    const tunnelFoothold =
      lower.includes("home-network tunnel lets") ||
      lower.includes("foothold on your network");
    if (psramNoTunnel) return homeTunnel === false;
    if (tunnelFoothold) return homeTunnel === true;
    return true;
  });

  if (board.eol) caveats.push("End of life at the vendor");
  if (board.support === "possible") caveats.push(board.note);
  return caveats;
}

function buildParts(
  device: DeviceEntry,
  board: PlatformBoard | null,
  printables: Printable[],
): BuildPlanPart[] {
  const boardNote = !board
    ? "Match the exact model and revision before buying any parts."
    : board.price_note
    ? `Main board or device for this build. ${board.price_note}`
    : "Main board or device for this build.";
  const parts: BuildPlanPart[] = [{
    id: "board",
    name: device.name,
    qty: 1,
    required: true,
    note: [boardNote, sellerSelection(device.id, "en")].filter(Boolean).join(" "),
    buy_url: device.buy_url ?? null,
    info_url: null,
    search_url: device.buy_url ? null : ebaySearchUrl(ebayQueryFor(device.id, device.name)),
    search: device.name,
    kind: "board",
    est_price_usd: device.est_used_price_usd_min ?? null,
  }];

  for (const [index, part] of (board?.parts ?? []).entries()) {
    parts.push(partToBuildPlanPart(part, index));
  }

  for (const printable of printables) {
    parts.push({
      id: `printed-${printable.part}`,
      name: printable.part === "desk-stand" ? "Printed desk stand" : "Printed enclosure",
      qty: 1,
      required: false,
      note: "Print it yourself, or upload the STL to a print service such as Craftcloud or JLC3DP; small parts usually cost a few dollars plus shipping.",
      buy_url: printable.stl_url,
      info_url: null,
      search_url: null,
      search: null,
      kind: "printed",
      est_price_usd: null,
    });
  }

  return parts;
}

function partToBuildPlanPart(part: PlatformBoardPart, index: number): BuildPlanPart {
  const infoNote = part.info_url ? `${part.note} Battery size: ${part.info_url}` : part.note;
  return {
    id: `part-${index + 1}-${slugify(part.name)}`,
    name: part.name,
    qty: part.qty,
    required: part.required,
    note: infoNote,
    buy_url: part.buy_url ?? null,
    info_url: part.info_url ?? null,
    search_url: !part.buy_url && part.search ? amazonSearchUrl(part.search) : null,
    search: part.search ?? null,
    kind: "part",
    est_price_usd: part.est_price_usd ?? null,
    ...(part.alternatives && part.alternatives.length > 0
      ? { alternatives: part.alternatives }
      : {}),
  };
}

export function buildShoppingList(args: {
  device: DeviceEntry;
  board: PlatformBoard | null;
  parts: BuildPlanPart[];
  printables: Printable[];
  siteUrl: string;
  affiliate?: AffiliateTags;
}): ShoppingList {
  const items = args.parts.map((part) => {
    const url = part.buy_url ?? part.search_url;
    const urlKind = part.kind === "printed"
      ? "print" as const
      : part.buy_url
        ? "buy" as const
        : part.search_url
          ? "search" as const
          : null;
    return {
      part_id: part.id,
      name: part.name,
      qty: part.qty,
      url,
      url_kind: urlKind,
      est_price_usd: part.est_price_usd,
      required: part.required,
      buy_options: buyOptionsForPart(part, args.device, args.affiliate),
    };
  });
  const requiredPrices = items
    .filter((item) => item.required)
    .map((item) => item.est_price_usd === null ? null : item.est_price_usd * item.qty);
  const est_total_usd = requiredPrices.some((price) => price === null)
    ? null
    : roundMoney((requiredPrices as number[]).reduce((sum, price) => sum + price, 0));
  const notes = [SHIPPING_NOTE];
  if (args.device.price_checked) notes.push(`The board price was checked on ${args.device.price_checked}.`);
  const stockNote = boardStockNote(args.device);
  if (stockNote) notes.push(stockNote);
  if (args.board?.stand_note && args.printables.length === 0) notes.push(args.board.stand_note);

  return {
    items,
    est_total_usd,
    currency: "USD",
    price_checked: PRICE_CHECKED,
    board_price_checked: args.device.price_checked ?? null,
    ...(args.device.stock ? { board_stock: args.device.stock } : {}),
    purchase_policy: PURCHASE_POLICY,
    notes,
    store_url: `${STORE_SITE_URL}/store${args.board ? `#${boardSlug(args.device.id) ?? args.device.id}` : ""}`,
    store_json_url: `${STORE_SITE_URL}/store.json`,
  };
}

/** What to tell a buyer when the seller page said the board can't be bought new. */
export function boardStockNote(device: DeviceEntry): string | null {
  if (!device.stock) return null;
  const { status, checked } = device.stock;
  return status === "end_of_life"
    ? `The seller marked this board end of life and out of stock on ${checked}. Consider a current board, or one you already own.`
    : `The seller showed this board out of stock on ${checked}. Check the seller page before you plan around it.`;
}

/** Round to cents so sums like 21.5 + 9.95 never print float noise. */
export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function buyOptionsForPart(
  part: BuildPlanPart,
  device: DeviceEntry,
  affiliate?: AffiliateTags,
): BuyOption[] {
  if (part.kind === "printed") {
    return part.buy_url
      ? [{ label: "STL file", url: part.buy_url, kind: "print", condition: null }]
      : [];
  }

  if (part.kind === "board") {
    const query = ebayQueryFor(device.id, device.name);
    return [
      ...buyLinksFor({
        deviceId: device.id,
        name: device.name,
        buyUrl: device.buy_url,
        affiliate,
      }).map((link) => ({
        label: link.label,
        url: link.url,
        kind: link.kind,
        condition: "new" as const,
      })),
      // Used boards only; hackshop has no live eBay data, this is a search.
      { label: "eBay", url: ebayNewestUrl(query, affiliate), kind: "search", condition: "used" },
    ];
  }

  // Accessories (cables, power, storage): concrete product pages first, then
  // an Amazon search as the fallback.
  const options: BuyOption[] = [];
  if (part.buy_url) {
    options.push({
      label: retailerLabel(part.buy_url),
      url: part.buy_url,
      kind: "seller",
      condition: "new",
    });
  }
  for (const alternative of part.alternatives ?? []) {
    options.push({
      label: alternative.label,
      url: alternative.url,
      kind: "seller",
      condition: "new",
    });
  }
  if (part.search) {
    options.push({
      label: "Amazon",
      url: amazonSearchUrl(part.search, affiliate),
      kind: "search",
      condition: "new",
    });
  }
  return dedupeOptions(options);
}

function dedupeOptions(options: BuyOption[]): BuyOption[] {
  const seen = new Set<string>();
  return options.filter((option) => {
    if (seen.has(option.url)) return false;
    seen.add(option.url);
    return true;
  });
}

function buildSteps(args: {
  device: DeviceEntry;
  platform: Platform | null;
  board: PlatformBoard | null;
  parts: BuildPlanPart[];
  printables: Printable[];
  trySaying: string[];
  urls: BuildPlan["urls"];
  playbooks: Array<{ label: string; url: string }>;
}): BuildPlanStep[] {
  if (!args.platform || !args.board) {
    const [example, japanese] = firstCheck(args.device);
    return [
      {
        ...partsStep(args.parts),
        title: "Check what you have", title_ja: "型番と手元にあるものを確認する",
        why: "Match the exact model and revision before buying any parts. Check the manual if the label is unclear.",
        body_ja: "購入前に、本体ラベルや説明書で型番とリビジョンを確認します。手元にあるものと不足しているものを分けます。",
      },
      researchStep(args.device, args.playbooks),
      {
        id: "assemble", title: "Prepare one reversible check", title_ja: "元に戻せるテストを準備する",
        why: "Learn what already works before planning any changes.",
        body_md: "Use an existing setup or the manufacturer's example. If you need a host or accessory, check compatibility first. Stop if the instructions differ from your model.",
        body_ja: "設定済みの機器かメーカーの見本を使います。別の本体や付属品が必要なら、対応機種を先に確認します。説明書の機種と異なる場合は作業を止めます。",
        commands: [], links: [],
      },
      {
        id: "try", title: "Try one small test",
        why: "Compare the result you expect with what you can observe.",
        body_md: example + " Save the result or the blocker in your build notes.",
        body_ja: japanese + "確認できた結果や、先へ進めない理由を製作記録に残します。",
        commands: [], links: [],
      },
    ];
  }

  if (args.platform.sdk_path === "esphome") {
    const steps = [
      partsStep(args.parts),
      esphomeFlashStep(args.platform, args.board),
      esphomeAdoptStep(args.platform),
    ];
    if (args.printables.length > 0) steps.push(printStep(args.printables));
    steps.push(assembleStep(args.platform, args.board, args.printables));
    steps.push(tryStep(args.trySaying, false));
    return steps;
  }

  if (args.platform.sdk_path === "linux") {
    return [
      {
        ...partsStep(args.parts),
        title: "Check what you already have",
        why: "Start with your existing machine, its power supply and boot storage. Check Bluetooth LE and network access before ordering anything.",
      },
      ...(partIdsMatching(args.parts, SD_CARD).length > 0 ? [sdCardStep()] : []),
      assembleStep(args.platform, args.board, args.printables),
      tokenStep(args.platform, "linux"),
      linuxInstallStep(args.platform),
      linuxPairStep(args.platform),
      {
        ...tryStep(args.trySaying, true),
        body_ja: "最初はMuseに「device.health でこの端末の稼働時間を教えて」と頼みます。選んだ端末の応答が返ることを確認してから、目的の作業を試します。",
      },
    ];
  }

  if (args.platform.sdk_path === "beken" || args.platform.sdk_path === "zephyr") {
    const sdk = args.platform.sdk_path;
    return [
      partsStep(args.parts),
      tokenStep(args.platform, sdk, args.board),
      bleSdkFlashStep(args.platform, args.board, sdk),
      bleSdkPairStep(args.platform, sdk),
      tryStep(args.trySaying, true),
    ];
  }

  const steps = [
    partsStep(args.parts),
    tokenStep(args.platform, "esp32", args.board),
    esp32FlashStep(args.platform, args.board, args.urls),
    esp32PairStep(args.platform, args.board),
  ];
  if (args.printables.length > 0) steps.push(printStep(args.printables));
  steps.push(assembleStep(args.platform, args.board, args.printables));
  steps.push(tryStep(args.trySaying, true));
  return steps;
}

function partsStep(parts: BuildPlanPart[]): BuildPlanStep {
  return {
    id: "parts",
    title: "Get the parts",
    why: "You need the board and any build-specific accessories before flashing or pairing.",
    body_md: parts.map(partMarkdownLine).join("\n"),
    commands: [],
    links: partLinks(parts),
  };
}

// Where each SDK takes the token (esp32/README.md "2. Build",
// beken/README.md "Set it up", zephyr/README.md).
export const ESP32_TOKEN_FILE = "~/.config/muse-gadgets/sdkconfig.sdk_token";
const ZEPHYR_TOKEN_FILE = "~/.config/muse-gadgets/zephyr-sdk-token.conf";

function tokenStep(
  platform: Platform,
  mode: "esp32" | "linux" | "beken" | "zephyr",
  board?: PlatformBoard,
): BuildPlanStep {
  const create = "Create a token at gadgets.muse.ai > Account > SDK tokens (https://gadgets.muse.ai/settings/sdk-tokens). It starts with `mgst_`.";
  const never = "Never commit the real token or paste it anywhere public.";
  const webFlasher = board?.web_flasher && platform.web_flasher_url
    ? ` If you install from the web flasher instead, it asks for the token and sends it to the board over USB.`
    : "";
  const body = mode === "linux"
    ? `${create} Keep it private. Enter it only at the local installer's hidden prompt, outside the command line, chat and build notes. ${never}`
    : mode === "beken"
      ? `${create} The BK7258 keeps it on the board, not in the image: after flashing, send \`ap_cmd sdktoken mgst_YOUR_TOKEN\` on the USB TO UART console at 115200 baud. ${never}`
      : mode === "zephyr"
        ? `${create} Keep it in a conf file outside the repository, readable only by you: \`${ZEPHYR_TOKEN_FILE}\`, one line, \`CONFIG_MG_SDK_TOKEN="mgst_YOUR_TOKEN"\`. The build reads it as EXTRA_CONF_FILE; never pass the token with -D. ${never}`
        : `${create} Put it in its own file outside the repository, readable only by you: \`${ESP32_TOKEN_FILE}\` (directory 0700, file 0600), holding one line, \`CONFIG_GADGET_SDK_TOKEN="mgst_YOUR_TOKEN"\`. \`tools/board.sh\` and \`tools/muse/board.sh\` add it to every build. Never put it in a build directory's sdkconfig, in \`idf.py menuconfig\` or in a file in the repository.${webFlasher} ${never}`;

  return {
    id: "token",
    title: "Get your Muse SDK token",
    why: "Muse gadgets pair with your account by using a private SDK token.",
    ...(mode === "linux" ? { body_ja: "SDKトークンは、端末でインストーラーが入力を求めたときだけ、非表示の欄に入力します。コマンド、チャット、製作記録には書かないでください。" } : {}),
    body_md: body,
    commands: [],
    links: [
      { label: "Muse SDK tokens", url: "https://gadgets.muse.ai/settings/sdk-tokens" },
      { label: `${platform.name} terms`, url: platform.terms.url },
    ],
  };
}

function esp32FlashStep(
  platform: Platform,
  board: PlatformBoard,
  urls: BuildPlan["urls"],
): BuildPlanStep {
  const chip = board.chip ?? "esp32s3";
  const flashCommand = flashCommandFor(board);
  const overlay = board.flash;
  const listPorts = overlay?.list_ports ?? DEFAULT_LIST_PORTS;
  const boardSection = overlay
    ? `### Read this first: flashing this board\n${flashOverlayMarkdown(overlay)}\n\n`
    : "";
  const portHint = overlay?.list_ports
    ? `It should find the port with \`${overlay.list_ports}\``
    : "On macOS it should run `ls /dev/cu.usbmodem* /dev/cu.usbserial*`; on Linux, `ls /dev/ttyACM* /dev/ttyUSB*`";
  const backupHint = overlay?.backup
    ? ` Before the first flash, it must back up ${overlay.backup.what}.`
    : "";
  const webFlasher = board.web_flasher && platform.web_flasher_url
    ? `### Or install from your browser\nThis board is in Meta's web flasher: open ${platform.web_flasher_url} in Chrome or Edge on a desktop computer, pick the board, install, then paste your token when the page asks. No toolchain needed. Its images don't include the "Hey Muse" wake word.\n\n`
    : "";
  return {
    id: "flash",
    title: "Flash the firmware",
    why: "The board needs the Muse ESP32 firmware configured with your SDK token.",
    body_md:
      boardSection +
      webFlasher +
      "### Let your agent do it\n" +
      `Give your coding agent the build brief at ${urls.build_md}. Tell it to keep the token private, use \`mgst_YOUR_TOKEN\` as the placeholder, and find the serial port before flashing. ${portHint}; on Windows, use Device Manager to find the COM port, then run commands in the ESP-IDF shell.${backupHint}\n\n` +
      "### Do it yourself\n" +
      `Install ESP-IDF v6.0.3 (the SDK supports no other version) with the \`${chip}\` target for this board. Muse's ESP32 README verifies macOS and Linux. Windows is not documented by the Muse SDK; if you use it, install ESP-IDF v6.0.3 with Espressif's Windows installer and run commands in the ESP-IDF shell. Put your token in \`${ESP32_TOKEN_FILE}\`, clone the Muse Gadget SDK, run \`${board.build}\`, then flash. ${recoveryHint(overlay)}`,
    commands: [
      "git clone -b v6.0.3 --recursive https://github.com/espressif/esp-idf.git ~/esp/esp-idf-v6",
      `~/esp/esp-idf-v6/install.sh ${chip}`,
      ". ~/esp/esp-idf-v6/export.sh",
      "mkdir -p ~/.config/muse-gadgets && chmod 700 ~/.config/muse-gadgets",
      `printf 'CONFIG_GADGET_SDK_TOKEN="mgst_YOUR_TOKEN"\\n' > ${ESP32_TOKEN_FILE} && chmod 600 ${ESP32_TOKEN_FILE}`,
      "git clone https://github.com/meta/muse-gadget-sdk",
      "cd muse-gadget-sdk/esp32",
      board.build,
      listPorts,
      ...(overlay?.backup?.commands ?? []),
      flashCommand,
    ],
    links: [
      ...(board.web_flasher && platform.web_flasher_url
        ? [{ label: WEB_FLASHER_LABEL, url: platform.web_flasher_url }]
        : []),
      { label: "Muse Gadget SDK", url: platform.sdk_repo },
      { label: "ESP32 SDK docs", url: platform.docs_url },
      ...(overlay ? [{ label: "Board flashing notes", url: overlay.source }] : []),
    ],
  };
}

// The west workspace, from zephyr/AGENTS.md "Toolchain", with only the modules
// the firmware needs. Its Bluetooth simulator modules are left out.
const ZEPHYR_WORKSPACE = [
  "python3 -m venv ~/zephyrproject/.venv && source ~/zephyrproject/.venv/bin/activate",
  "pip install west",
  "west init -m https://github.com/zephyrproject-rtos/zephyr --mr v4.4.2 ~/zephyrproject",
  "cd ~/zephyrproject",
  "west config manifest.project-filter -- '-.*,+cmsis,+cmsis_6,+hal_nordic,+mbedtls,+tf-psa-crypto,+liblc3,+littlefs,+segger,+tinycrypt,+picolibc,+trusted-firmware-m,+psa-arch-tests,+mcuboot,+zcbor'",
  "west update --narrow -o=--depth=1",
  "pip install -r zephyr/scripts/requirements-base.txt -r bootloader/mcuboot/scripts/requirements.txt",
];

// The Beken and Zephyr SDKs: one experimental Bluetooth board each.
function bleSdkFlashStep(
  platform: Platform,
  board: PlatformBoard,
  sdk: "beken" | "zephyr",
): BuildPlanStep {
  const caveat = board.sdk_caveat ? `${board.sdk_caveat}\n\n` : "";
  if (sdk === "beken") {
    return {
      id: "flash",
      title: "Build and flash the firmware",
      why: "The board needs the Muse Beken firmware.",
      body_md:
        caveat +
        "Build on a Linux x86_64 computer. Copy the SD card's files off over USB first: the first boot of this image formats the board's 128 MB SD NAND, and the flash backup doesn't cover it. Back up the stock 8 MB flash (press RST when the tool waits), then write `all-app.bin` with Beken's BKFIL tool on the USB TO UART port at address 0.",
      commands: [
        "git clone https://github.com/meta/muse-gadget-sdk",
        "cd muse-gadget-sdk/beken",
        "tools/fetch_sdk.sh ~/beken-sdk",
        "export BEKEN_SDK_ROOT=~/beken-sdk",
        "tools/build.sh",
        "python3 tools/bkflash.py --port /dev/ttyUSB0 dump stock.bin",
      ],
      links: [
        { label: "Beken SDK README", url: platform.sources?.[0] ?? platform.docs_url },
        { label: "Muse Gadget SDK", url: platform.sdk_repo },
      ],
    };
  }
  return {
    id: "flash",
    title: "Build and flash the firmware",
    why: "The board needs the Muse Zephyr firmware with your token built in.",
    body_md:
      caveat +
      `Set up Zephyr v4.4.2 with Zephyr SDK 1.0.1 (west), as zephyr/AGENTS.md says (its Toolchain section also covers installing the SDK itself), and run the build from that workspace. Build with MCUboot (\`--sysbuild\`; the board doesn't boot without it), turn the build into one hex file and flash it through the XIAO's on-board probe with pyOCD. \`--fresh\` is for the first flash: it clears saved settings and pairing, so leave it out when you reflash. The build reads your token from \`${ZEPHYR_TOKEN_FILE}\`.`,
    commands: [
      ...ZEPHYR_WORKSPACE,
      "git clone https://github.com/meta/muse-gadget-sdk",
      board.build.replace("path/to/muse-gadget-sdk", "muse-gadget-sdk"),
      "pip install pyocd",
      "python3 muse-gadget-sdk/zephyr/tools/flash_hex.py build-xiao -o mg-xiao-first.hex --fresh",
      "pyocd flash -t nrf54l mg-xiao-first.hex",
    ],
    links: [
      { label: "Zephyr SDK README", url: platform.sources?.[0] ?? platform.docs_url },
      { label: "Muse Gadget SDK", url: platform.sdk_repo },
    ],
  };
}

function bleSdkPairInstruction(sdk: "beken" | "zephyr"): string {
  return sdk === "beken"
    ? "In the Muse app, open Settings > Devices, turn on Allow community devices (under Developer mode) and add `MuseGadget-AIT1-XXXXXX`.\n\nWait for the prompt on the eyes. Press any key for the first setup. If setting it up again, press S3 on the right. Choose 2.4 GHz Wi-Fi or skip it for Bluetooth only."
    : "In the Muse app, turn on Allow community devices under Settings > Devices > Developer mode, then add `MuseGadget-XN54-XXXXXX`.\n\nWhen the LED blinks very fast, press the button to confirm setup. The app skips Wi-Fi on this board.";
}

function bleSdkPairStep(platform: Platform, sdk: "beken" | "zephyr"): BuildPlanStep {
  const body = bleSdkPairInstruction(sdk);
  return {
    id: "pair",
    title: "Pair it with the Muse app",
    why: "Pairing links the board to your Muse account.",
    title_ja: "Museアプリに端末を追加する",
    body_ja: "Museアプリの「Settings → Devices → Developer mode」で「Allow community devices」をオンにし、「Devices → Add Device」を開きます。\n\n" + (sdk === "beken"
      ? "自分のMuseGadget-AIT1-XXXXXXを選び、目の部分に確認が出てからキーを1つ押します。再設定では右のS3を押します。\n\n2.4 GHzのWi-Fiを選ぶか、スキップしてBluetoothだけで使えます。"
      : "自分のMuseGadget-XN54-XXXXXXを選び、LEDがとても速く点滅したらボタンを押して登録します。\n\nWi-Fiの設定はありません。"),
    body_md: body,
    commands: [],
    links: [
      sdk === "beken"
        ? { label: "Beken setup keys", url: `${platform.sdk_repo}/blob/main/beken/README.md#set-it-up` }
        : { label: "XIAO LED patterns", url: `${platform.sdk_repo}/blob/main/zephyr/README.md#the-led` },
      { label: "Muse Gadgets", url: platform.homepage },
    ],
  };
}

const DEFAULT_RECOVERY = "If flashing cannot connect, hold BOOT, tap RESET, then release BOOT.";

function recoveryHint(overlay: FlashOverlay | null | undefined): string {
  return overlay?.recovery ?? DEFAULT_RECOVERY;
}

/**
 * Board-specific flashing hazards as plain lines, in order: port and setup
 * first, then the REPL snippet (if any), then backup, timing and rules.
 */
export function flashOverlayLines(overlay: FlashOverlay): { lead: string[]; rest: string[] } {
  const lead: string[] = [];
  if (overlay.port) lead.push(`Port: ${overlay.port}`);
  for (const step of overlay.before ?? []) lead.push(step);
  const rest: string[] = [];
  if (overlay.backup) {
    rest.push(
      `Before the first flash, back up ${overlay.backup.what}: ${overlay.backup.commands.map((command) => `\`${command}\``).join(", then ")}. Keep \`${overlay.backup.file}\` safe, outside Git.`,
    );
    rest.push(
      `${overlay.backup.restore_note} ${overlay.backup.restore.map((command) => `\`${command}\``).join(", then ")}.`,
    );
  }
  if (overlay.duration_note) rest.push(overlay.duration_note);
  for (const rule of overlay.never ?? []) rest.push(rule);
  if (overlay.after) rest.push(overlay.after);
  return { lead, rest };
}

function snippetLines(overlay: FlashOverlay): string[] {
  if (!overlay.snippet) return [];
  return [
    overlay.snippet.note,
    `\`\`\`${overlay.snippet.language}`,
    ...overlay.snippet.code.split("\n"),
    "```",
  ];
}

function flashOverlayMarkdown(overlay: FlashOverlay): string {
  const { lead, rest } = flashOverlayLines(overlay);
  const snippet = snippetLines(overlay);
  return [
    ...(overlay.warning ? [`**${overlay.warning}**`, ""] : []),
    ...lead.map((line) => `- ${line}`),
    ...(snippet.length > 0 ? ["", ...snippet, ""] : []),
    ...rest.map((line) => `- ${line}`),
    "",
    `Source: ${overlay.source}`,
  ].join("\n");
}

// Meta's ESP32 README distinguishes a prompt on a display from a status
// light. The SDK's esp32/AGENTS.md also requires a *new* press after the prompt.
function esp32Confirmation(board?: PlatformBoard) {
  const display = board && board.kind !== "light";
  const confirm = board ? pairingAction(board) : "press the board button";
  const actionJa = board?.device_id === "waveshare-esp32-s3-touch-lcd-7"
    ? "画面の確認ボタンをタップします"
    : (board ? boardButtonName(board, "ja") : "本体のボタン") + "を短く1回押します";
  if (display) {
    return {
      topic: "pairing-screen",
      en: `Follow the display. If it shows a code, enter it in your Muse app. If asked to confirm, ${confirm} once after the prompt. Release any held button first.`,
      ja: `画面にコードが出たら自分のMuseアプリに入力します。端末での確認を求められたら、表示が出てから${actionJa}。押したままの場合は、いったん指を離してください。`,
    };
  }
  const light = board?.device_id === "home-assistant-voice-pe";
  return {
    topic: "pairing-esp32",
    en: `Wait for ${light ? "the LED ring" : "the status light"} to pulse blue, then briefly ${confirm}. Release any held button first. If blue is steady, wait while it connects.`,
    ja: `${light ? "LEDリング" : "ランプ"}が青くゆっくり明滅し、確認を求められたら、${actionJa}。押したままの場合は一度離してください。青く点灯したままなら接続中です。押さずに待ちます。`,
  };
}

function pairingHelp(topic: string) {
  return { label: "Troubleshoot pairing", url: `${STORE_SITE_URL}/muse#${topic}` };
}

function esp32PairStep(platform: Platform, board?: PlatformBoard): BuildPlanStep {
  const name = board ? pairingName(board) : "MuseGadget-XXXXXX";
  const prompt = esp32Confirmation(board);
  const warning = board?.tier === "full-ui"
    ? "Avoid Settings > MUSE > Reset pairing during setup."
    : "Do not hold the pairing button to confirm.";
  return {
    id: "pair",
    title: "Pair it with the Muse app",
    title_ja: "Museアプリに端末を追加する",
    why: "Pairing links the board to your Muse account.",
    body_ja: `Museアプリの「Settings → Devices → Developer mode」で「Allow community devices」をオンにします。「Devices → Add Device」で自分の端末（${name}）を選びます。末尾の6文字は端末ごとに異なります。\n\n${prompt.ja}アプリで接続を確認します。\n\n初期化するとペアリングや保存したWi-Fi設定、端末内の個人データが消えるため、登録時には初期化しません。`,
    body_md:
      `In the Muse app, turn on Allow community devices under Settings > Devices > Developer mode. Go to Devices > Add Device (+). Select your own \`${name}\`. The last six characters vary by device.\n\n${prompt.en} Check that the app shows it as connected.\n\n` +
      (prompt.topic === "pairing-esp32" ? "On RGB status lights, orange = ready for setup, pulsing blue = confirmation requested, steady blue = connecting, green = connected.\n\n" : "") +
      `${warning} A reset removes the pairing, saved Wi-Fi and personal data from the board.`,
    commands: [],
    links: [
      pairingHelp(prompt.topic),
      { label: "Muse Gadgets", url: platform.homepage },
      { label: "Community help", url: "https://discord.gg/3bhjCkZdd6" },
    ],
  };
}

/**
 * The Bluetooth name the board advertises while pairing (esp32/AGENTS.md,
 * "First boot and pairing").
 */
export function pairingName(board: PlatformBoard): string {
  switch (board.build) {
    case "tools/muse/board.sh build stopwatch":
      return "MuseGadget-M5SW-XXXXXX";
    case "tools/muse/board.sh build c6":
      return "MuseGadget-WC6-XXXXXX";
  }
  const helper = board.build.match(/^tools\/board\.sh\s+(\S+)\s+build$/)?.[1];
  switch (helper) {
    case "ideaspark":
    case "sensecap-indicator":
    case "reterminal-e1001":
    case "reterminal-e1002":
    case "reterminal-e1003":
    case "reterminal-sticky":
    case "esp32-2432s028":
      return "MuseGadget-Disp-XXXXXX";
    case "home-assistant-voice":
      return "MuseGadget-ha-voice-XXXXXX";
    case "seeed-respeaker-lite":
      return "MuseGadget-respeaker-XXXXXX";
    default:
      return "MuseGadget-XXXXXX";
  }
}

function printStep(printables: Printable[]): BuildPlanStep {
  return {
    id: "print",
    title: "Print the stand",
    why: "The printable files keep the gadget visible, stable, and easy to reach.",
    body_md:
      "Print the stand from the STL, or send the STEP/STL to a print service. Test fit before leaving the device unattended.",
    commands: [],
    links: printables.flatMap((printable) => [
      { label: `${printable.title} STL`, url: printable.stl_url },
      { label: `${printable.title} STEP`, url: printable.step_url },
      { label: `${printable.title} SVG`, url: printable.svg_url },
      { label: `${printable.title} fab.json`, url: printable.fab_url },
    ]),
  };
}

function flashCommandFor(board: PlatformBoard): string {
  return flashCommandForBuild(board.build);
}

/** The flash command that matches a board's build command. */
export function flashCommandForBuild(build: string): string {
  const museBoard = build.match(/^tools\/muse\/board\.sh\s+build\s+(\S+)$/)?.[1];
  if (museBoard) return `tools/muse/board.sh flash ${museBoard} PORT`;
  const boardSh = build.match(/^tools\/board\.sh\s+(\S+)\s+build$/)?.[1];
  if (boardSh) return `tools/board.sh ${boardSh} flash-monitor PORT`;
  return "idf.py -p PORT flash monitor";
}

// Buttons per the Muse SDK's devices/README.md feature table.
function boardButtonName(board: PlatformBoard, locale: "en" | "ja" = "en"): string {
  const ja = locale === "ja";
  switch (board.device_id) {
    case "m5stack-sticks3":
    case "m5stack-stickc-plus2":
      return ja ? "前面のボタン" : "the front button";
    case "waveshare-esp32-s3-touch-amoled-1-75c":
      return ja ? "上部のボタン" : "the top button";
    case "aipi-lite":
      return ja ? "右下のボタン" : "the bottom-right button";
    case "seeed-sensecap-watcher":
      return ja ? "ホイール" : "the wheel";
    case "home-assistant-voice-pe":
      return ja ? "中央のボタン" : "the center button";
    case "espressif-esp32-s3-box-3":
      return ja ? "BOOT/CONFIGボタン" : "BOOT/CONFIG";
    case "m5stack-stopwatch":
      return ja ? "右上の青いボタン（標準のWi-Fi版。通話版とBLE版は黄色のボタン）" : "the blue top-right button on the standard Wi-Fi build (yellow on live-call and BLE builds)";
    case "m5stack-cores3":
    case "m5stack-stackchan":
      return ja ? "PWRボタン" : "PWR";
    case "seeed-reterminal-e1001":
    case "seeed-reterminal-e1002":
    case "seeed-reterminal-e1003":
      return ja ? "緑のボタン" : "the green button";
    case "seeed-sensecap-indicator":
      return ja ? "上部のボタン" : "the top button";
    case "seeed-reterminal-sticky":
      return ja ? "AIボタン" : "the AI button";
    case "m5stack-core2-v1-0":
      return ja ? "画面下の中央タッチ領域（BtnB）" : "the middle touch zone";
    case "m5stack-cardputer-adv":
      return ja ? "Enterキー" : "Enter";
    case "seeed-respeaker-lite-xiao-esp32s3":
      return ja ? "XIAO側のBOOTボタン" : "the XIAO BOOT button";
    default:
      return ja ? "BOOTボタン" : "the BOOT button";
  }
}

/** What confirms pairing: a button on most boards, the screen on the LCD-7. */
function pairingAction(board: PlatformBoard): string {
  // Its BOOT button is for flashing only.
  if (board.device_id === "waveshare-esp32-s3-touch-lcd-7") return "confirm on its touch screen";
  return `press ${boardButtonName(board)}`;
}

/** The push-to-talk control, when it differs from the pairing button. */
function talkButtonName(board: PlatformBoard): string {
  if (board.device_id === "m5stack-cardputer-adv") return "Space/GO";
  return boardButtonName(board);
}

function statusIndicator(board: PlatformBoard): string {
  if (board.device_id === "home-assistant-voice-pe") return "the LED ring";
  if (board.tier === "full-ui" || board.kind === "status-screen" || board.kind === "e-paper") {
    return "the screen or edge status";
  }
  return "the status light";
}

function assembleStep(
  platform: Platform | null,
  board: PlatformBoard | null,
  printables: Printable[],
): BuildPlanStep {
  if (platform?.sdk_path === "linux") {
    return {
      id: "assemble",
      title: "Check power and connectivity",
      title_ja: "電源と接続を確認する",
      why: "The Linux gadget needs storage, power and Bluetooth ready before pairing.",
      body_md:
        "Keep a working machine as it is. For a new setup, connect prepared storage with the power off, then start the machine. Confirm you can log in and use your network. Check Bluetooth LE is available before pairing.",
      body_ja: "起動済みの機器はそのまま使います。新規の場合は電源を切った状態で準備した記憶媒体を取り付け、起動します。ログインとネットワーク接続を確かめ、ペアリングの前にBluetooth LEが使えることを確認します。",
      commands: [],
      links: [],
    };
  }

  if (board?.device_id === "seeed-respeaker-lite-xiao-esp32s3") {
    return {
      id: "assemble",
      title: "Assemble the voice node",
      why:
        "The acrylic stack keeps the microphones exposed, carries the board above the speaker and makes both USB-C ports reachable for recovery.",
      body_md:
        "Follow Seeed's enclosure drawing, linked below. Finish flashing and pairing first: once the kit is built, the XIAO and its BOOT button face down under the reSpeaker board. The two buttons on top are Usr and Mute.\n\n1. Unplug the board. If the antenna isn't on yet, press its lead straight down onto the XIAO U.FL connector.\n2. Set the speaker on the two 12 x 12 x 4 mm foam pads on the bottom plate and pass its lead up through the slot in the top plate. Stand the four tabbed walls in the plate slots, then join the plates with the four 60 mm studs and eight M3 screws. Tighten only until snug.\n3. Stick on the four outer panels with the eight tape strips and fit the four silicone feet.\n4. Fix the four 10 mm studs to the small plate from below with four M2 screws. Bring the speaker lead up through its slot and rest the plate on the case with the two 10 x 10 x 8 mm foam blocks between them.\n5. Plug the speaker lead into the socket under the reSpeaker board. Set the board on the studs with the microphones up and fix it with the last two M2 screws.\n\nKeep the antenna cable relaxed and both microphones clear. For power and for flashing the XIAO, use the small XIAO USB-C port, not the larger reSpeaker one.",
      commands: [],
      links: [
        {
          label: "Seeed enclosure drawing",
          url: "https://files.seeedstudio.com/products/110991984/Assembly%20instructions%20for%20Acrylic%20Enclosure.pdf",
        },
        {
          label: "Seeed reSpeaker/XIAO hardware guide",
          url: "https://wiki.seeedstudio.com/xiao_respeaker/",
        },
        {
          label: "Seeed acrylic enclosure",
          url: "https://www.seeedstudio.com/Acrylic-Speaker-DIY-Kit-for-Respeaker-Lite-p-5937.html",
        },
        {
          label: "Seeed 4 ohm / 5 W speaker",
          url: "https://www.seeedstudio.com/Mono-Enclosed-Speaker-4R-5W-p-5931.html",
        },
      ],
    };
  }

  const printable = printables[0];
  const fabCue = printable?.fab?.print?.orientation
    ? `The printable was designed to print ${printable.fab.print.orientation}. `
    : "";
  const placement = printable
    ? `Put the board in the printed ${printable.part.replace("-", " ")}. `
    : "Put the board in its stand, case or a stable spot on the desk. ";
  const cable = board
    ? "Route the cable through the slot or open edge, power it, and check that the buttons and display are reachable."
    : "Route the cable neatly, power it, and check the fit.";

  return {
    id: "assemble",
    title: "Put it together",
    why: "A physical agent body needs to sit safely, keep the cable clear and leave controls reachable.",
    body_md: `${fabCue}${placement}${cable}`,
    commands: [],
    links: printable
      ? [
        { label: `${printable.title} fab.json`, url: printable.fab_url },
        { label: `${printable.title} STL`, url: printable.stl_url },
      ]
      : [],
  };
}

function esphomeFlashStep(platform: Platform, board: PlatformBoard): BuildPlanStep {
  const firmware = board.firmware;
  const note = firmware?.note ? `${firmware.note}\n\n` : "";
  const installer = firmware?.web_installer
    ? ` To skip the ESPHome build, use the project's web installer in Chrome or Edge: ${firmware.web_installer}.`
    : "";
  const xmos = board.device_id === "home-assistant-voice-pe" ? " Never reflash its XMOS audio chip." : "";
  return {
    id: "flash",
    title: "Flash ESPHome voice firmware",
    why: "ESPHome turns the board into a local-first Home Assistant Assist voice satellite on your LAN.",
    body_md:
      `${note}Connect the board with a USB-C data cable (Home Assistant Voice PE also ships pre-flashed with ESPHome). Install the ESPHome CLI, download the board's configuration from ${firmware?.repo ?? platform.sdk_repo} and flash it with \`${board.build}\`.${installer}${xmos}`,
    commands: ["pip install esphome", ...(firmware?.setup ?? []), DEFAULT_LIST_PORTS, board.build],
    links: [
      { label: platform.name, url: platform.homepage },
      { label: "ESPHome firmware repo", url: firmware?.repo ?? platform.sdk_repo },
      ...(firmware?.web_installer ? [{ label: "Web installer", url: firmware.web_installer }] : []),
    ],
  };
}

function esphomeAdoptStep(platform: Platform): BuildPlanStep {
  return {
    id: "pair",
    title: "Adopt in Home Assistant",
    why: "Adoption connects the voice satellite to your local Home Assistant Assist pipeline.",
    body_md:
      "Connect the device to 2.4 GHz Wi-Fi over BLE/Improv setup or your ESPHome YAML secrets. In Home Assistant, open Settings > Devices & Services, adopt the discovered ESPHome voice device, and assign your Assist pipeline.",
    commands: [],
    links: [{ label: "Home Assistant Voice docs", url: platform.docs_url }],
  };
}

const SD_CARD = /microsd|sd card/i;

function sdCardStep(): BuildPlanStep {
  return {
    id: "sd-card",
    title: "Check the OS or prepare a spare card",
    title_ja: "OSの確認と必要に応じたmicroSDカードの準備",
    why: "A Pi with a compatible system can keep its current boot media.",
    body_md:
      "**Already boots?** If your Pi runs Raspberry Pi OS Bullseye or later with Python 3.9 or later, do not rewrite its card. Confirm network access, Bluetooth LE and a working login. For another OS, check the Linux SDK requirements first.\n\n" +
      "**New setup?** Writing an image erases the selected drive. Back up anything you need and confirm the target model and drive. With a spare card, use Raspberry Pi Imager to select your exact model and a compatible Raspberry Pi OS. Set the login and network, enabling SSH only for remote access. Keep the original card safe.",
    body_ja: "すでに起動していて、Raspberry Pi OS Bullseye以降とPython 3.9以降を使っていれば、カードを書き直す必要はありません。ネットワーク、Bluetooth LE、ログインを確認します。ほかのOSはLinux SDKの対応条件を確認してください。新しく書き込むと対象のデータが消去されます。先にバックアップを取り、元のカードは保管します。予備のカードを使い、Raspberry Pi Imagerで機種・OS・書き込み先を確認します。",
    commands: [],
    links: [{ label: "Raspberry Pi: getting started", url: "https://www.raspberrypi.com/documentation/computers/getting-started.html" }],
  };
}

function linuxInstallStep(platform: Platform): BuildPlanStep {
  return {
    id: "install",
    title: "Install the Linux SDK",
    title_ja: "Linux SDKをインストールする",
    why: "Muse can run commands and change files with the selected account’s permissions.",
    body_md:
      "Download and review `install.sh` before running it. Replace `USER` with an existing dedicated low-privilege account. If you haven’t set one up, stop here. Confirm which permissions you’re granting. In an interactive terminal, enter the SDK token at the hidden prompt.",
    body_ja: "インストーラーを実行する前に内容を読みます。Museは指定したユーザーの権限でコマンドを実行し、ファイルを変更できます。USERは権限を絞った既存の専用アカウント名に置き換えてください。未準備なら先に進まず、権限を確認します。トークンは端末で入力を求められたときに非表示で入力します。",
    commands: [
      "curl -fsSL https://raw.githubusercontent.com/meta/muse-gadget-sdk/main/linux/install.sh -o install.sh",
      "less install.sh",
      "bash install.sh --run-as USER",
    ],
    links: [
      { label: "Linux SDK docs", url: platform.docs_url },
      { label: "Muse Gadget SDK", url: platform.sdk_repo },
    ],
  };
}

function linuxPairStep(platform: Platform): BuildPlanStep {
  return {
    id: "pair",
    title: "Pair it with the Muse app",
    title_ja: "Museアプリに端末を追加する",
    body_ja: "Museアプリで「Settings → Devices → Developer mode」の「Allow community devices」をオンにします。「Devices → Add Device」を開きます。\n\nペアリング開始から10分以内に、インストーラーが表示した名前（MuseGadgetXXXXXX）と同じ端末を選びます。自分の端末だと確認できた場合だけ続けます。\n\nWi-Fiを尋ねられたら、表示された接続済みのネットワークを選びます。パスワードを入力する必要はありません。次のコマンドは時間切れなどで登録をやり直す場合だけ使います。",
    why: "The Linux device needs to pair with your Muse account before it can receive commands.",
    body_md:
      "In the Muse app, turn on Allow community devices under Settings > Devices > Developer mode, then add the device (Settings > Devices > Add Device, +).\n\nPick the `MuseGadgetXXXXXX` name the installer printed, during the 10-minute pairing window. Continue past the community device notice only if it is yours. If asked about Wi-Fi on this connected machine, choose the network shown. No password is needed. If you miss the window, run `sudo musegadget pair`, then add the device from the app again.",
    commands: ["sudo musegadget pair"],
    links: [pairingHelp("pairing-linux"), { label: "Muse Gadgets", url: platform.homepage }],
  };
}

function researchStep(device: DeviceEntry, playbooks: Array<{ label: string; url: string }>): BuildPlanStep {
  const requirement = modelRequirement(device.id);
  return {
    id: "research",
    title: "Check the references for your model",
    why: "Hackshop has no Muse setup for this device. Start with its existing features.",
    body_md:
      (requirement?.[0] ?? "Check the documentation and community references below. Look for the exact revision and a supported way to try your idea.") +
      " Leave the firmware and bootloader unchanged. Verify a recovery path before considering any later changes.",
    body_ja:
      (requirement?.[1] ?? "参考資料で、対象の機種と版に対応した機能を調べます。") +
      "ファームウェアやブートローダーは変更せず、将来変更を検討する場合は先に復旧方法を確認してください。",
    commands: [],
    links: [
      ...playbooks,
      ...device.firmware_links.map((url, index) => ({
        label: referenceTitle(url, "en") ?? `Firmware reference ${index + 1}`,
        url,
      })),
    ],
  };
}

function tryStep(trySaying: string[], musePlatform: boolean): BuildPlanStep {
  const body = trySaying.length > 0
    ? trySaying.map((prompt) => `- ${prompt}`).join("\n")
    : musePlatform
      ? "No board-specific prompts are curated yet. Ask it to report status, then try your project prompt."
      : "Once it boots with the firmware you chose, verify basic input/output and then try your project prompt manually.";

  return {
    id: "try",
    title: "Try it",
    why: "A first prompt proves the device is paired, reachable, and useful for the project.",
    body_md: body,
    commands: [],
    links: [],
  };
}

const USB_C_POSE =
  "Rest the board on a flat surface and line the plug up with its USB-C port. USB-C plugs go in either way up.";
const USB_C_FORCE =
  "Push the plug straight in until it seats. Light finger force only; don't lever it sideways or flex the board.";

function buildAssembly(args: {
  device: DeviceEntry;
  platform: Platform | null;
  board: PlatformBoard | null;
  parts: BuildPlanPart[];
  printables: Printable[];
  trySaying: string[];
}): AssemblyStep[] {
  if (!args.platform || !args.board) {
    return [
      assemblyStep({
        action: "verify",
        part_ids: ["board"],
        instruction: "Check the model and record the result of the first test without modifying the device.",
        check: "The exact model matches the documentation and the test result is recorded.",
        verify: [{ method: "visual", expect: "Model and documented revision match. A person observed the expected result and recorded it." }],
        feasible: false,
        notes: "A person confirms the model and the result. A saved plan alone is not evidence of a test.",
      }),
    ];
  }

  if (args.platform.sdk_path === "esphome") return esphomeAssembly(args.board, args.trySaying);
  if (args.platform.sdk_path === "linux") return linuxAssembly(args.parts, args.trySaying);
  if (args.platform.sdk_path === "beken" || args.platform.sdk_path === "zephyr") {
    return bleSdkAssembly(args.board, args.trySaying, args.platform.sdk_path);
  }
  return esp32Assembly(args.board, args.printables, args.trySaying);
}

function esphomeAssembly(board: PlatformBoard, trySaying: string[]): AssemblyStep[] {
  const cable = dataCableFor(board);
  const steps: AssemblyStep[] = [
    assemblyStep({
      action: "power",
      part_ids: ["board"],
      tools: [cable.name, "computer"],
      instruction: `Connect the board to the computer with the ${cable.name}.`,
      check: "Board powers on and a new serial port appears.",
      connector: cable.connector,
      pose: cable.pose,
      force_note: USB_C_FORCE,
      verify: [
        { method: "command", command: DEFAULT_LIST_PORTS, expect: "A new serial port is listed after the board is plugged in." },
        { method: "visual", expect: "The status light or screen turns on." },
      ],
      feasible: true,
      notes: "USB-C insertion is feasible with a known connector pose.",
    }),
    assemblyStep({
      action: "flash",
      part_ids: ["board"],
      tools: ["computer", cable.name],
      instruction: `Flash or update the ESPHome voice firmware with \`${board.build}\` (Voice PE ships pre-flashed).`,
      check: "ESPHome completes flashing and the device boots on your Wi-Fi network.",
      connector: cable.connector,
      verify: [
        { method: "command", command: board.build, expect: "ESPHome reports successful upload and OTA/API ready." },
      ],
      feasible: false,
      notes: "Requires a computer, serial port selection and ESPHome CLI or web flasher.",
    }),
    assemblyStep({
      action: "pair",
      part_ids: ["board"],
      tools: ["Home Assistant"],
      instruction: "Open Home Assistant > Settings > Devices & Services, adopt the ESPHome voice satellite and pick an Assist pipeline.",
      check: "The voice satellite shows as connected in Home Assistant.",
      verify: [
        { method: "visual", expect: "The device appears online under Settings > Devices & Services > ESPHome." },
      ],
      feasible: false,
      notes: "Adoption requires your local Home Assistant instance.",
    }),
    assemblyStep({
      action: "verify",
      part_ids: ["board"],
      tools: ["Home Assistant"],
      instruction: "Run the final local voice checks.",
      check: "Every check below passes.",
      verify: [
        { method: "visual", expect: "The ESPHome device is online in Home Assistant." },
        { method: "status_light", expect: "The LED ring or screen reacts when triggered." },
        {
          method: "visual",
          expect: trySaying[0]
            ? `Speak a test prompt such as "${trySaying[0].replace(/[.?!]+$/, "")}" and confirm Home Assistant Assist handles it.`
            : "Speak a test prompt and confirm Home Assistant Assist handles it.",
        },
      ],
      feasible: false,
      notes: "Requires a spoken test prompt with your local Home Assistant pipeline.",
    }),
  ];
  return renumber(steps);
}

/** The cable a board's build uses and the plug it ends in, from its parts. */
function dataCableFor(board: PlatformBoard): { name: string; connector: string; pose: string } {
  const cable = board.parts.find((part) => /data cable/i.test(part.name));
  const name = cable?.name ?? "USB-C data cable";
  if (/^micro-usb/i.test(name)) {
    return {
      name,
      connector: "micro-USB",
      pose: "Rest the board on a flat surface and line the plug up with its micro-USB port. Micro-USB goes in one way up: match the plug's wide side to the port.",
    };
  }
  if (/^usb-c/i.test(name)) return { name, connector: "USB-C", pose: USB_C_POSE };
  return {
    name,
    connector: "USB",
    pose: "Rest the board on a flat surface and line the plug up with its USB port. Check which way up the plug goes before you push.",
  };
}

function esp32Assembly(
  board: PlatformBoard,
  printables: Printable[],
  trySaying: string[],
): AssemblyStep[] {
  const overlay = board.flash;
  const cable = dataCableFor(board);
  const listPorts = overlay?.list_ports ?? DEFAULT_LIST_PORTS;
  const flashCommand = flashCommandFor(board);
  const status = statusIndicator(board);
  const screen = board.kind !== "light";
  const connected: AssemblyVerify = screen
    ? { method: "visual", expect: "The display shows the connected state." }
    : { method: "status_light", expect: `${capitalize(status)} is green.` };
  const name = pairingName(board);
  const bootLog: AssemblyVerify = {
    method: "serial_log",
    command: "tools/muse/monitor.py PORT 20",
    expect: HEALTHY_BOOT_LOG,
  };
  const steps: AssemblyStep[] = [];

  steps.push(assemblyStep({
    action: "power",
    part_ids: ["board"],
    tools: [cable.name, "computer"],
    instruction: `Connect the board to the computer with the ${cable.name}.`,
    check: "Board powers on and a new serial port appears.",
    connector: cable.connector,
    pose: overlay?.connector_note ? `${cable.pose} ${overlay.connector_note}` : cable.pose,
    force_note: USB_C_FORCE,
    verify: [
      { method: "command", command: listPorts, expect: "A new serial port is listed after the board is plugged in." },
      { method: "visual", expect: "The screen or status light turns on." },
    ],
    feasible: true,
    notes: "USB-C insertion is feasible with a known connector pose.",
  }));

  if (overlay?.backup) {
    steps.push(assemblyStep({
      action: "backup",
      part_ids: ["board"],
      tools: ["computer", cable.name],
      instruction: `Before the first flash, back up ${overlay.backup.what}: \`${overlay.backup.commands.join("`, then `")}\`.`,
      check: `${overlay.backup.file} exists and is ${overlay.backup.bytes} bytes.`,
      connector: cable.connector,
      verify: [{
        method: "file",
        command: `wc -c < ${overlay.backup.file}`,
        expect: String(overlay.backup.bytes),
      }],
      feasible: false,
      notes: "Requires a computer, the right serial port and software commands.",
    }));
  }

  const duration = overlay?.duration_note ? ` ${overlay.duration_note}` : "";
  steps.push(assemblyStep({
    action: "flash",
    part_ids: ["board"],
    tools: ["computer", cable.name],
    instruction: `Build and flash the Muse firmware with \`${flashCommand}\`.${duration}`,
    check: "Flash completes and the serial monitor shows startup logs.",
    connector: cable.connector,
    force_note: overlay?.duration_note ? "Don't touch or unplug the cable while it flashes." : null,
    verify: [
      bootLog,
      screen
        ? { method: "visual", expect: "The display shows the setup prompt or ready state." }
        : { method: "status_light", expect: `${capitalize(status)} breathes orange (ready for setup).` },
    ],
    feasible: false,
    notes: "Requires a computer, serial-port selection and software commands.",
  }));

  steps.push(assemblyStep({
    action: "pair",
    part_ids: ["board"],
    tools: ["Muse app"],
    instruction: `In the Muse app, turn on Allow community devices (Developer mode) and add your own ${name}. ${esp32Confirmation(board).en}`,
    check: "The app shows your device as connected.",
    verify: [
      { ...connected },
      { method: "muse_app", expect: `${name} shows as connected under Settings > Devices.` },
    ],
    feasible: false,
    notes: "Pairing requires the human's Muse app and account.",
  }));

  if (printables.length > 0) {
    const printable = printables[0]!;
    const printInstruction = printable.fab?.print?.orientation
      ? `Print ${printable.title} ${printable.fab.print.orientation}.`
      : `Print ${printable.title} from the STL.`;
    steps.push(assemblyStep({
      action: "print",
      part_ids: [`printed-${printable.part}`],
      tools: ["3D printer or print service"],
      instruction: printInstruction,
      check: "Part is clean, stable and matches the board before final assembly.",
      verify: [{ method: "visual", expect: "No stringing or warping; the board slot is clear." }],
      feasible: false,
      notes: "Printing is a fabrication job, not a dexterous assembly move.",
      optional: true,
    }));
    steps.push(assemblyStep({
      action: "place",
      part_ids: ["board", `printed-${printable.part}`],
      instruction: "Put the board into the printed stand or case and keep buttons, screen and ports exposed.",
      check: "Board sits flush without forcing and does not wobble.",
      pose: "Screen facing out, USB-C port lined up with the stand's cable opening.",
      force_note: "Slide it in by hand. If it needs force, stop and check the fit; don't press on the screen.",
      verify: [{ method: "visual", expect: "Board sits flush and the buttons and port are reachable." }],
      feasible: true,
      notes: "Clearance should allow placement; check fab.json before automating.",
      optional: true,
    }));
    steps.push(assemblyStep({
      action: "route_cable",
      part_ids: ["board", `printed-${printable.part}`],
      instruction: "Route the cable through the cable slot or open edge.",
      check: "Cable exits without lifting the board or blocking buttons.",
      connector: cable.connector,
      force_note: USB_C_FORCE,
      verify: [{ method: "visual", expect: "Cable exits flat and the board doesn't lift." }],
      feasible: true,
      notes: "Cable routing is feasible when the cable path is unobstructed.",
      optional: true,
    }));
  }

  steps.push(assemblyStep({
    action: "verify",
    part_ids: ["board"],
    tools: ["Muse app"],
    instruction: "Run the final checks.",
    check: "Every check below passes.",
    verify: [
      bootLog,
      { ...connected },
      { method: "muse_app", expect: `${name} shows as connected under Settings > Devices.` },
      finalPromptCheck(board, trySaying),
    ],
    feasible: false,
    notes: "Requires the Muse app and a real prompt.",
  }));
  return renumber(steps);
}

function finalPromptCheck(board: PlatformBoard, trySaying: string[]): AssemblyVerify {
  const prompt = trySaying[0]
    ? ` such as "${trySaying[0].replace(/^\([^)]*\)\s*/, "").replace(/[.?!]+$/, "")}"`
    : "";
  if (board.features.push_to_talk === "voice" || board.features.push_to_talk === "text") {
    const where = board.tier === "full-ui"
      ? "shows as text on the screen"
      : "shows in the Muse app";
    return {
      method: "muse_app",
      expect: `Hold ${talkButtonName(board)} and ask a question${prompt}. The reply ${where}.`,
    };
  }
  return {
    method: "muse_app",
    expect: `Ask Muse something for this gadget${prompt}. Muse answers in the app and the gadget updates.`,
  };
}

function bleSdkAssembly(
  board: PlatformBoard,
  trySaying: string[],
  sdk: "beken" | "zephyr",
): AssemblyStep[] {
  const cable = dataCableFor(board);
  const beken = sdk === "beken";
  const name = beken ? "MuseGadget-AIT1-XXXXXX" : "MuseGadget-XN54-XXXXXX";
  const prompt = trySaying[0] ? ` such as "${trySaying[0].replace(/[.?!]+$/, "")}"` : "";
  return renumber([
    assemblyStep({
      action: "power",
      part_ids: ["board"],
      tools: [cable.name, "computer"],
      instruction: beken
        ? `Connect the board's USB TO UART port to the Linux computer with the ${cable.name}.`
        : `Connect the XIAO to the computer with the ${cable.name}.`,
      check: beken ? "A /dev/ttyUSB port appears." : "pyocd list shows the on-board probe.",
      connector: cable.connector,
      pose: cable.pose,
      force_note: USB_C_FORCE,
      verify: [beken
        ? { method: "command", command: "ls /dev/ttyUSB*", expect: "A new /dev/ttyUSB port is listed." }
        : { method: "command", command: "pyocd list", expect: "The XIAO's CMSIS-DAP probe is listed." }],
      feasible: true,
      notes: "USB-C insertion is feasible with a known connector pose.",
    }),
    assemblyStep({
      action: "flash",
      part_ids: ["board"],
      tools: ["computer", cable.name],
      instruction: beken
        ? "Back up the stock flash, then write all-app.bin with BKFIL at address 0."
        : "Flash mg-xiao-first.hex with pyOCD.",
      check: "The tool reports success and the board restarts.",
      connector: cable.connector,
      force_note: "Don't touch or unplug the cable while it flashes.",
      verify: [{ method: "visual", expect: beken ? "The eyes light up." : "The LED shows the board is waiting for setup." }],
      feasible: false,
      notes: "Requires a computer and software commands.",
    }),
    assemblyStep({
      action: "pair",
      part_ids: ["board"],
      tools: ["Muse app"],
      instruction: bleSdkPairInstruction(sdk).replaceAll("`", ""),
      check: "The Muse app shows the gadget as connected.",
      verify: [{ method: "muse_app", expect: `${name} shows as connected under Settings > Devices.` }],
      feasible: false,
      notes: "Pairing requires the human's Muse app and account.",
    }),
    assemblyStep({
      action: "verify",
      part_ids: ["board"],
      tools: ["Muse app"],
      instruction: "Run the final checks.",
      check: "Every check below passes.",
      verify: [
        { method: "muse_app", expect: `${name} shows as connected under Settings > Devices.` },
        beken
          ? { method: "visual", expect: "The eyes show the ready face, not the setup prompt." }
          : { method: "visual", expect: "The LED no longer blinks for setup." },
        { method: "muse_app", expect: `Hold the talk ${beken ? "key (S2)" : "button"} and ask something${prompt}. Muse answers.` },
      ],
      feasible: false,
      notes: "Requires the human's voice and Muse app.",
    }),
  ]);
}

function linuxAssembly(parts: BuildPlanPart[], trySaying: string[]): AssemblyStep[] {
  const hasBluetoothAdapter = parts.some((part) => /bluetooth|ble/i.test(part.name));
  const powerParts = parts.filter((part) => /power|supply/i.test(part.name));
  const powerConnector = powerParts.some((part) => /micro-usb/i.test(part.name))
    ? "micro-USB (PWR port)"
    : powerParts.some((part) => /usb-c/i.test(part.name))
      ? "USB-C"
      : null;
  const steps: AssemblyStep[] = [];
  const storage = partIdsMatching(parts, SD_CARD);
  if (storage.length > 0) {
    steps.push(assemblyStep({
      action: "insert",
      part_ids: storage,
      instruction: "If the Pi already boots, leave its storage in place. For a new setup, insert the prepared microSD card with the Pi powered off.",
      check: "Storage is fully seated.",
      connector: "microSD",
      pose: "Contacts facing the board, label facing out.",
      force_note: "Slide it in by hand until it stops. Don't force it.",
      verify: [{ method: "visual", expect: "The card sits flush in the slot." }],
      feasible: true,
      notes: "Simple insertion if the slot is exposed and the card is oriented.",
    }));
  }
  steps.push(assemblyStep({
    action: "place",
    part_ids: ["board"],
    tools: ["case screwdriver if needed"],
    instruction: "Put the Linux board in its case or a stable spot.",
    check: "Board is supported, vents are clear and ports are accessible.",
    verify: [{ method: "visual", expect: "Vents are clear and the power and USB ports are reachable." }],
    feasible: true,
    notes: "Simple placement; fastening depends on the case.",
  }));
  if (hasBluetoothAdapter) {
    steps.push(assemblyStep({
      action: "connect",
      part_ids: partIdsMatching(parts, /bluetooth|ble/i),
      instruction: "Plug in the USB Bluetooth LE adapter if the machine has no Bluetooth built in.",
      check: "Adapter is fully seated in a USB port.",
      connector: "USB-A",
      pose: "USB-A goes in one way up; flip it if it doesn't slide in.",
      force_note: "Push straight in by hand. If it resists, flip it rather than pushing harder.",
      verify: [{ method: "command", command: "bluetoothctl list", expect: "At least one controller is listed." }],
      feasible: true,
      notes: "USB insertion is feasible with a known port pose.",
    }));
  }
  steps.push(assemblyStep({
    action: "power",
    part_ids: partIdsMatching(parts, /power|supply/i),
    instruction: "Connect power to the board.",
    check: "Power LED is on and the board starts booting.",
    connector: powerConnector,
    force_note: powerConnector ? "Push the plug straight in by hand; don't lever it." : null,
    verify: [{ method: "visual", expect: "The power LED is on." }],
    feasible: true,
    notes: "Simple cable insertion if the connector is visible.",
  }));
  steps.push(assemblyStep({
    action: "pair",
    part_ids: ["board"],
    tools: ["Muse app"],
    instruction: "Connect to the machine over SSH and run install.sh with your SDK token, as in the steps above. Pair from the Muse app within 10 minutes of install, or run sudo musegadget pair and add the device again.",
    check: "Muse app shows the gadget as connected.",
    verify: [
      { method: "command", command: "sudo musegadget info", expect: "The pairing state shows it is paired." },
      { method: "muse_app", expect: "The MuseGadget device shows as connected under Settings > Devices." },
    ],
    feasible: false,
    notes: "Pairing requires app access and account confirmation.",
  }));
  const prompt = trySaying[0] ? ` such as "${trySaying[0].replace(/[.?!]+$/, "")}"` : "";
  steps.push(assemblyStep({
    action: "verify",
    part_ids: ["board"],
    tools: ["Muse app"],
    instruction: "Run the final checks.",
    check: "Every check below passes.",
    verify: [
      { method: "command", command: "sudo systemctl status musegadget", expect: "active (running)" },
      { method: "command", command: "sudo musegadget info", expect: "The pairing state shows it is paired." },
      { method: "muse_app", expect: `Ask Muse to check the device health${prompt}. It answers with uptime, memory and disk.` },
    ],
    feasible: false,
    notes: "Requires software verification through Muse.",
  }));
  return renumber(steps);
}

function assemblyStep(input: {
  action: AssemblyStep["action"];
  part_ids: string[];
  tools?: string[];
  instruction: string;
  check: string;
  connector?: string | null;
  pose?: string | null;
  force_note?: string | null;
  verify: AssemblyVerify[];
  feasible: boolean;
  notes: string;
  optional?: boolean;
}): AssemblyStep {
  return {
    id: input.action,
    order: 0,
    action: input.action,
    part_ids: input.part_ids.filter(Boolean),
    tools: input.tools ?? [],
    instruction: input.instruction,
    check: input.check,
    connector: input.connector ?? null,
    pose: input.pose ?? null,
    force_note: input.force_note ?? null,
    verify: input.verify,
    robot: { feasible: input.feasible, notes: input.notes },
    optional: input.optional ?? false,
  };
}

function renumber(steps: AssemblyStep[]): AssemblyStep[] {
  return steps.map((step, index) => ({
    ...step,
    id: `${index + 1}-${step.action}`,
    order: index + 1,
  }));
}

function capitalize(text: string): string {
  return text.length === 0 ? text : `${text[0]?.toUpperCase()}${text.slice(1)}`;
}

function partIdsMatching(parts: BuildPlanPart[], pattern: RegExp): string[] {
  return parts
    .filter((part) => pattern.test(part.name))
    .map((part) => part.id);
}

function buildAgentBrief(args: Omit<BuildPlan, "agent_brief_md"> & {
  device: DeviceEntry;
  platform: Platform | null;
}): string {
  const isEsphome = args.platform?.sdk_path === "esphome";
  const isBleSdk = args.platform?.sdk_path === "beken" || args.platform?.sdk_path === "zephyr";
  const difficulty = difficultyLine(args.difficulty);
  const finalVerify = [...args.assembly].reverse().find((step) => step.action === "verify");
  const lines = [
    isEsphome && args.platform
      ? `# Build: ${args.name} (${args.platform.name})`
      : args.platform ? `# Build: ${args.name} as a Muse gadget` : `# Research: ${args.name}`,
    ...(difficulty ? [difficulty] : []),
    "",
    "## Goal",
    args.summary,
    "",
    ...(args.warnings.length > 0
      ? ["## Warnings (read before flashing)", ...args.warnings.map((warning) => `- ${warning}`), ""]
      : []),
    ...(args.lesson ? [
      "## Optional browser practice",
      "[" + args.lesson.label.en + "](" + args.lesson.page_url + ") · [" + args.lesson.label.ja + "](" + args.lesson.page_url_ja + ")",
      args.lesson.note.en,
      "This simulation does not verify the physical build.",
      ...(args.lesson_evidence ? [
        "External report by " + args.lesson_evidence.source.publisher + " · " + args.lesson_evidence.source.url,
        "Hackshop has not repeated that test. " + args.lesson_evidence.conditions.en,
      ] : []),
      "",
    ] : []),
    "## Hardware",
    ...args.parts.map((part) => `- ${hardwareBriefLine(part)}`),
    "",
    "## Shopping list (ask before buying)",
    ...args.shopping_list.items.map((item) => `- ${shoppingBriefLine(item)}`),
    `- Estimated total: ${args.shopping_list.est_total_usd === null ? "unknown" : formatUsd(args.shopping_list.est_total_usd)} (parts price review ${args.shopping_list.price_checked})`,
    ...args.shopping_list.notes.slice(1).map((note) => `- ${note}`),
    ...(args.comparison_url ? ["- Catalog estimates may cover a different package. [Check the exact variant, parts and dated offers](" + args.comparison_url + ") before quoting a price. An estimate does not confirm stock."] : []),
    `- Purchase policy: ${args.shopping_list.purchase_policy}`,
    "",
    "## Constraints",
    `- Never buy anything without a clear yes to "${PURCHASE_CONFIRM_PHRASE}"`,
    ...(isEsphome
      ? [
        "- Keep Wi-Fi credentials and Home Assistant API keys in local ESPHome secrets; never commit them.",
        "- Find the serial port before flashing; only ask the human if the port check is empty or ambiguous.",
      ]
      : isBleSdk
      ? [
        "- Use `mgst_YOUR_TOKEN` as the placeholder; never commit a real token.",
        "- This board is experimental in the Muse SDK; follow its README exactly and stop if a step differs.",
      ]
      : !args.platform
      ? ["- Hackshop has no Muse install for this device. Match its exact model and read the firmware references before changing anything; destructive steps are for the human."]
      : args.platform.sdk_path === "linux"
      ? [
        "- Keep the token out of commands and chat. Leave the hidden installer prompt to the human.",
        "- Confirm the existing Linux environment and follow the Linux setup steps for this model.",
      ]
      : [
        "- Use `mgst_YOUR_TOKEN` as the placeholder; never commit a real token.",
        "- ESP-IDF v6.0.3 only for ESP32 builds; do not substitute another ESP-IDF version.",
        "- Find the serial port before flashing; only ask the human if the port check is empty or ambiguous.",
      ]),
    args.terms
      ? `- Terms: ${args.terms.summary} (${args.terms.url})`
      : "- No Muse platform terms apply yet; verify upstream firmware licenses before distributing.",
    "",
    "## Steps",
    ...args.steps.flatMap((step, index) => [
      `${index + 1}. ${step.title}`,
      step.why,
      ...briefStepBody(step, args.flash, isEsphome || isBleSdk).map((line) => `   ${line}`),
      ...step.commands.map((command) => `   - \`${command}\``),
      ...step.links.filter((link) => link.label.startsWith("Firmware playbook")).map((link) => `   - ${link.label}: ${link.url}`),
    ]),
    "",
    "## Assemble",
    ...args.assembly.map((step) =>
      step === finalVerify
        ? `${step.order}. Run the checks under Verify. Robot feasible: no (${step.robot.notes})`
        : `${step.order}. ${step.instruction} Check: ${step.check} Verify: ${verifyBriefText(step.verify)}. Robot feasible: ${step.robot.feasible ? "yes" : "no"} (${step.robot.notes})`
    ),
    "",
    "## Verify",
    ...(finalVerify
      ? finalVerify.verify.map((check) => `- ${verifyBriefText([check])}`)
      : ["- Device boots and the selected firmware path has a documented recovery route."]),
    ...(args.try_saying.length > 0
      ? args.try_saying.map((prompt) => `- Try: ${prompt}`)
      : args.platform ? ["- Try the project prompt manually after the basic bring-up works."]
      : ["- If the check was blocked, report what is missing and leave the step incomplete."]),
    "",
    "## References",
    args.platform ? `- SDK repo: ${args.platform.sdk_repo}` : "- SDK repo: n/a",
    args.platform && !isEsphome
      ? `- AGENTS.md (read this first): ${args.platform.sdk_repo}/blob/main/${args.platform.sdk_path}/AGENTS.md`
      : args.platform
        ? `- Firmware repo: ${args.platform.sdk_repo}`
        : "- AGENTS.md path: n/a",
    args.platform ? `- Platform docs: ${args.platform.docs_url}` : "- Platform docs: n/a",
    ...(args.flash ? [`- Board flashing notes: ${args.flash.source}`] : []),
    ...args.device.firmware_links
      .filter((url) => !args.platform || url !== args.platform.docs_url)
      .map((url) => `- ${referenceTitle(url, "en") ?? "Board docs or firmware"}: ${url}`),
    `- Build page: ${args.urls.build_page}`,
    "- To save a checklist, direct the human to “Start this build” on the build page or “製作記録を作成する” in Japanese.",
  ];

  return lines.join("\n");
}

function verifyBriefText(checks: AssemblyVerify[]): string {
  return checks
    .map((check) => check.command
      ? `run \`${check.command}\`, expect "${check.expect}"`
      : `${check.method.replace("_", " ")}: ${check.expect.replace(/\.$/, "")}`)
    .join("; ");
}

// The brief is read by a coding agent, so the human-facing "let your agent do
// it" subsection of the flash step is replaced with the facts the agent needs.
function briefStepBody(step: BuildPlanStep, overlay: FlashOverlay | null, isEsphome = false): string[] {
  if (step.id === "flash" && !isEsphome) {
    const portLine = overlay?.list_ports
      ? `Find the serial port: \`${overlay.list_ports}\`; Windows Device Manager shows the COM port for the ESP-IDF shell.`
      : "Find the serial port: macOS `ls /dev/cu.usbmodem* /dev/cu.usbserial*`; Linux `ls /dev/ttyACM* /dev/ttyUSB*`; Windows Device Manager shows the COM port for the ESP-IDF shell.";
    const lines = overlay ? flashOverlayLines(overlay) : { lead: [], rest: [] };
    const webFlasher = step.links.find((link) => link.label === WEB_FLASHER_LABEL);
    return [
      ...(webFlasher
        ? [`No terminal? After this board's warnings and backup, open ${webFlasher.url} in Chrome or Edge on a computer, pick the board, install and paste the token. It replaces the commands in this step.`]
        : []),
      ...lines.lead,
      ...(overlay ? snippetLines(overlay) : []),
      ...lines.rest,
      `Put the token in \`${ESP32_TOKEN_FILE}\` (directory 0700, file 0600) as one line, \`CONFIG_GADGET_SDK_TOKEN="mgst_YOUR_TOKEN"\`; tools/board.sh and tools/muse/board.sh add it to every build. Never put it in a build directory's sdkconfig, in idf.py menuconfig or in the repository.`,
      portLine,
      recoveryHint(overlay),
    ];
  }
  if (step.id === "parts") return [];
  return step.body_md
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
}

export function formatUsd(value: number): string {
  return `$${Number.isInteger(value) ? String(value) : value.toFixed(2)}`;
}

function hardwareBriefLine(part: BuildPlanPart): string {
  const link = part.buy_url ?? part.search_url;
  const prefix = link ? `[${part.name}](${link})` : part.name;
  const required = part.required ? "required" : "optional";
  return `${prefix} x${part.qty} (${required}, ${part.kind}): ${part.note}`;
}

function shoppingBriefLine(item: ShoppingList["items"][number]): string {
  const required = item.required ? "required" : "optional";
  const price = item.est_price_usd === null ? "price unknown" : `est. ${formatUsd(item.est_price_usd)}`;
  const url = item.url && item.url_kind ? `${item.url_kind}: ${item.url}` : "no URL";
  return `${item.name} x${item.qty} (${required}, ${price}; ${url})`;
}

function buildSummary(
  device: DeviceEntry,
  platform: Platform | null,
  tierLabel: string | null,
): string {
  if (!platform) {
    return `Check the exact model, review the references and try one reversible test with ${device.name}. This research plan assumes no Muse support.`;
  }

  const tier = tierLabel ? ` (${tierLabel})` : "";
  if (platform.sdk_path === "esphome") {
    return `A working ${platform.name}${tier} local-first voice build on ${device.name}, adopted into Home Assistant on your LAN.`;
  }
  return `A working ${platform.name}${tier} build on ${device.name}, paired to your Muse account and ready for first prompts.`;
}

function partMarkdownLine(part: BuildPlanPart): string {
  const required = part.required ? "required" : "optional";
  const link = part.buy_url ?? part.search_url;
  const suffix = link ? ` [link](${link})` : "";
  return `- ${part.name} x${part.qty} (${required}): ${part.note}${suffix}`;
}

function partLinks(parts: BuildPlanPart[]): Array<{ label: string; url: string }> {
  return parts.flatMap((part) => {
    const url = part.buy_url ?? part.search_url;
    return url ? [{ label: part.name, url }] : [];
  });
}

function tierLabelFor(platform: Platform, board: PlatformBoard): string {
  return platform.tiers.find((tier) => tier.id === board.tier)?.label ?? board.tier;
}

function moneyRange(min: number | undefined, max: number | undefined): string | null {
  if (min === undefined && max === undefined) return null;
  if (min !== undefined && max !== undefined && min !== max) return `${formatUsd(min)}-${formatUsd(max).slice(1)}`;
  return `~${formatUsd((min ?? max) as number)}`;
}

function hoursRange(min: number | undefined, max: number | undefined): string | null {
  if (min === undefined && max === undefined) return null;
  if (min !== undefined && max !== undefined && min !== max) {
    return `${formatNumber(min)}-${formatNumber(max)} hr setup`;
  }
  return `~${formatNumber(min ?? max ?? 0)} hr setup`;
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(value);
}

function ebaySearchUrl(query: string): string {
  return `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(query)}`;
}

function normalizeSiteUrl(siteUrl: string): string {
  return siteUrl.replace(/\/+$/, "");
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "item";
}
