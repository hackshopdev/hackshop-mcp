import picocalc from "./picocalc";
import sticky from "./sticky";
import waveshare from "./waveshare";
import type { MakerLocale, MakerProjectGuide } from "./types";

export const makerProjects: MakerProjectGuide[] = [picocalc, sticky, waveshare];

export function makerProjectPath(project: MakerProjectGuide, locale: MakerLocale) {
  return (locale === "ja" ? "/ja" : "") + "/reverse-engineering/" + project.slug;
}

export const blenderSource = "https://github.com/hackshopdev/hackshop-mcp/blob/main/scripts/blender/maker-projects.py";

export function makerPhotoStatus(project: MakerProjectGuide, locale: MakerLocale) {
  const ja = locale === "ja";
  const photo = ja
    ? "動画は制作手順を示すアニメーションです。Hackshopではまだ実機を組み立てていないため、完成品の写真はありません。"
    : "The walkthrough is illustrated. Hackshop hasn’t assembled this project, so we don’t yet have a finished-build photo.";
  if (project.deviceId !== "waveshare-esp32-s3-touch-lcd-4-3b") return photo;
  return photo + (ja
    ? " オレンジ色のスタンドは形状を説明するための参考モデルです。印刷には出典にある作者のSlimケース用データをお使いください。"
    : " The orange stand illustrates the enclosure concept. For a printable case, use the maker’s Slim files linked under sources.");
}

export function makerBrief(project: MakerProjectGuide, locale: MakerLocale) {
  const copy = project[locale];
  const ja = locale === "ja";
  const origin = "https://www.hackshop.dev";
  const parts = copy.parts.map(part => "- " + part);
  const steps = copy.steps.map((step, index) => `${index + 1}. **${step.title}** ${step.text}`);
  const checks = copy.checks.map(check => "- " + check);
  const links = project.sourceLinks.map(link =>
    `- [${ja ? link.labelJa ?? link.label : link.label}](${new URL(link.url, origin).href})`);
  return [
    "# " + copy.title, copy.summary, project.credit, copy.evidence, makerPhotoStatus(project, locale),
    "## " + (ja ? "用意するもの" : "What you need"), parts.join("\n"),
    "## " + (ja ? "作り方" : "Build steps"), steps.join("\n\n"),
    "## " + (ja ? "動作の確認" : "Check your build"), checks.join("\n"),
    project.download && `[${copy.downloadLabel ?? (ja ? "ファイルを取得" : "Download the project file")}](${new URL(project.download, origin).href})`,
    "## " + (ja ? "出典" : "Sources"), links.join("\n"),
  ].filter(Boolean).join("\n\n") + "\n";
}
