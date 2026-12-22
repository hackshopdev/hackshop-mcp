import { compatibility as japaneseCompatibility } from "../app/ja/firmware/ContentFirmware";
import type { FirmwareCompatibility, FirmwarePlaybook } from "./core/firmware";
import { allFirmwarePlaybooks, compatibilityLabels } from "./firmware-pages";
import { SITE_NAME_SUFFIX, SITE_URL, type SeoFaqItem } from "./reverse-engineering-pages";

/**
 * "Which Amazon Echo models can run custom firmware?" hub at /firmware/amazon-echo.
 *
 * Rows for models Hackshop has a playbook for come from firmware-playbooks.json,
 * so the hub cannot claim more than a playbook does. Everything about the
 * upstream project (TECHO5) below was read from its own documents on
 * ECHO_HUB_CHECKED. When upstream changes, re-read the sources, then update the
 * facts and the date together.
 */

export type EchoHubLocale = "en" | "ja";
type Localized = Record<EchoHubLocale, string>;

export const ECHO_HUB_FAMILY = "amazon-echo";
export const ECHO_HUB_SLUG = "amazon-echo";
export const ECHO_HUB_PATHS: Record<EchoHubLocale, string> = {
  en: `/firmware/${ECHO_HUB_SLUG}`,
  ja: `/ja/firmware/${ECHO_HUB_SLUG}`,
};
/** The day every source in ECHO_HUB_SOURCES was loaded and read. */
export const ECHO_HUB_CHECKED = "2026-12-22";

export interface EchoHubSourceRef {
  url: string;
  checked: string;
  label?: Localized;
}

function source(url: string, en: string, ja: string): Required<EchoHubSourceRef> {
  return { url, checked: ECHO_HUB_CHECKED, label: { en, ja } };
}

export const ECHO_HUB_SOURCES = {
  readme: source(
    "https://github.com/HuskerMinion/techo5",
    "TECHO5 README: device table, status and install notes",
    "TECHO5 の README（対応機種の表、状況、導入時の注意）",
  ),
  gettingStarted: source(
    "https://github.com/HuskerMinion/techo5/blob/main/docs/getting-started.md",
    "TECHO5 getting started guide: model numbers, warnings and the way back",
    "TECHO5 の導入ガイド（型番、注意事項、元に戻す方法）",
  ),
  install: source(
    "https://github.com/HuskerMinion/techo5/blob/main/docs/install.md",
    "TECHO5 install guide for the Echo Show 5 and the Echo Show 8 1st gen",
    "TECHO5 のインストール手順書（Echo Show 5 と初代 Echo Show 8）",
  ),
  installAthena: source(
    "https://github.com/HuskerMinion/techo5/blob/main/docs/install-athena.md",
    "TECHO5 install guide for the Echo Show 8 2nd gen",
    "TECHO5 のインストール手順書（第2世代 Echo Show 8）",
  ),
  dot: source(
    "https://github.com/HuskerMinion/techo5-dot",
    "TECHO5 Dot README: Echo Dot, Echo 2nd gen and Echo Input",
    "TECHO5 Dot の README（Echo Dot、第2世代 Echo、Echo Input）",
  ),
  spot: source(
    "https://github.com/HuskerMinion/techo5-spot",
    "TECHO5 Spot README: Echo Spot 1st gen",
    "TECHO5 Spot の README（初代 Echo Spot）",
  ),
  amazonShow5: source(
    "https://digprjsurvey.amazon.com/csad/help/node/GLGF4Y4CJ8WLURVF",
    "Amazon: safety and compliance information for Echo Show 5 (2nd Gen)",
    "Amazon の資料（Echo Show 5 第2世代の安全・適合情報）",
  ),
  amazonLineup: source(
    "https://digprjsurvey.amazon.com/csad/help/node/GHRYQ6GHE4A5TUD2",
    "Amazon: Which Echo Device Do I Have?",
    "Amazon の資料（Echo の機種の見分け方）",
  ),
} satisfies Record<string, Required<EchoHubSourceRef>>;

const S = ECHO_HUB_SOURCES;

export interface UpstreamEchoModel {
  name: Localized;
  year: number;
  modelNumber: string;
  codename: string;
  /** The Status cell of the TECHO5 README device table, verbatim. */
  status: string;
  statusJa: string;
  /** What upstream says differs for this model. Reported, not checked by Hackshop. */
  note?: Localized;
  sources: EchoHubSourceRef[];
}

