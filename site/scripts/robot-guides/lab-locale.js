// Each viewer has its own language. Keep mesh names, camera poses and file paths shared.
export const ja = document.documentElement.lang === "ja";
export const tr = (english, japanese) => ja ? japanese : english;

export function localizeViewer() {
  if (!ja) return;
  document.title = "Hackshop · 3D組み立てガイド";
  for (const el of document.querySelectorAll("[data-ja]")) el.textContent = el.getAttribute("data-ja");
  for (const el of document.querySelectorAll("[data-aria-ja]")) el.setAttribute("aria-label", el.getAttribute("data-aria-ja"));
  for (const el of document.querySelectorAll("[data-alt-ja]")) el.alt = el.getAttribute("data-alt-ja");
}

// These are annotations of particular 3D views in guide-steps.js, separate from the book.
const japaneseNotes = {
  "XIAO side up": "XIAO 側を上に",
  "BOOT is orange here": "オレンジ色が BOOT ボタン",
  "SPK socket is underneath": "SPK 端子は裏側",
  "Stand 400 mm away": "カメラの前方 400 mm に台を置く",
  "Test into the cup first": "まずカップに水を出して確認",
  "Outlet goes to the test cup": "吐出口は試験用カップへ",
};

export function assemblyLabel(n, count, note) {
  const label = tr("Assembly · ", "組み立て ") + n + " / " + count;
  const annotation = ja ? japaneseNotes[note] : note;
  return annotation ? label + " · " + annotation : label;
}

// Keep units in the spoken value, separate from the control's name.
export function readout(id, text) {
  document.getElementById(id + "Val").textContent = text;
  document.getElementById(id).setAttribute("aria-valuetext", text);
}

export function addRange([id, name, min, max, value, step, unit], onInput) {
  const row = document.createElement("div");
  row.className = "range";
  row.innerHTML = `<label for="${id}">${name}</label>
    <output id="${id}Val" for="${id}" aria-live="off"></output>
    <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}">`;
  document.getElementById("settings").append(row);
  const input = document.getElementById(id);
  readout(id, value + unit);
  input.oninput = () => {
    readout(id, input.value + unit);
    onInput(id);
  };
}

export const experiments = {
  "3d-scanner": {
    title: tr("Which faces did you miss?", "写っていない面はどこ？"),
    summary: tr(
      "Blue faces have two views. Orange faces need another angle. Try a flat pass, then raise the second pass.",
      "青は2回以上写った面、オレンジは別の角度からの撮影が必要な面です。1周目は水平に撮影し、2周目の仰角を変えてみましょう。",
    ),
  },
  "plant-caretaker": {
    title: tr("Will the cup run dry?", "水は1週間もつ？"),
    summary: tr(
      "Compare a week of daily checks. Start with 108 mL in a 180 mL soil store. A blue drop indicates a dose.",
      "土が蓄えられる水を 180 mL、初めの水分量を 108 mL として、7日間の変化を比べます。青いしずくは給水の印です。",
    ),
  },
  "voice-assistant": {
    title: tr("Will it tip?", "どの角度で倒れる？"),
    summary: tr(
      "Change the incline and compare the two footprints. The line of gravity moves toward the lower edge.",
      "斜面の角度を変え、台座の有無で安定性を比べます。傾けると、重心から下ろした垂線が斜面の低い側に寄ります。",
    ),
  },
  "tracking-camera": {
    title: tr("Follow the cube", "立方体を追いかける"),
    summary: tr(
      "Move the marker or start a sweep. The ray shows the camera’s current aim.",
      "立方体の位置を変えるか、自動移動を始めます。線はカメラが向いている方向を示します。",
    ),
  },
};
