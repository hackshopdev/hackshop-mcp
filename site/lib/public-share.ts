import { publicLessonRoute } from "./lessons/paths";
import { track } from "./analytics";
import { isUseCaseSlug } from "./use-cases/slugs";
import { isReplyExample } from "./ui/first-examples";
import { isShareSurface } from "./share-surfaces";

type ShareClient = {
  share?: (data: ShareData) => Promise<void>;
  clipboard?: Pick<Clipboard, "writeText">;
};

export type ShareOutcome = "native" | "cancelled" | "copied" | "manual" | "invalid";

/** Only receives checked catalog routes. Never use location, user text, notes or a saved project ID. */
export function publicShareTarget(path: string) {
  const board = /^\/ja\/muse\/stopwatch#project-(counter|trackpad|globe)$/.test(path)
    ? "/ja/muse/stopwatch" : path;
  const route = /^(?:\/ja)?\/(?:(build|tools|resources|muse|reverse-engineering|devices)\/[a-z0-9][a-z0-9-]*|(uses)(?:\/[a-z0-9-]+)?|(gallery)(?:#view=[a-z0-9-]+)?|(gadgets)(?:#(?:view=[a-z0-9-]+|compare=[a-z0-9-]+(?:,[a-z0-9-]+){1,2}))?|(models)\/[a-z0-9][a-z0-9-]*#drawing(?:=[a-z0-9][a-z0-9-]*)?)$/.exec(board);
  const article = /^(?:\/ja)?\/use-cases\/([a-z0-9-]+)$/.exec(path);
  const example = isReplyExample(path.replace(/^\/ja\//, "/"));
  const lesson = publicLessonRoute(path);
  if (!lesson && !route && !example && !isUseCaseSlug(article?.[1])) return null;
  const surface = lesson ? "lessons" : route ? route.slice(1).find(Boolean) : example ? "muse_example" : "use-cases";
  if (!isShareSurface(surface)) return null;
  const url = new URL(path, "https://www.hackshop.dev");
  // A shared link can be recognized on arrival without tying a recipient to the sender.
  url.searchParams.set("utm_source", "hackshop_share");
  url.searchParams.set("utm_medium", "referral");
  url.searchParams.set("utm_campaign", surface);
  return { url: url.href, surface, locale: path.startsWith("/ja/") ? "ja" : "en" };
}

export async function sharePublicPage(path: string, client: ShareClient): Promise<ShareOutcome> {
  const target = publicShareTarget(path);
  if (!target) return "invalid";
  const { url, ...context } = target;
  const native = typeof client.share === "function";
  track("share_started", { ...context, method: native ? "native" : "clipboard" });
  if (native) {
    try {
      await client.share!({ url });
      track("share_native_completed", { ...context, method: "native" });
      return "native";
    } catch (error) {
      if ((error as { name?: string } | null)?.name === "AbortError") {
        track("share_cancelled", { ...context, method: "native" });
        return "cancelled";
      }
    }
  }
  try {
    if (client.clipboard?.writeText) {
      await client.clipboard.writeText(url);
      track("share_link_copied", { ...context, method: "clipboard" });
      return "copied";
    }
  } catch {
    // Denied clipboard access still leaves a selectable link.
  }
  track("share_manual", { ...context, method: "manual" });
  return "manual";
}