/** The Echo rows of the TECHO5 README device table, in its order. */
export const UPSTREAM_ECHO_MODELS: UpstreamEchoModel[] = [
  {
    name: { en: "Echo Show 5 (2nd gen)", ja: "Echo Show 5（第2世代）" },
    year: 2021, modelNumber: "C76N8S", codename: "cronos",
    status: "In daily use", statusJa: "日常的に使用中",
    sources: [S.readme],
  },
  {
    name: { en: "Echo Show 5 (1st gen)", ja: "Echo Show 5（第1世代）" },
    year: 2019, modelNumber: "H23K37", codename: "checkers",
    status: "In daily use", statusJa: "日常的に使用中",
    sources: [S.readme],
  },
  {
    name: { en: "Echo Show 8 (1st gen)", ja: "Echo Show 8（第1世代）" },
    year: 2019, modelNumber: "C7H6N3", codename: "crown",
    status: "In daily use", statusJa: "日常的に使用中",
    sources: [S.readme],
  },
  {
    name: { en: "Echo Show 8 (2nd gen)", ja: "Echo Show 8（第2世代）" },
    year: 2021, modelNumber: "A8H3N2", codename: "athena",
    status: "In daily use on two units", statusJa: "2台で日常的に使用中",
    note: {
      en: "Installs differently from the other Shows: there is no LineageOS for it, and upstream uses a separate unlock and installer with its own guide.",
      ja: "ほかの Echo Show とは導入方法が異なります。LineageOS はなく、専用のアンロックとインストーラーを使う別の手順書があります。",
    },
    sources: [S.readme, S.installAthena],
  },
  {
    name: { en: "Echo Spot (1st gen)", ja: "Echo Spot（第1世代）" },
    year: 2017, modelNumber: "VN94DQ", codename: "rook",
    status: "In daily use", statusJa: "日常的に使用中",
    sources: [S.readme, S.spot],
  },
  {
    name: { en: "Echo Dot (2nd gen)", ja: "Echo Dot（第2世代）" },
    year: 2016, modelNumber: "RS03QR", codename: "biscuit",
    status: "In daily use", statusJa: "日常的に使用中",
    sources: [S.readme, S.dot],
  },
  {
    name: { en: "Echo (2nd gen)", ja: "Echo（第2世代）" },
    year: 2017, modelNumber: "XC56PY", codename: "radar",
    status: "Working on one unit", statusJa: "1台で動作",
    note: {
      en: "USB is only on pads inside the case, so upstream's install starts with opening the device and soldering wires.",
      ja: "USB は筐体内部のパッドにしかないため、上流の手順は分解とはんだ付けから始まります。",
    },
    sources: [S.readme, S.dot],
  },
  {
    name: { en: "Echo Dot (3rd gen)", ja: "Echo Dot（第3世代）" },
    year: 2018, modelNumber: "D9N29T", codename: "donut",
    status: "Working on two units", statusJa: "2台で動作",
    note: {
      en: "The 2018 model only. Upstream unlocks it over wires soldered to test pads under the base, and says the 2019 refresh and the Dot with a clock are not supported.",
      ja: "2018年モデルのみです。上流の手順では底面のテストパッドに配線をはんだ付けしてアンロックします。2019年の改良版と時計付きモデルは対応外とされています。",
    },
    sources: [S.readme, S.dot],
  },
  {
    name: { en: "Echo Input", ja: "Echo Input" },
    year: 2018, modelNumber: "C1125P", codename: "cupcake",
    status: "Working on one unit", statusJa: "1台で動作",
    note: {
      en: "Upstream says to update Fire OS to 6.5.7.5 before installing, because the Wi-Fi firmware crashes on 6.5.3.",
      ja: "上流の資料は、導入前に Fire OS を 6.5.7.5 へ更新するよう求めています。6.5.3 では Wi-Fi が停止するためです。",
    },
    sources: [S.readme, S.dot],
  },
  {
    name: { en: "Echo Dot (4th gen)", ja: "Echo Dot（第4世代）" },
    year: 2020, modelNumber: "B7W64E", codename: "brownie",
    status: "Working on one unit", statusJa: "1台で動作",
    note: {
      en: "Upstream lists Bluetooth and the 3.5 mm output as not working yet, and warns that a 12 V pad next to the USB pads destroyed its first board.",
      ja: "上流の資料では Bluetooth と 3.5 mm 出力が未対応とされています。USB パッドの隣にある 12 V パッドで最初の基板が壊れたという警告もあります。",
    },
    sources: [S.readme, S.dot],
  },
  {
    name: { en: "Echo Dot (4th gen) with clock", ja: "時計付き Echo Dot（第4世代）" },
    year: 2020, modelNumber: "B7W644", codename: "ganache",
    status: "Working on three units", statusJa: "3台で動作",
    note: {
      en: "Installs like the Echo Dot 4th gen, over wires on pads inside, with its own installer. Upstream lists Bluetooth and the 3.5 mm output as not working yet, and warns about the same 12 V pad.",
      ja: "Echo Dot（第4世代）と同様に内部のパッドへ配線し、専用のインストーラーを使います。上流の資料では Bluetooth と 3.5 mm 出力が未対応です。同じ 12 V パッドへの注意も書かれています。",
    },
    sources: [S.readme, S.dot],
  },
  {
    name: { en: "Echo (4th gen)", ja: "Echo（第4世代）" },
    year: 2020, modelNumber: "L4S3RE", codename: "laser",
    status: "Working on one unit", statusJa: "1台で動作",
    note: {
      en: "Needs wires on the board's USB pads. Upstream lists Bluetooth and the 3.5 mm output as not working yet.",
      ja: "基板の USB パッドへの配線が必要です。上流の資料では Bluetooth と 3.5 mm 出力が未対応です。",
    },
    sources: [S.readme, S.dot],
  },
  {
    name: { en: "Echo Dot (5th gen)", ja: "Echo Dot（第5世代）" },
    year: 2022, modelNumber: "C2N6L4", codename: "cannoli",
    status: "In daily use on several units", statusJa: "複数台で日常的に使用中",
    note: {
      en: "Unlocked with a different tool (firebreak), and Fire OS stays in one boot slot. Upstream pins the Fire OS build it supports and reports a known problem with updates as of December 2026.",
      ja: "別のツール（firebreak）でアンロックし、Fire OS は片方の起動スロットに残ります。対応する Fire OS のビルドが指定されており、2026年12月時点で更新に既知の不具合があると記載されています。",
    },
    sources: [S.readme, S.dot],
  },
  {
    name: { en: "Echo Pop (1st gen)", ja: "Echo Pop（第1世代）" },
    year: 2023, modelNumber: "C2H4R9", codename: "churro",
    status: "Working on one unit", statusJa: "1台で動作",
    note: {
      en: "Upstream's installer works only on units still on their 2023 factory software. It says units that Fire OS has updated (6562 through 8888) aren't supported yet.",
      ja: "上流のインストーラーが対応するのは、2023年の出荷時ソフトウェアのままの個体だけです。Fire OS が更新された個体（6562〜8888）は未対応とされています。",
    },
    sources: [S.readme, S.dot],
  },
];

