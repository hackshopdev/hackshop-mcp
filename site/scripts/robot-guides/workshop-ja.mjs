import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { workshopFile } from "../../studio/guide-file.mjs";
import { japaneseLabel } from "./player-labels.mjs";
import plates from "../../lib/robot-guides/plates.json" with { type: "json" };
import labels from "./workshop-labels.ja.json" with { type: "json" };
import wiring from "./connections.ja.json" with { type: "json" };

export const numeric = value => value.match(/\d+(?:\.\d+)?/g) ?? [];
export const xml = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const font = "'Noto Sans CJK JP', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', sans-serif";

function drawing(svg, plate) {
  const name = plates[plate][1];
  // Keep every line, transform, dimension and part number from the original.
  // The header and the footer use the same coordinates as the two diagrams.
  return svg.replace("<title>...</title>", "<title>" + xml(name) + "</title>")
    .replace("<desc>...</desc>", "<desc>" + xml(name) + "。寸法の確認には実寸型紙を使ってください。</desc>")
    .replace("<svg ", '<svg xml:lang="ja" role="img" ')
    .replace(/<text (.*?)>([^<]*)<\/text>/g, (_, attributes, text) => {
      const original = text.trim().replace(/\s+/g, " ").replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&");
      const title = labels[original] ?? japaneseLabel(original);
      assert.deepEqual(numeric(title).sort(), numeric(original).sort(), original);
      if (!Object.hasOwn(labels, original) && title === original && /[A-Za-z]{3,}/.test(original)) {
        assert(["Python SDK", "Bluetooth LE", "Create 3", "Pixel 3a", "LeRobot"].includes(original), original);
      }
      const fontStyle = attributes.replace(/font-family: Helvetica(-Bold)?;/, (_, bold) =>
        "font-family: " + font + "; font-weight: " + (bold ? "700" : "400") + ";");
      return "<text " + fontStyle + ">" + xml(title) + "</text>";
    });
}

export function supplies(book, slug) {
  const usage = (kind, id) => book.steps.flatMap((step, i) => step[kind].includes(id) ? [i + 1] : []);
  const parts = Object.entries(book.parts).filter(([id]) => id !== "T1").map(([id, [count, label, note, url]]) =>
    ({ id, count, label, note, url, steps: usage("parts", id), optional: id === "B2" }));
  const tools = Object.entries(book.tools).map(([id, [label, note]]) => ({
    id, label, note, steps: usage("tools", id),
    optional: slug === "twin-arm-table" && ["saw", "driver", "drill", "ppe"].includes(id),
  }));
  return { parts, tools, connections: wiring[slug], plates: [...new Set(book.steps.map(s => s.plate))].sort((a, b) => plates[a][1].localeCompare(plates[b][1])) };
}

function asCSV(rows) {
  function cell(value) {
    const text = String(value ?? "");
    assert(!/^[\s]*[+=@-]/.test(text), "Invalid spreadsheet cell");
    return '"' + text.replaceAll('"', '""') + '"';
  }
  return "\ufeff" + rows.map(row => {
    assert.equal(row.length, rows[0].length);
    return row.map(cell).join(",");
  }).join("\r\n") + "\r\n";
}

function checklist(parts, tools) {
  const rows = (records, type) => records.map(row => [
    "", type, row.id, row.label, row.count, row.steps.join("・"), row.optional ? "条件付き" : "", row.note, row.url,
  ]);
  return asCSV([["準備済み", "区分", "記号", "品名", "数量", "工程", "条件", "確認事項", "参考資料"],
    ...rows(parts, "部品"), ...rows(tools, "工具")]);
}

function scannerFiles(cad) {
  const choices = { frame: "本体", alternative: "交換用の台", replacement: "偏光部品の交換用" };
  return asCSV([
    ["V1部品", "ファイル名", "区分", "元のSTL", "X mm", "Y mm", "Z mm", "材料", "積層 mm", "ノズル mm", "外周", "充填", "サポート", "推定質量 g", "確認", "SHA256"],
    ...cad.references.map(r => [r.ja, r.file, choices[r.selection], r.href, ...r.bounds,
      r.id === "07a" ? "半透明PLA" : r.id === "07b" ? "不透明な黒のPLA" : "不透明PLA",
      "0.2", "0.4", "3", "直線20%", r.support ? "あり" : "なし", r.grams, r.howJa, r.sha256]),
  ]);
}

export function writeWorkshop(slug, book, input, folder) {
  const read = file => readFileSync(resolve(input, slug, file), "utf8");
  const write = (file, data) => writeFileSync(resolve(folder, workshopFile(file, true)), data);
  const { parts, tools, connections, plates } = supplies(book, slug);
  assert.equal(plates.length, 5);
  for (const plate of plates) {
    const filename = plate + ".svg";
    write(filename, drawing(read(filename), plate));
  }
  write("checklist.csv", checklist(parts, tools));
  const lines = read("connections.csv").trimEnd().split(/\r?\n/);
  assert.equal(lines.length, connections.length);
  connections.forEach((row, i) => assert.deepEqual(numeric(row.join(" ")), numeric(lines[i]), slug));
  write("connections.csv", asCSV(connections));
  if (slug === "3d-scanner") write("V1.csv", scannerFiles(JSON.parse(read("cad.json"))));
  if (slug === "twin-arm-table") {
    // Use the current purchasing notes from the Japanese edition.
    write("parts.csv", asCSV([["記号", "数量", "品名", "確認事項", "参考資料"],
      ...Object.entries(book.parts).map(([id, row]) => [id, ...row])]));
  }
}
