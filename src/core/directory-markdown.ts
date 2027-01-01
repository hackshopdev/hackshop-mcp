import { waveshareModels } from "./directory-models.js";
import { directoryEntries, type DirectoryEntry } from "./directory.js";
import { directoryDetail, DIRECTORY_NOTE, DIRECTORY_ORIGIN } from "./directory-query.js";

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/[\r\n]+/g, " ");
}

function price(entry: DirectoryEntry): string {
  if (entry.priceUsd === null) return "?";
  const high = entry.priceMaxUsd;
  const range = high !== null && high > entry.priceUsd ? "–$" + high : "";
  return "$" + entry.priceUsd + range + (entry.priceKind === "estimated" ? " est." : "");
}

function features(entry: DirectoryEntry) {
  return entry.features.map(cell).join(", ");
}

function distinct(values: string[]): string {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b, "en")).join(", ");
}

/** A compact, stable index. Per-record links follow one pattern to keep the
 * document small enough for agents to read without fetching every profile. */
export function directoryMarkdown(entries = directoryEntries()): string {
  const api = DIRECTORY_ORIGIN + "/api/directory";
  const list = entries.slice().sort((a, b) => a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id, "en"));
  return [
    "# Hackshop hardware directory",
    "",
    "Browse " + entries.length + " devices in [English](" + DIRECTORY_ORIGIN + "/gadgets) or [日本語](" + DIRECTORY_ORIGIN + "/ja/gadgets).",
    "",
    "[Download the complete bilingual JSON dataset](" + DIRECTORY_ORIGIN + "/directory.json), or use the filters below for smaller responses.",
    "",
    "## Find hardware",
    "",
    "[Robots](" + api + "?q=robots) · [Smart glasses](" + api + "?form=glasses) · [Wearables](" + api + "?q=wearables) · [Exploded views](" + api + "?has_exploded=true)",
    "",
    "- GET " + api + "?q=ESP32&has_repo=true&limit=3 or use the search_hardware MCP tool with the same filters.",
    "- Search q in English or Japanese. All keywords must match. Combine brand, category, form, chip or a comma-separated feature list. Each feature must be present.",
    "- Use true or false for has_repo, has_build, has_model, has_exploded, has_rotation and has_lesson. A model is an exterior view. An exploded view has labeled parts.",
    "- [Find bilingual lessons](" + api + "?has_lesson=true) or pass has_lesson=true to search_hardware. Follow urls.lesson or urls.lesson_ja. Read the exact record for steps and sources. A browser simulation cannot validate hardware. Check has_build separately. [Halo](" + api + "/brilliant-labs-halo.json) offers a local notice preview with no Hackshop build plan.",
    "- [Compare exact models](" + api + "/compare?ids=m5stack-cardputer-adv,m5stack-cardputer-v1-1) with one to three comma-separated IDs. In MCP call compare_hardware with an ids array. An unknown total stays null. Keep inventory out of URLs.",
    "- Browse [silent rotations](" + api + "?has_rotation=true). Request the exact id for the MP4 link in urls.rotation. These are rendered illustrations. They do not demonstrate physical operation.",
    "- price_min and price_max filter the starting price in USD, inclusive. Unknown prices (?) drop out of price filters. Estimates and references are not quotes.",
    "- Sort by name (default), price_asc or price_desc. Unknown prices sort last. Set limit from 1 to 100 (default 20). Continue with next_offset or follow next_url until null.",
    "- Supply an exact id for full details, or replace {id} in " + api + "/{id}.md, " + api + "/{id}.json or hackshop://directory/{id}.",
    "- The detail includes English and Japanese profile links, first steps, sources, repository roles and available 3D, drawing and plan links.",
    "- For has_exploded=true, request the exact id and read diagram.parts. Each numbered part links to its highlighted drawing in English and Japanese. Consult diagram.dimensions_mm for sources and estimated sizes. Part numbers never indicate disassembly order.",
    "",
    DIRECTORY_NOTE,
    "",
    "Forms — " + distinct(entries.map((entry) => entry.form)),
    "",
    "Categories — " + distinct(entries.map((entry) => entry.category)),
    "",
    "Features — " + distinct(entries.flatMap((entry) => entry.features)),
    "",
    "## Models",
    "",
    "ID | Device | Brand | Form | USD | Available",
    "---|---|---|---|---|---",
    ...list.map((entry) => [
      entry.id, cell(entry.name), cell(entry.brand), entry.form, price(entry),
      [entry.support, entry.repos.length ? "repo" : "", entry.hasModel ? "3D" : "", entry.hasExploded ? "exploded" : ""].filter(Boolean).join(", "),
    ].join(" | ")),
    "",
  ].join("\n");
}

