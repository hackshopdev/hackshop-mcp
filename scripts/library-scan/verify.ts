import { execFile } from "node:child_process";

/**
 * URL verification with curl. A URL counts as resolved only when curl reaches a
 * 2xx response after at most five redirects. Bot walls (403/429/503) are reported
 * as unresolved, not assumed valid. t.co links resolve to their real targets here.
 */
export type UrlCheck = { url: string; ok: boolean; status: number | null; final_url: string | null; error?: string };
export type Curl = (url: string) => Promise<{ status: number | null; final_url: string | null; error?: string }>;

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 hackshop-library-scan";

export const curl: Curl = (url) => new Promise((resolve) => {
  execFile("curl", ["-sS", "-L", "--max-redirs", "5", "--max-time", "25", "--proto", "=https", "--proto-redir", "=https",
    "-o", "/dev/null", "-A", UA, "-H", "Accept: text/html,application/xhtml+xml,*/*;q=0.8", "-w", "%{http_code} %{url_effective}", "--", url],
  { timeout: 40_000, maxBuffer: 100_000 }, (error, stdout) => {
    const match = String(stdout).trim().match(/^(\d{3}) (\S+)$/);
    if (match && match[1] !== "000") resolve({ status: Number(match[1]), final_url: match[2]! });
    else resolve({ status: null, final_url: null, error: error ? "curl_failed" : "no_response" });
  });
});

export async function verifyUrls(urls: string[], options: { curl?: Curl; concurrency?: number } = {}): Promise<Map<string, UrlCheck>> {
  const run = options.curl ?? curl;
  const unique = [...new Set(urls.filter((url) => /^https:\/\//.test(url)))];
  const results = new Map<string, UrlCheck>();
  for (const url of urls) if (!/^https:\/\//.test(url)) results.set(url, { url, ok: false, status: null, final_url: null, error: "not_https" });
  let next = 0;
  const worker = async () => {
    while (next < unique.length) {
      const url = unique[next++]!;
      let outcome = await run(url);
      // One retry for transient network failures only; HTTP errors are final.
      if (outcome.status === null) outcome = await run(url);
      const ok = outcome.status !== null && outcome.status >= 200 && outcome.status < 300 && !!outcome.final_url?.startsWith("https://");
      results.set(url, { url, ok, status: outcome.status, final_url: outcome.final_url, ...(outcome.error ? { error: outcome.error } : {}) });
    }
  };
  await Promise.all(Array.from({ length: Math.min(options.concurrency ?? 6, unique.length || 1) }, worker));
  return results;
}
