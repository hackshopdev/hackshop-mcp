"use client";

import { partNameJa } from "@/app/(en)/tools/_components/UtilitiesParts";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { pickerAlternatives, type PickerMatch } from "@/lib/tools/picker-alternatives";
import { CopyButton } from "@/components/CopyButton";
import { ProductTile } from "@/components/ProductTile";
import { StartBuildButton } from "@/components/StartBuildButton";
import { JapanListing } from "@/components/japanese/JapanListing";
import { StockPill } from "@/components/StockPill";
import ui from "@/components/ui.module.css";
import { track } from "@/lib/analytics";
import { PlanRequestError, featureGaps, needLabel, pathOf, requestPlan, type PlanPick, type PlanResponse } from "@/lib/plan-api";
import { BOARD_PRICES, BOARD_PRICES_CHECKED_LABEL } from "@/lib/tools/board-prices";
import {
  INTAKE_STEPS,
  answersToQuery,
  firstMissingStep,
  isComplete,
  optionFor,
  parseAnswers,
  pickerLink,
  planRequestFor,
  type IntakeAnswers,
  type IntakeStepId,
} from "@/lib/tools/intake";
import { displayTier } from "@/lib/ui/labels";
import { formatUsd } from "@/lib/tools/sources";
import { questionLabels as questions, optionLabels as choices, gapJa, needsJa, warningSummaryJa } from "@/lib/japanese/PlannerCopy";
import shared from "../tools.module.css";
import styles from "./picker.module.css";

export interface PartsInfo {
  usd: number;
  names: string[];
}

type PickWithTotal = PlanPick & { est_total_usd?: number | null };
type Status = "quiz" | "loading" | "done" | "error";

const STEP_COUNT = INTAKE_STEPS.length;

const shortChoiceJa: Record<string, string> = {
  pocket: "ポケット", desk: "卓上", wall: "壁・冷蔵庫", hidden: "隠して設置",
  voice: "音声入力", touch: "タッチ操作", "light-button": "家庭内LAN",
  camera: "カメラ", "air-quality": "空気質", none: "センサー不要",
};

