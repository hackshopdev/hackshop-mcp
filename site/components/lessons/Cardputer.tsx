"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { StartBuildButton } from "@/components/StartBuildButton";
import { lessonEvent } from "./events";
import {
  cardputerKeys, cardputerModels, cardputerStep, nextCardputerStep, practiceKeys,
  restoreCardputerStep, revision, type PracticeKey,
} from "./cardputer-practice";
import s from "./Cardputer.module.css";

type Props = { locale: "en" | "ja"; initialDevice: string };
type Model = (typeof cardputerModels)[number];

const sdk = "https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/README.md#";
const inputExample = "https://github.com/m5stack/M5Cardputer/blob/master/examples/Basic/keyboard/inputText/inputText.ino";
const compare = "/gadgets#compare=" + cardputerModels.map(m => m.id).join(",");
const labels: Record<string, string> = {
  Backspace: "⌫", Shift: "⇧", Enter: "↵", Space: "␣", Tab: "⇥",
};

function stageKey(model: Model) {
  return "hackshop:lesson:cardputer:v1:" + model.id;
}

function resume(model: Model | undefined) {
  if (!model) return 0;
  try { return restoreCardputerStep(sessionStorage.getItem(stageKey(model))); }
  catch { return 0; }
}

function saveStage(model: Model, index: number) {
  try {
    if (index === 0) sessionStorage.removeItem(stageKey(model));
    else sessionStorage.setItem(stageKey(model), String(index));
  } catch { /* Keep the practice usable in a storage-restricted tab. */ }
}

function keyName(key: PracticeKey, ja: boolean) {
  if (key === "Backspace") return ja ? "1文字消す" : "Backspace";
  if (key === "Enter") return ja ? "確定" : "Enter";
  return key;
}

