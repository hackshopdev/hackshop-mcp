"use client";

import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { StartBuildButton } from "@/components/StartBuildButton";
import { selectedBoardQuery } from "@/lib/lessons/paths";
import { lessonEvent } from "./events";
import {
  choosePort, connectorGuide, firstStep, letters, nextPort, piBoard, piBoards,
  piQuestion, portAt, readStep, saveStep, type PiBoard, type PiId, type PiStep,
} from "./pi-ports";
import s from "./PiPorts.module.css";

type Locale = "en" | "ja";
type Steps = Partial<Record<PiId, PiStep>>;
const poster = (board: PiBoard) => "/renders/" + board.id + "/poster.webp";

function Arrow() {
  return <svg aria-hidden="true" className={s.arrow} viewBox="0 0 20 20" fill="none">
    <path d="M4 16 16 4M5 4h11v11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function feedback(board: PiBoard, step: PiStep, locale: Locale) {
  const { done, chosen, correct, locked } = piQuestion(board, step);
  const ja = locale === "ja";
  if (done) return {
    title: ja ? "端子の早見表" : "Your port guide",
    body: board.ports.map((port, i) => letters[i] + " · " + port.name[locale]).join("\n"),
  };
  const answer = board.ports[correct];
  if (!chosen || step.pin === null) return {
    title: ja ? "見分けるコツ" : "Look closely",
    body: answer.clue[locale],
  };
  const prefix = !locked ? (ja ? "もう一度。" : "Try again. ")
    : step.revealed ? (ja ? "答えは " : "Here it is. ") : (ja ? "正解です。" : "That’s it. ");
  return {
    title: prefix + letters[step.pin] + " · " + chosen.name[locale],
    body: chosen.detail[locale] + (locked ? "" : (ja ? "" : " ") + answer.hint[locale]),
  };
}

function PortZoom({ board, locale, step, onChoose }: {
  board: PiBoard; locale: Locale; step: PiStep; onChoose: (i: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const [index, setIndex] = useState(0);
  const ja = locale === "ja";
  const { locked } = piQuestion(board, step);
  const port = board.ports[index];
  const [x, y, width] = port.crop;

  function inspect(i: number) {
    setIndex(i);
    tabs.current[i]?.focus({ preventScroll: true });
  }
  function close() {
    dialog.current?.close();
    trigger.current?.focus({ preventScroll: true });
  }
  function open() {
    dialog.current?.showModal();
    inspect(step.pin ?? 0);
    lessonEvent("raspberry-pi", board.id, locale, "zoom", Math.min(step.round + 1, 3));
  }

  return <>
    <button ref={trigger} className={s.zoom} type="button" aria-controls={id} aria-haspopup="dialog"
      aria-label={ja ? "端子を拡大して見る" : "Zoom in on the ports"} onClick={open}>
      <svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round">
        <circle cx="10" cy="10" r="6.5" /><path d="M14.6 14.6 21 21 M7.2 10h5.6 M10 7.2v5.6" />
      </svg>
      {ja ? "拡大" : "Zoom"}
    </button>
    <dialog ref={dialog} className={s.dialog} id={id} aria-labelledby={id + "-title"} aria-describedby={id + "-note"}
      onKeyDown={event => {
        if (event.altKey || event.metaKey || event.ctrlKey || event.nativeEvent.isComposing) return;
        const letter = letters.findIndex(key => event.key.toUpperCase() === key);
        const next = event.key === "ArrowRight" ? (index + 1) % 3 : event.key === "ArrowLeft" ? (index + 2) % 3 : letter;
        if (next >= 0) {
          event.preventDefault();
          event.stopPropagation();
          inspect(next);
        }
      }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) close();
      }}>
      <div className={s.dialogHead}>
        <h3 id={id + "-title"}>{ja ? "端子 " + letters[index] + " の拡大図" : "Port " + letters[index] + " up close"}</h3>
        <button className={s.close} type="button" aria-label={ja ? "拡大図を閉じる" : "Close detail"} onClick={close}>×</button>
      </div>
      <div className={s.crop}>
        <img src={poster(board)} alt={letters[index] + ", " + port.position[locale]} draggable={false}
          style={{ width: 96000 / width + "%", left: 100 * (.5 - x / width) + "%", top: 100 * (.5 - y / (width * .6)) + "%" }} />
      </div>
      <p id={id + "-note"} className={s.zoomNote} role="status">
        {locked ? port.name[locale] + " · " + port.detail[locale] : port.position[locale]}
      </p>
      <div className={s.focusBar}>
        <div className={s.picker} role="group" aria-label={ja ? "ほかの端子を拡大する" : "See a different port"}>
          {letters.map((letter, i) => <button key={letter} type="button" aria-pressed={i === index}
            ref={node => { tabs.current[i] = node; }} onClick={() => inspect(i)}
            aria-label={ja ? "端子 " + letter + " を拡大" : "Inspect " + letter}>{letter}</button>)}
        </div>
        <button type="button" className={s.primary} onClick={() => {
          close();
          if (!locked) onChoose(index);
        }}>
          {locked ? (ja ? "閉じる" : "Done") : (ja ? letters[index] + " を選ぶ" : "Choose " + letters[index])}
        </button>
      </div>
    </dialog>
  </>;
}

