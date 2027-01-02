"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { readDraftOptions, saveDraftOptions } from "@/lib/projects/local";
import { draftSummary, isGeneratedSummary } from "@/lib/ui/draft-summary";
import { boardAgentPrompt, japanesePlanPrompt, SITE_URL } from "@/lib/agent-prompts";
import { boardPromptJa, gapJa, japanesePlanFields, needsJa, optionLabels, plannerExamplesJa, questionLabels, noteSummaryJa, warningSummaryJa } from "@/lib/japanese/PlannerCopy";
import { boardPath } from "@/lib/board-slugs";
import {
  featureGaps,
  needLabel,
  pathOf,
  requestPlan,
  PlanRequestError,
  type PlanBuildGuide,
  type PlanDevice,
  type PlanPick,
  type PlanResponse,
  type PlanUseCase,
} from "@/lib/plan-api";
import { parseDifficulty, type Difficulty } from "@/lib/ui/difficulty";
import {
  cleanAnswers,
  hasAnswers,
  ideaFromAnswers,
  INTAKE_QUESTIONS,
  intakeFromSearchParams,
  planInputFromAnswers,
  type IntakeAnswers,
  type IntakeQuestionId,
} from "@/lib/ui/intake";
import { humanNote, displayTier } from "@/lib/ui/labels";
import { boardAndTotalLabel } from "@/lib/ui/price";
import { useProjectSave } from "@/lib/ui/use-project-save";
import { DifficultyBadge } from "./DifficultyBadge";
import { ProductTile } from "./ProductTile";
import { StartBuildButton } from "./StartBuildButton";
import { JapanListing } from "./japanese/JapanListing";
import { StockPill } from "./StockPill";
import { TellMyAgent } from "./TellMyAgent";
import styles from "./GadgetPlanner.module.css";
import ui from "./ui.module.css";

export const PLANNER_EXAMPLES = [
  "A desk gadget I can talk to",
  "Show the family calendar on the fridge",
  "Warn me when the air gets stuffy",
  "A pocket remote for Muse",
  "Let Muse manage my home server",
  "The cheapest way to start",
];

type Status = "idle" | "loading" | "done" | "error";

type UseBoard = (deviceId: string, method?: "named" | "planner") => void;

