import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { isKitStepLine, isKitWebLink } from "@/lib/kits/parse";
import type { KitEntry } from "@/lib/kits/types";
import { KitProgress, KitStepToggle } from "./KitProgress";
import styles from "./kits.module.css";

// Kit bodies are untrusted Markdown: raw HTML is skipped (never rendered),
// images are dropped, and links open in a new tab without a referrer.
// react-markdown's default URL transform already removes javascript: links.

const DISALLOWED = ["img", "iframe", "script", "style"];

export function KitMarkdown({ markdown, anchors, progress, ja = false }: {
  markdown: string;
  anchors: Map<string, string>;
  progress?: Pick<KitEntry, "slug" | "source" | "published_at">;
  ja?: boolean;
}) {
  // Use the validator's top-level numbered lines. Nested lists remain plain notes.
  const lines = progress
    ? markdown.split("\n").flatMap((line, index) => isKitStepLine(line) ? [index + 1] : [])
    : [];
  const content = (
    <div className={styles.prose}>
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        disallowedElements={DISALLOWED}
        unwrapDisallowed={false}
        components={{
          h1: ({ children }) => <h3>{children}</h3>,
          h2: ({ children }) => <h3>{children}</h3>,
          li: ({ node, children, ...props }) => {
            const step = lines.indexOf(node?.position?.start.line ?? 0) + 1;
            return <li {...props}>{children}{step > 0 && <KitStepToggle step={step} />}</li>;
          },
          table: ({ children }) => (
            <div className={styles.tableWrap}>
              <table>{children}</table>
            </div>
          ),
          a: ({ href, children }) => {
            const local = href && anchors.get(href);
            if (local) return <a href={local}>{children}</a>;
            if (!href || !isKitWebLink(href)) return <>{children}</>;
            return <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc">
              {children}
            </a>;
          },
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
  if (!progress || !lines.length) return content;
  const key = `hackshop-kit-checks-v1:${progress.slug}:${progress.published_at ?? "seed"}:${lines.length}`;
  return <KitProgress key={key} storageKey={key} source={progress.source} count={lines.length} ja={ja}>
    {content}
  </KitProgress>;
}
