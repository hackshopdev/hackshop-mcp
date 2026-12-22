import styles from "@/components/editorial/article-pictures.module.css";

const PARTS = [
  { x: 81, y: 33, en: ["USB", "The ESP32-S3's own USB port."], ja: ["USB", "ESP32-S3 内蔵の USB ポート。"] },
  { x: 69, y: 78, en: ["UART", "Goes through the bridge chip (4). If one socket shows no port, try the other."], ja: ["UART", "ブリッジチップ（4）を経由します。片方でポートが出なければ、もう片方を試します。"] },
  { x: 33, y: 62, en: ["BOOT and RESET", "Hold BOOT, tap RESET, then release BOOT for download mode."], ja: ["BOOT と RESET", "BOOT を押したまま RESET を押し、BOOT を離すと書き込みモードになります。"] },
  { x: 20, y: 22, en: ["Bridge chip", "The marking names the driver. This one is a CP2102N."], ja: ["ブリッジチップ", "刻印から必要なドライバーがわかります。この例は CP2102N です。"] },
] as const;

/** A close-up of a two-socket ESP32 board with the parts the port finder talks about. */
export function UsbSocketPicture({ locale = "en" }: { locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  return <figure className={styles.sockets}>
    <div className={styles.photo}>
      <img src="/tools/esp32-usb-sockets.webp" width={880} height={660} loading="lazy" decoding="async"
        alt={ja ? "ESP32-S3-DevKitC-1 の拡大図。USB と UART の 2 つのソケット、BOOT と RESET ボタン、CP2102N チップ"
          : "Close-up of an ESP32-S3-DevKitC-1 showing its USB and UART sockets, BOOT and RESET buttons and CP2102N chip"} />
      {PARTS.map((part, i) => <span className={styles.pin} style={{ left: `${part.x}%`, top: `${part.y}%` }} key={i} aria-hidden="true">{i + 1}</span>)}
    </div>
    <ol className={styles.key}>
      {PARTS.map((part, i) => <li key={i}><b aria-hidden="true">{i + 1}</b><span><strong>{part[locale][0]}</strong>{ja ? "：" : ". "}{part[locale][1]}</span></li>)}
    </ol>
    <figcaption>{ja ? "Espressif ESP32-S3-DevKitC-1 の 3D レンダリング画像です。ほかのボードでは位置や端子の形が異なります。" : "3D render of the Espressif ESP32-S3-DevKitC-1. Other boards place these differently or use USB-C."}</figcaption>
  </figure>;
}
