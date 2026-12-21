import { Fragment } from "react";
import styles from "./ports.module.css";

/** Port text where each name (/dev/cu.usbserial-*, 303a:1001) stays on one line. */
export function PortText({ text }: { text: string }) {
  return text.split(/(\/dev\/[\w.*-]+|[0-9a-f]{4}:[0-9a-f]{4})/).map((part, index) =>
    index % 2 ? <span className={styles.portName} key={index}>{part}</span> : <Fragment key={index}>{part}</Fragment>,
  );
}