export function BoardPicker({
  parts,
  boardPages,
  matches,
  locale = "en",
}: {
  locale?: "en" | "ja";
  matches: PickerMatch[];
  /** Required parts per device id, from the build plans. */
  parts: Record<string, PartsInfo>;
  /** /muse/<slug> per device id, when hackshop has a board page. */
  boardPages: Record<string, string>;
}) {
  const ja = locale === "ja";
  const [original, setOriginal] = useState<{ answers: IntakeAnswers; result: PlanResponse } | null>(null);
  const [answers, setAnswers] = useState<IntakeAnswers>({});
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState<Status>("quiz");
  const [result, setResult] = useState<PlanResponse | null>(null);
  const [limited, setLimited] = useState(false);
  const latest = useRef(0);
  const alertRef = useRef<HTMLDivElement | null>(null);
  const legendRef = useRef<HTMLLegendElement | null>(null);
  const resultsRef = useRef<HTMLHeadingElement | null>(null);
  const moveFocus = useRef(false);

  const syncUrl = (next: IntakeAnswers) => {
    try {
      const query = answersToQuery(next);
      const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
      window.history.replaceState(null, "", url);
    } catch {
      // URL sync is a nicety; ignore failures
    }
  };

  const runPlan = useCallback(async (finalAnswers: IntakeAnswers) => {
    const id = ++latest.current;
    setStatus("loading");
    setLimited(false);
    try {
      const plan = planRequestFor(finalAnswers);
      const data = await requestPlan({ ...plan, answers: { ...plan.answers } });
      if (latest.current !== id) return;
      setResult(data);
      setStatus("done");
      track("tool_result_shown", { tool: "muse_board_picker", locale, picks: data.picks.length, fit: data.fit ?? null });
    } catch (error) {
      if (latest.current !== id) return;
      const reason = error instanceof PlanRequestError ? error.reason : "network";
      setLimited(reason === "rate_limit");
      setStatus("error");
      track("tool_result_failed", { tool: "muse_board_picker", locale, reason });
    }
  }, [locale]);

  // Answers in the URL make results shareable: run straight away when complete.
  useEffect(() => {
    let fromUrl: IntakeAnswers = {};
    try {
      fromUrl = parseAnswers(new URLSearchParams(window.location.search));
    } catch {
      fromUrl = {};
    }
    if (Object.keys(fromUrl).length > 0) {
      setAnswers(fromUrl);
      if (isComplete(fromUrl)) {
        void runPlan(fromUrl);
      } else {
        setStep(firstMissingStep(fromUrl));
      }
    }
    return () => { latest.current++; };
  }, [runPlan]);

  useEffect(() => {
    if (!moveFocus.current || status === "loading") return;
    moveFocus.current = false;
    if (status === "quiz") legendRef.current?.focus();
    if (status === "done") resultsRef.current?.focus();
    if (status === "error") alertRef.current?.focus();
  }, [step, status, result]);

  const choose = (id: IntakeStepId, value: string) => {
    if (!optionFor(id, value)) return;
    track("board_picker_answer_selected", { locale, step: id, choice: value });
    const next = { ...answers, [id]: value } as IntakeAnswers;
    setAnswers(next);
    syncUrl(next);
    moveFocus.current = true;
    const missing = firstMissingStep(next);
    if (missing >= STEP_COUNT) {
      void runPlan(next);
    } else {
      const current = INTAKE_STEPS.findIndex((s) => s.id === id);
      setStep(current < STEP_COUNT - 1 && !next[INTAKE_STEPS[current + 1]!.id] ? current + 1 : missing);
    }
  };

  const edit = (index: number) => {
    // Keep an old response from replacing a newer choice.
    latest.current++;
    moveFocus.current = true;
    setOriginal(null);
    setStatus("quiz");
    setStep(index);
  };

  const startOver = () => {
    setOriginal(null);
    setAnswers({});
    setResult(null);
    syncUrl({});
    moveFocus.current = true;
    setStatus("quiz");
    setStep(0);
  };

  const applyAnswers = (next: IntakeAnswers) => {
    setAnswers(next);
    syncUrl(next);
    moveFocus.current = true;
    void runPlan(next);
  };
  // A comparison can fail, or the visitor may go offline. Keep one previous
  // result in component memory so Undo never needs another planner request.
  const restore = original && <button data-picker-restore="" type="button" className={ui.btnSecondary}
    onClick={() => {
      latest.current++;
      moveFocus.current = true;
      setAnswers(original.answers);
      syncUrl(original.answers);
      setResult(original.result);
      setLimited(false);
      setStatus("done");
      setOriginal(null);
      track("board_picker_answers_restored", { locale });
    }}>{ja ? "最初の回答に戻す" : "Restore my original answers"}</button>;

  const shown = result?.picks.slice(0, 3) ?? [];
  const fullMatch = result?.fit === "all" && shown.length > 0 && shown[0]?.fits_size !== false;
  const overLimit = shown.length > 0 && shown.every(pick => pick.within_budget === false);
  const alternatives = status === "done" && !fullMatch ? pickerAlternatives(answers, matches) : [];

  const current = INTAKE_STEPS[Math.min(step, STEP_COUNT - 1)]!;
  const displayIdea = ja
    ? INTAKE_STEPS.map(item => choices[answers[item.id] ?? ""]).filter(Boolean).join("、")
    : planRequestFor(answers).idea;
  const startHref = `${ja ? "/ja" : ""}/?${new URLSearchParams({
    idea: displayIdea,
    ...Object.fromEntries(Object.entries(answers).filter(([, v]) => Boolean(v))),
  }).toString()}#start`;

  return (
    <div className={`${shared.panel} ${styles.picker}`} data-testid="board-picker">
      <ol className={styles.progress} aria-label={ja ? "回答内容" : "Your answers"}>
        {INTAKE_STEPS.map((s, index) => {
          const chosen = optionFor(s.id, answers[s.id]);
          const active = status === "quiz" && index === step;
          return (
            <li key={s.id}>
              <button
                type="button"
                className={`${styles.progressItem} ${active ? styles.progressActive : ""} ${chosen ? styles.progressDone : ""}`}
                onClick={() => edit(index)}
                aria-current={active ? "step" : undefined}
                aria-label={ja ? `${index + 1}. ${questions[s.id]} ${chosen ? choices[chosen.value] : "未回答"}` : `Step ${index + 1}: ${s.question} ${chosen ? `Answer: ${chosen.label}. Change it.` : "Not answered yet."}`}
              >
                <span className={styles.progressNum}>{index + 1}</span>
                <span className={styles.progressText}>{ja ? (chosen ? choices[chosen.value] : questions[s.id]) : chosen ? chosen.label : s.question}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {status === "quiz" ? (
        <fieldset className={styles.step} key={current.id}>
          <legend ref={legendRef} tabIndex={-1} className={styles.question}>
            <span className={styles.stepCount}>
              {ja ? `質問 ${step + 1} / ${STEP_COUNT}` : `Step ${step + 1} of ${STEP_COUNT}`}
            </span>
            {ja ? questions[current.id] : current.question}
          </legend>
          <div className={styles.options}>
            {current.options.map((option) => {
              const selected = answers[current.id] === option.value;
              return (
                <button
                  type="button"
                  key={option.value}
                  className={`${styles.option} ${selected ? styles.optionSelected : ""}`}
                  aria-pressed={selected}
                  onClick={() => choose(current.id, option.value)}
                  data-option={`${current.id}:${option.value}`}
                >
                  <strong>{ja ? choices[option.value] : option.label}</strong>
                  {!ja && <span>{option.hint}</span>}
                </button>
              );
            })}
          </div>
          <div className={styles.stepNav}>
            {step > 0 ? (
              <button type="button" className={ui.btnSecondary} onClick={() => edit(step - 1)}>
                {ja ? "戻る" : "Back"}
              </button>
            ) : null}
            {isComplete(answers) ? (
              <button
                type="button"
                className={ui.btnPrimary}
                onClick={() => {
                  moveFocus.current = true;
                  void runPlan(answers);
                }}
              >
                {ja ? "候補を見る" : "Show my boards"}
              </button>
            ) : null}
          </div>
        </fieldset>
      ) : null}

      <div aria-live="polite" aria-busy={status === "loading"}>
        {status === "loading" ? <p className={styles.loading}>{ja ? "条件に合うボードを検索中…" : "Finding the boards that fit…"}</p> : null}
        {status === "error" ? (
          <div className={shared.notice} role="alert" ref={alertRef} tabIndex={-1}>
            <strong>{limited
              ? (ja ? "少し時間をおいてからもう一度お試しください。" : "Please wait a little before trying again.")
              : (ja ? "候補を取得できませんでした。" : "The planner is unavailable right now.")}</strong>{" "}
            {!limited && <button type="button" className={ui.btnSecondary} onClick={() => {
              moveFocus.current = true;
              void runPlan(answers);
            }}>{ja ? "もう一度試す" : "Try again"}</button>}{" "}
            {restore}{" "}
            <Link href={ja ? "/ja/muse#compare" : "/muse#compare"}>{ja ? "ボード一覧で比較する" : "Compare the boards instead"}</Link>
          </div>
        ) : null}
        {status === "done" && result ? (
          <div className={styles.results} data-picker-fit={result.fit}>
            <div className={styles.resultsHead}>
              <h2 ref={resultsRef} tabIndex={-1}>
                {fullMatch ? (ja ? "おすすめのボード" : "Your top picks")
                  : overLimit ? (ja ? "予算内の候補がありません" : "No match within budget")
                  : (ja ? "すべての条件には合いません" : "No exact match")}
              </h2>
              <div className={ui.actions}>
                <CopyButton className={`${ui.btnSecondary} ${ui.btnSmall}`}
                  text={pickerLink(answers, locale)}
                  label={ja ? "結果のリンクをコピー" : "Copy link to these results"}
                  copiedLabel={ja ? "コピーしました" : "Link copied"}
                  onCopied={() => track("board_picker_link_copied", { locale })} />
                <button type="button" className={`${ui.btnSecondary} ${ui.btnSmall}`} onClick={startOver}>
                  {ja ? "最初から選び直す" : "Start over"}
                </button>
              </div>
            </div>
            {!fullMatch && (
              <section data-fit-review="" className={styles.tradeoffs} aria-label={ja ? "条件の見直し" : "Review choices"}>
                {overLimit ? (
                  <p>{ja ? "元の条件では、必要な部品を含めると全候補が予算を超えます。" : "With your original choices, every board goes over budget once you add the required parts."}</p>
                ) : shown[0]?.fits_size === false ? (
                  <p>{ja ? `${shown[0].name} は選んだ場所には向きません。` : `${shown[0].name} does not fit your chosen location.`}</p>
                ) : null}
                {alternatives.length > 0 && <>
                  <h3>{ja ? "条件を変えて探す" : "Boards that fit with a change"}</h3>
                  <p>{ja ? "変更点だけを表示しています。選んだ後でも元に戻せます。" : "Review the changes below. You can undo any choice."}</p>
                  <div className={styles.options}>
                    {alternatives.map(option => (
                      <button type="button" className={styles.option} key={option.device}
                        data-picker-alternative={option.device} data-raises-budget={option.raised}
                        onClick={() => {
                          setOriginal({ answers, result });
                          track("board_picker_alternative_chosen", {
                            locale, device_id: option.device, changes: option.changes.length, revised_budget: option.raised,
                          });
                          applyAnswers(option.answers);
                        }}>
                        <strong>{option.name}</strong>
                        <span>{option.estimatedUsd === null
                          ? (ja ? "部品込みの価格は未確認" : "Total price unknown")
                          : ja ? "部品込みで約" + formatUsd(option.estimatedUsd) : "About " + formatUsd(option.estimatedUsd) + " with parts"}</span>
                        {option.changes.map(step => {
                          const label = (value?: string) => ja ? shortChoiceJa[value ?? ""] ?? choices[value ?? ""] : optionFor(step.id, value)?.label;
                          return <span key={step.id} data-change={step.id}>{label(answers[step.id])} <span>→ {label(option.answers[step.id])}</span></span>;
                        })}
                        <strong>{option.raised
                          ? (ja ? "予算を上げて比較する →" : "Compare at the higher budget →")
                          : (ja ? "この条件で比較する →" : "Compare these choices →")}</strong>
                      </button>
                    ))}
                  </div>
                </>}
                <button type="button" className={ui.btnSecondary} onClick={() => edit(overLimit ? STEP_COUNT - 1 : 0)}>
                  {overLimit ? (ja ? "予算だけを選び直す" : "Edit my budget") : (ja ? "回答を見直す" : "Review my answers")}
                </button>
              </section>
            )}
            {restore}
            {result.warnings?.map((warning) => (
              <div className={shared.notice} key={warning}>{ja ? <details><summary>{warningSummaryJa(warning)}</summary><p lang="en">{warning}</p></details> : warning}</div>
            ))}
            {result.notes?.map((note) => (
              <div className={styles.note} key={note}>{ja ? <details><summary>条件に関する補足（英語）</summary><p lang="en">{note}</p></details> : note}</div>
            ))}
            <div className={styles.picks}>
              {shown.map((pick, index) => (
                <PickCard
                  ja={ja}
                  key={pick.device_id}
                  pick={pick as PickWithTotal}
                  best={fullMatch && index === 0}
                  idea={displayIdea}
                  parts={parts[pick.device_id] ?? null}
                  boardPage={boardPages[pick.device_id] ?? null}
                />
              ))}
            </div>
            <p className={styles.fine}>
              {ja ? "米ドルの合計は本体と必要な部品の目安です。国内の税込価格は本体のみで、在庫は販売店ごとに異なります。" : <>{BOARD_PRICES_CHECKED_LABEL}. Board prices link to the seller. Totals add hackshop&apos;s estimate
              for the cable and parts each build needs.</>} <Link href={startHref}>{ja ? "プランナーで条件を調整" : "Refine this in the planner"}</Link>
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function PickCard({
  ja,
  pick,
  best,
  idea,
  parts,
  boardPage,
}: {
  ja: boolean;
  pick: PickWithTotal;
  best: boolean;
  idea: string;
  parts: PartsInfo | null;
  boardPage: string | null;
}) {
  const tier = displayTier(pick.tier ?? pick.tier_label, ja);
  const price = BOARD_PRICES[pick.device_id] ?? null;
  // Preserve the estimate used for the budget check, including cents.
  const allIn = pick.est_total_usd ?? (price && parts ? price.low + parts.usd : null);
  const partNames = parts?.names.length ? `the ${parts.names.join(" and ")}` : "the parts";
  return (
    <article className={`${styles.pick} ${best ? styles.pickBest : ""}`} data-testid="picker-pick">
      <ProductTile deviceId={pick.device_id} name={pick.name} className={styles.pickTile} />
      <div className={styles.pickBody}>
        <div className={ui.pillRow}>
          {best ? <span data-best-match="" className={ui.pillAccent}>{ja ? "最も条件に合う候補" : "Best match"}</span> : null}
          {tier ? <span className={ui.pill}>{tier}</span> : null}
          {pick.within_budget === true ? <span className={ui.pillOk}>{ja ? "予算内" : "Within budget"}</span> : null}
          {pick.within_budget === false ? <span className={ui.pillWarn}>{ja ? "予算超過" : "Over budget"}</span> : null}
          {pick.fits_size === false && <span className={ui.pillWarn} data-placement-gap="">
            {ja ? "設置場所が合いません" : "Placement mismatch"}
          </span>}
          <StockPill deviceId={pick.device_id} stock={pick.stock} ja={ja} />
        </div>
        <h3>{pick.name}</h3>
        <p className={styles.price}>
          {price ? (
            <>
              {ja ? "本体（米国価格）" : "Board"} <strong>{price.label}</strong> {ja ? "販売店" : "at"}{" "}
              <a href={price.source} target="_blank" rel="noopener noreferrer">
                {price.seller}
              </a>
            </>
          ) : (
            <>{ja ? "米国価格は未確認" : "Board price not checked"}</>
          )}
          {allIn !== null ? (
            <>
              {" "}
              · {ja ? "合計目安" : "about"} <strong data-picker-total="">{formatUsd(allIn)}</strong> {ja ? (parts?.names.length ? "（" + parts.names.map(partNameJa).join("、") + "込み）" : "") : "all-in with " + partNames}
            </>
          ) : null}
        </p>
        {ja && <JapanListing id={pick.device_id} surface="board_picker" />}
        {ja ? <details><summary>選定理由（英語の原文）</summary><p lang="en">{pick.why}</p></details> : <p className={styles.why}>{pick.why}</p>}
        {pick.needs_met && pick.needs_met.length > 0 ? (
          <ul className={styles.met} aria-label={ja ? "対応する条件" : "What it covers"}>
            {pick.needs_met.map((need) => (
              <li key={need}>✓ {ja ? needsJa[need] ?? need : needLabel(need)}</li>
            ))}
          </ul>
        ) : null}
        {featureGaps(pick).length > 0 ? <p className={styles.gaps}>{ja ? "条件との差：" + featureGaps(pick).map(gapJa).join("／") : "Missing: " + featureGaps(pick).join("; ")}</p> : null}
        <div className={styles.pickActions}>
          <StartBuildButton
            className={ui.btnPrimary}
            deviceId={pick.device_id}
            idea={idea}
            source="tool_board_picker"
            label={ja ? "この工作を保存" : "Start this build"}
            busyLabel={ja ? "保存中…" : "Starting…"}
          />
          <Link className={ui.btnSecondary} href={(ja ? "/ja" : "") + pathOf(pick.build_page_url)}>
            {ja ? "組み立て手順を見る" : "See the steps"}
          </Link>
          {boardPage ? (
            <Link className={styles.textLink} href={ja ? "/ja" + boardPage : boardPage}>
              {ja ? "ボードの詳細" : "Board details"}
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}
