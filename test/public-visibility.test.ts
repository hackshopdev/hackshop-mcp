import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { expect, it, vi } from "vitest";
import { publicShareTarget, sharePublicPage } from "@/lib/public-share";
import { visibleActions } from "@/lib/ui/nav-analytics";
import { REPLIES } from "@/lib/use-cases/replies";
import { examples } from "@/lib/ui/first-examples";
import { ReplyPreview } from "@/components/use-cases/ReplyPreview";
import { track } from "@/lib/analytics";

vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/use-cases/muse-assistant",
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

const publicLinks = [
  ["/gadgets#view=m5stack-sticks3", "gadgets"],
  ["/gadgets#compare=m5stack-sticks3,m5stack-stickc-plus2", "gadgets"],
  ["/devices/m5stack-cores3", "devices"],
  ["/models/m5stack-sticks3#drawing=case", "models"],
  ["/gallery#view=m5stack-cores3", "gallery"],
  ["/resources/muse-on-a-raspberry-pi", "resources"],
  ["/reverse-engineering/m5stack-stopwatch-bench-counter", "reverse-engineering"],
  ["/muse/sticks3", "muse"],
  ["/tools/esp32-port-finder", "tools"],
  ["/uses/desk-buddy", "uses"],
  ["/use-cases/muse-assistant", "use-cases"],
  ["/build/m5stack-cores3", "build"],
  ["/use-cases/muse-assistant#reply-desk", "muse_example"],
] as const;

for (const locale of ["en", "ja"] as const) {
  const prefix = locale === "ja" ? "/ja" : "";
  it.each(publicLinks)("counts visible %s sharing once in " + locale, (path, surface) => {
    const destination = prefix + path;
    const target = publicShareTarget(destination);
    expect(target?.surface).toBe(surface);
    const button = { getAttribute: (key: string) => key === "data-public-share" ? surface : null };
    const send = vi.fn();
    const view = visibleActions(send, destination.split("#")[0]);
    for (const ratio of [0.1, 0.49]) view(button, ratio);
    expect(send).not.toHaveBeenCalled();
    view(button, 0.5);
    view(button, 1);
    view({ getAttribute: name => name === "data-public-share" ? "my-private-schedule" : null }, 1);
    expect(send.mock.calls).toEqual([["share_control_viewed", { surface, locale }]]);
  });
  it("links each public demo in " + locale + " to the exact board without the reader's data", async () => {
    const html = renderToStaticMarkup(createElement(ReplyPreview, { locale }));
    expect(html).toContain('data-public-share="muse_example"');
    for (const item of REPLIES) {
      vi.mocked(track).mockClear();
      const share = vi.fn().mockResolvedValue(undefined);
      const path = prefix + examples[item.id].href;
      expect(await sharePublicPage(path, { share })).toBe("native");
      expect(share).toHaveBeenCalledWith({ url:
        "https://www.hackshop.dev" + prefix +
        "/use-cases/muse-assistant?utm_source=hackshop_share&utm_medium=referral&utm_campaign=muse_example#reply-" + item.id,
      });
      const metadata = { locale, surface: "muse_example", method: "native" };
      expect(vi.mocked(track).mock.calls).toEqual([["share_started", metadata], ["share_native_completed", metadata]]);
    }
  });
}

it("accepts only the built-in Muse demos on the public article", () => {
  for (const link of [
    "/use-cases/muse-assistant#reply-private", "/ja/use-cases/muse-assistant#reply-remote?phone=123",
    "/ja/use-cases/muse-assistant#reply-desk#token", "/use-cases/muse-assistant#compare",
    "/ja/use-cases/print-your-calendar#reply-fridge", "/use-cases/muse-assistant?text=x#reply-fridge",
    "/ja/projects#reply-desk", "/ja/ja/use-cases/muse-assistant#reply-desk",
  ]) expect(publicShareTarget(link)).toBeNull();
});
