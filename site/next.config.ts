import type { NextConfig } from "next";
import { BOARD_SLUGS } from "./lib/board-slugs";

const config: NextConfig = {
  reactStrictMode: true,
  // Asset discovery for gallery and social cards can trace all of public/.
  // Browsers fetch the guide downloads directly from Vercel's static host.
  outputFileTracingExcludes: {
    "/*": ["./public/robot-guides/**/*", "./public/studio-assets/**/*"],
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