export function GadgetPlanner({
  source,
  mode = "start",
  initialIdea = "",
  draftProjectId,
  onEdit,
  readQuery = false,
  autoRun = false,
  onUseBoard,
  heading,
  subhead,
  locale = "en",
  difficulties,
}: {
  source: string;
  mode?: "start" | "attach";
  initialIdea?: string;
  draftProjectId?: string;
  onEdit?: (text: string) => void;
  readQuery?: boolean;
  locale?: "en" | "ja";
  autoRun?: boolean;
  onUseBoard?: UseBoard;
  heading?: string;
  subhead?: string;
  /** Board difficulty by device id, for picks the planner returns without one. */
  difficulties?: Record<string, Difficulty>;
}) {
  const router = useRouter();
  const ja = locale === "ja";
  const idBase = useId();
  const [draft, setDraft] = useState(initialIdea);
  const idea = onEdit ? initialIdea : draft;
  const setIdea = onEdit ?? setDraft;
  const [restored] = useState(() => draftProjectId ? readDraftOptions(draftProjectId) : { answers: {}, generated: false });
  const [answers, setAnswers] = useState<IntakeAnswers>(restored.answers);
  const [generated, setGenerated] = useState(() => isGeneratedSummary(initialIdea, restored));
  const [filterError, setFilterError] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<PlanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ideaSave = useProjectSave<"failed">();
  const saving = ideaSave.status === "saving";
  const ranQuery = useRef(false);
  const submitted = useRef(0);
  const latestRequest = useRef(0);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const run = async (
    nextIdea: string = idea,
    nextAnswers: IntakeAnswers = answers,
    trigger: "manual" | "automatic" | "prefill" | "refine" | "example" = "manual",
  ) => {
    const text = nextIdea.trim();
    const clean = cleanAnswers(nextAnswers);
    const chips = Object.keys(clean).length;
    const requestId = ++latestRequest.current;
    if (text.length < 3 && chips === 0) {
      setStatus("idle");
      setResult(null);
      return;
    }
    setStatus("loading");
    setError(null);
    const fromAnswers = planInputFromAnswers(clean);
    const fields = ja ? japanesePlanFields(text, fromAnswers) : fromAnswers;
    const context = { trigger, locale: ja ? "ja" : "en", cta_surface: source, run_number: Math.min(++submitted.current, 99) };
    const started = performance.now();
    const outcome = () => ({ ...context, elapsed_ms: Math.round(performance.now() - started) });
    track("plan_submitted", {
      ...context,
      has_budget: fields.budget_usd !== undefined,
      has_text: text.length >= 3,
      answers: chips,
    });
    try {
      const data = await requestPlan({
        idea: text.length >= 3 ? text : ideaFromAnswers(clean),
        ...fields,
      });
      if (!resultsRef.current) return;
      if (requestId !== latestRequest.current) {
        track("plan_superseded", outcome());
        return;
      }
      setResult(data);
      setStatus("done");
      track("plan_results_shown", {
        fit: data.fit ?? null,
        picks: data.picks.length,
        intake_complete: data.intake?.complete ?? false,
        ...outcome(),
      });
      if (trigger !== "automatic") window.requestAnimationFrame(() => {
        if (requestId !== latestRequest.current) return;
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    } catch (err) {
      if (!resultsRef.current) return;
      if (requestId !== latestRequest.current) {
        track("plan_superseded", outcome());
        return;
      }
      track("plan_failed", { ...outcome(), reason: err instanceof PlanRequestError ? err.reason : "network" });
      setError((err as Error).message);
      setStatus("error");
    }
  };

  useEffect(() => {
    if (!autoRun || ranQuery.current) return;
    if (initialIdea.trim().length < 3 && !hasAnswers(restored.answers)) return;
    ranQuery.current = true;
    void run(initialIdea, restored.answers, "automatic");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun]);

  // /?idea=…&size=…&interaction=…&sensing=…&budget=…#start pre-fills the
  // idea box and the chips, then runs the planner.
  useEffect(() => {
    if (!readQuery || ranQuery.current) return;
    ranQuery.current = true;
    try {
      const prefill = intakeFromSearchParams(new URLSearchParams(window.location.search));
      if (prefill.idea) setIdea(prefill.idea);
      if (hasAnswers(prefill.answers)) setAnswers(prefill.answers);
      if (prefill.idea.trim().length >= 3 || hasAnswers(prefill.answers)) {
        track("plan_prefilled", { answers: Object.keys(prefill.answers).length, cta_surface: source });
        void run(prefill.idea, prefill.answers, "prefill");
      }
    } catch {
      // ignore malformed URLs
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readQuery]);

  const savedIdea = idea.trim() || draftSummary(answers, locale);

  const saveIdea = async () => {
    const text = savedIdea;
    if (text.length < 3 || saving || !ideaSave.current()) return;
    ideaSave.setStatus("saving");
    try {
      const { createIdeaProject } = await import("@/lib/projects/build");
      if (!ideaSave.current()) return;
      const project = createIdeaProject({ idea: text, source: `idea_${source}` });
      const saved = await ideaSave.save(project);
      if (!saved || !ideaSave.current()) return;
      if (!saved.persisted) throw new Error("storage_unavailable");
      const kept = !hasAnswers(answers) || saveDraftOptions(saved.project.id, { answers, generated: !idea.trim() });
      track("idea_saved", { locale, answers: chipCount, has_text: !!idea.trim(), filters_saved: kept && chipCount > 0 });
      router.push(`${ja ? "/ja" : ""}/projects/${saved.project.id}`);
    } catch {
      if (!ideaSave.current()) return;
      track("idea_save_failed", { cta_surface: source });
      ideaSave.setStatus("failed");
    }
  };

  function refine(next: IntakeAnswers) {
    setAnswers(next);
    // A generated brief should keep up with the controls. A typed brief is independent.
    const text = generated ? draftSummary(next, locale) : idea;
    if (generated) setIdea(text);
    if (draftProjectId && ideaSave.current()) setFilterError(!saveDraftOptions(draftProjectId, { answers: next, generated }));
    if (status !== "idle") void run(text, next, "refine");
  }

  const choose = (questionId: IntakeQuestionId, value: string) => {
    const next = { ...answers };
    if (next[questionId] === value) delete next[questionId];
    else next[questionId] = value;
    track("plan_question_answered", {
      question: questionId,
      option: next[questionId] ?? "cleared",
      cta_surface: source,
    });
    refine(next);
  };

  const chipCount = Object.keys(cleanAnswers(answers)).length;
  const canSubmit = (idea.trim().length >= 3 || chipCount > 0) && status !== "loading";

  const intake = (
    <fieldset className={styles.intake}>
      <legend className={ui.srOnly}>{ja ? "用途についての質問（すべて任意）" : "A few quick questions, all optional"}</legend>
      {INTAKE_QUESTIONS.map((question) => (
        <div
          className={styles.question}
          role="group"
          aria-labelledby={`${idBase}-${question.id}`}
          key={question.id}
          data-intake-question={question.id}
        >
          <span className={styles.questionLabel} id={`${idBase}-${question.id}`}>
            {ja ? questionLabels[question.id] : question.question}
          </span>
          <div className={styles.chipRow}>
            {question.options.map((option) => {
              const selected = answers[question.id] === option.value;
              return (
                <button
                  type="button"
                  key={option.value}
                  className={`${styles.chip} ${selected ? styles.chipOn : ""}`}
                  aria-pressed={selected}
                  data-value={option.value}
                  onClick={() => choose(question.id, option.value)}
                >
                  {selected ? <span aria-hidden="true">✓ </span> : null}
                  {ja ? optionLabels[option.value] ?? option.label : option.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </fieldset>
  );

  return (
    <div className={styles.planner}>
      <div className={styles.head}>
        <h2>{heading ?? (ja ? "作りたいものに合うボードを探す" : "Find your board")}</h2>
        <p>{subhead ?? (ja ? "使う場所や欲しい機能を選んでください。すべての質問に答える必要はありません。候補を比べて、部品と手順を保存できます。" : "Answer a few quick questions, describe the gadget, or both. We'll pick boards that can do it, then save it to My builds.")}</p>
      </div>

      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) void run();
        }}
      >
        {mode === "attach" ? (
          <details className={styles.filters}>
            <summary>
              {ja ? "機能や予算で絞り込む" : "Features and budget"}
              {chipCount > 0 ? ` (${chipCount})` : ""}
            </summary>
            {intake}
            <p className={styles.optional}>{ja ? "絞り込み条件はこのブラウザに保存されます。" : "Filters are saved in this browser."}</p>
          </details>
        ) : intake}

        {filterError && <p role="alert">{ja ? "絞り込み条件を保存できませんでした。" : "Could not save filters in this browser."}</p>}
        <label className={styles.ideaLabel} htmlFor={`planner-idea-${source}`}>
          {onEdit ? (ja ? "作りたいもの" : "What should it do?") : (ja ? "作りたいものを自由に書く" : "Describe it in your own words")}{" "}
          {!onEdit && <span className={styles.optional}>{ja ? (chipCount ? "（任意）" : "（または上から選択）") : chipCount > 0 ? "(optional)" : "(or pick answers above)"}</span>}
        </label>
        <textarea
          id={`planner-idea-${source}`}
          className={styles.textarea}
          rows={3}
          maxLength={2000}
          value={idea}
          placeholder={ja ? "例：冷蔵庫に家族の予定を表示したい" : "e.g. A little screen on the fridge that shows the family calendar"}
          data-private=""
          aria-label={onEdit ? (ja ? "作りたいもの" : "What should it do?") : undefined}
          onChange={event => {
            if (generated) {
              setGenerated(false);
              if (draftProjectId && ideaSave.current()) setFilterError(!saveDraftOptions(draftProjectId, { answers, generated: false }));
            }
            setIdea(event.target.value);
            // Never pair old suggestions or an in-flight response with a revised goal.
            if (status !== "idle") {
              latestRequest.current++;
              setResult(null);
              setStatus("idle");
            }
          }}
          onKeyDown={(event) => {
            if (canSubmit && !event.nativeEvent.isComposing && event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              void run();
            }
          }}
        />
        <div className={styles.formRow}>
          <div className={styles.buttons}>
            {mode === "attach" && status === "done" && result ? (
              <a className={ui.btnPrimary} href="#board-suggestions">
                {ja ? "候補と選定理由を見る ↓" : "Review suggestions ↓"}
              </a>
            ) : <button type="submit" className={ui.btnPrimary} disabled={!canSubmit}>
              {status === "loading" ? (ja ? "候補を検索中…" : "Finding boards…") : (ja ? "ボードを探す" : "Find boards")}
            </button>}
            {mode === "start" ? (
              <button
                type="button"
                className={ui.btnSecondary}
                disabled={!ideaSave.ready || savedIdea.length < 3 || saving}
                onClick={() => void saveIdea()}
              >
                {saving ? (ja ? "保存中…" : "Saving…") : (ja ? "アイデアを保存" : "Save idea")}
              </button>
            ) : null}
          </div>
          {chipCount > 0 ? (
            <button type="button" className={styles.clear} onClick={() => refine({})}>
              {ja ? "選択をリセット" : "Clear answers"}
            </button>
          ) : null}
        </div>
        {ideaSave.status === "failed" && <p role="alert">{ja ? "アイデアを保存できませんでした。もう一度お試しください。" : "Could not save your idea. Please try again."}</p>}
      </form>

      {mode === "attach" ? null : (
        <div className={styles.examples} aria-label={ja ? "アイデアの例" : "Example ideas"} role="group">
          <span className={styles.examplesLabel}>{ja ? "作例から試す" : "Or try:"}</span>
          {(ja ? plannerExamplesJa : PLANNER_EXAMPLES).map((example) => (
            <button
              type="button"
              key={example}
              className={styles.exampleChip}
              onClick={() => {
                setIdea(example);
                void run(example, answers, "example");
              }}
            >
              {example}
            </button>
          ))}
        </div>
      )}

      <div ref={resultsRef} id={mode === "attach" ? "board-suggestions" : undefined} aria-live="polite" className={styles.resultsAnchor}>
        {status === "loading" ? <Skeletons /> : null}
        {status === "error" ? (
          <div className={styles.notice}>
            <strong>{ja ? "処理を完了できませんでした。" : "The planner is unavailable right now."}</strong>{" "}
            <span>{ja ? (error?.includes("Rate limit") ? "少し時間をおいてからお試しください。" : "入力内容を確認して、もう一度お試しください。") : error}</span>{" "}
            <Link href={ja ? "/ja/muse" : "/muse#compare"}>{ja ? "ボードを比較する →" : "Compare the boards instead →"}</Link>
          </div>
        ) : null}
        {status === "done" && result ? (
          <Results
            ja={ja}
            result={result}
            idea={savedIdea}
            source={source}
            mode={mode}
            answered={chipCount}
            onUseBoard={onUseBoard}
            difficulties={difficulties}
          />
        ) : null}
      </div>
    </div>
  );
}

function Results({
  result,
  idea,
  source,
  mode,
  ja,
  answered,
  onUseBoard,
  difficulties,
}: {
  result: PlanResponse;
  idea: string;
  source: string;
  mode: "start" | "attach";
  ja: boolean;
  answered: number;
  onUseBoard?: UseBoard;
  difficulties?: Record<string, Difficulty>;
}) {
  const askMore = (result.questions?.length ?? 0) > 0 && answered < INTAKE_QUESTIONS.length;
  const guides = result.see_also?.build_guides ?? [];
  const devices = result.see_also?.devices ?? [];
  // When no board does the core of the idea, the related builds come first.
  const guidesFirst = result.fit === "none" && guides.length > 0;
  const related = guides.length > 0 ? <RelatedBuilds guides={guides} ja={ja} source={source} first={guidesFirst} /> : null;
  return (
    <div className={styles.results}>
      <div className={styles.summary}>
        <span className={ui.muted}>{ja ? "探している機能" : "Looking for:"}</span>
        {result.inferred_needs.length > 0 ? (
          result.inferred_needs.map((need) => (
            <span className={ui.pill} key={need}>
              {ja ? needsJa[need] ?? need : needLabel(need)}
            </span>
          ))
        ) : (
          <span className={ui.pill}>{ja ? "Muse が動くボード" : "Anything that runs Muse"}</span>
        )}
      </div>
      {result.requested_board && <RequestedBoard board={result.requested_board} ja={ja}
          onUseBoard={mode === "attach" && onUseBoard ? id => onUseBoard(id, "named") : undefined}
          start={mode === "start" && !result.requested_board.selected ? { idea, source } : undefined} />}
      <PlanExplanation result={result} ja={ja} />
      {result.use_case ? <UseCaseLink useCase={result.use_case} ja={ja} source={source} /> : null}
      {result.warnings?.filter(warning => warning !== result.raspberry_pi?.warning).map((warning) => (
        <div className={styles.warning} key={warning}>
          {ja ? <details><summary>{warningSummaryJa(warning)}（原文）</summary><span lang="en">{warning}</span></details> : warning}
        </div>
      ))}
      {result.notes?.map((note) => (
        <div className={styles.note} key={note}>
          {ja ? <details><summary>{noteSummaryJa(note)}（原文）</summary><span lang="en">{note}</span></details> : note}
        </div>
      ))}
      {devices.length > 0 ? <AiBoards devices={devices} ja={ja} /> : null}
      {guidesFirst ? related : null}
      <div className={styles.picks}>
        {result.picks.map((pick, index) => (
          <PickCard
            key={pick.device_id}
            pick={pick}
            ja={ja}
            best={index === 0 && result.fit === "all" && pick.fits_size !== false && result.requested_board?.selected !== false}
            idea={idea}
            source={source}
            mode={mode}
            onUseBoard={onUseBoard}
            difficulty={parseDifficulty(pick.difficulty) ?? difficulties?.[pick.device_id]}
          />
        ))}
      </div>
      {guidesFirst ? null : related}
      {askMore ? (
        <p className={styles.askMore}>{ja ? "上の質問で条件を追加すると、候補を絞り込めます。" : "Not quite right? Pick an answer above to narrow it down."}</p>
      ) : null}
    </div>
  );
}

function BoardChoice({ board, ja, choose }: {
  board: { name: string; device_id: string };
  ja: boolean;
  choose: (id: string) => void;
}) {
  return (
    <button type="button" data-choose-board={board.device_id}
      className={ui.btnPrimary} onClick={() => choose(board.device_id)}>
      {ja ? board.name + "を使う" : "Use " + board.name}
    </button>
  );
}

export function RequestedBoard({ board, ja, onUseBoard, start }: {
  board: NonNullable<PlanResponse["requested_board"]>;
  ja: boolean;
  onUseBoard?: (id: string) => void;
  start?: { idea: string; source: string };
}) {
  return (
    <div className={board.selected ? styles.why : styles.warning} data-named-board={board.device_id}>
      {ja ? "指定した機種：" : "Board you named: "}
      <Link data-plan-preview="planner" className={styles.textLink} href={pathOf(ja ? board.build_page_url_ja : board.build_page_url)}>
        {board.name}{ja ? " の部品と手順" : " parts and steps"}
      </Link>{" "}
      <StockPill stock={board.stock} deviceId={board.device_id} ja={ja} />
      {ja && <JapanListing id={board.device_id} surface="named" />}
      {!board.selected && <p>{ja
        ? "最初の候補は別の機種です。必要な機能、予算、在庫を比べてから選んでください。"
        : "The first suggestion is a different board. Compare features, budget and stock before switching."}</p>}
      {(onUseBoard || start) && (
        <div className={styles.namedAction}>
          {onUseBoard ? <BoardChoice board={board} ja={ja} choose={onUseBoard} /> : start && (
            <StartBuildButton deviceId={board.device_id} className={ui.btnPrimary} entrySurface="planner_named_board"
              source={`planner_${start.source}`} idea={start.idea.trim()}
              locale={ja ? "ja" : "en"} busyLabel={ja ? "保存中…" : "Starting…"}
              label={ja ? board.name + "で始める" : "Start with " + board.name} />
          )}
        </div>
      )}
    </div>
  );
}

/** Feature coverage alone never promises that a board can do the whole job. */
export function PlanExplanation({ result, ja }: { result: PlanResponse; ja: boolean }) {
  const pi = result.raspberry_pi;
  if (pi) {
    const guide = ja ? pi.page_url_ja : pi.page_url;
    const text = pi.status === "ambiguous"
      ? "Raspberry Piの型番を1つ指定してください。基板に印字された数字と、末尾のWや+も確認しましょう。"
      : pi.model + "専用の製作プランはありません。" + (guide
        ? "Muse Linux SDKの対応機種です。"
        : "基板に印字された型番を確認してください。");
    return (
      <div className={styles.warning}>
        {ja ? text : pi.warning}{" "}
        {guide && <Link className={styles.textLink} href={pathOf(guide) + "#setup"}>
          {ja ? "Linux版の設定手順を見る" : "Read the Linux setup guide"}
        </Link>}
      </div>
    );
  }
  const first = result.picks[0];
  const total = result.inferred_needs.length;
  if (!first?.needs_met || !total || result.fit === "unknown" || result.fit === "none") return null;
  const met = result.inferred_needs.filter(need => first.needs_met?.includes(need)).length;
  return (
    <details className={styles.ranking} onToggle={event => {
      if (event.currentTarget.open) track("plan_ranking_opened", { locale: ja ? "ja" : "en", fit: result.fit });
    }}>
      <summary>{ja ? `最初の候補は${total}つの条件のうち${met}つに対応。選定の基準は？` : `The first board covers ${met} of ${total} requested ${total === 1 ? "feature" : "features"}. Why this order?`}</summary>
      <p>{ja
        ? "まず必須の機能を優先します。対応できる数が同じなら、手持ちのボード、部品込みの予算、海外の掲載店で確認した在庫を順に考慮します。国内の価格と在庫は参考情報です。公式サポートや設置場所との相性も比べます。見積もりは米ドルです。購入前に販売店で価格と在庫をご確認ください。"
        : "Required features come first. When boards tie on those, we favor hardware you own, then options that fit your budget including parts, then boards without a stock warning at the listed seller. We also weigh support and size. Estimates are in US dollars. Check current prices and stock with the seller."}</p>
    </details>
  );
}

/** The /uses page the idea describes, with its featured board and build steps. */
export function UseCaseLink({ useCase, ja, source }: { useCase: PlanUseCase; ja: boolean; source: string }) {
  const href = pathOf(ja ? useCase.page_url_ja : useCase.page_url);
  return (
    <p className={styles.note}>
      {ja ? "このアイデアに近い使い方：" : "This sounds like: "}
      <Link href={href} onClick={() => track("plan_use_case_clicked", { use_case: useCase.slug, cta_surface: source })}>
        {ja ? useCase.label_ja : useCase.label} →
      </Link>
    </p>
  );
}

export function RelatedBuilds({
  guides,
  ja,
  source,
  first,
}: {
  guides: PlanBuildGuide[];
  ja: boolean;
  source: string;
  first: boolean;
}) {
  return (
    <section className={styles.related} aria-label={ja ? "関連するビルドガイドと作例" : "Related build guides and community builds"}>
      <h3 className={styles.relatedHead}>
        {first
          ? ja ? "このアイデアには、ボード選びよりこちらが近い候補です" : "Closer to this idea than any board below"
          : ja ? "関連するビルドガイドと作例" : "Related build guides and community builds"}
      </h3>
      <ul className={styles.relatedList}>
        {guides.map((guide) => {
          const community = guide.kind === "community_build";
          const onClick = () => track("plan_guide_clicked", { guide: guide.id, kind: guide.kind, cta_surface: source });
          const label = community
            ? ja ? "コミュニティ作例：Hackshop は製作・検証していません" : "Community project: not built or tested by Hackshop"
            : guide.evidence
              ? ja ? "Hackshop のデジタル試作：ソフトウェア上でのみ確認、実機では未検証" : `Hackshop digital prototype: ${guide.evidence}`
              : ja ? "Hackshop のデジタル試作：3D で設計・シミュレーション済み、実機は未製作" : "Hackshop digital prototype: designed and simulated in 3D, not physically built";
          return (
            <li className={styles.relatedItem} key={guide.id}>
              <span className={community ? ui.pill : ui.pillAccent}>{community ? (ja ? "コミュニティ作例" : "Community build") : (ja ? "Hackshop ガイド" : "Hackshop guide")}</span>
              {community ? (
                <a href={guide.url} target="_blank" rel="noopener noreferrer" onClick={onClick} lang={ja ? "en" : undefined}>
                  {guide.title} ↗
                </a>
              ) : (
                <Link href={`${ja ? "/ja" : ""}${pathOf(guide.url)}`} onClick={onClick} lang={ja ? "en" : undefined}>
                  {guide.title} →
                </Link>
              )}
              {ja ? null : <p className={styles.relatedSummary}>{guide.summary}</p>}
              <p className={styles.relatedNote}>{label}{community && guide.license ? (ja ? `（ライセンス：${guide.license}）` : ` License: ${guide.license}.`) : ""}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Jetson, Hailo and Coral boards the idea names: links to their pages, since the planner doesn't cover them. */
function AiBoards({ devices, ja }: { devices: PlanDevice[]; ja: boolean }) {
  return (
    <section className={styles.related} aria-label={ja ? "AIモデルを動かせるボード" : "Boards that run AI models"}>
      <h3 className={styles.relatedHead}>{ja ? "AIモデルを動かせるボード" : "Boards that run AI models themselves"}</h3>
      <ul className={styles.relatedList}>
        {devices.map((device) => (
          <li className={styles.relatedItem} key={device.device_id}>
            {device.owned ? <span className={ui.pillOk}>{ja ? "所有" : "You have this"}</span> : null}
            <Link href={`${ja ? "/ja" : ""}${pathOf(device.url)}`}>{device.name} →</Link>
            {device.price_label ? <p className={styles.relatedNote}>{device.price_label}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PickCard({
  pick,
  ja,
  best,
  idea,
  source,
  mode,
  onUseBoard,
  difficulty,
}: {
  pick: PlanPick;
  ja: boolean;
  best: boolean;
  idea: string;
  source: string;
  mode: "start" | "attach";
  onUseBoard?: UseBoard;
  difficulty?: Difficulty;
}) {
  const details = boardPath(pick.device_id);
  const tier = displayTier(pick.tier ?? pick.tier_label, ja);
  const price = boardAndTotalLabel(pick.price_label, pick.est_total_usd);
  const why = humanNote(pick.why);
  const publicPrompt = ja ? boardPromptJa(pick.name, pick.device_id)
    : boardAgentPrompt({ name: pick.name, deviceId: pick.device_id });
  const linkPrompt = ja && encodeURIComponent(publicPrompt).length > 1900
    ? japanesePlanPrompt({
        device_id: pick.device_id, platform_id: pick.platform_id,
        urls: { build_md: `${SITE_URL}/build/${pick.device_id}/build.md` },
      })
    : publicPrompt;
  return (
    <article className={`${styles.pick} ${best ? styles.pickBest : ""}`}>
      <ProductTile deviceId={pick.device_id} name={pick.name} alt={ja ? pick.name : undefined} className={styles.pickTile} />
      <div className={styles.pickBody}>
        <div className={ui.pillRow}>
          {best ? <span className={ui.pillAccent}>{ja ? "条件に最も近い候補" : "Best match"}</span> : null}
          {tier ? <span className={ui.pill}>{tier}</span> : null}
          {pick.within_budget === true ? <span className={ui.pillOk}>{ja ? "予算内" : "Within budget"}</span> : null}
          {pick.within_budget === false ? <span className={ui.pillWarn}>{ja ? "予算超過" : "Over budget"}</span> : null}
          {pick.fits_size === false && <span className={ui.pillWarn} data-placement-gap="">
            {ja ? "設置場所が合いません" : "Placement mismatch"}
          </span>}
          <StockPill stock={pick.stock} deviceId={pick.device_id} ja={ja} />
          {ja && difficulty ? <span className={ui.pill}>{{ green: "初級", blue: "中級", black: "上級" }[difficulty.level]}</span> : <DifficultyBadge difficulty={difficulty} />}
        </div>
        <h3>{pick.name}</h3>
        {price ? <p className={styles.price}>{ja ? price.replace("Board ", "ボード本体 ").replace(/about /i, "部品込みで約 ").replace(" with cable/parts", "") : price}</p> : null}
        {ja && <JapanListing id={pick.device_id} surface="suggested" />}
        {ja && pick.needs_met?.includes("voice") && pick.platform_id.startsWith("muse-") ? <p className={styles.why}>標準の音声メモには文字で返答します。音声で会話したい場合は、ライブ音声通話への対応をご確認ください。</p> : null}
        {why ? (ja ? <details className={styles.why}><summary>選定理由とボードの補足（英語）</summary><p lang="en">{why}</p></details> : <p className={styles.why}>{why}</p>) : null}
        {pick.needs_met && pick.needs_met.length > 0 ? (
          <div className={ui.pillRow}>
            {pick.needs_met.map((need) => (
              <span className={styles.met} key={need}>
                ✓ {ja ? needsJa[need] ?? need : needLabel(need)}
              </span>
            ))}
          </div>
        ) : null}
        {featureGaps(pick).length > 0 ? (
          <p className={styles.gaps}>{ja ? "条件との差：" : "Missing: "}{ja ? featureGaps(pick).map(gapJa).join("／") : featureGaps(pick).join("; ")}</p>
        ) : null}
        <div className={styles.pickActions}>
          {mode === "attach" ? (
            onUseBoard && <BoardChoice board={pick} ja={ja} choose={onUseBoard} />
          ) : (
            <StartBuildButton
              className={ui.btnPrimary}
              deviceId={pick.device_id}
              idea={idea.trim()}
              source={`planner_${source}`}
              locale={ja ? "ja" : "en"}
              busyLabel={ja ? "保存中…" : "Starting…"}
              label={ja ? pick.name + "で始める" : "Start with " + pick.name}
            />
          )}
          <TellMyAgent
            locale={ja ? "ja" : "en"}
            label={idea ? (ja ? "アイデア付きでコピー" : "Copy with my idea") : (ja ? "AI に相談する" : "Ask my agent")}
            prompt={idea ? `${publicPrompt}\n${ja ? "作りたいもの" : "My idea"}\n${idea}` : publicPrompt}
            chatPrompt={linkPrompt}
            surface={`planner_${source}`}
          />
          <Link data-plan-preview="planner" className={styles.textLink} href={`${ja ? "/ja" : ""}${pathOf(pick.build_page_url)}`}>
              {ja ? "組み立て手順" : "See the steps"}
          </Link>
          {details ? (
            <Link className={styles.textLink} href={`${ja ? "/ja" : ""}${details}`}>
              {ja ? "ボードの詳細" : "Board details"}
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function Skeletons() {
  return (
    <div className={styles.picks} aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div className={styles.skeleton} key={index}>
          <div className={styles.skeletonTile} />
          <div className={styles.skeletonLines}>
            <span />
            <span />
            <span />
          </div>
        </div>
      ))}
    </div>
  );
}
