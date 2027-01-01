import type { DirectoryEntry, HardwareForm } from "./core/directory";
import type { WallItem, WallLocale, WallTag } from "./gadget-wall/types";
import { featureKey } from "./directory-labels";
import { filterDevices } from "./devices/search";

export type DirectoryCard = Pick<DirectoryEntry, "id" | "name" | "brand" | "category" | "form" | "chip" |
  "features" | "official" | "hasModel" | "hasExploded" | "checked"> & {
  categoryLabel: string;
  formLabel: string;
  modelNumbers: string;
  art: string;
  modelPath?: string;
  rotationPath?: string;
  practice?: string;
  href: string;
  title: string;
  build: boolean;
  repoCount: number;
  price: string | null;
  usd: number | null;
  usdMax: number | null;
  tags: WallTag[];
  legacy?: WallItem;
};
const forms: Record<HardwareForm, [string,string]> = {
  glasses: ["Smart glasses","スマートグラス"], watch: ["Watch","腕時計"], ring: ["Ring","指輪"],
  pendant: ["Pendant","ペンダント"], earbuds: ["Earbuds","イヤホン"], clip: ["Clip","クリップ"],
  wristband: ["Wristband","リストバンド"], humanoid: ["Humanoid","ヒューマノイド"],
  desktop: ["Desk robot","卓上ロボット"], arm: ["Robot arm","ロボットアーム"],
  dog: ["Robot dog","四足歩行ロボット"], rover: ["Rover","移動ロボット"], walker: ["Walking robot","歩行ロボット"],
  board: ["Board","開発ボード"], screen: ["Display","ディスプレイ"], camera: ["Camera","カメラ"],
  speaker: ["Speaker","スピーカー"], keyboard: ["Keyboard","キーボード"], handheld: ["Handheld","携帯端末"],
  box: ["Box","ボックス"], sensor: ["Sensor","センサー"], other: ["Other","その他"],
};
export const formName = (form: HardwareForm, locale: WallLocale) => forms[form][locale === "ja" ? 1 : 0];

export type DirectoryFilter = {
  category: string; form: string; brand: string; chip: string; feature: string;
  kind: string; sort: string; tags: WallTag[]; budget: string;
};
export const resetFilter: DirectoryFilter = {
  category: "", form: "", brand: "", chip: "", feature: "", kind: "", sort: "", tags: [], budget: "",
};
export const specialties = ["robots","glasses","wearables","lesson","build","repo","3d","drawing","rotation","reference"] as const;
export const directoryFields = ["category","form","brand","chip","feature","budget"] as const;
export const directoryQueryKeys = [...directoryFields, "kind", "sort"] as const;
export type DirectoryView = "cards" | "images" | "list";
export function directoryView(value: string | null): DirectoryView {
  return value === "images" || value === "list" ? value : "cards";
}

// Rebuild from validated catalog options. Never carry through a pasted URL,
// free-text search, QA or campaign parameters, or a private list selection.
export function publicDirectoryPath(locale: WallLocale, filter: DirectoryFilter, mode: DirectoryView, ids: readonly string[], privateList: boolean) {
  if (privateList) return null;
  const params = new URLSearchParams();
  if (filter.tags.length) params.set("show",filter.tags.join(","));
  for (const key of directoryQueryKeys) if (filter[key]) params.set(key,filter[key]);
  if (mode !== "cards") params.set("layout",mode);
  const query = params.toString().replaceAll("%2C",",");
  const fragment = ids.length > 1 ? "#compare=" + ids.join(",") : ids.length ? "#view=" + ids[0] : "";
  return (locale === "ja" ? "/ja" : "") + "/gadgets" + (query ? "?" + query : "") + fragment;
}
export function specialty(d: DirectoryCard, choice: string) {
  switch (choice) {
    case "robots": return ["desktop","humanoid","arm","rover","walker","dog"].includes(d.form);
    case "glasses": return d.form === "glasses";
    case "wearables": return ["watch","ring","pendant","earbuds","clip","wristband","glasses"].includes(d.form)
      || d.category.startsWith("wearable") || d.category === "audio-wearable";
    case "lesson": return !!d.practice;
    case "build": return d.build;
    case "reference": return !d.build;
    case "repo": return !!d.repoCount;
    case "3d": return d.hasModel;
    case "drawing": return d.hasExploded;
    case "rotation": return !!d.rotationPath;
    default: return true;
  }
}
export function directoryResults(items: DirectoryCard[], search: string, filter: DirectoryFilter) {
  const { kind, tags, sort, budget } = filter;
  const matches = filterDevices(items, search).filter(d =>
    specialty(d, kind) && tags.every(t => d.tags.includes(t))
    && (!filter.brand || filter.brand === d.brand)
    && (!filter.form || filter.form === d.form)
    && (!filter.category || filter.category === d.category)
    && (!filter.chip || filter.chip === d.chip)
    && (!filter.feature || d.features.some(f => featureKey(f) === featureKey(filter.feature)))
    && (!budget || (d.usdMax != null && d.usdMax <= Number(budget))));
  if (sort === "az") matches.sort((a,b) => a.title.localeCompare(b.title,"en",{numeric:true}));
  if (sort === "price" || sort === "high") matches.sort((a,b) => a.usd === b.usd ? 0 :
    a.usd == null ? 1 : b.usd == null ? -1 : (a.usd - b.usd) * (sort === "price" ? 1 : -1));
  if (sort === "recent") matches.sort((a,b) => b.checked.localeCompare(a.checked));
  if (sort === "repos") matches.sort((a,b) => b.repoCount - a.repoCount);
  return matches;
}
export function cleanIds(hash: string, items: DirectoryCard[]) {
  const match = /^#(view|compare)=([a-z0-9,-]+)$/.exec(hash);
  if (!match) return [];
  const keys = [...new Set(match[2].split(","))];
  if (keys.length > 3 || (match[1] === "view" ? keys.length !== 1 : keys.length < 2)) return [];
  return keys.every(id => items.some(i => i.id === id)) ? keys : [];
}
export function illustration(item: Pick<DirectoryEntry, "support" | "id">) {
  return item.support === "build" ? "/renders/" + item.id + "/poster.webp" : "/directory-art/" + item.id + ".svg";
}
export function displayReferencePrice(item: Pick<DirectoryEntry, "priceUsd">, locale: WallLocale) {
  return item.priceUsd == null ? null : (locale === "ja" ? "US$" : "$") + item.priceUsd.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(item.priceUsd) ? 0 : 2, maximumFractionDigits: 2 });
}
