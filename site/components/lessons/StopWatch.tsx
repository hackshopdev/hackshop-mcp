"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { StartBuildButton } from "@/components/StartBuildButton";
import { lessonEvent } from "./events";
import { counterAction, firstBatch, loadBatch, saveBatch, type Button, type Counter } from "./stopwatch-counter";
import s from "./StopWatch.module.css";

const device = "m5stack-stopwatch";
const guide = "m5stack-stopwatch-bench-counter";
const sketch = "/bench/counter/BenchCounter.ino";
type Locale = "en" | "ja";

function tabStorage() {
  try { return window.sessionStorage; } catch { return null; }
}

function instruction({ done, count, last }: Counter, ja: boolean) {
  if (done === 4) {
    if (count === 9999) return ja ? "上限の9,999です。Bで1つ戻せます。" : "9,999 is the limit. B takes one off.";
    if (count === 0 && last === "b") return ja ? "0でBを押してもマイナスにはなりません。" : "The counter stops at zero, even if you press B again.";
    return ja ? "これで練習は完了です。続けて自由に数えてみましょう。長押ししても1回分です。"
      : "Practice complete. Keep counting if you like. Holding a button counts as one press.";
  }
  if (done === 3) return ja ? "赤いリセットを1回押して、次のロットを0から始めましょう。"
    : "Tap the red Reset button once to start the next batch at zero.";
  if (count > 2) return ja ? "数えすぎました。Bを1回ずつ押して、1まで戻してください。"
    : "A few too many. Tap B one press at a time until the display reads 1.";
  if (done === 2) return ja ? "同じ部品を2回数えたようです。青いBを1回押して、1つ戻しましょう。"
    : "You’ve counted one part twice. Tap blue B once to undo the extra count.";
  if (done === 1) return ja ? "1つ数えました。いったん指を離して、もう一度Aを押しましょう。"
    : "One counted. Release A and press it again for the second part.";
  if (last === "b") return ja ? "0より小さい数にはなりません。黄色いAで1つ数えましょう。"
    : "The tally stops at zero. Tap yellow A to count your first part.";
  if (last === "reset") return ja ? "リセットで0に戻りました。黄色いAからやり直しましょう。"
    : "Reset cleared the tally. Start again with yellow A.";
  return ja ? "左上の黄色いAを1回押して、最初の部品を数えましょう。"
    : "Tap yellow A at the top left to count your first part.";
}

// The front view follows the C152 enclosure, keys and glass in the project's
// M5Stack-based /bench/counter/model.glb. The dial redraws the sketch's 60
// marks and live readout. The three large hit areas extend beyond the case.
function Dial({ count }: { count: number }) {
  const id = useId();
  const paint = (key: string) => "url(#" + id + key + ")";
  return <svg viewBox="0 0 640 508" aria-hidden="true" className={s.dial}>
    <defs>
      <linearGradient id={id + "shell"} x1="0" y1="0" x2="0.84" y2="1">
        <stop stopColor="#9fa9ae" /><stop offset=".18" stopColor="#535b5e" />
        <stop offset=".46" stopColor="#303739" /><stop offset=".82" stopColor="#101519" />
        <stop offset="1" stopColor="#3d4445" />
      </linearGradient>
      <linearGradient id={id + "edge"} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#9ea6a9" /><stop offset=".26" stopColor="#171d21" />
        <stop offset=".83" stopColor="#0d1215" /><stop offset="1" stopColor="#667276" />
      </linearGradient>
      <linearGradient id={id + "reflection"} x1="0" y1="0" x2="1" y2=".65">
        <stop stopColor="#d9f8ff" stopOpacity=".24"/><stop offset=".26" stopColor="#d4f4ff" stopOpacity=".06"/>
        <stop offset=".48" stopColor="#eafcff" stopOpacity="0"/><stop offset=".97" stopColor="#d3f1ff" stopOpacity=".03"/>
        <stop offset="1" stopColor="#ffffff" stopOpacity=".12"/>
      </linearGradient>
    </defs>
    <path d="m98 46 64 47M542 46l-65 47M97 459l64-49" stroke="#314043" strokeWidth="2" />
    <g className={s.assembly}>
      <circle cx="320" cy="258" r="206" fill="#191e20"/>
      {([["a", 171, 103, -45, "#f9b628", "#99620e"], ["b", 469, 103, 45, "#4eabff", "#16529e"],
        ["reset", 172, 401, 45, "#f0664a", "#93291c"]] as const).map(([key, x, y, angle, fill, shade]) =>
        <g key={key} transform={"translate(" + x + " " + y + ") rotate(" + angle + ")"}>
          <g className={s[key]}>
            <rect x="-43" y="-15" width="86" height="31" rx="11" fill={shade} stroke="#0005" strokeWidth="2"/>
            <rect x="-42" y="-13" width="84" height="26" rx="10" fill={fill} />
            <path d="M-31 -10H31" stroke="#fff8" strokeWidth="2" strokeLinecap="round"/>
          </g>
        </g>)}
      <circle cx="320" cy="250" r="206" fill={paint("shell")} stroke="#171d21" strokeWidth="2"/>
      <circle cx="320" cy="250" r="199" fill="#080c0f" stroke={paint("edge")} strokeWidth="4"/>
      <circle cx="320" cy="250" r="177" fill="#030709" stroke="#1b2529" strokeWidth="1.4" />
      <g transform="translate(320 250) scale(.76)">
        {Array.from({ length: 60 }, (_, n) => <path key={n} transform={"rotate(" + n * 6 + ")"}
          d={n % 5 ? "M0 -221 v4" : "M0 -221 v12"} stroke={n % 5 ? "#687376" : "#62f8fa"}
          strokeWidth={n % 5 ? 2 : 3} strokeLinecap="round" />)}
        <g textAnchor="middle" fontFamily="ui-monospace, monospace" fill="#f7ffff">
          <text y="-75" x="4" fontSize="29" fontWeight="600" fill="#73fafa" letterSpacing="8">TALLY</text>
          <text data-counter-value="" y="32" fontSize="96" fontWeight="600">{count}</text>
          <text y="97" fontSize="24">A +1&#160;&#160;&#160;B -1</text>
        </g>
      </g>
      <circle cx="320" cy="250" r="196" fill={paint("reflection")}/>
    </g>
  </svg>;
}