export interface EchoPlaybookRow {
  kind: "playbook";
  slug: string;
  href: Record<EchoHubLocale, string>;
  name: string;
  modelNumbers: string[];
  codenames: string[];
  compatibility: FirmwareCompatibility;
  lastVerified: string;
  playbook: FirmwarePlaybook;
  /** The matching README row, when the model numbers agree. */
  upstream?: UpstreamEchoModel;
  sources: EchoHubSourceRef[];
}

export interface EchoUpstreamOnlyRow {
  kind: "upstream_only";
  href: null;
  name: Localized;
  year: number;
  modelNumber: string;
  codename: string;
  status: string;
  statusJa: string;
  note?: Localized;
  sources: EchoHubSourceRef[];
}

export type EchoHubRow = EchoPlaybookRow | EchoUpstreamOnlyRow;
export interface EchoHubRows {
  supported: EchoPlaybookRow[];
  upstreamOnly: EchoUpstreamOnlyRow[];
}

/**
 * Supported rows are the amazon-echo playbooks and always link to them.
 * Upstream-only rows are the README models no playbook covers; they never link.
 * A model moves from the second group to the first as soon as a playbook names
 * its model number.
 */
export function buildEchoHubRows(
  playbooks: FirmwarePlaybook[] = allFirmwarePlaybooks(),
  upstream: UpstreamEchoModel[] = UPSTREAM_ECHO_MODELS,
): EchoHubRows {
  const order = (row: EchoPlaybookRow) => {
    const index = row.upstream ? upstream.indexOf(row.upstream) : -1;
    return index === -1 ? upstream.length : index;
  };
  const supported = playbooks
    .filter((playbook) => playbook.family === ECHO_HUB_FAMILY)
    .map((playbook): EchoPlaybookRow => {
      const modelNumbers = playbook.targets.flatMap((target) => target.model_numbers);
      return {
        kind: "playbook",
        slug: playbook.id,
        href: { en: `/firmware/${playbook.id}`, ja: `/ja/firmware/${playbook.id}` },
        name: playbook.targets[0]?.marketing_name ?? playbook.title,
        modelNumbers,
        codenames: playbook.targets.flatMap((target) => target.codenames),
        compatibility: playbook.compatibility,
        lastVerified: playbook.last_verified,
        playbook,
        upstream: upstream.find((model) => modelNumbers.includes(model.modelNumber)),
        sources: playbook.sources.map((entry) => ({ url: entry.url, checked: entry.checked_at })),
      };
    })
    .sort((left, right) => order(left) - order(right) || left.name.localeCompare(right.name));

  const covered = new Set(supported.flatMap((row) => row.modelNumbers));
  const upstreamOnly = upstream
    .filter((model) => !covered.has(model.modelNumber))
    .map((model): EchoUpstreamOnlyRow => ({
      kind: "upstream_only",
      href: null,
      name: model.name,
      year: model.year,
      modelNumber: model.modelNumber,
      codename: model.codename,
      status: model.status,
      statusJa: model.statusJa,
      note: model.note,
      sources: model.sources,
    }));

  return { supported, upstreamOnly };
}

