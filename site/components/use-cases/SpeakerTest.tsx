"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import type { Locale } from "@/lib/ui/nav";
import { playTestTone } from "@/lib/use-cases/test-tone";
import s from "./speaker.module.css";

const replies = {
  echo: {
    en: ["My Echo", "Try one sound in the app you’ll actually use. Reconnect tomorrow and try again before relying on it."],
    ja: ["Echoから", "使いたいアプリで音を一度流し、翌日も再接続して同じように聞こえるか確かめましょう。"],
  },
  local: {
    en: ["This device", "Open the media output menu on this phone or computer, select your Echo, then play the tone again."],
    ja: ["スマホやPCから", "スマホやPCの音声出力先をEchoに切り替えて、もう一度テスト音を再生してください。"],
  },
  silent: {
    en: ["No sound", "Check mute, the Bluetooth connection and your media output. Keep the volume low. Try audio in a familiar app."],
    ja: ["聞こえない", "消音、Bluetooth接続、音声の出力先を確認します。音量は低いまま、普段使うアプリでも試してください。"],
  },
} as const;
type Reply = keyof typeof replies;

export function SpeakerTest({ locale }: { locale: Locale }) {
  const ja = locale === "ja";
  const pending = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<"idle" | "playing" | "ended" | "unavailable">("idle");
  const [reply, setReply] = useState<Reply | null>(null);

  useEffect(() => {
    const cancel = () => pending.current?.abort();
    window.addEventListener("pagehide", cancel);
    return () => {
      window.removeEventListener("pagehide", cancel);
      cancel();
      pending.current = null;
    };
  }, []);

  async function play() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setStatus("playing");
    setReply(null);
    const playback = playTestTone(controller.signal);
    track("speaker_test_started", { locale });
    const outcome = await playback;
    if (pending.current !== controller) return;
    pending.current = null;
    setStatus(outcome === "aborted" ? "idle" : outcome);
    if (outcome === "ended") track("speaker_test_ended", { locale });
    if (outcome === "unavailable") track("speaker_test_unavailable", { locale });
  }

  function answer(value: Reply) {
    if (reply === value) return;
    setReply(value);
    track("speaker_test_answered", { locale, outcome: value });
  }

  return <section className={s.test} id="speaker-test" data-speaker-test aria-labelledby="tone-title">
    <div>
      <h2 id="tone-title">{ja ? "音はどこから聞こえる？" : "Where is the sound coming from?"}</h2>
      <p>{ja ? "EchoをBluetoothで接続し、音量を下げてください。ボタンを押すと、今の出力先に短い音が1回だけ流れます。マイクは使いません。"
        : "Pair your Echo over Bluetooth and turn the volume down. Press play for one short tone on your current output. No microphone needed."}</p>
      <a href="#bluetooth" data-guide-action="jump" data-guide-choice="bluetooth">{ja ? "ペアリングの手順を見る" : "See pairing steps"} ↓</a>
    </div>
    <div className={s.panel}>
      <button className={s.play} type="button" onClick={play} aria-disabled={status === "playing"} data-play-tone>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><path fill="currentColor" d="M4 2v14l12-7z"/></svg>
        {status === "playing" ? (ja ? "再生中…" : "Playing…") : status === "idle" ? (ja ? "テスト音を再生" : "Play test tone") : (ja ? "もう一度再生" : "Play again")}
      </button>
      <div role="status">
        {status === "unavailable" && <p>{ja ? "ここでは再生できませんでした。普段使うアプリで短い音声を流し、出力先を確認しましょう。"
          : "Playback was unavailable here. Try a short sound in an app you use and check the output there."}</p>}
        {status === "ended" && <p id="tone-reply">{ja ? "どこから聞こえましたか？" : "Where did you hear it?"}</p>}
      </div>
      {status === "ended" && <div className={s.choices} role="group" aria-labelledby="tone-reply">
        {(Object.keys(replies) as Reply[]).map(key =>
          <button type="button" key={key} data-heard={key} aria-pressed={key === reply} onClick={() => answer(key)}>{replies[key][locale][0]}</button>)}
      </div>}
      <div role="status">{reply && <p data-advice>{replies[reply][locale][1]}</p>}</div>
    </div>
  </section>;
}
