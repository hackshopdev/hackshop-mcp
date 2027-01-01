"use client";

import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics";
import { signPath, signFile, type SignLocale } from "@/lib/room-sign";
import { observeGuide } from "@/components/use-cases/GuideTracking";
import styles from "./room-sign.module.css";

type Edition = { locale: SignLocale; device: "phone" | "pi" };

// A sandboxed frame has an opaque origin. Accept only its own window and
// fixed choices. Screen text, local time and arbitrary payloads stay out.
export function roomSignAction(event: MessageEvent, child: Window | null) {
  if (!child || event.source !== child || event.origin !== "null" ||
      event.data?.type !== "hackshop-room-sign") return null;
  const { action, seconds } = event.data;
  if (![10, 300, 1500, 2700].includes(seconds)) return null;
  if (action !== "start" && action !== "stop" && action !== "elapsed") return null;
  return { action: String(action), seconds: Number(seconds) };
}

export function RoomSign({ locale, device }: Edition) {
  const ref = useRef<HTMLIFrameElement>(null);
  const ja = locale === "ja";
  const src = signPath(locale);
  useEffect(() => {
    const stop = observeGuide(ref.current, () => track("room_sign_viewed", { locale, device }));
    function receive(event: MessageEvent) {
      const choice = roomSignAction(event, ref.current?.contentWindow ?? null);
      if (choice) track("room_sign_timer", { locale, device, ...choice });
    }
    window.addEventListener("message", receive);
    return () => {
      stop?.();
      window.removeEventListener("message", receive);
    };
  }, [locale, device]);

  return (
    <section id="room-sign" aria-labelledby="sign-title" className={styles.block}>
      <div className={styles.intro}>
        <h2 id="sign-title">{ja ? "机の空き表示を作る" : "Make a desk sign"}</h2>
        <p>{ja
          ? "「10秒テスト」を押すと「集中中」になり、残り時間がゼロになると「空いています」に戻ります。"
          : "Start the ten-second test. Watch Focus switch back to Available when the countdown ends."}</p>
        <a href={device === "phone" ? "#screen" : "#parts"}>
          {device === "phone"
            ? (ja ? "20の使い道を見る ↓" : "Jump to all 20 ideas ↓")
            : (ja ? "ラズパイでの準備へ ↓" : "Set up the Pi ↓")}
        </a>
      </div>
      <div className={styles.demo}>
        <iframe ref={ref} title={ja ? "部屋の空き表示タイマー" : "Room availability timer"}
          src={src} sandbox="allow-scripts" referrerPolicy="no-referrer" />
        <div className={styles.controls}>
          <a className={styles.save} href={src} download={signFile(locale)}
            onClick={() => track("room_sign_download_clicked", { locale, device })}>
            {ja ? "オフライン用に保存 ↓" : "Save offline file ↓"}
          </a>
          <a href={src} target="_blank" rel="noreferrer"
            onClick={() => track("room_sign_open_clicked", { locale, device })}>
            {ja ? "新しいタブで開く ↗" : "Open in new tab ↗"}
          </a>
        </div>
        <p>{ja
          ? "ボタンを押したときだけ始まります。センサーや予定表には接続しません。新しいタブや保存したHTMLは空き表示から始まります。"
          : "You set the timer. No sensors or calendar connection. A new tab or the saved HTML file always starts on Available."}</p>
      </div>
    </section>
  );
}
