import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { HardwareParts } from "../site/components/japanese/HardwareUI";
import { formatCatalogPrice } from "../site/lib/editorial-conversion";
import { formatUsd as buildPlanUsd } from "../site/lib/build-plan/index";
import { formatUsd as rootBuildPlanUsd } from "../src/build-plan/index";
import { formatUsd, formatUsdRange } from "../site/lib/tools/sources";
import { boardAndTotalLabel, boardPriceRange } from "../site/lib/ui/price";
import type { BuildPlan } from "../site/lib/build-plan/types";

// A price such as 21.5 must print as $21.50, never $21.5.
const ONE_DECIMAL = /\$\s?\d[\d,]*\.\d(?!\d)/;
const CENTS = [21.5, 59.9, 9.9, 31.5, 69.9];

describe("price formatting", () => {
  it("no built-in price formatter prints a one-decimal dollar amount", () => {
    const outputs: string[] = [];
    for (const v of CENTS) {
      outputs.push(
        formatUsd(v),
        buildPlanUsd(v),
        rootBuildPlanUsd(v),
        formatUsdRange(v, v),
        formatUsdRange(v, v + 10),
        formatUsdRange(v, null),
        formatCatalogPrice(v, v),
        formatCatalogPrice(v, v + 1.4),
        formatCatalogPrice(v, null),
        formatCatalogPrice(null, v),
        boardPriceRange(v, v) ?? "",
        boardPriceRange(v, v + 0.4) ?? "",
        boardAndTotalLabel(boardPriceRange(v, v), v + 10.4) ?? "",
      );
    }
    for (const out of outputs) expect(out, out).not.toMatch(ONE_DECIMAL);
    expect(formatUsd(21.5)).toBe("$21.50");
    expect(formatCatalogPrice(59.9, 59.9)).toBe("$59.90");
    expect(formatCatalogPrice(21.5, 30)).toBe("$21.50–$30");
  });

  it("prints Japanese build totals with cents", () => {
    const plan = { device_id: "x", parts: [], shopping_list: { est_total_usd: 69.9, price_checked: "2026-12-01", items: [] } } as unknown as BuildPlan;
    const html = renderToStaticMarkup(createElement(HardwareParts, { plan }));
    expect(html).toContain("US$69.90");
    expect(html).not.toMatch(ONE_DECIMAL);
  });

  it("never interpolates a raw number after a dollar sign in site or server code", () => {
    const offenders = [...sourceFiles("site/app"), ...sourceFiles("site/components"), ...sourceFiles("site/lib"), ...sourceFiles("src")]
      .flatMap(rawDollarInterpolations);
    expect(offenders).toEqual([]);
  });
});

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path));
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".d.ts")) out.push(path);
  }
  return out;
}

/**
 * A dollar sign followed by an interpolated value is only safe when the value
 * goes through a function (formatUsd, Math.round, toFixed(2)...). A bare
 * expression such as `$${price}` prints 21.5 as "$21.5".
 */
function rawDollarInterpolations(file: string): string[] {
  const text = readFileSync(file, "utf8");
  if (!text.includes("$")) return [];
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: string[] = [];
  const unsafe = (expr: ts.Expression): boolean => {
    const inner = ts.isParenthesizedExpression(expr) ? expr.expression : expr;
    if (ts.isConditionalExpression(inner)) return unsafe(inner.whenTrue) || unsafe(inner.whenFalse);
    if (ts.isStringLiteralLike(inner)) return false;
    if (!ts.isCallExpression(inner)) return true;
    const callee = inner.expression;
    // toFixed(1) would print one decimal on purpose; nothing should do that for money.
    return ts.isPropertyAccessExpression(callee) && callee.name.text === "toFixed" && inner.arguments[0]?.getText() === "1";
  };
  const report = (node: ts.Node) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart());
    found.push(`${file}:${line + 1}: ${node.getText().slice(0, 80)}`);
  };
  const visit = (node: ts.Node) => {
    if (ts.isTemplateExpression(node)) {
      let before = node.head.text;
      for (const span of node.templateSpans) {
        if (before.endsWith("$") && unsafe(span.expression)) report(span.expression);
        before = span.literal.text;
      }
    }
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      const children = node.children;
      for (let i = 1; i < children.length; i++) {
        const prev = children[i - 1];
        const child = children[i];
        if (ts.isJsxText(prev) && prev.text.endsWith("$") && ts.isJsxExpression(child) && child.expression && unsafe(child.expression)) report(child);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}
