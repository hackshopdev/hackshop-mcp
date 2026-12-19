/**
 * Sticky Calendar: Hackshop's open firmware that turns a Seeed reTerminal
 * Sticky into a family calendar. The firmware lives in firmware/sticky-calendar.
 *
 * It is a digital prototype checked in software only. Keep `evidence` word for
 * word: the guide page, build-guides.json and the planner all quote it.
 */
export const guide = "/displays/sticky-calendar";
export const files = "/sticky-calendar";
export const published = "2026-12-19";
export const evidence = "compiles; parser tests pass; host render; not yet run on a physical Sticky by Hackshop";
export const evidenceJa = "ビルド成功・解析テスト合格・PC上で描画を確認。Hackshopは実機のStickyではまだ動かしていません";
export const device = "seeed-reterminal-sticky";
export const price = { usd: 49.9, checked: "2026-12-19", href: "https://www.seeedstudio.com/reTerminal-Sticky-p-6861.html" };
export const repo = "https://github.com/hackshopdev/hackshop-mcp/tree/main/firmware/sticky-calendar";
export const readme = "https://github.com/hackshopdev/hackshop-mcp/blob/main/firmware/sticky-calendar/README.md";
export const render = { href: files + "/host-render.png", error: files + "/host-render-error.png", width: 800, height: 480 };
export const config = files + "/config.example.txt";

export const metadataCopy = {
  en: {
    title: "Make a family calendar on a $49.90 reTerminal Sticky · Hackshop",
    description: "Open firmware that shows today and the next few days from your private iCal feeds on Seeed's 3.97-inch e-paper Sticky. Back up first, then build it with Claude Code.",
    alt: "Host render of the Sticky Calendar layout with invented events. Not a photo of the device.",
  },
  ja: {
    title: "49.90ドルのreTerminal Stickyで家族カレンダーを作る · Hackshop",
    description: "SeeedのStickyの3.97インチ電子ペーパーに、非公開iCalの今日と数日先の予定を表示するオープンなファームウェア。先にバックアップを取り、Claude Codeと一緒に作ります。",
    alt: "架空の予定で描いたSticky Calendarの画面（PC上の描画で、実機の写真ではありません）",
  },
};
