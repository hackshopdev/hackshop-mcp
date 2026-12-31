// The wrapper chooses the edition. Never infer it from a private URL or a
// browser setting when a visitor explicitly followed a different edition.
export function isJapanese(search) {
  const lang = new URLSearchParams(search).getAll("lang");
  return lang.length === 1 && lang[0] === "ja";
}

export const ja = typeof location !== "undefined" && isJapanese(location.search);
export const tr = (english, japanese) => ja ? japanese : english;

// Translate fixed labels once, before binding handlers. Only leaf nodes can
// have replacement text. A parent may still carry an accessible name or title.
export function localizeLabels(root = document, enabled = ja) {
  if (!enabled) return;
  for (const el of root.querySelectorAll("[data-ja], [data-aria-ja], [data-title-ja], [data-alt-ja]")) {
    const label = el.getAttribute("data-ja");
    if (label !== null && !el.childElementCount) el.textContent = label;
    for (const [data, attr] of [["data-aria-ja", "aria-label"], ["data-title-ja", "title"], ["data-alt-ja", "alt"]]) {
      const value = el.getAttribute(data);
      if (value !== null) el.setAttribute(attr, value);
    }
  }
}

const props = {
  Block: "ブロック", Cable: "ケーブル", "Cable coil": "巻いたケーブル", Caliper: "ノギス",
  "Coffee mug": "マグカップ", "Combination pliers": "ペンチ", Controller: "コントローラー",
  "FDM printer": "FDMプリンター", "Flight case": "機材ケース", Kit: "キット",
  "Manual CIRCUITS": "回路の本", "Manual MECHANISMS": "機構の本", "Manual ROBOTICS": "ロボット工学の本",
  Multimeter: "テスター", "Needle nose": "ラジオペンチ", Oscilloscope: "オシロスコープ",
  "Parts bin": "部品箱", Phillips: "プラスドライバー", "Potted pothos": "ポトス",
  "Scout rover": "探査ローバー", "Shop rag": "ウエス", "Side cutter": "ニッパー",
  Slotted: "マイナスドライバー", Square: "直角定規", Stool: "丸椅子", Storage: "収納箱",
  "Tape measure": "巻き尺", Torx: "トルクス", "USB lead": "USBケーブル", Vise: "万力",
  "Wire spool": "電線リール",
};

// Keep internal mesh names (including the vise constraint) language-neutral.
export function propName(name, enabled = ja) {
  if (!enabled) return name;
  const tool = name.match(/^(.+?) (hex|wrench|driver)$/);
  if (tool) return tool[1] + " " + ({hex:"六角レンチ",wrench:"レンチ",driver:"ドライバー"})[tool[2]];
  const base = name.replace(/[. ]\d+$/, "");
  return Object.hasOwn(props, base) ? props[base] + name.slice(base.length) : name;
}