// The two official labels differ by one letter. Show the same mapping even
// when an assistant retrieved the other record first.
function exactProfiles(check: ReturnType<typeof directoryDetail>["model_check"]): string[] {
  if (!check?.other) return [];
  const profiles = [check.current, check.other];
  if (!waveshareModels.every(model => profiles.some(profile => profile.id === model.deviceId))) return [];
  const [withC, plain] = waveshareModels;
  return [
    "## Which Waveshare do you have? / 型番の見分け方",
    "",
    "Use the exact suffix on the box or order. If it is unclear, ask for the full model before choosing a profile.",
    "箱か注文履歴の型番を確認してください。末尾が不明なときは、設定を選ぶ前に型番全体を確認してください。",
    "",
    ...[plain, withC].map(model => {
      const row = profiles.find(profile => profile.id === model.deviceId)!;
      const en = model === plain ? "1.75 (no C)" : "1.75C";
      const ja = model === plain ? "1.75（Cなし）" : "1.75C";
      return `- [Waveshare ${en}](${row.profile}) · [${ja} の機種情報](${row.profile_ja}) · ${model.memory} MB flash · Muse SDK \`${model.target}\``;
    }),
    "",
    "[Muse SDK board profiles / 機種別設定（英語）](https://github.com/meta/muse-gadget-sdk/blob/main/esp32/tools/muse/board.sh)",
    "",
  ];
}

