"use client";

import { useMemo, useState } from "react";
import { adviceFor } from "@/lib/tools/print-advice";
import {
  DEFAULT_INPUTS,
  FILAMENT_PRICES,
  LIBRARIES,
  LIMITS,
  MAKERSPACES,
  MATERIALS,
  URGENCIES,
  isEligible,
  type CostInputs,
  type OptionCost,
} from "@/lib/tools/print-costs";
import { formatUsd } from "@/lib/tools/sources";
import shared from "../tools.module.css";
import styles from "./calculator.module.css";

function money(value: number): string {
  return value >= 100 ? formatUsd(Math.round(value)) : formatUsd(value, { cents: !Number.isInteger(value) });
}

function numberOr(value: string, fallback: number): number {
  const parsed = Number(value);
  return value.trim() === "" || !Number.isFinite(parsed) ? fallback : parsed;
}

export function PrintCostCalculator({ locale = "en" }: { locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const [inputs, setInputs] = useState<CostInputs>(DEFAULT_INPUTS);
  // Raw text for number boxes so people can clear and retype.
  const [text, setText] = useState({
    gramsPerPart: String(DEFAULT_INPUTS.gramsPerPart),
    filamentPerKg: String(DEFAULT_INPUTS.filamentPerKg),
    servicePricePerPart: DEFAULT_INPUTS.servicePricePerPart.toFixed(2),
    shippingPerOrder: String(DEFAULT_INPUTS.shippingPerOrder),
    ordersPerYear: String(DEFAULT_INPUTS.ordersPerYear),
  });

  const advice = useMemo(() => adviceFor(inputs), [inputs]);
  const options = advice.recommendation.options;
  const max = Math.max(...options.map((option) => option.total), 1);
  const winnerId = advice.recommendation.winner?.id ?? null;

  const set = <K extends keyof CostInputs>(key: K, value: CostInputs[K]) =>
    setInputs((current) => ({ ...current, [key]: value }));

  const numberField = (
    key: "gramsPerPart" | "filamentPerKg" | "servicePricePerPart" | "shippingPerOrder" | "ordersPerYear",
    value: string,
  ) => {
    setText((current) => ({ ...current, [key]: value }));
    set(key, numberOr(value, DEFAULT_INPUTS[key]));
  };

  return (
    <div className={styles.layout} data-testid="print-calculator">
      <form className={`${shared.panel} ${styles.inputs}`} onSubmit={(event) => event.preventDefault()}>
        <h2 className={shared.panelTitle}>{ja ? "印刷条件" : "Your printing"}</h2>

        <div className={styles.field}>
          <label className={shared.fieldLabel} htmlFor="calc-parts">
            {ja ? "年間の部品数" : "Parts a year:"} <output htmlFor="calc-parts" className={styles.output}>{inputs.partsPerYear}</output>
          </label>
          <input
            id="calc-parts"
            className={styles.range}
            type="range"
            min={LIMITS.partsPerYear.min}
            max={LIMITS.partsPerYear.max}
            step={1}
            value={inputs.partsPerYear}
            onChange={(event) => set("partsPerYear", Number(event.target.value))}
            aria-describedby="calc-parts-hint"
          />
          <p className={shared.hint} id="calc-parts-hint">
            {ja ? "スタンドやケースなども含め、年間 1～200 個で指定します。" : "1 to 200. Count every print, including stands, cases and mounts."}
          </p>
        </div>

        <div className={styles.field}>
          <label className={shared.fieldLabel} htmlFor="calc-grams">
            {ja ? "部品 1 個の平均重量（g）" : "Average part weight (grams)"}
          </label>
          <input
            id="calc-grams"
            className={shared.textInput}
            type="number"
            inputMode="decimal"
            min={LIMITS.gramsPerPart.min}
            max={LIMITS.gramsPerPart.max}
            value={text.gramsPerPart}
            onChange={(event) => numberField("gramsPerPart", event.target.value)}
            aria-describedby="calc-grams-hint"
          />
          <p className={shared.hint} id="calc-grams-hint">
            {ja ? "スライサーの推定重量を入力してください。初期値は 40 g です。" : "Your slicer shows the weight of a part. 40 g is the default."}
          </p>
        </div>

        <fieldset className={`${shared.segmented} ${styles.field}`}>
          <legend>{ja ? "材料" : "Material"}</legend>
          {MATERIALS.map((material) => (
            <button
              type="button"
              key={material.id}
              className={shared.segmentButton}
              aria-pressed={inputs.material === material.id}
              onClick={() => set("material", material.id)}
            >
              {ja && material.id === "pla" ? "PLA（一般的な部品）" : material.label}
            </button>
          ))}
        </fieldset>

        <fieldset className={`${shared.segmented} ${styles.field}`}>
          <legend>{ja ? "いつまでに必要ですか？" : "How soon do you need parts?"}</legend>
          {URGENCIES.map((urgency) => (
            <button
              type="button"
              key={urgency.id}
              className={shared.segmentButton}
              aria-pressed={inputs.urgency === urgency.id}
              onClick={() => set("urgency", urgency.id)}
            >
              {ja ? { "same-day": "当日", "this-week": "1 週間以内", "no-rush": "急がない" }[urgency.id] : urgency.label}
            </button>
          ))}
        </fieldset>

        <details className={styles.more}>
          <summary>{ja ? "料金を調整する" : "Fine-tune prices"}</summary>
          <div className={styles.moreGrid}>
            <div>
              <label className={shared.fieldLabel} htmlFor="calc-filament">
                {ja ? "フィラメントの価格（ドル/kg）" : "Filament, $ per kg"}
              </label>
              <input
                id="calc-filament"
                className={shared.textInput}
                type="number"
                inputMode="decimal"
                step="0.01"
                min={LIMITS.filamentPerKg.min}
                value={text.filamentPerKg}
                onChange={(event) => numberField("filamentPerKg", event.target.value)}
              />
              <p className={shared.hint}>
                {ja ? "使用する材料の購入価格を入力してください。" : <>{FILAMENT_PRICES.bambuWithSpool.label}. Refill {formatUsd(FILAMENT_PRICES.bambuRefill.price)}. Prusa estimates
                about {formatUsd(FILAMENT_PRICES.prusaEstimate.price)}.
                {inputs.material !== "pla" ? " These are PLA prices; enter what you pay for yours." : ""}</>}
              </p>
            </div>
            <div>
              <label className={shared.fieldLabel} htmlFor="calc-quote">
                {ja ? "外注見積額（ドル/個）" : "Print service quote, $ per part"}
              </label>
              <input
                id="calc-quote"
                className={shared.textInput}
                type="number"
                inputMode="decimal"
                step="0.01"
                min={LIMITS.servicePricePerPart.min}
                value={text.servicePricePerPart}
                onChange={(event) => numberField("servicePricePerPart", event.target.value)}
              />
              <p className={shared.hint}>{ja ? "初期値は JLC3DP の最低価格です。実際の見積額を入力してください。" : "JLC3DP FDM starts at $1.00. Upload your file for a real quote."}</p>
            </div>
            <div>
              <label className={shared.fieldLabel} htmlFor="calc-shipping">
                {ja ? "1 回の送料（ドル）" : "Shipping per order, $"}
              </label>
              <input
                id="calc-shipping"
                className={shared.textInput}
                type="number"
                inputMode="decimal"
                min={LIMITS.shippingPerOrder.min}
                value={text.shippingPerOrder}
                onChange={(event) => numberField("shippingPerOrder", event.target.value)}
              />
              <p className={shared.hint}>{ja ? "見積書の送料に合わせて変更できます。" : "A placeholder. Shipping shows up in your quote."}</p>
            </div>
            <div>
              <label className={shared.fieldLabel} htmlFor="calc-orders">
                {ja ? "年間の注文回数" : "Orders a year"}
              </label>
              <input
                id="calc-orders"
                className={shared.textInput}
                type="number"
                inputMode="numeric"
                min={LIMITS.ordersPerYear.min}
                max={LIMITS.ordersPerYear.max}
                value={text.ordersPerYear}
                onChange={(event) => numberField("ordersPerYear", event.target.value)}
              />
              <p className={shared.hint}>{ja ? "まとめて注文すると送料を抑えられます。" : "Batch parts into fewer orders to save shipping."}</p>
            </div>
            <div className={styles.wide}>
              <label className={shared.fieldLabel} htmlFor="calc-library">
                {ja ? "試算に使う図書館" : "Library example"}
              </label>
              <select
                id="calc-library"
                className={shared.select}
                value={inputs.libraryId}
                onChange={(event) => set("libraryId", event.target.value as CostInputs["libraryId"])}
              >
                {LIBRARIES.map((library) => (
                  <option key={library.id} value={library.id}>
                    {library.name}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.wide}>
              <label className={shared.fieldLabel} htmlFor="calc-space">
                {ja ? "試算に使う工作施設" : "Makerspace example"}
              </label>
              <select
                id="calc-space"
                className={shared.select}
                value={inputs.makerspaceId}
                onChange={(event) => set("makerspaceId", event.target.value as CostInputs["makerspaceId"])}
              >
                {MAKERSPACES.map((space) => (
                  <option key={space.id} value={space.id}>
                    {space.name}, {formatUsd(space.monthly)}{ja ? "/月" : "/month"}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.wide}>
              <label className={shared.fieldLabel} htmlFor="calc-months">
                {ja ? "工作施設の利用月数" : "Makerspace months:"} <output htmlFor="calc-months" className={styles.output}>{inputs.makerspaceMonths}</output>
              </label>
              <input
                id="calc-months"
                className={styles.range}
                type="range"
                min={LIMITS.makerspaceMonths.min}
                max={LIMITS.makerspaceMonths.max}
                value={inputs.makerspaceMonths}
                onChange={(event) => set("makerspaceMonths", Number(event.target.value))}
              />
            </div>
          </div>
        </details>
      </form>

      <div className={styles.results}>
        <div className={styles.verdict} data-testid="calc-verdict" aria-live="polite">
          <p className={styles.verdictLabel}>{ja ? "条件に合う選択肢" : "Our pick for you"}</p>
          {ja ? <><h2>{advice.recommendation.winner ? optionName(advice.recommendation.winner) : "条件に合う方法がありません"}</h2>
            <p>{advice.recommendation.winner ? `初年度の目安は ${money(advice.recommendation.winner.total)} です。` : "材料や希望納期を変えて比較してください。"}</p>
            <p>{advice.recommendation.breakEven.parts !== null && advice.recommendation.breakEven.versusKind !== null
              ? `購入費を回収できる目安は年間 ${advice.recommendation.breakEven.parts} 個です。`
              : "各方法の初年度費用と利用条件を下の一覧で確認してください。"}</p></> : <><h2>{advice.headline}</h2>
          {advice.body.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <p className={styles.breakEven} data-testid="calc-break-even">
            {advice.breakEvenLine}
          </p>
          {advice.tips.map((tip) => (
            <p className={styles.tip} key={tip}>
              {tip}
            </p>
          ))}</>}
        </div>

        <h3 className={styles.listTitle}>{ja ? "初年度の費用比較" : "One year of printing"}</h3>
        <ul className={styles.options} aria-label={ja ? "各方法の初年度費用" : "Year-one cost of each option"}>
          {options.map((option) => (
            <OptionRow ja={ja} key={option.id} option={option} max={max} best={option.id === winnerId} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function optionName(option: OptionCost) {
  return option.kind === "printer" ? option.name.replace(/^Buy the /, "") : { service: "造形サービス", library: "公共図書館", makerspace: "工作施設" }[option.kind];
}

function costLabel(label: string) {
  if (label.startsWith("Nozzle and build plate")) return "ノズルと造形プレート（各年 1 個）";
  if (label.startsWith("Electricity")) return "電気代（10 時間につき約 $0.18）";
  if (label.startsWith("Up to ")) return label.replace(/^Up to (\d+) free prints a year$/, "年間 $1 個まで無料");
  return label.replace("Filament, if you buy your own", "持ち込み材料費").replace(/^Filament/, "材料費")
    .replace(/^Parts/, "造形料金").replace(/^Shipping/, "送料").replace(/^Printing/, "印刷費")
    .replace(/^Membership/, "会費").replace(/ orders? /, " 回 ").replace(/ months? /, " か月 ")
    .replace(" at ", "、単価 ").replace(" minimum", " 以上").replaceAll(" x ", " × ");
}

function OptionRow({ option, max, best, ja }: { ja: boolean; option: OptionCost; max: number; best: boolean }) {
  const usable = isEligible(option);
  const flags: string[] = [];
  if (option.timing === "no") flags.push(ja ? "希望の納期に間に合いません" : "Too slow for your deadline");
  else if (option.timing === "maybe") flags.push(ja ? "希望の納期に間に合わない場合があります" : "Might miss your deadline");
  if (option.material === "no") flags.push(ja ? "指定の材料には対応していません" : option.materialNote ?? "Not for this material");
  else if (option.materialNote) flags.push(ja ? "指定の材料を使えるか施設の設備や条件を確認してください" : option.materialNote);
  if (!option.volumeOk && option.volumeNote) flags.push(ja ? "指定した数量が利用上限を超えます" : option.volumeNote);
  const width = Math.max(2, Math.round((option.total / max) * 100));
  return (
    <li className={`${styles.option} ${best ? styles.optionBest : ""} ${usable ? "" : styles.optionOut}`}>
      <div className={styles.optionHead}>
        <span className={styles.optionName}>
          {ja ? optionName(option) : option.name}
          {best ? <span className={styles.bestTag}>{ja ? "条件内で最安" : "Cheapest that fits"}</span> : null}
        </span>
        <strong className={styles.optionTotal}>
          {option.isFloor ? ja ? "最低 " : "from " : ""}
          {money(option.total)}
        </strong>
      </div>
      <div className={styles.bar} aria-hidden="true">
        <span style={{ width: `${width}%` }} />
      </div>
      <p className={styles.optionMeta}>
        {ja ? (usable ? "指定した条件で利用可能" : "材料・数量・納期の条件を確認してください") : option.timingNote}
        {option.yearTwo !== undefined ? ja ? `　2 年目以降は年間約 ${money(option.yearTwo)}。` : ` Later years: about ${money(option.yearTwo)}.` : ""}
      </p>
      {flags.length > 0 ? (
        <ul className={styles.flags}>
          {flags.map((flag) => (
            <li key={flag}>{flag}</li>
          ))}
        </ul>
      ) : null}
      <details className={styles.breakdown}>
        <summary>
          {ja ? "費用の内訳" : "How we got"} {money(option.total)}
          <span className="sr-only">{ja ? optionName(option) : " for " + option.name}</span>
        </summary>
        <ul>
          {option.lines.map((line) => (
            <li key={line.label}>
              <span>{ja ? costLabel(line.label) : line.label}</span>
              <span>{money(line.amount)}</span>
            </li>
          ))}
        </ul>
        <p>
          {ja ? "出典 " : "Sources: "}
          {option.sources.map((source, index) => (
            <span key={source.url + source.label}>
              {index > 0 ? ", " : ""}
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                {source.label}
              </a>
            </span>
          ))}
        </p>
      </details>
    </li>
  );
}
