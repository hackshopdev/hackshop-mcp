import Link from "next/link";
import { waveshareModels as models } from "@/lib/core/directory-models";
import styles from "./WaveshareModelCheck.module.css";

export function waveshareModel(deviceId: string) {
  return models.find(row => row.deviceId === deviceId) ?? null;
}

/** A save from a guide can skip the board comparison entirely. Keep the
 * saved checklist intact when a reader previews the other model. */
export function WavesharePartsCheck({ deviceId, locale }: { deviceId: string; locale: "en" | "ja" }) {
  const current = waveshareModel(deviceId);
  if (!current) return null;
  const other = models.find(row => row.deviceId !== current.deviceId);
  if (!other) return null;
  const ja = locale === "ja";
  return (
    <p data-model-preflight={current.suffix}>
      {ja
        ? `箱や販売ページで型番の末尾を確認します。この手順は「${current.suffix}」（フラッシュ${current.memory} MB）用です。`
        : `Check the model suffix on the box or listing. This plan is for the ${current.suffix} (${current.memory} MB flash).`}
      <br />
      <Link href={(ja ? "/ja" : "") + "/build/" + other.deviceId} prefetch={false} data-plan-preview="model">
        {ja ? `末尾が「${other.suffix}」ならこちらの手順へ` : `Ends in ${other.suffix}? See that plan`} →
      </Link>
    </p>
  );
}

export function WaveshareModelCheck({ deviceId, locale, surface, firstCheck }: {
  deviceId: string;
  locale: "en" | "ja";
  surface: "board" | "build";
  firstCheck?: React.ReactNode;
}) {
  const current = waveshareModel(deviceId);
  if (!current) return null;
  const ja = locale === "ja";
  return (
    <section className={styles.check} aria-labelledby="model-check" data-model-check={current.suffix}>
      <h2 id="model-check">{ja ? "1.75Cと1.75の違い" : "Waveshare 1.75C or 1.75?"}</h2>
      <p>{firstCheck ?? (ja ? "画面サイズは同じですが、フラッシュ容量と書き込み設定が異なります。箱や注文履歴で型番の末尾を確認してください。"
        : "Both screens are the same size. Check the suffix on the box or order before choosing a firmware profile.")}</p>
      <p>{ja
        ? "1.75に1.75C用の設定を使わないでください。型番の末尾が分からない場合は、書き込みを止めてください。"
        : "Do not use the 1.75C profile on a 1.75. If you can’t confirm the suffix, stop before flashing."}</p>
      <div className={styles.links}>
        {models.map(row => {
          const active = current === row;
          const label = <>{row.suffix} · {row.memory} MB · <code>{row.target}</code></>;
          return active && surface === "build"
            ? <span key={row.deviceId} aria-current="page">{label} {ja ? "（この手順）" : "(this plan)"}</span>
            : <Link key={row.deviceId} href={(ja ? "/ja" : "") + "/build/" + row.deviceId}
                data-plan-preview="model">{label} {ja ? "の手順" : "plan"} →</Link>;
        })}
      </div>
      <a className={styles.source} href={(ja ? "/ja" : "") + "/gadgets#compare=" + models.map(row => row.deviceId).join(",")}>
        {ja ? "2機種の部品と費用を比較" : "Compare both parts lists and costs"} →
      </a>{" "}
      <a className={styles.source} href="https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/README.md"
        target="_blank" rel="noreferrer">{ja ? "Muse SDKの機種一覧（英語）↗" : "Muse SDK device list ↗"}</a>
    </section>
  );
}