export interface EchoNotSupportedEntry {
  name: Localized;
  /** not_listed: absent from the TECHO5 device table. stated: upstream says so in words. */
  basis: "not_listed" | "stated";
  reason: Localized;
  sources: EchoHubSourceRef[];
}

const NOT_LISTED: Localized = {
  en: "Not in TECHO5's device list.",
  ja: "TECHO5 の対応機種一覧に掲載がありません。",
};

/** Product names follow Amazon's own list. None of these has a Hackshop playbook. */
export const ECHO_NOT_SUPPORTED: EchoNotSupportedEntry[] = [
  {
    name: { en: "Echo Show 5 (3rd Generation), including the Kids edition", ja: "Echo Show 5（第3世代）とそのキッズモデル" },
    basis: "not_listed", reason: NOT_LISTED, sources: [S.readme, S.amazonLineup],
  },
  {
    name: { en: "Echo Show 8 (3rd Generation) and Echo Show 8 (2025 release)", ja: "Echo Show 8（第3世代）と Echo Show 8（2025年発売）" },
    basis: "not_listed", reason: NOT_LISTED, sources: [S.readme, S.amazonLineup],
  },
  {
    name: { en: "Echo Show 15 (1st and 2nd Generation)", ja: "Echo Show 15（第1世代・第2世代）" },
    basis: "not_listed", reason: NOT_LISTED, sources: [S.readme, S.amazonLineup],
  },
  {
    name: { en: "Echo Show 10, Echo Show 11, Echo Show 16 and Echo Show 21", ja: "Echo Show 10、Echo Show 11、Echo Show 16、Echo Show 21" },
    basis: "not_listed", reason: NOT_LISTED, sources: [S.readme, S.amazonLineup],
  },
  {
    name: { en: "The original Echo Show (1st and 2nd Generation)", ja: "初期の Echo Show（第1世代・第2世代）" },
    basis: "not_listed", reason: NOT_LISTED, sources: [S.readme, S.amazonLineup],
  },
  {
    name: { en: "Echo Spot (2024 Release)", ja: "Echo Spot（2024年発売）" },
    basis: "not_listed",
    reason: {
      en: "Not in TECHO5's device list. Only the 2017 Echo Spot is.",
      ja: "TECHO5 の対応機種一覧に掲載がありません。掲載されているのは2017年発売の初代 Echo Spot だけです。",
    },
    sources: [S.readme, S.amazonLineup],
  },
  {
    name: { en: "Echo Hub", ja: "Echo Hub" },
    basis: "not_listed", reason: NOT_LISTED, sources: [S.readme, S.amazonLineup],
  },
  {
    name: { en: "Echo Dot with clock (3rd and 5th gen), and the 2019 refresh of the Echo Dot 3rd gen", ja: "時計付き Echo Dot（第3・第5世代）と、Echo Dot 第3世代の2019年改良版" },
    basis: "stated",
    reason: {
      en: "Upstream says the 2019 refresh and the 3rd gen Dot with a clock are different boards with no known unlock. It does not list the 5th gen Dot with clock either.",
      ja: "上流の資料は、2019年の改良版と第3世代の時計付きモデルを別の基板として扱い、アンロック方法が知られていないとしています。第5世代の時計付きモデルも一覧にありません。",
    },
    sources: [S.gettingStarted, S.dot],
  },
  {
    name: { en: "Echo Dot (1st Generation), Echo Dot (6th Gen) and Echo Dot Max", ja: "Echo Dot（第1世代）、Echo Dot（第6世代）、Echo Dot Max" },
    basis: "not_listed", reason: NOT_LISTED, sources: [S.readme, S.amazonLineup],
  },
  {
    name: { en: "Echo (1st and 3rd Generation), Echo Plus, Echo Studio and Echo Flex", ja: "Echo（第1世代・第3世代）、Echo Plus、Echo Studio、Echo Flex" },
    basis: "not_listed", reason: NOT_LISTED, sources: [S.readme, S.amazonLineup],
  },
];

