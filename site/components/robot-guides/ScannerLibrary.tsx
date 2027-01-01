import cad from "../../public/robot-guides/3d-scanner/cad.json";
import s from "./guides.module.css";

export function ScannerLibrary({ ja }: { ja: boolean }) {
  const groupNames = ja
    ? ["本体セット · 各1個", "他の台 · 05bの代替", "偏光部品の交換用"]
    : ["V1 body · One of each", "Other holders · Replace 05b only", "Replacement polarizer only"];
  return (
    <div className={s.v1}>
      <h3>{ja ? "OpenScan Mini V1の公式STL" : "OpenScan Mini V1 · Original STLs"}</h3>
      <p>
        {ja
          ? "本体造形品付きなら追加は試験片だけです。自作時は本体6点を選択。07a・07bは偏光部品がない場合だけ造形します。"
          : "If your kit includes the frame and polarizer, print only the gauge. Otherwise use the six body files below. Keep the supplied polarizer if you have one."}
      </p>
      <p>
        {ja
          ? "公式データを1点ずつ元の向きで読み込み、mm・原寸で中央に配置。220 mm角で確認。通常は不透明PLA、0.4 mmノズル、積層0.2 mm、外周3本、直線20%。サポートは01と07b。質量は概算。実機未検証。"
          : "Open each original file separately in its supplied orientation. Center at 100% in mm on a 220 mm square bed. Use opaque PLA unless noted, 0.4 mm nozzle, 0.2 mm layers, 3 walls and 20% rectilinear infill. Supports on 01 and 07b. Check the sliced preview on your printer. Masses are estimates."}
      </p>
      <a href={ja ? "/robot-guides/3d-scanner/V1.ja.csv" : "/robot-guides/3d-scanner/V1.csv"} download>
        {ja ? "造形一覧とハッシュ" : "File list, settings and hashes"} ↓
      </a>
      {["frame", "alternative", "replacement"].map((key, i) => (
        <div key={key}>
          <h4>{groupNames[i]}</h4>
          {cad.references
            .filter((p) => p.selection === key)
            .map((p) => (
              <div key={p.id} className={s.stlrow}>
                <div>
                  <a href={p.href}>
                    {p.id} · {ja ? p.ja : p.en} ↗
                  </a>
                  <small>
                    {p.bounds.join(" × ")} mm · {p.grams} g
                  </small>
                </div>
                <div>
                  {ja ? p.howJa : p.how}
                  {p.unsupported && (
                    <small>
                      {ja
                        ? "サポートなし96.95 g、あり112.68 g。"
                        : "96.95 g unsupported · 112.68 g supported"}
                    </small>
                  )}
                </div>
              </div>
            ))}
        </div>
      ))}
      <p>
        {ja
          ? "元データはOpenScanのGitHub（97ad6fa）から直接取得します。"
          : "The STL links open OpenScan’s original GitHub files at revision 97ad6fa. The ZIP contains the list and a hash-checking download script."}
      </p>
    </div>
  );
}
