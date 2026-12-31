"use client";

import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics";
import styles from "./pi-startup.module.css";

type Props = { locale: "en" | "ja"; surface: "article" | "project"; step?: number };

/** Both answers are in the HTML. Nothing is read from a visitor's computer. */
export function PiStartup({ locale, surface, step }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const ja = locale === "ja";
  const t = (en: string, jp: string) => ja ? jp : en;
  const next = surface === "article" ? "#setup" : `#step-${step}`;

  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(rows => {
      if (!rows.some(row => row.isIntersecting && row.intersectionRatio >= 0.25)) return;
      observer.disconnect();
      track("pi_check_viewed", { locale, cta_surface: surface });
    }, { threshold: 0.25 });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [locale, surface]);

  const heading = t("Does your Pi already start up?", "ラズパイはもう起動しますか？");
  return <div className={styles.check} data-pi-start={surface} role="group" ref={root} aria-label={heading}>
    <strong>{heading}</strong>
    {(["running", "fresh"] as const).map(route =>
      <details key={route} data-pi-choice={route}
        onToggle={event => {
          if (event.currentTarget.open) track("pi_check_opened", { locale, cta_surface: surface, route });
        }}>
        <summary>{route === "running"
          ? t("It boots. Can I keep my OS?", "起動する。今のOSを使いたい")
          : t("I’m starting with a spare card", "予備のカードで始めたい")}</summary>
        {route === "running" ? <>
          <p>{t("Check the OS and Python version in a terminal on the Pi. Read the results there. No need to paste them here.",
            "ラズパイの端末でOSとPythonのバージョンを確認します。結果をここに貼り付ける必要はありません。")}</p>
          <pre><code>{"cat /etc/os-release\npython3 --version"}</code></pre>
          <p>{t("Raspberry Pi OS Bullseye or later and Python 3.9 or later? Keep the card. Confirm Bluetooth LE, network access and a working login. For another system, check the SDK first.",
            "Raspberry Pi OS Bullseye以降でPython 3.9以降なら、今のカードを使えます。Bluetooth LE、ネットワーク接続、ログインを確認します。別のOSでは先にSDKの対応条件を確認してください。")}</p>
          <a href="https://github.com/meta/muse-gadget-sdk/blob/main/linux/README.md#what-you-need" target="_blank" rel="noopener noreferrer">
            {t("Linux SDK requirements", "Linux SDKの対応条件（英語）")} ↗
          </a>
        </> : <>
          <p>{t("Writing the image erases the selected drive. Before you start, back up any files and put the original card aside. Use Raspberry Pi Imager with the exact model and a spare card.",
            "書き込み先のデータはすべて消去されます。先にバックアップを取り、元のカードを保管します。Raspberry Pi Imagerで正しい機種と予備のカードを選んでください。")}</p>
          <p>{t("Check the label. The original Zero W needs 32-bit Raspberry Pi OS. Zero 2 W is a different model.",
            "基板の型番を確認してください。初代Zero Wには32ビット版のRaspberry Pi OSが必要です。Zero 2 Wは別機種です。")}</p>
        </>}
        <a href={next} onClick={() => track("pi_check_continued", { locale, cta_surface: surface, route })}>
          {surface === "article" ? t("Read the setup steps", "セットアップ手順を見る") : t("Go to my OS checklist", "OSの確認手順を見る")} ↓
        </a>
      </details>)}
  </div>;
}
