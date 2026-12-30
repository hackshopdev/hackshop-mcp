import entries from "@/community-builds.json";
import type { BuildSetup } from "@/lib/core/build-guides";
import type { Locale } from "@/lib/ui/nav";

type Entry = (typeof entries)[number];
export type CommunityBuild = Omit<Entry, "setup"> & { setup?: BuildSetup };
export type SetupBuild = CommunityBuild & { setup: BuildSetup };

/** Open-source projects by other people that the planner and the MCP server suggest. */
export const COMMUNITY_BUILDS = entries as unknown as CommunityBuild[];

/** Builds with a page of their own: software plus hardware, steps, examples and problems. */
export const SETUP_BUILDS = COMMUNITY_BUILDS.filter((build): build is SetupBuild => build.setup !== undefined);

export function setupBuild(id: string): SetupBuild | undefined {
  return SETUP_BUILDS.find((build) => build.id === id);
}

/** The build's own page when it has a full setup, otherwise its card in the list. */
export function buildHref(build: { id: string; setup?: unknown }, locale: Locale): string {
  return `${locale === "ja" ? "/ja" : ""}/community/builds${build.setup ? "/" : "#"}${build.id}`;
}

const LEVELS: Record<Locale, readonly string[]> = {
  en: ["", "Easy", "Some experience", "Intermediate", "Advanced", "Expert"],
  ja: ["", "入門", "やや経験が必要", "中級", "上級", "熟練者向け"],
};
export const buildLevel = (build: CommunityBuild, locale: Locale): string => LEVELS[locale][build.difficulty];

export const BUILD_GROUPS = [
  {
    id: "agents",
    title: { en: "AI agents and assistants", ja: "AIエージェントとアシスタント" },
    text: { en: "Boards you talk to, and gadgets that show what your agent is doing.", ja: "話しかけて使うボードと、エージェントの様子を見せる機器。" },
  },
  {
    id: "home",
    title: { en: "Home and sensors", ja: "家とセンサー" },
    text: { en: "Air, weather, presence, cameras and things that switch on and off.", ja: "空気、天気、人の動き、カメラ、スイッチ。" },
  },
  {
    id: "screens",
    title: { en: "Screens, lights and wearables", ja: "画面・ライト・身につける機器" },
    text: { en: "Dashboards, clocks, badges and handhelds.", ja: "情報画面、時計、バッジ、携帯ゲーム機。" },
  },
  {
    id: "sound",
    title: { en: "Voice and music", ja: "声と音楽" },
    text: { en: "Players and toys that talk.", ja: "音楽プレーヤーと、話すおもちゃ。" },
  },
  {
    id: "robots",
    title: { en: "Robots and things that move", ja: "ロボットと動くもの" },
    text: { en: "Arms, rovers, drones and a lawn mower.", ja: "アーム、走行ロボット、ドローン、芝刈り機。" },
  },
  {
    id: "workshop",
    title: { en: "Machines and workshop tools", ja: "工作機械と作業道具" },
    text: { en: "Printers, a CNC, a keypad and software for the bench.", ja: "3Dプリンター、CNC、キーパッド、作業に使うソフト。" },
  },
] as const;
export type BuildGroup = (typeof BUILD_GROUPS)[number]["id"];

const GROUP_OF_TAG: Record<string, BuildGroup> = {
  agent: "agents",
  "air-quality": "home", temperature: "home", mains: "home", "motion-sensor": "home", relay: "home", "soil-moisture": "home", camera: "home",
  screen: "screens", lights: "screens", "e-paper": "screens", wearable: "screens",
  voice: "sound", "audio-playback": "sound",
  movement: "robots", flight: "robots", arms: "robots",
  cnc: "workshop", "3d-printing": "workshop", software: "workshop", buttons: "workshop",
};

/** A build's group comes from its first tag; a mover wired into Home Assistant belongs with the home. */
export function groupOf(build: CommunityBuild): BuildGroup | undefined {
  const group = GROUP_OF_TAG[build.tags[0]];
  return group === "robots" && build.tags.includes("home-assistant") ? "home" : group;
}
