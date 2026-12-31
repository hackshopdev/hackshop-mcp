"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { studioActivity } from "@/lib/studio-activity";
import styles from "./studio.module.css";

export function Studio({ locale = "en" }: { locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";
  const Container = ja ? "section" : "main";
  const frame = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const viewer = frame.current!;
    const activity = studioActivity(locale, track);
    let timer: number;
    const load = () => {
      setStatus("loading");
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setStatus("error"), 60000);
      const edition = ja ? "?lang=ja" : "";
      viewer.contentWindow!.location.replace("/studio-assets/runtime/index.html" + edition + window.location.hash);
    };
    const receive = (event: MessageEvent) => {
      if (event.source !== viewer.contentWindow || event.origin !== location.origin) return;
      if (event.data !== "studio-ready" && event.data !== "studio-error") return activity(event.data);
      window.clearTimeout(timer);
      setStatus(event.data === "studio-ready" ? "ready" : "error");
    };
    window.addEventListener("message", receive);
    window.addEventListener("hashchange", load);
    load();
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("hashchange", load);
      window.clearTimeout(timer);
    };
  }, [ja, locale]);

  const error = status === "error";
  return (
    <Container className={styles.studio} aria-label="Hackshop Studio">
      <iframe
        title={ja ? "Hackshop Studio 3D工作室" : "Hackshop Studio interactive 3D workbench"}
        ref={frame}
        tabIndex={status === "ready" ? 0 : -1}
        aria-hidden={status !== "ready"}
      />
      {status !== "ready" && (
        <section className={styles.cover}>
          <div>
            <a href={prefix || "/"} className={styles.brand}>hackshop</a>
            <h1>Hackshop Studio</h1>
            <p>{ja
              ? "青い立方体をドラッグすると、カメラが追いかけます。組み立ても追尾も画面上で試せます。図面や配布ファイルの一部は英語です。"
              : "Build a tracking camera, move the blue cube and watch the lens follow. Try the simulation or download the parts list and drawings."}</p>
            <div className={styles.progress} role="status">
              {error
                ? (ja ? "3D工作室にはWebGL 2対応のブラウザとネット接続が必要です。" : "The 3D workshop needs WebGL 2 and a working connection.")
                : (ja ? "3D工作室を開いています…" : "Opening the 3D workshop…")}
            </div>
            <noscript>{ja ? "JavaScriptを有効にしてください。" : "Enable JavaScript to use the workshop."}</noscript>
            <nav>
              {error && <button onClick={() => window.location.reload()}>{ja ? "再読み込み" : "Retry"}</button>}
              <a href="/studio-assets/tour.mp4">{ja ? "36秒の動画を見る" : "Watch the 36s tour"}</a>
              <a href={prefix + "/guides/tracking-camera"}>{ja ? "カメラの作り方" : "Camera guide"}</a>
              <a href={prefix + "/guides"}>{ja ? "製作ガイド一覧" : "All builds"}</a>
            </nav>
          </div>
        </section>
      )}
    </Container>
  );
}
