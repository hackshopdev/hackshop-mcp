import scanner from "./3d-scanner.json";
import plant from "./plant-caretaker.json";
import type { Metadata } from "next";
import { isFeaturedBuildReady, type BuildProofBundle } from "../build-proof";
import { pageMetadata } from "../page-metadata";
import { SEO_SITE_URL as origin } from "../seo-schema";
import voice from "./voice-assistant.json";
import camera from "./tracking-camera.json";
import table from "./twin-arm-table.json";
import rover from "./camera-rover.json";
import { japanese } from "./ja";

export type Locale = "en" | "ja";
type Step = {
  title: string;
  actions: string[];
  check: string;
  view: string;
  plate: string;
  files: string[];
  tools: string[];
  parts: string[];
  link: string[] | null;
};
export type GuideCopy = {
  title: string;
  subject: string;
  description: string;
  alt: string;
  activity: string;
  note: string;
  parts: Record<string, (string | null)[]>;
  tools: Record<string, string[]>;
  steps: Step[];
  scope: string;
  match: string;
  limits: string;
  results: string[][];
  sources: string[][];
};

export const published = "2026-12-12";
// Assembly checkpoints, viewer controls and the Studio handoff changed together.
// The films keep their original upload date.
export const viewerUpdated = "2027-01-01";
export const indexTitle = { en: "Interactive build guides", ja: "3D製作ガイド" };
const indexDescription = {
  en: "Build a 3D scanner, plant caretaker, voice assistant, tracking camera, twin-arm table or rover. Explore 3D simulations, print files and step-by-step plans.",
  ja: "3Dスキャナー、給水端末、音声端末、追跡カメラ、双腕ロボットテーブルとカメラローバーの製作ガイドです。必要な部品と工具、10段階の組み立て、3Dモデル、物理シミュレーション、印刷用データをまとめました。",
};

function project(slug: string, seconds: number, en: GuideCopy) {
  const root = "/robot-guides/" + slug;
  const proof = {
    maturity: "digital-prototype",
    interactive_3d: {
      href: root + "/viewer.html",
      source_href: root + "/kit.zip",
      browser: "threejs",
      authoring: "blender",
    },
    demo_video: {
      href: root + "/demo.mp4",
      kind: "simulation-replay",
      duration_seconds: seconds,
      poster_href: root + "/poster.jpg",
      shows_real_hardware: false,
      resolution: { width: 1920, height: 1080 },
    },
    finished_build_photo: { status: "unavailable", reason: "not-built" },
  } satisfies BuildProofBundle;
  return { slug, root, proof, en };
}

const translations: Record<string, GuideCopy> = {
  "3d-scanner": scanner.ja,
  "plant-caretaker": plant.ja,
  "voice-assistant": voice.ja,
  "tracking-camera": camera.ja,
};
export const guides = [
  project("3d-scanner", 12, scanner.en),
  project("plant-caretaker", 12, plant.en),
  project("voice-assistant", 12, voice.en),
  project("tracking-camera", 12, camera.en),
  project("twin-arm-table", 26, {
    ...table,
    title: "Twin-arm table",
    subject: "SO-ARM101",
    description:
      "Mount two SO-ARM101 robot arms on a table, print gripper pads and move blocks. Inspect the CAD, compare grips in simulation and follow ten assembly steps.",
    activity: "Pick up two blocks and set them on their marks. Try the same move with slippery grippers.",
    alt: "Rendered orange and blue SO-ARM101 followers facing two blocks on a wooden workbench",
  }),
  project("camera-rover", 37, {
    ...rover,
    title: "Camera rover",
    subject: "iRobot Create 3 + Pixel 3a",
    description:
      "Make a camera rover with an iRobot Create 3, a Pixel 3a and one 3D-printed cradle. Check the mount, simulate braking and follow the assembly guide.",
    activity:
      "Give a spare phone a rolling camera platform. Test how the mount handles a sudden stop or a low shelf.",
    alt: "Rendered Pixel 3a standing in a printed cradle on the perforated deck of an iRobot Create 3",
  }),
];
export type Guide = (typeof guides)[number];
export const featured = guides.filter((g) => isFeaturedBuildReady(g.proof));
export const copyFor = (g: Guide, l: Locale): GuideCopy =>
  l === "en" ? g.en : (translations[g.slug] ?? japanese(g));
