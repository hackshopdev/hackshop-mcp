"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./studio.module.css";

export function Studio() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const viewer = frame.current!;
    let timer: number;
    const load = () => {
      setStatus("loading");
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setStatus("error"), 60000);
      viewer.contentWindow!.location.replace("/studio-assets/runtime/index.html" + window.location.hash);
    };
    const receive = (event: MessageEvent) => {
      if (event.source !== viewer.contentWindow || event.origin !== location.origin) return;
      if (event.data !== "studio-ready" && event.data !== "studio-error") return;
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
  }, []);

  const error = status === "error";
  return (
    <main className={styles.studio}>
      <iframe
        title="Hackshop Studio interactive 3D workbench"
        ref={frame}
        tabIndex={status === "ready" ? 0 : -1}
        aria-hidden={status !== "ready"}
      />
      {status !== "ready" && (
        <section className={styles.cover}>
          <div>
            <a href="/" className={styles.brand}>hackshop</a>
            <h1>Hackshop Studio</h1>
            <p>Build a tracking camera, move the blue cube and watch the lens follow. Try the simulation or download the parts list and drawings.</p>
            <div className={styles.progress} role="status">
              {error ? "The 3D workshop needs WebGL 2 and a working connection." : "Opening the 3D workshop…"}
            </div>
            <noscript>Enable JavaScript to use the workshop.</noscript>
            <nav>
              {error && <button onClick={() => window.location.reload()}>Retry</button>}
              <a href="/studio-assets/tour.mp4">Watch the 36s tour</a>
              <a href="/guides/tracking-camera">Camera guide</a>
              <a href="/guides">All builds</a>
            </nav>
          </div>
        </section>
      )}
    </main>
  );
}
