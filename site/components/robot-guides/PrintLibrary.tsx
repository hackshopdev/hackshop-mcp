import scanner from "../../public/robot-guides/3d-scanner/print.json";
import plant from "../../public/robot-guides/plant-caretaker/print.json";
import { ScannerLibrary } from "./ScannerLibrary";
import voice from "../../public/robot-guides/voice-assistant/print.json";
import camera from "../../public/robot-guides/tracking-camera/print.json";
import table from "../../public/robot-guides/twin-arm-table/print.json";
import rover from "../../public/robot-guides/camera-rover/print.json";
import labels from "@/lib/robot-guides/printing.json";
import type { Guide } from "@/lib/robot-guides";
import s from "./guides.module.css";

const reports = [voice, camera, table, rover, scanner, plant];

export function PrintLibrary({ g, ja }: { g: Guide; ja: boolean }) {
  const report = reports.find((row) => row.project === g.slug)!;
  const parts = report.parts;
  const scan = g.slug === "3d-scanner";
  const pieces = parts.reduce((sum, p) => sum + p.quantity, 0);
  const mass = parts.reduce((sum, p) => sum + p.quantity * p.grams, 0).toFixed(1);
  const file = (name: string) => g.root + "/" + name;
  return (
    <section className={s.section} id="printing">
      <div className={s.heading}>
        <div>
          <span className={s.eyebrow}>{ja ? "造形データ" : "Fabrication"}</span>
          <h2>
            {scan
              ? ja
                ? "試験片とV1本体の造形"
                : "3D prints · Gauge and V1 frame"
              : ja
                ? "3Dプリントライブラリ"
                : "3D print library"}
          </h2>
          {scan && (
            <b>
              {ja
                ? "試験片のみの数量です。本体は下のリストへ。"
                : "Gauge only. The V1 body files follow below."}
            </b>
          )}
          <p>
            {ja
              ? `${parts.length}種類 · 合計${pieces}個 · 約${mass} g`
              : `${parts.length} ${parts.length === 1 ? "design" : "designs"} · ${pieces} ${pieces === 1 ? "piece" : "pieces"} · ~${mass} g before waste`}
          </p>
          <a className={s.primary} href={file("print.zip")} download={g.slug + "-print.zip"}>
            {scan
              ? ja
                ? "試験片とV1のリンク集"
                : "Gauge + V1 download list"
              : ja
                ? "造形データ一式"
                : "Download print pack"}{" "}
            ↓
          </a>
        </div>
        <div>
          <p>
            {ja
              ? "各部品は3MFまたはSTLのどちらかを1つ読み込み、mm単位、100%で配置します。STEPは編集用です。プリンターがなければこの一式を造形サービスに渡せます。"
              : "Open either the 3MF or STL for each part. Center it in millimeters at 100% scale. Use STEP for edits. A print shop can use the ZIP and its instructions."}
          </p>
          <p>
            {ja
              ? "ノズル0.4 mm、直線充填、サポートなし。初層も同じ積層ピッチ。機種と素材に合う温度・速度で再スライスし最初の層を確認。PrusaSlicer 2.9.8で検証し実機造形は未確認です。"
              : "Use a 0.4 mm nozzle, rectilinear infill, equal first and subsequent layer height, and no supports. Choose your printer and filament profile for temperatures and speeds. Preview the first layer. Sliced with PrusaSlicer 2.9.8. Physical prints are unverified."}
          </p>
          <a href={file("print.json")}>{ja ? "スライス結果とSHA-256" : "Slice results and file hashes"} ↗</a>
        </div>
      </div>
      {parts.map((p) => {
        const [title, how, check] = labels[p.id as keyof typeof labels][ja ? 1 : 0];
        return (
          <article key={p.id} className={s.printPart} id={"print-" + p.id}>
            <div>
              <img width="640" height="360" loading="lazy" src={file("print-" + p.id + ".jpg")} alt={title} />
              <div className={s.links}>
                {["3mf", "stl", "step"].map((ext) => (
                  <a
                    key={ext}
                    download={p.id + "." + ext}
                    href={file(p.id + "." + ext)}
                    aria-label={title + " " + ext.toUpperCase()}
                  >
                    {ext.toUpperCase()} ↓
                  </a>
                ))}
              </div>
            </div>
            <div>
              <small className={s.eyebrow}>
                {p.id} · {p.material}
              </small>
              <h3>
                {title} × {p.quantity}
              </h3>
              <b>{p.bounds.join(" × ")} mm</b> · {p.grams} g {ja ? "／個" : "each"}
              <p className={s.recipe}>
                {p.layer} mm {ja ? "積層" : "layers"} · {p.walls} {ja ? "外周" : "walls"} · {p.infill}%{" "}
                {ja ? "充填" : "infill"} · {p.layers} {ja ? "層" : "layers total"}
              </p>
              <p>{how}</p>
              <p className={s.verify}>
                <strong>{ja ? "確認" : "Fit check"}</strong> {check}
              </p>
            </div>
          </article>
        );
      })}
      {scan && <ScannerLibrary ja={ja} />}
    </section>
  );
}
