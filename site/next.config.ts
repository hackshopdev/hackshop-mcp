import type { NextConfig } from "next";
import { BOARD_SLUGS } from "./lib/board-slugs";

const config: NextConfig = {
  reactStrictMode: true,
  // Asset discovery for gallery and social cards can trace all of public/.
  // Browsers fetch the guide downloads directly from Vercel's static host.
  // Starter kits are read from content/kits at runtime (lib/kits/seeds.ts).
  outputFileTracingIncludes: {
    "/kits": ["./content/kits/*.md"],
    "/kits/**/*": ["./content/kits/*.md"],
    "/ja/kits": ["./content/kits/*.md"],
    "/ja/kits/**/*": ["./content/kits/*.md"],
    "/sitemap.xml": ["./content/kits/*.md"],
    "/kits-sitemap.xml": ["./content/kits/*.md"],
  },
  outputFileTracingExcludes: {
    // Directory GLBs and pre-rendered cards are addressed by public URLs.
    // Keep the files on the static host without copying them into each function.
    "/*": [
      "./public/robot-guides/**/*", "./public/studio-assets/**/*", "./public/shorts/**/*",
      "./public/directory-models/**/*", "./public/social/**/*",
    ],
    // The social card reads still pictures only. With every video and 3D model it passes Vercel's 250 MB limit.
    "/og/**/*": ["./public/**/*.{mp4,webm,glb,stl,zip}"],
  },
  // Catalog and tags are read at runtime from the project root (server-only).
  experimental: {
    globalNotFound: true,
    // site/lib/core is mirrored from src/core, which uses ESM ".js" imports.
    extensionAlias: {
      ".js": [".ts", ".tsx", ".js"],
    },
  },
  async headers() {
    return [{ source: "/ja/:path*", headers: [{ key: "Content-Language", value: "ja" }] }];
  },
  async redirects() {
    return [
      { source: "/resources/muse", destination: "/muse", permanent: true },
      // Exact old links only. Never guess a board from a partial model number.
      { source: "/resources/muse-gadgets-getting-started", destination: "/muse#build", permanent: true },
      { source: "/ja/resources/muse-gadgets-getting-started", destination: "/ja/resources/muse-gadgets-hajimekata", permanent: true },
      ...[
        ["/muse/waveshare-s3-175c", "/muse/waveshare-amoled-1-75c"],
        ["/muse/waveshare-amoled-175c", "/muse/waveshare-amoled-1-75c"],
        ["/uses/plan-radar", "/uses/plane-radar"],
      ].flatMap(([source, destination]) => ["", "/ja"].map(prefix => ({
        source: prefix + source, destination: prefix + destination, permanent: true,
      }))),
      // A new build starts in the planner.
      { source: "/projects/new", destination: "/#start", permanent: false },
      { source: "/ja/projects/new", destination: "/ja#start", permanent: false },
      // Short addresses people guess.
      ...[
        ["/builds", "/uses"],
        ["/build", "/uses"],
        ["/boards", "/muse"],
        ["/catalog", "/devices"],
        ["/library", "/devices"],
        ["/teardowns", "/reverse-engineering"],
        ["/hacks", "/reverse-engineering"],
        ["/shop", "/store"],
        ["/echo", "/firmware/amazon-echo"],
        ["/sticky-calendar", "/displays/sticky-calendar"],
        ["/stopwatch", "/muse/stopwatch"],
        ["/planner", "/#start"],
      ].flatMap(([source, destination]) => ["", "/ja"].map((prefix) => ({
        source: `${prefix}${source}`,
        destination: destination.startsWith("/#") ? `${prefix || "/"}${destination.slice(1)}` : `${prefix}${destination}`,
        permanent: false,
      }))),
      // The 3D workbench has no /ja edition.
      { source: "/ja/workbench", destination: "/workbench", permanent: false },
      { source: "/ja/workbench/:slug", destination: "/workbench/:slug", permanent: false },
      // Both editions refer to the same original kit files.
      { source: "/ja/kits/format.md", destination: "/kits/format.md", permanent: true },
      { source: "/ja/kits/:slug/kit.md", destination: "/kits/:slug/kit.md", permanent: true },
      ...Object.entries(BOARD_SLUGS)
        .filter(([deviceId, slug]) => deviceId !== slug)
        .flatMap(([deviceId, slug]) => ["", "/ja"].map(prefix => ({
          source: `${prefix}/muse/${deviceId}`,
          destination: `${prefix}/muse/${slug}`,
          permanent: true,
        }))),
    ];
  },
};

export default config;