export const indexPath = (l: Locale) => (l === "ja" ? "/ja/guides" : "/guides");
export const guidePath = (g: Guide, l: Locale) => indexPath(l) + "/" + g.slug;
export const staticGuides = () => guides.map((g) => ({ slug: g.slug }));

export function guideMetadata(l: Locale, g?: Guide): Metadata {
  const c = copyFor(g ?? guides[0], l);
  const name = g
    ? l === "ja"
      ? c.title + "の作り方｜" + c.subject
      : c.title + " build guide | " + c.subject
    : indexTitle[l];
  const title = name + " · Hackshop";
  const meta = pageMetadata(
    title,
    g ? c.description : indexDescription[l],
    g ? guidePath(g, l) : indexPath(l),
    {
      url: (g ?? guides[0]).proof.demo_video.poster_href,
      width: 2048,
      height: 1152,
      alt: c.alt,
      type: "image/jpeg",
    },
  );
  return {
    ...meta,
    robots: {
      index: true,
      follow: true,
      googleBot: { "max-image-preview": "large", "max-video-preview": -1, "max-snippet": -1 },
    },
    openGraph: {
      ...meta.openGraph,
      ...(g
        ? {
            videos: [{ url: origin + g.proof.demo_video.href, type: "video/mp4", width: 1920, height: 1080 }],
          }
        : {}),
    },
  };
}
export function guideVideo(g: Guide, l: Locale) {
  const c = copyFor(g, l),
    v = g.proof.demo_video;
  return {
    title: c.title + (l === "ja" ? "の物理シミュレーション" : " physics simulation"),
    description:
      c.activity +
      (l === "ja" ? " 実機未検証のシミュレーションです。" : " Simulation only. No physical build yet."),
    duration: v.duration_seconds,
    thumbnail_loc: origin + v.poster_href,
    content_loc: origin + v.href,
    publication_date: published + "T00:00:00-06:00",
  };
}
export function guideSchema(g: Guide, l: Locale) {
  const c = copyFor(g, l),
    url = origin + guidePath(g, l),
    v = guideVideo(g, l);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          ["Hackshop", l === "ja" ? "/ja" : "/"],
          [indexTitle[l], indexPath(l)],
          [c.title, guidePath(g, l)],
        ].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: origin + path })),
      },
      {
        "@type": "HowTo",
        "@id": url + "#build",
        url,
        inLanguage: l,
        name: l === "ja" ? c.title + "の作り方" : "How to build a " + c.title.toLowerCase(),
        description: c.description,
        image: v.thumbnail_loc,
        datePublished: published,
        dateModified: viewerUpdated,
        author: { "@id": origin + "/#org" },
        video: { "@id": url + "#demo" },
        tool: Object.values(c.tools).map(([name]) => ({ "@type": "HowToTool", name })),
        supply: Object.entries(c.parts)
          .filter(([id]) => id !== "T1")
          .map(([, part]) => ({ "@type": "HowToSupply", name: part[1] })),
        step: c.steps.map((s, i) => ({
          "@type": "HowToStep",
          position: i + 1,
          name: s.title,
          text: [...s.actions, s.check].join(" "),
          url: url + "#step-" + (i + 1),
          image: origin + g.root + "/" + s.view + ".jpg",
        })),
      },
      {
        "@type": "VideoObject",
        "@id": url + "#demo",
        name: v.title,
        description: v.description,
        thumbnailUrl: v.thumbnail_loc,
        uploadDate: v.publication_date,
        duration: "PT" + v.duration + "S",
        contentUrl: v.content_loc,
      },
    ],
  };
}
