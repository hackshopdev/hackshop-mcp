"use client";

import { useEffect, useId, useRef, useState } from "react";
import { StartBuildButton } from "@/components/StartBuildButton";
import { lessonEvent, type LessonAction } from "./events";
import { advance, axes, correction, INITIAL, LIMITS, move, NUDGE, restorePractice, stackId, TARGETS, type Axis, type Pose, type Practice } from "./stack-motion";
import { StackDiagram } from "./stack-diagram";
import type { StackView } from "./stack-scene";
import stage from "../stage.module.css";
import s from "./StackChan.module.css";

type Locale = "en" | "ja";
const sessionKey = "hackshop.lesson.stack-chan.v1";
const docs = "https://docs.m5stack.com/en/StackChan";
const product = "https://shop.m5stack.com/products/stackchan-kawaii-co-created-open-source-ai-desktop-robot";

function readAngle(axis: Axis, value: number, ja: boolean) {
  if (!value) return axis === "pan" ? (ja ? "正面 0°" : "Center 0°") : (ja ? "水平 0°" : "Level 0°");
  const direction = axis === "tilt" ? (ja ? "上" : "Up") : value > 0 ? (ja ? "右" : "Right") : (ja ? "左" : "Left");
  return direction + " " + Math.abs(value) + "°";
}