export function StopWatch({ locale }: { locale: Locale; initialDevice: string }) {
  const ja = locale === "ja";
  const path = ja ? "/ja" : "";
  const docs = "https://docs.m5stack.com/" + locale;
  const [trial, setTrial] = useState(firstBatch);
  const title = useId();
  const tip = useId();
  const complete = trial.done === 4;
  const step = Math.min(trial.done + 1, 4);
  const reset = ja ? "リセット" : "Reset";
  const inspect = () => lessonEvent("stopwatch", device, locale, "inspect", step);
  const batch = useRef(firstBatch);
  useEffect(() => {
    batch.current = loadBatch(tabStorage());
    setTrial(batch.current);
  }, []);

  function press(key: Button) {
    // Use the latest input even when two taps land before the next paint.
    const before = batch.current;
    const next = counterAction(before, key);
    batch.current = next;
    setTrial(next);
    saveBatch(tabStorage(), next);
    const number = Math.min(before.done + 1, 4);
    if (key === "restart") {
      lessonEvent("stopwatch", device, locale, "restart", number);
    } else if (before.done < 4) {
      if (before.last === null) lessonEvent("stopwatch", device, locale, "attempt", 1);
      if (next.done > before.done) {
        lessonEvent("stopwatch", device, locale, "correct", number);
        if (next.done === 4) lessonEvent("stopwatch", device, locale, "finish", number);
      } else if (before.last !== key || next.done < before.done || before.count === 2) {
        lessonEvent("stopwatch", device, locale, "retry", number);
      }
    }
  }

  function shortcut(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    const key = event.key.toLowerCase();
    if (key === "a" || key === "b") {
      event.preventDefault();
      if (!event.repeat) press(key);
    } else if (event.repeat && key === "enter") {
      event.preventDefault();
    }
  }

  const part = trial.last === "b" ? "key-b" : trial.last === "reset" ? "power" : "key-a";
  return <section className={s.lesson} lang={locale} aria-labelledby={title}
    data-counter-complete={complete} data-counter-step={step}>
    <div className={s.challenge}>
      <div className={s.progress}>
        <span>{ja ? "シミュレーション" : "Simulation"}</span>
        <span>{complete ? (ja ? "完了" : "Complete") : (ja ? "手順 " + step + " / 4" : "Step " + step + " of 4")}</span>
      </div>
      <h2 id={title}>{complete
        ? (ja ? "新しいロットの準備ができました" : "Ready for a new batch")
        : (ja ? "2つ数えて、1つ戻す" : "Count two, then undo one")}</h2>
      <ol className={s.steps} aria-label={ja ? "ボタンを押す順番" : "Button sequence"}>
        {["A", "A", "B", reset].map((key, i) => <li key={i} data-done={i < trial.done}
          aria-current={i === trial.done ? "step" : undefined}>
          {i < trial.done && <span aria-hidden="true">✓ </span>}{key}
        </li>)}
      </ol>
      <div role="status" aria-atomic="true" className={s.instruction}>
        <span className="sr-only">{(ja ? "現在の数 " : "Tally ") + trial.count + ". "}</span>
        {instruction(trial, ja)}
      </div>
    </div>
    <figure className={s.demo}>
      <div className={s.plate} role="group" aria-label={ja ? "C152のボタン" : "C152 buttons"}
        aria-describedby={tip} onKeyDown={shortcut}>
        <Dial count={trial.count} />
        <button type="button" data-counter-control="a" aria-keyshortcuts="A"
          aria-label={ja ? "A 黄色いボタンで1つ増やす" : "A, yellow button, add one"}
          onClick={() => press("a")}><span>A +1</span></button>
        <button type="button" data-counter-control="b" aria-keyshortcuts="B"
          aria-label={ja ? "B 青いボタンで1つ戻す" : "B, blue button, subtract one"}
          onClick={() => press("b")}><span>B −1</span></button>
        <button type="button" data-counter-control="reset"
          aria-label={ja ? "リセット、赤い電源ボタンで0に戻す" : "Reset, red power button, clear the tally"}
          onClick={() => press("reset")}><span>{reset}</span></button>
      </div>
      <figcaption>
        <span id={tip}>{ja ? "ボタンにフォーカスするとA・Bキーも使えます。" : "Focus a button to use the A and B keys."}</span>
        <button className={s.restart} type="button" data-counter-restart="" onClick={() => press("restart")}>
          {ja ? "最初から練習" : "Try again"}
        </button>
      </figcaption>
    </figure>
    <div className={s.next}>
      <div className={s.actions} data-counter-save="">
        <StartBuildButton deviceId={device} source={guide} entrySurface="hardware_lesson" locale={locale}
          projectName={ja ? "StopWatch 部品カウンター" : "StopWatch bench counter"}
          label={ja ? "製作手順を保存" : "Save the counter checklist"}
          busyLabel={ja ? "保存中…" : "Saving…"} className={s.save} />
        <a data-counter-guide="" href={path + "/reverse-engineering/" + guide}
          onClick={() => lessonEvent("stopwatch", device, locale, "plan", step)}>
          {ja ? "部品と製作手順" : "Parts and build guide"} →
        </a>
      </div>
      <p>{ja ? "この練習はブラウザー内だけで動きます。実機の操作や製作手順のチェックは行いません。"
        : "This runs in your browser. It leaves your device and saved checklist untouched."}</p>
      <a className={s.inspect} href={path + "/models/" + device + "#drawing=" + part} onClick={inspect}>
        {ja ? "分解図でボタンの位置を見る" : "Find this button in the drawing"} ↗
      </a>
    </div>
    <div className={s.real}>
      <div>
        <h2>{ja ? "実機のC152で試す" : "Try it on a C152"}</h2>
        <p><strong>{ja ? "コンパイル確認済み。実機での動作は未検証です。" : "Sketch compiled. Physical test pending."}</strong>{" "}
          {ja ? "書き込むと現在のアプリが置き換わります。先に元のスケッチやイメージを保存し、復旧手順を確認してください。"
            : "Uploading replaces the current app. Save your existing sketch or image first and check how to restore it."}</p>
        <a data-counter-download="" href={sketch} download onClick={inspect}>
          {ja ? "BenchCounter.ino をダウンロード" : "Download BenchCounter.ino"} ↓
        </a>
        <a href={docs + "/guide/stopwatch/restore_factory"}>{ja ? "純正アプリの復旧手順" : "Factory restore guide"} ↗</a>
      </div>
      <div>
        <ol className={s.checks}>
          <li>{ja ? "型番がC152か確認します。Arduino IDEでM5StopWatchを選び、M5UnifiedとM5GFXを入れてスケッチを検証します。"
            : "Check the C152 label. Select M5StopWatch in Arduino IDE, install M5Unified and M5GFX, then verify the sketch."}{" "}
            <a href={docs + "/arduino/stopwatch/program"}>{ja ? "公式の書き込み手順" : "Official upload steps"} ↗</a></li>
          <li>{ja ? "書き込み後にTALLYが出たら、USB-C端子を下にして黄色のAを2回、青のBを1回押します。表示の変化は"
            : "Once TALLY appears, hold the USB-C port facing down. Press yellow A twice and blue B once. Expect"}{" "}
            <strong>0 → 1 → 2 → 1</strong>{ja ? " です。" : "."}</li>
          <li>{ja ? "赤い電源ボタンを短く1回押すと再起動します。表示が0に戻り、Bを押しても0のままか確認しましょう。"
            : "Briefly press the red power button once to restart. Check that the display returns to zero and pressing B leaves it there."}{" "}
            <a href={docs + "/core/StopWatch"}>{ja ? "C152の仕様と操作" : "C152 controls"} ↗</a></li>
        </ol>
        <details className={s.help}>
          <summary>{ja ? "表示やボタンの反応が違うとき" : "Wrong display or missed presses?"}</summary>
          <p>{ja ? "TALLYが出ない場合は、充電専用ではなくデータ通信対応のUSB-Cケーブルを使い、ボードとポートの選択を確認します。カウントが増えない場合は、画面ではなく側面のボタンを押し、1回ごとに指を離してください。"
            : "If TALLY is missing, check your board, port and USB-C data cable. A charge-only cable cannot upload. To count again, release the side button between presses. The screen only displays the count."}</p>
          <a href={docs + "/arduino/stopwatch/button"}>{ja ? "M5Stackのボタン入力例" : "M5Stack button example"} ↗</a>
        </details>
      </div>
    </div>
  </section>;
}
