import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { buildSchema } from "@/lib/device-builds/validation";
import { buildLink } from "@/lib/device-builds/link";
import { reviewSchema } from "@/lib/device-feedback/validation";
import { encodeNote } from "@/lib/device-builds/report";
import { decodeNote } from "@/lib/device-builds/report-validation";
import { BuildReportFields, ReportDetails } from "@/components/device-builds/BuildReport";

const report = {
  revision: "C152 Rev. 1", firmware: "Test v1.2.0", tested_on: "2026-10-04",
  worked: "Button presses counted.", issue: "One press counted twice.", fix: "Added a short delay.",
};
const photo = { title: "My counter", locale: "en", link: "", maker_name: "S", body: "Done", consent: "yes" };
const rating = { rating: 4, body: "Done" };

describe("Build reports", () => {
  it("recognizes only canonical public clip shapes and preserves independent public maker sites", () => {
    for (const source of ["https://m.youtube.com/watch?v=abc1234_-xy", "https://youtu.be/abc1234_-xy?t=10",
      "https://www.youtube.com/shorts/abc1234_-xy?si=drop", "https://youtube-nocookie.com/embed/abc1234_-xy"])
      expect(buildLink(source)).toEqual({ href: "https://www.youtube.com/watch?v=abc1234_-xy", host: "youtube.com", provider: "YouTube" });
    expect(buildLink("https://player.vimeo.com/video/1234")).toEqual({ href: "https://vimeo.com/1234", host: "vimeo.com", provider: "Vimeo" });
    for (const href of ["https://maker.example/blog/board#c152", "https://github.com/example/project",
      "https://blog.example.jp/?p=33", "https://workshop.example/kit/v1"])
      expect(buildLink(href)).toMatchObject({ href, provider: null });
  });
  it("rejects unsupported videos and potentially private links in both the form and the API", () => {
    for (const link of ["http://youtu.be/abc1234_-xy", "https://user:secret@host.example/test", "https://host.example:8443/test",
      "https://youtube.com.example/watch?v=abc1234_-xy", "https://youtube.com/watch?v=abc1234_-xy&v=abc1234_-xx",
      "https://youtube.com/watch?v=bogus", "https://www.vimeo.com/1234/private", "https://player.vimeo.com/video/1234?h=secret",
      "https://vimeo.com/1234#secret", "https://drive.google.com/file/d/id", "https://host.internal/test", "https://printer.local/test",
      "https://127.0.0.1", "https://[::1]/file", "https://host.ts.net/notes", "https://host.example/movie.mp4",
      "https://host.example/file?X-Amz-Signature=secret", "https://host.example/page#access_token=secret"]) {
      expect(buildLink(link), link).toBeNull();
      expect(buildSchema.safeParse({ ...photo, link }).success, link).toBe(false);
    }
  });
  it.each([["photo", buildSchema, photo], ["text", reviewSchema, rating]] as const)(
    "validates short, useful, moderated details on %s submissions", (_, schema, input) => {
      expect(schema.safeParse({ ...input, report }).success).toBe(true);
      expect(schema.safeParse({ ...input, report: { ...report, issue: "", fix: "" } }).success).toBe(true);
      for (const patch of [
        { revision: "" }, { revision: " \n" }, { worked: "" }, { tested_on: "2026-02-31" }, { tested_on: "2999-01-01" },
        { tested_on: "2026-10-05T09:20:14Z" }, { worked: "https://example.org" }, { issue: "buy followers" },
        { revision: "lab@example.travel" }, { verified: true }, { reviewed_by: "mine" }, { fix: "x".repeat(2048) },
        { fix: "reboot", issue: "" }, { firmware: "token=secretvalue" }, { worked: "\u0000sample" },
      ]) expect(schema.safeParse({ ...input, report: { ...report, ...patch } }).success, JSON.stringify(patch)).toBe(false);
      expect(schema.safeParse({ ...input, report, body: "x".repeat(1200) }).success).toBe(false);
      expect(schema.safeParse({ ...input, body: encodeNote("ok", report) }).success).toBe(false);
      expect(schema.safeParse({ ...input, body: "ordinary notes" }).success).toBe(true);
    },
  );
  it("round trips Japanese and English details, and preserves legacy notes", () => {
    for (const text of ["普通のレビュー", "v1\n{data: example}", ""]) expect(decodeNote(text)).toEqual({ body: text });
    const detailed = { ...report, worked: "電源が入った。", issue: "エラー\n画面が暗い", fix: "再起動したら直りました。" };
    expect(decodeNote(encodeNote("追記", detailed))).toEqual({ body: "追記", report: detailed });
    expect(decodeNote(encodeNote("Private", detailed).slice(0, -1)).report).toBeUndefined();
  });
  it.each(["en", "ja"] as const)("shows reader attribution, exact fields, dates and verification scope in %s", locale => {
    const make = (checkedPhoto?: number) => renderToStaticMarkup(createElement(ReportDetails, { report, checkedPhoto, locale }));
    expect(make()).toContain('data-report-evidence="reader"');
    const html = make(1);
    expect(html).toContain('data-report-evidence="photo_checked"');
    for (const value of Object.values(report)) expect(html).toContain(value);
    expect(html).toContain(locale === "ja" ? "写真2" : "photo 2");
    expect(html).not.toContain("Verified build");
    const unresolved = renderToStaticMarkup(createElement(ReportDetails, { report: { ...report, fix: "" }, locale }));
    expect(unresolved).toContain(locale === "ja" ? "解決策の記載なし" : "No fix reported");
    const editor = renderToStaticMarkup(createElement(BuildReportFields, {
      mode: "photo", locale, report, onChange: () => {}, notes: "",
    }));
    expect(editor).toContain('data-report-form="photo"');
    expect(editor).toContain('type="date"');
    expect(editor).toContain('data-private');
    expect(editor).not.toContain("verified_photo");
  });
});
