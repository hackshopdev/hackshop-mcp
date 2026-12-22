import entries from "@/community-builds.json";

export type CommunityBuild = (typeof entries)[number];

/** Open-source projects by other people that the planner and the MCP server suggest. */
export const COMMUNITY_BUILDS: CommunityBuild[] = entries;

export const BUILD_GROUPS = [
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