export function directoryEntryMarkdown(entry: DirectoryEntry): string {
  const { urls, diagram, lesson, lesson_evidence: evidence, first_example: example, model_check: check, evidence_note } = directoryDetail(entry);
  const modelLinks = exactProfiles(check);
  const links = [
    ["English", urls.profile], ["日本語", urls.profile_ja], ["JSON", urls.json],
    ["Parts and price checks", urls.comparison],
    ["Image", urls.image], ["Gallery", urls.gallery], ["3D model", urls.model], ["Exploded view", urls.exploded],
    ["Silent rotation (MP4 render) · 回転動画", urls.rotation],
    ["Drawing", urls.drawing], ["Build", urls.build], ["Plan JSON", urls.plan],
  ].filter(([, url]) => url);
  const references = [
    ["Product", entry.official], ["Documentation", entry.docs], ["Price reference", entry.priceSource],
    ...entry.repos.map(({ role, url, archived_as_of, note }) => [
      "Repository · " + role + (archived_as_of ? " (archived as of " + archived_as_of + ")" : ""), url,
      note && note.en + " / " + note.ja,
    ]),
  ].filter(([, url]) => url);
  return [
    "# " + entry.name,
    "",
    ...modelLinks,
    links.map(([name, url]) => "[" + name + "](" + url + ")").join(" · "),
    "",
    entry.summary.en,
    "",
    entry.summary.ja,
    "",
    "- ID · " + entry.id,
    "- Brand · " + entry.brand,
    "- Category · " + entry.category + " / " + entry.form,
    "- Chip · " + (entry.chip ?? "Unknown"),
    "- Features · " + (features(entry) || "Unspecified"),
    "- Price (USD) · " + (entry.priceUsd === null ? "Unknown" : price(entry) + (entry.priceKind === "reference" ? " reference" : "")),
    "- Checked · " + entry.checked,
    "- Support · " + (entry.support === "build" ? "Hackshop build plan" : "Reference only"),
    "",
    "## First check / 最初の確認",
    "",
    ...(check ? [
      check.note.en, "", check.note.ja, "",
      ...(check.other && !modelLinks.length ? [
        "[If yours is " + check.other.marking + ", open this profile](" + check.other.profile + ") · "
          + "[" + check.other.marking + "をお持ちの方はこちら](" + check.other.profile_ja + ")",
        "",
      ] : []),
    ] : []),
    entry.firstStep.en,
    "",
    entry.firstStep.ja,
    "",
    ...(example ? [
      "[" + example.label.en + "](" + example.page_url + ") · [" + example.label.ja + "](" + example.page_url_ja + ")",
      "",
      ...(example.note ? [example.note.en, "", example.note.ja, ""] : []),
      ...(example.kind === "sound_test" ? [
        "Let the reader start the tone and confirm where the sound came from. / 再生は本人に任せ、どこから音が出たか確認してもらいます。",
        "",
      ] : []),
    ] : []),
    ...(lesson ? [
      "## Browser simulation / ブラウザーで練習",
      "",
      "[" + lesson.label.en + "](" + lesson.page_url + ") · [" + lesson.label.ja + "](" + lesson.page_url_ja + ")",
      "",
      lesson.note.en, "", lesson.note.ja, "",
      ...lesson.steps.map((step, index) => (index + 1) + ". " + step.en + " / " + step.ja), "",
      lesson.id === "halo"
        ? "[Locate the microdisplay](" + lesson.guide_url + ") · [小型ディスプレイの位置を見る](" + lesson.guide_url_ja + ")"
        : "[Open the guide](" + lesson.guide_url + ") · [手順を読む](" + lesson.guide_url_ja + ")", "",
      ...lesson.sources.map((url, index) => "- [Lesson source " + (index + 1) + "](" + url + ")"), "",
    ] : []),
    ...(evidence ? [
      ...(evidence.kind === "manufacturer_reference" ? [
        "## Manufacturer documentation / メーカー資料",
        "",
        "Sources reviewed " + evidence.checked + ". Hackshop has not tested this device.",
        "出典確認日 " + evidence.checked + "。Hackshopでは実機を検証していません。",
      ] : [
        "## External hardware report / 外部の実機レポート",
        "",
        "Sources reviewed " + evidence.checked + ". Hackshop has not reproduced this test.",
        "出典確認日 " + evidence.checked + "。Hackshopで追試した結果ではありません。",
      ]),
      "",
      "**" + evidence.title.en + "** · **" + evidence.title.ja + "**", "",
      evidence.observation.en, "", evidence.observation.ja, "",
      evidence.conditions.en, "", evidence.conditions.ja, "",
      evidence.recovery.en, "", evidence.recovery.ja, "",
      ...[evidence.demo, evidence.source, evidence.guide].map(link =>
        "- " + link.publisher + " · [" + link.label.en + " / " + link.label.ja + "](" + link.url + ")"),
      "",
    ] : []),
    evidence_note,
    "3Dモデルや製作計画は実機での動作を保証するものではありません。作業前に型番、注意事項、バックアップ手順を確認してください。",
    "",
    ...(diagram ? [
      "## Drawing key / 図の部品番号",
      "",
      diagram.usage,
      "図中の番号は部品を見分けるためのものです。製作や分解には使用しないでください。",
      "",
      ...diagram.parts.flatMap(part => [
        "### " + part.number + ". [" + part.name.en + "](" + part.drawing + ") / [" + part.name.ja + "](" + part.drawing_ja + ")",
        "",
        part.role.en, "", part.role.ja, "",
      ]),
      ...diagram.sources.map((url,i) => "- [Drawing source " + (i+1) + "](" + url + ")"),
      "",
    ] : []),
    "## Sources / 参照先",
    "",
    ...(entry.modelCredit ? ["- [" + entry.modelCredit.text.en + "](" + entry.modelCredit.href + ")"] : []),
    ...references.map(([label, url, note]) => "- [" + label + "](" + url + ")" + (note ? " — " + note : "")),
    ...(!references.length ? ["No external source is listed."] : []),
    "",
    "[Directory index](" + DIRECTORY_ORIGIN + "/directory.md)",
    "",
  ].join("\n");
}
