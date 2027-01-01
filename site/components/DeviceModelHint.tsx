import type { directoryModelCheck } from "@/lib/core/directory-models";
import styles from "./BoardFirstLook.module.css";

/** Also works in the lazy directory sheet, without shipping the full catalog. */
export function DeviceModelHint({ check, locale }: {
  check: ReturnType<typeof directoryModelCheck>;
  locale: "en" | "ja";
}) {
  if (!check) return null;
  const ja = locale === "ja";
  const { other } = check;
  return <span className={styles.hint} data-model-hint={check.marking}>
    {check.note[locale]}{" "}
    {other && <><a href={(ja ? "/ja" : "") + "/devices/" + other.id}>
      {ja ? `${other.marking}を見る` : `View ${other.marking}`}
      <span aria-hidden="true"> →</span>
    </a>{" "}</>}
  </span>;
}