export function PiPorts({ locale, initialDevice }: { locale: Locale; initialDevice: string }) {
  const [board, setBoard] = useState(() => piBoard(initialDevice));
  const [steps, setSteps] = useState<Steps>({});
  const [failed, setFailed] = useState<PiId | null>(null);
  const lesson = useRef<HTMLElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const answerText = useRef<HTMLParagraphElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const pins = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const ja = locale === "ja";
  const base = ja ? "/ja" : "";
  const step = steps[board.id] ?? firstStep;
  const { done, chosen, locked, kind } = piQuestion(board, step);
  const number = Math.min(step.round + 1, 3);
  const fallback = failed === board.id;
  const { title, body } = feedback(board, step, locale);
  const zero = board.id === "raspberry-pi-zero-2w";
  const question = done ? (ja ? "3つの端子を確認しました。" : "You’ve seen all three ports.")
    : step.round === 0 ? (ja ? "電源専用の端子はどれ？" : "Which port is for power?")
    : step.round === 1 ? (ja ? "画面はどの端子につなぐ？" : "Where does the display connect?")
    : zero ? (ja ? "USB OTGアダプターはどの端子に？" : "Which port takes a USB OTG adapter?")
    : (ja ? "USBキーボードをつなげるのは？" : "Where could a USB keyboard connect?");

  useEffect(() => {
    setSteps(Object.fromEntries(piBoards.map(model => [model.id, readStep(model)])));
  }, []);
  useEffect(() => {
    // The initial poster can fail before hydration installs the error handler.
    if (image.current?.complete && !image.current.naturalWidth) setFailed(board.id);
  }, [board.id]);

  useEffect(() => {
    const sync = () => {
      const query = selectedBoardQuery("/lessons/raspberry-pi", window.location.search);
      setBoard(piBoard(new URLSearchParams(query).get("device") ?? ""));
    };
    // Browser Back can restore a URL changed in place after server render.
    sync();
    window.addEventListener("popstate", sync);
    window.addEventListener("hackshop:lesson-device", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hackshop:lesson-device", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [initialDevice]);

  function select(model: PiBoard) {
    if (model.id === board.id) return;
    setBoard(model);
    setFailed(null);
    const url = new URL(window.location.href);
    url.searchParams.set("device", model.id);
    window.history.replaceState(null, "", url);
    window.dispatchEvent(new Event("hackshop:lesson-device"));
    lessonEvent("raspberry-pi", model.id, locale, "switch", Math.min((steps[model.id]?.round ?? 0) + 1, 3));
  }

  function update(next: PiStep) {
    saveStep(board, next);
    setSteps(previous => ({ ...previous, [board.id]: next }));
  }

  function choose(pin: number | "reveal") {
    const next = choosePort(board, step, pin);
    if (next === step) return;
    update(next);
    const right = piQuestion(board, next).kind === "right";
    if (pin !== "reveal" && step.pin === null) lessonEvent("raspberry-pi", board.id, locale, "attempt", number);
    lessonEvent("raspberry-pi", board.id, locale, next.revealed ? "reveal" : right ? "correct" : "retry", number);
    requestAnimationFrame(() => {
      const goal = right ? nextButton.current : answerText.current;
      if (right) nextButton.current?.focus({ preventScroll: true });
      if (goal && goal.getBoundingClientRect().bottom > window.innerHeight - 12) goal.scrollIntoView({ block: "nearest" });
    });
  }

  function advance() {
    const next = done ? firstStep : nextPort(board, step);
    update(next);
    if (done || next.round === 3) lessonEvent("raspberry-pi", board.id, locale, done ? "restart" : "finish", number);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      if (heading.current && (heading.current.getBoundingClientRect().top < 88 ||
          (next.round === 3 && window.innerWidth < 740))) heading.current.scrollIntoView({ block: "start" });
    });
  }

  function tapImage(event: MouseEvent<HTMLDivElement>) {
    if (locked || (event.target as Element).closest("button,dialog")) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const pin = portAt(board, bounds.width, bounds.height, event.clientX - bounds.left, event.clientY - bounds.top);
    if (pin >= 0) choose(pin);
  }

  function pickByKey(index: number) {
    pins.current[index]?.focus({ preventScroll: true });
    choose(index);
  }

  // A/B/C shortcuts only apply while the exercise is visible. Never intercept
  // shortcuts or characters intended for the site search, a dialog or a form.
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (locked || event.defaultPrevented || event.isComposing || event.repeat ||
          event.altKey || event.ctrlKey || event.metaKey || !lesson.current) return;
      const index = letters.findIndex(key => event.key.toUpperCase() === key);
      if (index < 0 || document.querySelector("dialog[open], [role=dialog][aria-modal=true]")) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable ||
          target.closest("input,textarea,select,[role=textbox]") ||
          (target !== document.body && !lesson.current.contains(target)))) return;
      const pin = pins.current[index]?.getBoundingClientRect();
      if (!pin || pin.bottom <= 0 || pin.top >= window.innerHeight) return;
      event.preventDefault();
      pickByKey(index);
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  });

  const inspect = () => lessonEvent("raspberry-pi", board.id, locale, "inspect", number);
  const mark = (i: number) => step.pin !== i ? undefined : locked ? "ok" : "miss";
  return <section ref={lesson} className={s.lesson} data-pi-ports={board.id} data-pi-step={done ? "review" : number}
    aria-labelledby={id + "-name"}>
    <div className={s.modelRow}>
      <strong className={s.name} id={id + "-name"}>{board.name}</strong>
      <div className={s.picker} role="group" aria-label={ja ? "基板を選択" : "Choose your board"}>
        {piBoards.map(model => <button key={model.id} type="button" data-model={model.id}
          aria-pressed={model.id === board.id} onClick={() => select(model)}
          aria-label={model.name + (steps[model.id]?.round === 3 ? (ja ? "・確認済み" : " · reviewed") : "")}>
          {model.short}
        </button>)}
      </div>
    </div>
    <div className={s.grid}>
      <div className={s.question}>
        <div className={s.step}>
          <span className={s.progress} aria-hidden="true">
            {letters.map((letter, i) => <i key={letter}
              data-state={i < step.round || (i === step.round && locked) ? "done" : i === step.round ? "current" : undefined} />)}
          </span>
          {done ? (ja ? "端子をおさらい" : "All three ports") : (ja ? "端子 " + number + " / 3" : "Port " + number + " of 3")}
        </div>
        <h2 id={id + "-question"} ref={heading} tabIndex={-1}>{question}</h2>
        <p id={id + "-prompt"}>{done
          ? (ja ? "実機の型番を確かめてから、手順に進みましょう。" : "Check the printed model on your own board before using the guide.")
          : (ja ? "A・B・Cから選択。実機は不要です。" : "Choose A, B or C. No hardware needed.")}</p>
      </div>
      <div className={s.plate} role="group" data-fallback={fallback || undefined} aria-labelledby={id + "-question"}
        aria-describedby={id + "-prompt"} onClick={fallback ? undefined : tapImage}>
        {fallback ? <p>{ja ? "図の代わりに端子の説明から選べます。" : "Use these port descriptions while the illustration is unavailable."}</p> : <>
          <img key={board.id} ref={image} className={s.poster} width={960} height={720} src={poster(board)} draggable={false}
            alt={board.name + (ja ? "のイラスト。3か所の端子に印があります。" : " illustration with three marked ports")}
            onError={() => setFailed(board.id)} />
          <svg className={s.wires} aria-hidden="true" viewBox="0 0 960 720">
            {board.ports.map(({ pin: [cx, cy, x, y] }, i) => {
              const d = "M" + cx + " " + cy + "L" + x + " " + y;
              return <g key={i} data-mark={mark(i)}>
                <path className={s.under} d={d} /><path d={d} /><circle cx={x} cy={y} r={11} />
              </g>;
            })}
          </svg>
        </>}
        {board.ports.map(({ pin: [cx, cy], position }, i) =>
          <button key={i} type="button" ref={node => { pins.current[i] = node; }} className={s.pin}
            data-pin={letters[i]} data-mark={mark(i)} aria-pressed={step.pin === i} aria-disabled={locked}
            aria-label={letters[i] + ", " + position[locale]} aria-keyshortcuts={letters[i]}
            style={{ left: cx / 9.6 + "%", top: cy / 7.2 + "%" }} onClick={() => choose(i)}>
            {letters[i]}{fallback && " · " + position[locale]}
          </button>)}
        {!fallback && <PortZoom key={board.id} board={board} locale={locale} step={step} onChoose={pickByKey} />}
      </div>
      <div className={s.feedback}>
        <div className={s.answer} role="status" aria-atomic="true" data-answer={kind}>
          <h3>{title}</h3>
          <p ref={answerText}>{body}</p>
        </div>
        <div className={s.actions} data-pi-save={done ? board.id : undefined}>
          {done && <StartBuildButton key={board.id} deviceId={board.id} source="start_top:muse-on-a-raspberry-pi"
            entrySurface="hardware_lesson" locale={locale} className={s.primary}
            label={ja ? "製作手順を保存" : "Save this checklist"}
            accessibleLabel={ja ? board.name + "の製作手順を保存" : "Save this checklist for " + board.name}
            busyLabel={ja ? "保存中…" : "Saving…"} />}
          {done ? <button type="button" className={s.link} data-pi-action="restart" onClick={advance}>
            {ja ? "もう一度試す" : "Practice again"}</button>
            : locked ? <button type="button" className={s.primary} ref={nextButton} data-pi-action="next" onClick={advance}>
              {number === 3 ? (ja ? "早見表を見る" : "Review the ports") : (ja ? "次の端子へ" : "Next port")}</button>
            : <button type="button" className={s.link} data-pi-action="reveal" onClick={() => choose("reveal")}>
              {ja ? "答えを見る" : "Show the answer"}</button>}
        </div>
        {(chosen || done) && <a className={s.drawing} onClick={inspect}
          href={base + "/models/" + board.id + "#drawing" + (chosen ? "=" + chosen.part : "")}>
          {step.pin === null ? (ja ? "すべての部品を見る" : "See every part")
            : (ja ? "分解図で" + letters[step.pin] + "を確認" : "See " + letters[step.pin] + " in the drawing")} <Arrow />
        </a>}
      </div>
      <div className={s.caption}>
        <span>{ja ? "Hackshopの3Dイラスト" : "Hackshop 3D illustration"}</span>
        <a href={base + "/gallery#view=" + board.id} onClick={inspect}>{ja ? "3Dで回す" : "Rotate in 3D"} <Arrow /></a>
      </div>
    </div>
    <div className={s.more}>
      <p>{board.identify[locale]}</p>
      <a data-pi-plan={board.id} href={base + "/build/" + board.id}
        onClick={() => lessonEvent("raspberry-pi", board.id, locale, "plan", number)}>
        {ja ? board.short + "の製作プラン" : board.short + " build plan"} <Arrow />
      </a>
      <a href={base + "/tools/does-my-board-run-muse"}>{ja ? "別の機種を探す" : "Different board?"} <Arrow /></a>
      <a href={base + "/resources/muse-on-a-raspberry-pi#setup"}>{ja ? "設定手順を読む" : "Pi setup guide"} <Arrow /></a>
    </div>
    <div className={s.sources}>
      <a href={connectorGuide}>{ja ? "接続ガイド（英語）" : "Connector guide"}</a>
      <a href={board.official}>{ja ? "公式の製品仕様（英語）" : "Raspberry Pi specifications"}</a>
      <button type="button" data-pi-action="print" onClick={() => window.print()}>{ja ? "早見表を印刷" : "Print port guide"}</button>
      <p>{ja ? "練習の進み具合はこのタブだけに残ります。実機の診断や製作手順へのチェックは行いません。"
        : "Practice progress stays in this tab. The exercise never tests your hardware or checks off real build steps."}</p>
    </div>
    <div className={s.paper}>
      <h2>{board.name}</h2>
      <ol type="A">{board.ports.map(port =>
        <li key={port.part}><strong>{port.name[locale]}</strong> — {port.detail[locale]}</li>)}</ol>
      <p>{board.identify[locale]}</p>
      <p>{ja ? "Hackshopのイラストです。実機と公式仕様もご確認ください。"
        : "Illustration by Hackshop. Check your own board and the official specifications."}</p>
      <p>{board.official}</p>
      <p>{"https://www.hackshop.dev" + base + "/models/" + board.id + "#drawing"}</p>
    </div>
  </section>;
}
