import "server-only";
import { lessonPath } from "./core/hardware-lessons";
import { directoryEntries, newDevices } from "./directory";
import type { WallLocale, WallTag } from "./gadget-wall/types";
import { wallItems } from "./gadget-wall";
import { featureLabel } from "./directory-labels";
import { categoryName } from "./device-categories";
import { deviceIdentifiers } from "./devices/identifiers";
import { displayReferencePrice, formName, illustration, type DirectoryCard } from "./directory-ui";

const devices = new Map(directoryEntries().map(entry => [entry.id, entry]));
const lead = [
  "m5stack-stackchan", "brilliant-labs-halo", "m5stack-cardputer-adv", "reachy-mini-wireless",
  "seeed-respeaker-clip", "raspberry-pi-5", "m5stack-stopwatch", "xgo-duck",
  "omi-pendant", "seeed-sensecap-watcher", "geekmagic-smalltv-ultra", "seeed-reterminal-e1002",
];
const features: Partial<Record<WallTag,RegExp>> = {
  epaper: /e-?paper|e-?ink/i, mic: /^mic$|microphone/i, camera: /camera/i,
  speaker: /speaker/i, voice: /voice|speech|assistant/i, screen: /display|screen|oled|lcd/i,
  games: /games|gaming/i, home: /home-assistant|smart-home/i, ai: /edge-ai|on-device-ai|local-ai/i,
};
export function directoryCards(locale: WallLocale): DirectoryCard[] {
  const originals = wallItems(locale);
  const byId = new Map(originals.map(i => [i.id, i]));
  const ordered = new Map<string, number>();
  const add = (id?: string) => { if (id && !ordered.has(id) && devices.has(id)) ordered.set(id, ordered.size); };
  lead.forEach(add);
  const groups = ["wearable","robot","other"].map(group => newDevices.filter(d =>
    (["desktop","humanoid","arm","dog","rover","walker"].includes(d.form) ? "robot"
      : ["glasses","wristband","watch","ring","pendant","earbuds","clip"].includes(d.form) ? "wearable" : "other") === group));
  for (let i = 0; i < Math.max(originals.length, newDevices.length); i++) {
    add(originals[i]?.id);
    add(groups[i % 3][Math.floor(i/3)]?.id);
  }
  newDevices.forEach(item => add(item.id));
  return Array.from(ordered.keys(), id => {
    const d = devices.get(id)!;
    const legacy = byId.get(id);
    const practice = lessonPath(id, locale);
    const tags = legacy ? legacy.tags : (Object.keys(features) as WallTag[]).filter(key => d.features.some(f => features[key]?.test(f)));
    if (!legacy && d.priceUsd != null && d.priceUsd <= 50) tags.push("cheap");
    const formLabel = formName(d.form, locale);
    const categoryLabel = categoryName(d.category, locale);
    const modelNumbers = [d.id === "espressif-esp-vocat-v1-2" ? "JARVIS Desk Bot" : "", d.brand,d.chip,formLabel,d.form,...d.features,
      legacy ? deviceIdentifiers(id) : "",id === "m5stack-stackchan" ? "スタックチャン" : "",
      d.form === "glasses" ? "AI glasses メガネ AI眼鏡 AIグラス" : "", d.category === "robot" ? "ロボット" : "", ...d.features.map(f => featureLabel(f,"ja"))].join(" ");
    return {
      id, name: d.name, title: legacy?.name || d.name, brand: d.brand, category: d.category, form: d.form,
      categoryLabel, formLabel, chip: d.chip, features: d.features, official: d.official,
      modelNumbers, art: illustration(d), href: (locale === "ja" ? "/ja" : "") + "/devices/" + id,
      ...(practice && { practice }),
      ...(d.urls.model ? { modelPath: new URL(d.urls.model).pathname } : {}),
      ...(d.urls.rotation ? { rotationPath: new URL(d.urls.rotation).pathname } : {}),
      build: d.support === "build", hasModel: d.hasModel, hasExploded: d.hasExploded, repoCount: d.repos.length,
      checked: d.checked, price: legacy ? legacy.price ?? null : displayReferencePrice(d, locale),
      usd: d.priceUsd, usdMax: d.priceMaxUsd, legacy, tags,
    };
  });
}
