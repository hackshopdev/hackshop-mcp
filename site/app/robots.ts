import type { MetadataRoute } from "next";

// Explicit rules only: private API routes are listed one by one, so there is
// no Allow/Disallow overlap for crawlers to resolve. /api/plan and /api/img
// (product photos) stay crawlable alongside the public hardware directory.
const PRIVATE_API_PATHS = [
  "/api/projects",
  "/api/email",
  "/api/contact",
  "/api/propose",
  "/api/simulate",
  "/api/telemetry",
  "/api/assembly",
  "/api/diagram",
  "/api/howto",
  "/api/ideas",
  "/api/kits",
  "/api/reminders",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/api/plan", "/api/img", "/api/directory", "/directory.md", "/directory.json"],
      // No trailing slash: "/projects" also covers the My builds index itself
      // (and "/projects/<id>"). The pages are noindex too (lib/noindex.ts).
      disallow: [...PRIVATE_API_PATHS, "/projects", "/ja/projects", "/app/", "/dashboard/"],
    },
    sitemap: ["https://www.hackshop.dev/sitemap.xml", "https://www.hackshop.dev/kits-sitemap.xml"],
    host: "https://www.hackshop.dev",
  };
}