/** LineageOS builds the upstream installer accepts for the three LineageOS-based Shows. */
export const ECHO_SHOW_BASE_BUILDS = {
  buildDate: "2026-09-04",
  unsupportedDate: "2026-10-14",
  kernel: "4.9.337-g8d928c5176cc",
  boards: [
    { modelNumber: "C76N8S", codename: "cronos", supported: "v0.4", unsupported: "v0.5" },
    { modelNumber: "H23K37", codename: "checkers", supported: "v0.7", unsupported: "v0.8" },
    { modelNumber: "C7H6N3", codename: "crown", supported: "v0.5", unsupported: "v0.6" },
  ],
  sources: [S.install, S.gettingStarted],
};

/** What the upstream documents say about getting back, by model. Not tested by Hackshop. */
export const ECHO_RECOVERY_NOTES: Array<{ modelNumbers: string[]; text: Localized; sources: EchoHubSourceRef[] }> = [
  {
    modelNumbers: ["C76N8S", "H23K37", "C7H6N3"],
    text: {
      en: "Echo Show 5 (both generations) and Echo Show 8 1st gen: the install erases the LineageOS system that was installed after the unlock. TWRP is kept, and the documented way back is to LineageOS, by flashing its zip and boot image from TWRP. The TECHO5 documents read for this page describe no route back to Fire OS and Alexa for these three models.",
      ja: "Echo Show 5（第1・第2世代）と初代 Echo Show 8：インストールすると、アンロック後に入れた LineageOS のシステム領域が消去されます。TWRP は残り、資料に書かれている戻り先は LineageOS です（TWRP から LineageOS の zip と boot イメージを書き込みます）。このページのために確認した TECHO5 の資料には、この3機種を Fire OS と Alexa に戻す手順は書かれていません。",
    },
    sources: [S.install],
  },
  {
    modelNumbers: ["RS03QR"],
    text: {
      en: "Echo Dot 2nd gen: TECHO5 Dot is written to the recovery partition where TWRP was, so TWRP is not left in place. Upstream documents putting the saved recovery and boot-setting backups back, after which it says a normal power-on starts Fire OS. The installer's backup folder is that way back, so losing it removes the documented route.",
      ja: "Echo Dot（第2世代）：TECHO5 Dot は TWRP が入っていたリカバリー領域に書き込まれるため、TWRP はそのままでは残りません。上流の資料には、保存しておいたリカバリー領域と起動設定のバックアップを書き戻す手順があり、その後は通常の起動で Fire OS が立ち上がるとされています。戻る手段はインストーラーが作るバックアップフォルダーなので、これを失うと資料にある手順は使えません。",
    },
    sources: [S.gettingStarted, S.dot],
  },
  {
    modelNumbers: ["VN94DQ"],
    text: {
      en: "Echo Spot 1st gen: upstream keeps TWRP and calls the folder made by its backup tool the way back to LineageOS and Fire OS. The documents read for this page give no step-by-step restore to Fire OS for the Spot.",
      ja: "Echo Spot（第1世代）：TWRP は残ります。上流の資料は、バックアップ用ツールが作るフォルダーを「LineageOS と Fire OS に戻る手段」と説明しています。ただし、このページのために確認した資料には、Echo Spot を Fire OS に戻す具体的な手順は書かれていません。",
    },
    sources: [S.gettingStarted, S.spot],
  },
];

export const ECHO_HUB_COPY: Record<EchoHubLocale, { title: string; h1: string; description: string }> = {
  en: {
    title: `Amazon Echo Custom Firmware: Supported Models${SITE_NAME_SUFFIX}`,
    h1: "Which Amazon Echo models can run custom firmware?",
    description:
      "Echo Show 5, Show 8, Spot and Dot models that TECHO5 Linux lists, matched by model number (C76N8S, H23K37, C7H6N3). Unsupported Echos and the brick risk.",
  },
  ja: {
    title: "Amazon Echo の改造・カスタムファームウェア対応機種一覧",
    h1: "Amazon Echo の改造・カスタムファームウェア対応機種一覧",
    description:
      "Echo Show 5・Show 8・Spot・Dot のうち、TECHO5（Linux）の対応機種を型番で確認できます。第3世代の Echo Show 5 と Echo Show 15 は対応機種に含まれていません。文鎮化のリスクと、元に戻せる範囲も整理しています。",
  },
};

function findRow(rows: EchoHubRows, modelNumber: string): EchoHubRow | undefined {
  return (
    rows.supported.find((row) => row.modelNumbers.includes(modelNumber)) ??
    rows.upstreamOnly.find((row) => row.modelNumber === modelNumber)
  );
}

function shortName(row: EchoHubRow, locale: EchoHubLocale): string {
  if (row.kind === "upstream_only") return row.name[locale];
  return row.upstream?.name[locale] ?? row.name;
}

