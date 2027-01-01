import { lessonCopy, lessonsRoot } from "../lessons/catalog";
import { lessonSlugs } from "../lessons/paths";
import { firmwareTitle } from "@/app/ja/firmware/ContentFirmware";
import { editorialCopy } from "@/app/ja/resources/ContentEditorial";
import { recordDescription, recordTitle } from "@/app/ja/reverse-engineering/ContentEvidence";
import { toolCopy } from "@/app/ja/tools/UtilitiesDirectory";
import { boardPath } from "@/lib/board-slugs";
import { loadCatalog } from "@/lib/catalog";
import { buildHref, COMMUNITY_BUILDS } from "@/lib/community/builds";
import { communityEditorialEntries } from "@/lib/community/editorial";
import { SETUPS_JA } from "@/lib/community/setups-ja";
import { DEVICE_NICKNAMES } from "@/lib/core/device-names";
import { newDevices } from "@/lib/directory";
import { deviceIdentifiers } from "@/lib/devices/identifiers";
import { GUIDES, guideList } from "@/lib/use-cases/guides";
import { JAPANESE_STARTER_SLUG } from "@/lib/kits/editions";
import { starterTitleJa, starterSummaryJa } from "@/lib/kits/japanese";
import { categoryName } from "@/lib/device-categories";
import { editorialPosts } from "@/lib/editorial";
import { ECHO_HUB_PATHS } from "@/lib/firmware-echo-hub";
import { allFirmwarePlaybooks } from "@/lib/firmware-pages";
import { hardwareRecipeCopy } from "@/lib/japanese/HardwareRecipes";
import { japaneseOriginals } from "@/lib/japanese/originals";
import { allReverseEngineeringExamples } from "@/lib/reverse-engineering-pages";
import { copyFor, featured, guidePath } from "@/lib/robot-guides";
import { TOOLS } from "@/lib/tools/catalog";
import { NAV_GROUPS, navHref, type Locale } from "@/lib/ui/nav";
import { USE_CASES, usePath } from "@/lib/uses";
import { KITS, kitPath } from "@/lib/workbench";
import type { SearchEntry } from "./match";

const short = (text: string) => (text.length > 150 ? text.slice(0, 149).replace(/\s+\S*$/, "") + "…" : text);

// Phrases such as 予定を印刷 are one word to the browser's whitespace search.
// Match a task before the reader knows a board name. These phrases only
// live in the site search index. They never become links or analytics fields.
const fieldPhrases: Partial<Record<number, string>> = {
  1: "check used hardware secondhand gadget modding old electronics tinkering inspection 中古機器の見分け方 型番を確認 古い電子機器 改造 分解 チェックリスト",
  2: "FCC ID search radio certification label grantee lookup FCC ID 検索 技適番号を調べる 技適 検索 認証番号 技術基準適合証明 無線モジュール",
  3: "avoid bricking bricked board recovery restore failed flash unbrick 復旧できるか 文鎮化を防ぐ 書き込み 失敗 元に戻す 復元 起動しない",
  4: "firmware project maintenance open source repository active development commits releases GitHub ファームウェアの保守 オープンソース 開発中 最終更新 コミット",
  5: "reuse old Android phone old phone ideas spare phone unused phone repurpose mobile cell phone 古い端末 再利用 古い Android 使い道 古いスマホの使い道 使わなくなったスマホ スマホ活用 アンドロイド 古い携帯 余った スマートフォン",
  6: "ask the seller questions used device listings buyer message 出品者に聞くこと 中古品の質問 メルカリ フリマ 購入前 例文",
  7: "Zigbee vs MQTT automation protocols smart home comparison Z-Wave Matter Wi-Fi ZigbeeとMatterの違い スマートホーム 家電 通信規格 比較",
  8: "before flashing firmware preflight update steps backup 書き込み前の確認 ファーム更新 チェックリスト バックアップ",
  9: "unsupported smart devices manufacturer support ended patches abandoned IoT サポート終了後の使い方 スマート家電 メーカー 更新終了 使い続ける",
  10: "Pi 5 dashboard room sign offline display occupancy status board Raspberry Pi ダッシュボード ラズパイ5で掲示板 空き表示 会議室 使用中 在席 集中タイマー",
};