export function Cardputer({ locale, initialDevice }: Props) {
  const ja = locale === "ja";
  const root = ja ? "/ja" : "";
  const [model, setModel] = useState(() => revision(initialDevice));
  const [index, setIndex] = useState(0);
  const [retry, setRetry] = useState(false);
  const pad = useRef<HTMLDivElement>(null);
  const { phase, line, key } = cardputerStep(index);
  const done = key === null;

  useEffect(() => {
    function load(id: string) {
      const target = revision(id);
      setModel(target);
      setIndex(resume(target));
      setRetry(false);
    }
    load(initialDevice);
    function sync() {
      const choices = new URLSearchParams(window.location.search).getAll("device");
      if (!choices.length) load(cardputerModels[0].id);
      else load(choices.length === 1 ? choices[0] : "");
    }
    window.addEventListener("popstate", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [initialDevice]);

  function select(next: Model) {
    if (next === model) return;
    const saved = resume(next);
    setModel(next);
    setIndex(saved);
    setRetry(false);
    const url = new URL(window.location.href);
    url.searchParams.set("device", next.id);
    window.history.replaceState(null, "", url);
    window.dispatchEvent(new Event("hackshop:lesson-device"));
    lessonEvent("cardputer", next.id, locale, "switch", cardputerStep(saved).phase);
  }

  function press(action: string) {
    if (!model || done) return;
    const next = nextCardputerStep(index, action);
    if (index === 0 && !retry) lessonEvent("cardputer", model.id, locale, "attempt", 1);
    if (next === index) {
      if (!retry) lessonEvent("cardputer", model.id, locale, "retry", phase);
      setRetry(true);
      return;
    }
    setRetry(false);
    setIndex(next);
    saveStage(model, next);
    const after = cardputerStep(next);
    if (after.key === null || after.phase !== phase) lessonEvent("cardputer", model.id, locale, "correct", phase);
    if (after.key === null) lessonEvent("cardputer", model.id, locale, "finish", phase);
  }

  function restart() {
    if (!model) return;
    setIndex(0);
    setRetry(false);
    saveStage(model, 0);
    pad.current?.focus({ preventScroll: true });
    lessonEvent("cardputer", model.id, locale, "restart", phase);
  }

  // Only listen while the practice keyboard has focus. Leave browser shortcuts,
  // IME composition and native Enter/Space activation of a focused button intact.
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!model || done || e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && e.target !== e.currentTarget) return;
    if (!/^[a-z0-9]$/i.test(e.key) && e.key !== "Backspace" && e.key !== "Enter") return;
    e.preventDefault();
    if (e.repeat) return;
    pad.current?.focus({ preventScroll: true });
    press(e.key);
  }

  const prompt = !model ? (ja ? "型番を選びましょう" : "Choose the exact model")
    : done ? (ja ? "LED を確定しました" : "LED confirmed")
    : phase === 1 ? (ja ? "LEF と入力" : "Type LEF")
    : phase === 2 ? (ja ? "最後の F を消す" : "Erase the F")
    : key === "D" ? (ja ? "D を足して LED に" : "Add D to make LED")
    : (ja ? "Enter で確定" : "Press Enter to confirm");

  const guidance = !model
    ? (ja ? "箱や注文履歴にある製品の型番を確認してください。" : "Check the product code on the box or order before choosing.")
    : done
    ? (ja ? "練習完了。消したのは最後の1文字だけです。実機には何も送っていません。" : "You replaced just the last letter. This practice stayed in the browser.")
    : phase === 1
    ? (ja ? "わざと D の隣の F を使います。後で LED に直しましょう。" : "Use F, the key beside D. You’ll fix the typo in the next step.")
    : phase === 2
    ? (ja ? "右上の ⌫ でカーソルの左の1文字だけを消し、LE を残します。" : "Backspace sits at the top right. It removes the letter before the cursor and leaves LE.")
    : key === "D"
    ? (ja ? "上から3段目、F の左にある D を押してください。" : "Find D on the third row, just left of F.")
    : (ja ? "練習用の画面に LED と表示されたら、Enter を押します。" : "Check that the little screen reads LED, then confirm the line.");

  return (
    <section className={s.lesson} data-cardputer={model?.id ?? "unknown"} data-cardputer-step={index}
      aria-label={ja ? "Cardputer のキー入力練習" : "Cardputer typing exercise"}>
      <div className={s.choose}>
        <div className={s.models} role="group" aria-label={ja ? "本体の型番" : "Cardputer model"}>
          {cardputerModels.map(item => (
            <button key={item.id} type="button" aria-pressed={model === item}
              data-cardputer-model={item.id} onClick={() => select(item)}>
              <img src={item.preview} alt="" width="64" height="48" />
              <span>{item.version}<small>{item.sku}</small></span>
            </button>
          ))}
        </div>
        <p>{ja
          ? "箱の型番を確認。どちらも Stamp-S3A を搭載し、キーの配線が異なります。"
          : "Match the code on the box. These Stamp-S3A models have different keyboard wiring."}{" "}
          <a href={root + compare}>{ja ? "2機種を比較" : "Compare both"}</a>
        </p>
      </div>

      <div className={s.desk}>
        <div className={s.task}>
          <div className={s.progress}>
            <span aria-hidden="true">{[1, 2, 3].map(n =>
              <i key={n} data-where={done || n < phase ? "past" : n === phase ? "now" : "later"} />)}</span>
            {ja ? "手順 " + phase + " / 3" : "Step " + phase + " of 3"}
          </div>
          <div aria-live="polite" aria-atomic="true">
            <h2 data-finished={done}>{prompt}</h2>
            <p>{guidance}</p>
            {model && key && <p id="cardputer-cue" className={s.cue} data-retry={retry}>
              {line && <span className="sr-only">{ja ? "画面 " : "Display "}{line}. </span>}
              {retry ? (ja ? "もう一度" : "Try again with") : (ja ? "次のキー" : "Next key")}{" "}
              <strong>{keyName(key, ja)}</strong>
            </p>}
          </div>
        </div>

        {model && <div className={s.practice}>
          <div className={s.pad + " ph-no-capture ph-mask"} data-cardputer-keyboard data-private
            role="group" tabIndex={0} ref={pad} onKeyDown={onKeyDown}
            aria-label={ja ? "練習用キーボード" : "Practice keyboard"}
            aria-describedby={done ? "cardputer-help" : "cardputer-cue cardputer-help"}>
            {/* The full layout shows where each real key sits. Its large controls
                below offer the same practice with generous targets at every width. */}
            <div className={s.case} aria-hidden="true" onClick={e => {
              pad.current?.focus({ preventScroll: true });
              const label = (e.target as Element).closest<HTMLElement>("[data-map-key]")?.dataset.mapKey;
              if (label) press(label);
            }}>
              <div className={s.face}>
                <div className={s.mark}>CARDPUTER<b>{model.version}</b><i /></div>
                <div className={s.lcd} data-finished={done}>
                  <span>{done ? (ja ? "確定" : "OK") : (ja ? "練習" : "EDIT")}</span>
                  <div><span data-cardputer-display>{line}</span>{!done && <i />}</div>
                </div>
                <span className={s.dot} />
                <div className={s.module}>Stamp-S3A<small>ESP32-S3</small></div>
              </div>
              <div className={s.map}>
                {cardputerKeys.flat().map(name => (
                  <span key={name} data-map-key={name} data-next={key === name}
                    data-short={name === "Ctrl" || name === "Opt" || name === "Alt" || name === "Esc"}>
                    {labels[name] ?? name}
                  </span>
                ))}
              </div>
            </div>
            <div className={s.keys}>
              {practiceKeys.map(name => (
                <button type="button" key={name} data-cardputer-key={name} data-next={key === name}
                  aria-label={ja && labels[name] ? keyName(name, ja) + " (" + name + ")" : undefined}
                  aria-keyshortcuts={done ? undefined : name}
                  disabled={done} onClick={e => {
                    if (e.detail !== 0) pad.current?.focus({ preventScroll: true });
                    press(name);
                  }}>
                  {labels[name] && <span aria-hidden="true">{labels[name]}</span>}
                  {keyName(name, ja)}
                </button>
              ))}
            </div>
          </div>
          <div className={s.tools}>
            <p id="cardputer-help">{done
              ? (ja ? "練習画面に LED と表示されました。" : "The practice display now reads LED.")
              : (ja ? "オレンジ色のキーをタップするか、図を選択して英数キーで入力します。"
                : "Tap the highlighted key or focus the keyboard illustration and type.")}</p>
            <button type="button" data-cardputer-restart onClick={restart}>
              {done ? (ja ? "もう一度" : "Try again") : (ja ? "最初から" : "Restart")}
            </button>
          </div>
        </div>}

        {model && <CardputerHandoff model={model} locale={locale} phase={phase} done={done} />}
      </div>

      {model && <div className={s.notes}>
        <details>
          <summary>{ja ? "キーが反応しないとき" : "Keys not responding?"}</summary>
          <p>{ja
            ? "練習では色の付いたキーを順番に押します。英数入力に切り替えるか、画面の大きなキーを使ってください。"
            : "Practice accepts the highlighted key at each step. Switch to Latin letters or use the large buttons."}</p>
          <p>{ja
            ? model.sku + " のキー読み取り回路は " + model.scanner + " です。実機では SDK の対象が " + model.target + " か確認してください。別の型番のファームウェアは使わないでください。"
            : model.sku + " uses " + model.scanner + " for the keyboard. For a real board, check that the Muse SDK target is " + model.target + ". Keep each model’s firmware separate."}</p>
        </details>
        <div className={s.sources}>
          <a href={"https://docs.m5stack.com/" + locale + "/core/" + model.docs}>
            {ja ? "M5Stack 公式仕様" : "M5Stack specs"} ↗</a>
          <a href={inputExample}>{ja ? "M5Stack 入力サンプル" : "M5Stack typing example"} ↗</a>
          <a href={sdk + model.target + "-port"}>{ja ? "Muse SDK 設定手順" : "Muse SDK setup"} · {model.version} ↗</a>
        </div>
      </div>}
    </section>
  );
}