/** One sentence fragment per model that says exactly what the data holds for it. */
function describeModel(rows: EchoHubRows, modelNumber: string, locale: EchoHubLocale): string {
  const row = findRow(rows, modelNumber);
  if (!row) {
    return locale === "ja"
      ? `型番 ${modelNumber} は、Hackshop の記録にも上流の対応一覧にも見当たりません`
      : `model ${modelNumber} is in neither Hackshop's playbooks nor the upstream device list`;
  }
  const name = shortName(row, locale);
  if (row.kind === "playbook") {
    if (locale === "ja") {
      const upstream = row.upstream ? `（上流の TECHO5 の記載は「${row.upstream.statusJa}」）` : "";
      return `${name}（${modelNumber}）には Hackshop の記録があり、区分は「${japaneseCompatibility[row.compatibility]}」です${upstream}`;
    }
    const upstream = row.upstream ? `; upstream TECHO5 lists it as "${row.upstream.status}"` : "";
    return `the ${name} (${modelNumber}) has a Hackshop playbook rated "${compatibilityLabels[row.compatibility]}"${upstream}`;
  }
  const checked = row.sources[0]?.checked ?? ECHO_HUB_CHECKED;
  return locale === "ja"
    ? `${name}（${modelNumber}）は上流プロジェクト（TECHO5）の対応一覧に「${row.statusJa}」として掲載されています（${checked} 確認）。Hackshop には記録がなく、内容を確認していません`
    : `the ${name} (${modelNumber}) is listed by the upstream project as "${row.status}" (checked ${checked}); Hackshop has no playbook and has not checked it`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function brickRating(rows: EchoHubRows, locale: EchoHubLocale): string {
  const total = rows.supported.length;
  const high = rows.supported.filter((row) => row.playbook.risks.brick === "high").length;
  if (locale === "ja") {
    if (total === 0) return "Hackshop には Echo の記録がありません。";
    return high === total
      ? "Hackshop は、Echo のすべての記録で文鎮化（起動不能）のリスクを「高」としています。"
      : `Hackshop は、Echo の記録 ${total} 件のうち ${high} 件で文鎮化（起動不能）のリスクを「高」としています。`;
  }
  if (total === 0) return "Hackshop has no Echo playbook.";
  return high === total
    ? "Hackshop rates brick risk high on every Echo playbook."
    : `Hackshop rates brick risk high on ${high} of its ${total} Echo playbooks.`;
}

/** FAQ answers are assembled from the rows, so a rating or a playbook change shows up here too. */
export function buildEchoHubFaqs(rows: EchoHubRows, locale: EchoHubLocale): SeoFaqItem[] {
  const d = (modelNumber: string) => describeModel(rows, modelNumber, locale);
  const builds = ECHO_SHOW_BASE_BUILDS;

  if (locale === "ja") {
    return [
      {
        q: "Echo Show 5 は改造（カスタムファームウェアの導入）ができますか？",
        a: `世代によって異なります。${d("H23K37")}。${d("C76N8S")}。第3世代の Echo Show 5 は TECHO5 の対応機種一覧に掲載がなく、Hackshop では非対応として扱います。まず本体底面のラベルで型番を確認してください。`,
      },
      {
        q: "型番 C76N8S はどの Echo Show ですか？",
        a: "Amazon の適合情報では、C76N8S は Echo Show 5（第2世代）の型番です。TECHO5 はこの基板を cronos と呼んでいます。Amazon は Echo Show 5（第2世代）キッズモデルにも同じ型番を記載していますが、TECHO5 の資料にキッズモデルの記述はなく、Hackshop でも確認していないため、対応は不明です。",
      },
      {
        q: "Echo Show 5 の改造では TWRP を使いますか？",
        a: "はい。上流の手順では amonet でアンロックすると TWRP が起動し、TECHO5 を入れた後も TWRP は残るので、LineageOS に戻せるとされています。Hackshop の記録の中で例外は Echo Dot（第2世代）です。TECHO5 Dot は TWRP があったリカバリー領域に書き込まれ、インストーラーが TWRP のバックアップを保存します。",
      },
      {
        q: "Echo Show 8 で改造できるのはどの世代ですか？",
        a: `${d("C7H6N3")}。${d("A8H3N2")}。第3世代と2025年発売の Echo Show 8 は一覧に掲載がありません。第1世代と第2世代は外観がよく似ているため、出品情報や箱ではなく本体ラベルの型番で見分けてください。`,
      },
      {
        q: "Echo Dot（第5世代）にカスタムファームウェアを入れられますか？",
        a: `${d("C2N6L4")}。${d("B7W64E")}。${d("D9N29T")}。${d("RS03QR")}。`,
      },
      {
        q: "初代 Echo Spot は改造できますか？",
        a: `${d("VN94DQ")}。2024年発売の Echo Spot は TECHO5 の対応機種一覧に掲載がなく、Hackshop では非対応として扱います。`,
      },
      {
        q: "Echo Show 15 や第3世代の Echo Show 5 は対応していますか？",
        a: `いいえ。どちらも TECHO5 の対応機種一覧に掲載がなく（${ECHO_HUB_CHECKED} 確認）、Hackshop にも記録がありません。Echo Show 10、第3世代と2025年発売の Echo Show 8、2024年発売の Echo Spot、Echo Hub も同じです。本体の型番がこのページの表にない場合は、非対応と考えてください。`,
      },
      {
        q: "改造した後、Alexa（Fire OS）に戻せますか？",
        a: "機種によって異なり、資料が Alexa の使える状態までを扱っていない機種もあります。Echo Show 5（第1・第2世代）と初代 Echo Show 8 について、上流の手順書に書かれている戻り先は LineageOS だけです。Echo Dot（第2世代）では、保存しておいたバックアップを書き戻す手順があり、その後は Fire OS が起動するとされています。初代 Echo Spot では、バックアップ用のフォルダーが LineageOS と Fire OS に戻る手段だと説明されていますが、確認した資料に具体的な手順はありません。いずれの手順も Hackshop では実機で確認していません。戻した後に Alexa が通常どおり使えるかどうかも、資料には書かれていません。検証済みのバックアップがない限り、元に戻せない変更だと考えてください。",
      },
      {
        q: "改造で Echo が文鎮化することはありますか？",
        a: `あります。${brickRating(rows, "ja")}上流の導入ガイド自体も、アンロックにはブートローダーの脆弱性を使うこと、機器が起動しなくなるおそれがあること、残っている保証が無効になること、データが消去されることを警告しています。書き込みの前に、記録にあるバックアップを取り、別のコンピューターで読めることを確かめてください。`,
      },
      {
        q: "Echo Show の改造に使う LineageOS は最新版でよいですか？",
        a: `いいえ。上流の手順書は、LineageOS 18.1 の ${builds.buildDate} のビルド（${builds.boards.map((board) => `${board.codename} は ${board.supported}`).join("、")}）を指定しています。上流の導入ガイドには、${builds.unsupportedDate} のビルド（${builds.boards.map((board) => `${board.codename} ${board.unsupported}`).join("、")}）はカーネルが新しく、まだ対応していないと書かれています。`,
      },
      {
        q: "Hackshop や AI エージェントが書き込みを代行してくれますか？",
        a: "いいえ。機器の内容を書き換える作業は、必ず持ち主本人が行います。Hackshop と MCP ツールが行うのは、型番などの照合と確認項目の整理までです。Hackshop がファームウェアのファイルを配布することもありません。",
      },
    ];
  }

  return [
    {
      q: "Can I install custom firmware on an Echo Show 5?",
      a: `It depends on the generation. ${capitalize(d("H23K37"))}. ${capitalize(d("C76N8S"))}. The Echo Show 5 (3rd Generation) is not in TECHO5's device list, so treat it as unsupported. Check the model number on the bottom of the device before anything else.`,
    },
    {
      q: "What is Echo Show model C76N8S?",
      a: "C76N8S is the model number Amazon's compliance page gives for the Echo Show 5 (2nd Gen). TECHO5 calls that board cronos. Amazon lists the same number for the Echo Show 5 (2nd Gen) Kids; TECHO5's documents do not mention the Kids edition and Hackshop has not checked it, so its support is unknown.",
    },
    {
      q: "Does the Echo Show 5 jailbreak use TWRP?",
      a: "Yes. The upstream guide unlocks the Show 5 with amonet, which leaves it booting into TWRP, and the install guide says TWRP is kept after TECHO5 is installed so that LineageOS can be put back. The Echo Dot 2nd gen is the exception among Hackshop's playbooks: TECHO5 Dot is written to the recovery partition where TWRP was, and the installer saves a backup copy instead.",
    },
    {
      q: "Which Echo Show 8 can run custom firmware?",
      a: `${capitalize(d("C7H6N3"))}. ${capitalize(d("A8H3N2"))}. The Echo Show 8 (3rd Generation) and the 2025 release are not in the list. The 1st and 2nd gen look almost the same, so go by the model number on the label, not a seller's listing or the box.`,
    },
    {
      q: "Can the Echo Dot 5th gen run custom firmware?",
      a: `${capitalize(d("C2N6L4"))}. ${capitalize(d("B7W64E"))}. ${capitalize(d("D9N29T"))}. ${capitalize(d("RS03QR"))}.`,
    },
    {
      q: "Can the original Echo Spot be jailbroken?",
      a: `${capitalize(d("VN94DQ"))}. The Echo Spot (2024 Release) is not in TECHO5's device list, so treat it as unsupported.`,
    },
    {
      q: "Is the Echo Show 15, the Echo Show 10 or the Echo Show 5 3rd gen supported?",
      a: `No. None of them is in TECHO5's device list (checked ${ECHO_HUB_CHECKED}), and Hackshop has no playbook for them. The same goes for the Echo Show 8 3rd gen and 2025 release, the 2024 Echo Spot and the Echo Hub. If the model number on your device is not in the tables on this page, treat it as unsupported.`,
    },
    {
      q: "Can I go back to Alexa after installing TECHO5?",
      a: "It depends on the model, and for some models the documents stop short of Alexa. For the Echo Show 5 (both generations) and the Echo Show 8 1st gen, the upstream install guide documents going back to LineageOS only. For the Echo Dot 2nd gen, upstream documents restoring saved backups, after which it says the Dot starts Fire OS. For the Echo Spot 1st gen, upstream calls its backup folder the way back to LineageOS and Fire OS, but the documents read for this page give no step-by-step restore. Hackshop has not tested any of these routes, and none of the documents says whether Alexa works normally afterwards. Treat the install as one-way unless you hold verified backups.",
    },
    {
      q: "Can custom firmware brick my Echo?",
      a: `Yes. ${brickRating(rows, "en")} The upstream getting started guide itself warns that the unlock uses bootloader exploits, can brick the device, voids whatever warranty is left and wipes its data. Make the backups the playbook lists and read them back on a second machine before any write.`,
    },
    {
      q: "Which LineageOS build does the Echo Show custom firmware need?",
      a: `Not the newest one. The upstream install guide asks for the LineageOS 18.1 builds of ${builds.buildDate} (${builds.boards.map((board) => `${board.codename} ${board.supported}`).join(", ")}). The upstream getting started guide names the ${builds.unsupportedDate} builds (${builds.boards.map((board) => `${board.codename} ${board.unsupported}`).join(", ")}) and says they have a newer kernel and are not supported yet.`,
    },
    {
      q: "Will Hackshop or an AI agent flash my Echo for me?",
      a: "No. Destructive steps in Hackshop firmware playbooks are human-run only. Hackshop and its MCP tools match identifiers and prepare a checklist; you run the upstream steps yourself. Hackshop does not host or redistribute firmware files.",
    },
  ];
}

/** Every internal link the hub page renders, for the given language. */
/** The /uses project the hub's "Make this" block links to (old-echo-muse-speaker). */
export const ECHO_HUB_PROJECT_PATHS: Record<EchoHubLocale, string> = {
  en: "/uses/old-echo-muse-speaker",
  ja: "/ja/uses/old-echo-muse-speaker",
};

export function echoHubInternalLinks(rows: EchoHubRows, locale: EchoHubLocale): string[] {
  const playbookLinks = rows.supported.map((row) => row.href[locale]);
  const project = ECHO_HUB_PROJECT_PATHS[locale];
  return locale === "ja" ? ["/ja/firmware", project, ...playbookLinks] : ["/", "/firmware", project, ...playbookLinks];
}

/** CollectionPage + ItemList of the playbooks + FAQPage + BreadcrumbList. No ratings, no HowTo. */
export function buildEchoHubJsonLd(rows: EchoHubRows, faqs: SeoFaqItem[], locale: EchoHubLocale) {
  const copy = ECHO_HUB_COPY[locale];
  const canonical = `${SITE_URL}${ECHO_HUB_PATHS[locale]}`;
  const home = locale === "ja" ? `${SITE_URL}/ja` : SITE_URL;
  const firmware = `${home === SITE_URL ? SITE_URL : home}/firmware`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${canonical}#collection`,
        url: canonical,
        name: copy.title,
        description: copy.description,
        inLanguage: locale,
        isPartOf: { "@id": `${SITE_URL}/#site` },
        mainEntity: { "@id": `${canonical}#items` },
      },
      {
        "@type": "ItemList",
        "@id": `${canonical}#items`,
        name: locale === "ja" ? "Hackshop に記録がある Amazon Echo の機種" : "Amazon Echo models with a Hackshop firmware playbook",
        numberOfItems: rows.supported.length,
        itemListElement: rows.supported.map((row, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: locale === "ja" ? (row.upstream?.name.ja ?? row.name) : row.name,
          url: `${SITE_URL}${row.href[locale]}`,
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Hackshop", item: home },
          {
            "@type": "ListItem",
            position: 2,
            name: locale === "ja" ? "ファームウェアとローカル制御の対応表" : "Firmware playbooks",
            item: firmware,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: locale === "ja" ? copy.title : "Amazon Echo custom firmware",
            item: canonical,
          },
        ],
      },
    ],
  };
}