const guidePhrases: Partial<Record<keyof typeof GUIDES, string>> = {
  "calendar-displays": "e-paper calendar 電子ペーパー カレンダー 電子ペーパーカレンダー family calendar display devices calendar kitchen schedule wall screen 家族の予定を表示 カレンダーを表示 キッチン 予定表 共有 画面",
  "print-your-calendar": "予定を印刷 カレンダーを印刷 朝の予定を印刷 レシートに予定を印刷 print morning calendar receipt printer calendar daily agenda on paper thermal printing 紙 出力 プリンター",
  "muse-assistant": "Muse対応ボード Muse対応端末 Museを使える機種 対応機器 選び方 where can I run Muse compatible devices hardware",
  "reuse-an-echo": "Echoを再利用 Echo Dot スピーカーとして使う 古いEcho 再利用 Bluetooth speaker 古いエコーの使い道 Echo Dotを再利用 アマゾン エコー アレクサ 活用 reuse old Echo Amazon Echo Alexa projects repurpose",
};

/** Every page worth finding, in the order ties are shown. */
export function searchEntries(locale: Locale): SearchEntry[] {
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";
  const { devices } = loadCatalog();
  const names = new Map(devices.map((device) => [device.id, device.name]));

  const list: SearchEntry[] = [
    ...USE_CASES.map((use) => ({
      title: use.projectTitle[locale],
      href: usePath(use.slug, locale),
      kind: "project" as const,
      text: use.tagline[locale],
      words: [use.slug, use.title[locale], use.title.en, use.referenceBoard ?? names.get(use.featured) ?? "",
        ...(use.referenceBoard ? [] : DEVICE_NICKNAMES[use.featured] ?? []),
        !ja && use.slug === "ai-charm" ? "Muse Charm 自作 DIY" : ""].join(" "),
      ...(use.referenceBoard ? { referenceBoard: use.referenceBoard } : { picture: use.featured }),
    })),
    ...guideList(locale).map(({ slug, title, text, href, keywords }) => ({
      kind: "article" as const, title, href, text: short(text),
      words: [keywords, GUIDES[slug].title[ja ? "en" : "ja"]].join(" "), aliases: guidePhrases[slug],
    })),
    {
      title: ja ? starterTitleJa : "Plant thirst light",
      href: prefix + "/kits/" + JAPANESE_STARTER_SLUG,
      kind: "guide",
      text: ja ? starterSummaryJa : "Wire a moisture sensor to an LED that turns orange when your plant needs water.",
      words: "plant thirst light watering soil moisture sensor LED XIAO ESPHome 水やり 土壌水分 センサー 植物",
    },
    ...featured.map((guide) => {
      const copy = copyFor(guide, locale);
      return { title: copy.title, href: guidePath(guide, locale), kind: "guide" as const, text: copy.activity, words: `${guide.slug} ${copy.subject}` };
    }),
    ...(ja ? [] : KITS).map((kit) => ({
      title: `${kit.name} in 3D`, href: kitPath(kit), kind: "guide" as const, text: kit.tagline,
      words: `${kit.slug} ${kit.name} 3d workbench exploded view wiring pinout printable kit ${kit.modules.map((item) => item.name).join(" ")}`,
    })),
    ...communityEditorialEntries().map((entry) => ({
      title: ja ? hardwareRecipeCopy[entry.slug]?.title ?? entry.title : entry.title,
      href: `${prefix}/builds/${entry.slug}`,
      kind: "guide" as const,
      text: short(ja ? hardwareRecipeCopy[entry.slug]?.intro ?? "" : entry.summary),
      words: `${entry.slug} ${entry.title} muse recipe`,
    })),
    ...devices.map((device) => {
      const board = boardPath(device.id);
      return {
        title: device.name,
        href: prefix + (board ?? `/devices/${device.id}`),
        kind: board ? "board" as const : "device" as const,
        text: categoryName(device.category, locale),
        words: [device.id, device.category, ...device.idea_fit_tags, deviceIdentifiers(device.id), board ? "muse" : "",
          device.id === "m5stack-stackchan" ? "スタックチャン" : ""].join(" "),
        picture: device.id,
      };
    }),
    ...newDevices.map(device => ({
      title: device.name, href: prefix + "/devices/" + device.id,
      kind: "device" as const, text: short(device.summary[locale]),
      words: [device.id, device.category, device.brand, device.chip, device.form, ...device.features, device.id === "espressif-esp-vocat-v1-2" ? "JARVIS Desk Bot" : ""].join(" "),
    })),
    ...allFirmwarePlaybooks().map((playbook) => ({
      title: ja ? firmwareTitle(playbook) : playbook.title,
      href: `${prefix}/firmware/${playbook.id}`,
      kind: "firmware" as const,
      text: ja ? "" : short(playbook.summary),
      words: [playbook.title, ...playbook.tags, ...playbook.targets.flatMap((target) => [target.marketing_name, ...(target.model_numbers ?? []), ...(target.codenames ?? [])])].join(" "),
      picture: playbook.device_id,
    })),
    ...allReverseEngineeringExamples().map((example) => ({
      title: ja ? recordTitle(example) : example.title,
      href: `${prefix}/reverse-engineering/${example.id}`,
      kind: "teardown" as const,
      text: ja ? recordDescription(example) : short(example.summary),
      words: [example.title, example.device_name, ...example.exact_models, ...example.tags, ...example.catalog_device_ids.flatMap((id) => DEVICE_NICKNAMES[id] ?? [])].join(" "),
      ...(example.catalog_device_ids.length === 1 ? { picture: example.catalog_device_ids[0] } : {}),
    })),
    ...COMMUNITY_BUILDS.map((build) => ({
      title: (ja && SETUPS_JA[build.id]?.title) || build.title,
      href: buildHref(build, locale),
      kind: "community" as const,
      text: short((ja && SETUPS_JA[build.id]?.summary) || build.summary),
      words: [build.title, ...build.tags, ...build.keywords, ...build.keywords_ja, ...build.hardware.map((part) => part.name)].join(" "),
      ...(build.setup ? { picture: build.id } : {}),
    })),
    ...(ja ? japaneseOriginals : []).map((article) => ({
      title: article.title, href: `/ja/resources/${article.slug}`, kind: "article" as const, text: short(article.summary),
      words: [article.primaryKeyword, ...article.tags].join(" "),
    })),
    ...editorialPosts.map((post) => {
      const copy = ja ? editorialCopy(post) : { title: post.title, summary: post.description };
      return {
        title: copy.title, href: `${prefix}/resources/${post.slug}`, kind: "article" as const, text: short(copy.summary),
        words: [post.slug, ...post.tags, post.primaryKeyword ?? ""].join(" "),
        aliases: fieldPhrases[post.number],
      };
    }),
    ...TOOLS.map((tool) => ({
      title: ja ? toolCopy[tool.slug]?.[0] ?? tool.name : tool.name,
      href: prefix + tool.path,
      kind: "tool" as const,
      text: ja ? short(toolCopy[tool.slug]?.[1] ?? "") : tool.blurb,
      words: `${tool.slug} ${tool.name}`,
    })),
    ...NAV_GROUPS.flatMap((group) => group.links).map((link) => ({
      title: link.label[locale], href: navHref(link, locale), kind: "page" as const, text: link.description[locale], words: link.label.en,
    })),
    { title: ja ? "Amazon Echo の対応機種" : "Which Echo models are supported", href: ECHO_HUB_PATHS[locale], kind: "firmware", text: "", words: "amazon echo dot show alexa techo5" },
    { title: ja ? "iPadで作るキッチンカレンダー" : "iPad kitchen calendar", href: `${prefix}/displays/kitchen-calendar`, kind: "guide", text: "", words: "ipad mini calendar tablet kitchen" },
    { title: ja ? "Stickyで作る家族カレンダー" : "Family calendar on a Sticky", href: `${prefix}/displays/sticky-calendar`, kind: "guide", text: "", words: "sticky calendar epaper seeed" },
    ...lessonSlugs.map((slug) => {
      const copy = lessonCopy[slug];
      return { title: copy.title[locale], href: lessonsRoot(locale) + "/" + slug, kind: "guide" as const,
        text: copy.description[locale], words: [copy.name, copy.search, "interactive lesson 練習 操作 体験"].join(" ") };
    }),
  ];
  return list;
}