function Robot({ ja, pose, onSwitch }: { ja: boolean; pose: Pose; onSwitch: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<StackView | null>(null);
  const current = useRef(pose);
  const [mode, setMode] = useState<"loading" | "model" | "unavailable">("loading");
  const [diagram, setDiagram] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const show3d = mode === "model" && !diagram;

  useEffect(() => {
    current.current = pose;
    view.current?.setPose(pose);
  }, [pose]);
  useEffect(() => {
    const element = canvas.current;
    if (!element || !window.WebGL2RenderingContext || !window.ResizeObserver) {
      setMode("unavailable");
      return;
    }
    let active = true;
    import("./stack-scene").then(({ createStackView }) => {
      if (!active) return;
      view.current = createStackView(element, ok => {
        if (active) setMode(ok ? "model" : "unavailable");
      });
      view.current.setPose(current.current);
    }).catch(() => { if (active) setMode("unavailable"); });
    return () => {
      active = false;
      view.current?.dispose();
      view.current = null;
    };
  }, [attempt]);

  const status = mode === "loading" ? (ja ? "3Dを読み込み中" : "Loading 3D")
    : show3d ? "3D · K151" : (ja ? "関節の図" : "Joint diagram");
  return <div className={`${stage.studio} ${s.stage}`} data-stack-view={show3d ? "model" : "diagram"}>
    <div role="img" aria-label={[status, readAngle("pan", pose.pan, ja), readAngle("tilt", pose.tilt, ja)].join(" · ")}>
      <canvas key={attempt} ref={canvas} aria-hidden="true" style={{ visibility: show3d ? "visible" : "hidden" }} />
      {!show3d && <StackDiagram pose={pose} ja={ja} />}
    </div>
    <div className={s.toolbar}>
      <span>{status}</span>
      {mode !== "loading" && <button type="button" data-motion="view" onClick={() => {
        onSwitch();
        if (mode === "unavailable") {
          setDiagram(false);
          setMode("loading");
          setAttempt(value => value + 1);
        } else setDiagram(!diagram);
      }}>{mode === "unavailable" ? (ja ? "3Dを再試行" : "Retry 3D")
        : show3d ? (ja ? "関節の図を見る" : "See joints") : (ja ? "3Dに戻る" : "Show 3D")}</button>}
    </div>
  </div>;
}

function Joint({ axis, value, target, ja, onChange }: {
  axis: Axis; value: number; target?: number; ja: boolean; onChange: (value: number) => void;
}) {
  const id = useId();
  const pan = axis === "pan";
  const [min, max] = LIMITS[axis];
  const name = pan ? (ja ? "パン（左右）" : "Pan") : (ja ? "チルト（上下）" : "Tilt");
  const angle = readAngle(axis, value, ja);
  function arrow(delta: -1 | 1) {
    const left = delta === -1;
    const direction = pan ? (left ? "left" : "right") : (left ? "down" : "up");
    const label = ja ? ((pan ? (left ? "左" : "右") : (left ? "下" : "上")) + "に5度動かす")
      : ((pan ? "Turn " : "Tilt ") + direction + " 5°");
    return <button type="button" data-motion={axis + "-" + direction} aria-label={label}
      disabled={value === (left ? min : max)} onClick={() => onChange(value + delta * NUDGE)}>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
        style={{ transform: `rotate(${(pan ? 0 : -90) + (left ? 180 : 0)}deg)` }}>
        <path d="M4 12H20M13 5L20 12L13 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>;
  }
  return <div className={s.joint}>
    <div className={s.jointLabel}>
      <label htmlFor={id}>{name}</label>
      <span data-on-target={value === target}>{angle}</span>
    </div>
    <div className={s.control}>
      {arrow(-1)}
      <div className={s.rail}>
        {target !== undefined && <i aria-hidden="true"><span style={{ left: (target - min) / (max - min) * 100 + "%" }} /></i>}
        <input id={id} data-motion={axis} type="range" value={value} min={min} max={max} step={NUDGE}
          aria-valuetext={angle} onChange={e => onChange(e.currentTarget.valueAsNumber)} />
      </div>
      {arrow(1)}
    </div>
  </div>;
}

export function StackChan({ locale }: { locale: Locale; initialDevice: string }) {
  const [run, setRun] = useState(INITIAL);
  const [retry, setRetry] = useState(false);
  const attempted = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const headingId = useId();
  const { stage: index, pose, shown } = run;
  const step = Math.min(index + 1, TARGETS.length);
  const goal = TARGETS[index];
  const done = !goal;
  const missing = correction(run);
  const ja = locale === "ja";
  const t = (en: string, jp: string) => ja ? jp : en;
  const base = ja ? "/ja" : "";
  const event = (action: LessonAction) => lessonEvent("stack-chan", stackId, locale, action, step);

  useEffect(() => {
    try { setRun(restorePractice(sessionStorage.getItem(sessionKey))); } catch { /* Storage is optional. */ }
  }, []);
  function update(next: Practice) {
    setRun(next);
    setRetry(false);
    try { sessionStorage.setItem(sessionKey, JSON.stringify(next)); } catch { /* Keep in memory. */ }
  }
  function change(axis: Axis, value: number) {
    if (!attempted.current && !done) {
      attempted.current = true;
      event("attempt");
    }
    update({ ...run, pose: move(pose, axis, value) });
  }
  function changeStep(next: Practice) {
    attempted.current = false;
    update(next);
    requestAnimationFrame(() => {
      const node = title.current;
      node?.focus({ preventScroll: true });
      if (node && node.getBoundingClientRect().top < 76) node.scrollIntoView({ block: "start" });
    });
  }
  function next() {
    if (missing) {
      event("retry");
      setRetry(true);
      return;
    }
    if (!shown) event("correct");
    if (step === TARGETS.length) event("finish");
    changeStep(advance(run));
  }
  function show() {
    event("reveal");
    update({ ...run, pose: goal, shown: true });
    nextButton.current?.focus({ preventScroll: true });
  }
  const instruction = [
    t("Turn the head right", "画面の右を向かせる"),
    t("Look up", "上を向かせる"),
    t("Finish the nod", "うなずきを仕上げる"),
    t("Two joints, one nod", "2つの関節でうなずけました"),
  ][index];
  const prompt = [
    t("Turn the face 30° to the right of your screen. Keep it level.", "顔を水平に保ち、画面の右に30°回します。"),
    t("Keep the 30° turn. Tilt the face up 20°.", "右に30°向けたまま、顔を上に20°傾けます。"),
    t("Lower the face to 0° and keep looking 30° right.", "右に30°向けたまま、顔を水平の0°に戻します。"),
    t("The pan joint turned the head. The tilt joint raised and lowered it. Try your own moves below.", "左右に回すのがパン、上下に傾けるのがチルトです。自由に動かしてみましょう。"),
  ][index];
  const hint = done ? t("Before powering up, match the base and controller labels to the parts list.", "電源を入れる前に、台座と制御基板の型番を部品表と照合しましょう。")
    : !missing ? t("Pose matched. The feet stayed still.", "目標の角度になりました。台座は動いていません。")
    : retry ? (missing === "pan" ? t("Adjust pan to 30° right.", "パンを右30°に合わせます。")
      : goal.tilt ? t("Adjust tilt to 20° up.", "チルトを上20°に合わせます。") : t("Return tilt to level (0°).", "チルトを水平（0°）に戻します。"))
    : t("Use the arrows for 5° steps or drag the sliders to the marks.", "矢印で5°ずつ動かすか、スライダーを目印に合わせます。");

  return <section className={s.lesson} data-stack-lesson={stackId} data-step={done ? "done" : step} aria-labelledby={headingId}>
    <div className={s.grid}>
      <div className={s.question}>
        <div className={s.step}>
          <span aria-hidden="true">{TARGETS.map((_, i) => <i key={i} data-complete={i < index} data-current={i === index} />)}</span>
          {done ? t("Practice complete", "練習完了") : t(`Move ${step} of 3`, `動き ${step} / 3`)}
        </div>
        <h2 id={headingId} ref={title} tabIndex={-1}>{instruction}</h2>
        <p>{prompt}</p>
      </div>
      <div className={s.figure}>
        <Robot ja={ja} pose={pose} onSwitch={() => event("switch")} />
        <div className={s.caption}>{t("Practice model. Angles are relative to the front view. No commands go to a robot.", "正面を基準とした練習用の角度です。実機への指令は送りません。")}</div>
      </div>
      <div className={s.actions}>
        {axes.map(axis => <Joint key={axis} axis={axis} value={pose[axis]} target={goal?.[axis]} ja={ja} onChange={v => change(axis, v)} />)}
        <p role="status" aria-atomic="true" data-motion="feedback" data-kind={missing ? retry ? "retry" : "hint" : "matched"}>{hint}</p>
        <div className={s.buttons}>
          {done ? <>
            <StartBuildButton deviceId={stackId} source="build_page" entrySurface="hardware_lesson" locale={locale} projectName="StackChan K151"
              label={t("Save build", "製作プランを保存")} busyLabel={t("Saving…", "保存中…")}
              accessibleLabel={t("Save build for StackChan K151", "StackChan K151の製作プランを保存")} className={s.primary} />
            <a href={base + "/build/m5stack-stackchan"} data-motion="plan" onClick={() => event("plan")}>
              {t("Open plan", "手順を開く")}
            </a>
          </> : <button type="button" ref={nextButton} className={s.primary} data-motion="next" onClick={next}>
            {missing ? t("Check pose", "角度を確認") : step === TARGETS.length ? t("Finish", "完了") : t("Next move", "次の動きへ")}
          </button>}
          {!!missing && <button type="button" data-motion="show" onClick={show}>{t("Show me", "見本を見る")}</button>}
          <button type="button" data-motion="reset" onClick={() => { event("restart"); changeStep(INITIAL); }}>
            {done ? t("Practice again", "もう一度試す") : t("Restart", "最初から")}
          </button>
        </div>
      </div>
    </div>
    <div className={s.links}>
      <a href={base + "/models/m5stack-stackchan#drawing=pan-servo"} onClick={() => event("inspect")}>{t("Find the pan servo", "パン用サーボの位置")}</a>
      <a href={base + "/models/m5stack-stackchan#drawing=tilt-servo"} onClick={() => event("inspect")}>{t("Find the tilt servo", "チルト用サーボの位置")}</a>
      <a href={base + "/reverse-engineering/m5stack-stackchan-muse-body"} onClick={() => event("inspect")}>{t("StackChan setup guide →", "StackChanの設定手順 →")}</a>
    </div>
    <details className={s.note}>
      <summary>{t("What if the real robot doesn’t move?", "実機が動かないときは？")}</summary>
      <p>{t("On a K151 with factory firmware, place it on a firm, level surface. In Settings, select Servo Test and then Move To Home. Check that the screen returns upright between the feet. Keep your hands clear and never force a joint.",
        "工場出荷時のファームウェアを使うK151は、安定した水平な台に置きます。設定で「Servo Test」を選び、「Move To Home」を押します。画面が垂直になり、両足の中央に戻るか確認します。動作中は手を離し、関節を無理に回さないでください。")}</p>
      <p>{t("If it fails to center, stop the test and contact M5Stack. The virtual angles above are for practice only.", "中央に戻らない場合はテストを中止し、M5Stackに相談してください。上の角度は練習専用です。")}</p>
      <a href={docs}>{t("M5Stack servo test and safety notes ↗", "M5Stackのサーボテストと安全上の注意（英語）↗")}</a>
    </details>
    <a className={s.source} href={product}>{t("M5Stack K151 specifications ↗", "M5Stack K151公式仕様（英語）↗")}</a>
  </section>;
}