export function CardputerHandoff({ model, locale, phase, done }: {
  model: Model;
  locale: Props["locale"];
  phase: number;
  done: boolean;
}) {
  const ja = locale === "ja";
  const root = ja ? "/ja" : "";
  return (
    <div className={s.handoff}>
      <h3>{ja ? "実機の " : "On your "}{model.sku}</h3>
      <p>{ja
        ? "この入力練習はブラウザー専用です。Muse ではスペース長押しで話し、Enter でペアリングを確定します。文字でのチャットには対応していません。"
        : "This typing exercise runs in your browser. In Muse, hold Space to talk and press Enter to confirm pairing. Typed chat is unavailable."}</p>
      <div className={s.drawings}>
        <a href={root + "/models/" + model.id + "#drawing=" + model.keys}
          onClick={() => lessonEvent("cardputer", model.id, locale, "inspect", phase)}>
          {ja ? "キーの分解図" : "Inspect the keys"} ↗</a>
        <a href={root + "/models/" + model.id + "#drawing=" + model.lcd}
          onClick={() => lessonEvent("cardputer", model.id, locale, "inspect", phase)}>
          {ja ? "液晶の分解図" : "Inspect the LCD"} ↗</a>
      </div>
      <p className={s.warning}>{ja
        ? "Muse は実験的な対応です。書き込み前に元のファームウェア 8 MB をバックアップし、復旧手順を確認してください。"
        : "Muse support is experimental. Back up the original 8 MB firmware and review recovery before flashing."}</p>
      {model.version === "ADV" ? <div className={s.plans}>
        {done && <div data-cardputer-save={model.id}>
          <StartBuildButton deviceId={model.id} source="build_page" entrySurface="hardware_lesson"
            locale={locale} className={s.cta} label={ja ? "ADV の手順を保存" : "Save the ADV checklist"}
            busyLabel={ja ? "保存中…" : "Saving…"} />
        </div>}
        <a className={done ? s.secondary : s.cta} href={root + "/build/" + model.id}
          onClick={() => lessonEvent("cardputer", model.id, locale, "plan", phase)}>
          {ja ? "ADV の製作プラン" : "Open the ADV build plan"} →</a>
        {ja && <a className={s.secondary} href="/ja/resources/cardputer-adv-muse#backup">バックアップ手順</a>}
      </div> : <a className={s.cta} href={root + "/devices/" + model.id}
        onClick={() => lessonEvent("cardputer", model.id, locale, "inspect", phase)}>
        {ja ? "v1.1 の機種情報" : "Open the v1.1 reference"} →</a>}
    </div>
  );
}
