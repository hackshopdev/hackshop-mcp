import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import styles from "./kits.module.css";

// Kit bodies are untrusted Markdown: raw HTML is skipped (never rendered),
// images are dropped, and links open in a new tab without a referrer.
// react-markdown's default URL transform already removes javascript: links.

const DISALLOWED = ["img", "iframe", "script", "style"];

export function KitMarkdown({ markdown }: { markdown: string }) {
  return (
    <div className={styles.prose}>
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        disallowedElements={DISALLOWED}
        unwrapDisallowed={false}
        components={{
          h1: ({ children }) => <h3>{children}</h3>,
          h2: ({ children }) => <h3>{children}</h3>,
          table: ({ children }) => (
            <div className={styles.tableWrap}>
              <table>{children}</table>
            </div>
          ),
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc">
              {children}
            </a>
          ),
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
