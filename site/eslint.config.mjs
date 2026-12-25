import ts from "@typescript-eslint/eslint-plugin";
import parser from "@typescript-eslint/parser";
import hooks from "eslint-plugin-react-hooks";
import next from "@next/eslint-plugin-next";

// Next 16 no longer ships the "next lint" command. Check application and tooling
// sources, excluding generated bundles, imported data and build products.
export default [
  { ignores: [".next/**", "public/**", "out/**", "next-env.d.ts"] },
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    languageOptions: { parser, ecmaVersion: "latest", sourceType: "module" },
    plugins: { "@typescript-eslint": ts, "react-hooks": hooks, "@next/next": next },
    // Keep existing page-specific directives for optional framework rules.
    linterOptions: { reportUnusedDisableDirectives: "off" },
    rules: {
      "constructor-super": "error",
      "for-direction": "error",
      "getter-return": "error",
      "no-async-promise-executor": "error",
      "no-compare-neg-zero": "error",
      "no-cond-assign": "error",
      "no-const-assign": "error",
      "no-debugger": "error",
      "no-dupe-args": "error",
      "no-dupe-else-if": "error",
      "no-dupe-keys": "error",
      "no-func-assign": "error",
      "no-import-assign": "error",
      "no-loss-of-precision": "error",
      "no-self-assign": "error",
      "no-unreachable": "error",
      "no-unsafe-finally": "error",
      "use-isnan": "error",
      "valid-typeof": "error",
      "@typescript-eslint/no-duplicate-enum-values": "error",
      "@typescript-eslint/no-misused-new": "error",
      "@typescript-eslint/no-non-null-asserted-optional-chain": "error",
    },
  },
  {
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}"],
    rules: {
      "@next/next/no-assign-module-variable": "error",
      "@next/next/no-head-import-in-document": "error",
      "@next/next/no-script-component-in-head": "error",
      "@next/next/no-sync-scripts": "error",
    },
  },
  {
    // The /uses server pages call plain domain helpers named useCaseFor and usePath.
    files: ["app/**/*.tsx", "components/**/*.tsx", "**/hooks/**/*.ts"],
    ignores: ["**/uses/**"],
    rules: { "react-hooks/rules-of-hooks": "error" },
  },
  {
    files: ["components/workbench/**/*.{ts,tsx}", "scripts/workbench/**/*.mjs", "lib/workbench/**/*.ts"],
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "react-hooks/exhaustive-deps": "error",
      "@typescript-eslint/no-unused-vars": "error",
    },
  },
];
