"use client";

import { useMemo, useState } from "react";
import { deviceNameFor, platformBuildDeviceIds } from "@/lib/build-plan-data";
import { difficultyMap } from "@/lib/ui/difficulty";
import { track } from "@/lib/analytics";
import { GadgetPlanner } from "./GadgetPlanner";
import styles from "./saved-idea-planner.module.css";

// Native phone selects often show only the first few characters. Keep
// the distinguishing part in sight, then confirm the full catalog name.
export function pickerLabel(name: string) {
  return name
    .replace(/^Waveshare (.+?)-(\d+(?:\.\d+)?C?)(?= |$)/, "$2 · Waveshare $1")
    .replace(/^Seeed (reTerminal|SenseCAP) (\S+)/, "$2 · Seeed $1")
    .replace(/^(Espressif|M5Stack) ([^()]+?)(?= \(|$)/, "$2 · $1");
}

export function SavedIdeaPlanner({ locale, idea, projectId, onEdit, onUseBoard }: {
  locale: "ja" | "en";
  idea: string;
  projectId: string;
  onEdit: (text: string) => void;
  onUseBoard: (deviceId: string) => void;
}) {
  const ja = locale === "ja";
  const [selected, setSelected] = useState("");
  const boards = useMemo(() => [...new Set(platformBuildDeviceIds())]
    .map(id => {
      const name = deviceNameFor(id) ?? id;
      return { id, name, label: pickerLabel(name) };
    })
    .sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true })), []);
  const choice = boards.find(row => row.id === selected);

  function attach(id: string, method: "picker" | "planner" | "named") {
    track("idea_board_chosen", { device_id: id, locale, method });
    onUseBoard(id);
  }

  return (
    <div className={styles.choice}>
      <details>
        <summary>{ja ? "型番からボードを選ぶ" : "Already know your board?"}</summary>
        <label>
          {ja ? "この工作に使うボード" : "Board for this project"}
          <select data-project-select="" value={selected} onChange={event => {
            const select = event.currentTarget;
            setSelected(select.value);
            // Leave room for the Japanese sticky save status. Keep the
            // select focused while moving the confirmation into view.
            const panel = select.closest("details");
            if (select.value) requestAnimationFrame(() => {
              if (panel?.isConnected && panel.open) panel.scrollIntoView({ block: "nearest", behavior: "instant" });
            });
          }}>
            <option value="">{ja ? "型番を選択" : "Choose the exact model"}</option>
            {boards.map(board => <option key={board.id} value={board.id}>{board.label}</option>)}
          </select>
        </label>
        {choice && <>
          <p aria-live="polite">{ja ? "箱や注文履歴で型番を確認してください。" : "Check the label or order before you choose."} <strong>{choice.name}</strong></p>
          <button type="button" onClick={() => attach(choice.id, "picker")}>
            {ja ? "部品と手順を追加" : "Add parts and steps"}
          </button>
        </>}
      </details>
      <GadgetPlanner
        locale={locale}
        source={ja ? "idea_project_ja" : "idea_project"}
        mode="attach"
        initialIdea={idea}
        draftProjectId={projectId}
        onEdit={onEdit}
        autoRun
        heading={ja ? "条件に合うボードを探す" : "Pick a board"}
        subhead={ja
          ? "保存したアイデアから候補を探します。条件を変えて比較できます。ボードを選ぶと、この工作に部品表と手順が加わります。"
          : "Compare boards for this idea. Choose one to add the parts and steps to this project."}
        onUseBoard={(id, method) => attach(id, method ?? "planner")}
        difficulties={difficultyMap()}
      />
    </div>
  );
}
