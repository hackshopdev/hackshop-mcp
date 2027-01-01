import type { Metadata, Viewport } from "next";
import "@/app/globals.css";
import { pageMetadata } from "@/lib/page-metadata";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { AuthProvider } from "@/components/auth/ClientAuth";
import { NavTracking } from "@/components/NavTracking";
import { DirectoryLanguageProvider } from "@/components/lang/DirectoryLanguage";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.hackshop.dev"),
  ...pageMetadata(
    "Hackshop | Hardware projects for people and AI agents",
    "Explore hackable devices, compare Muse boards and build a gadget with exact-model guides, 3D models, sourced parts and downloadable project files.",
    "/",
  ),
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://www.hackshop.dev/#org",
      name: "Hackshop",
      url: "https://www.hackshop.dev",
      description:
        "Helps people and their AI agents build physical gadgets: board picks, parts, build and assembly steps. Starts with Meta's Muse Gadgets.",
      sameAs: [
        "https://x.com/hackshopdev",
        "https://www.facebook.com/profile.php?id=61597458300658",
        "https://github.com/hackshopdev",
      ],
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        url: "https://www.hackshop.dev/contact",
      },
    },
    {
      "@type": "WebSite",
      "@id": "https://www.hackshop.dev/#site",
      url: "https://www.hackshop.dev",
      name: "hackshop",
      description:
        "Give your AI agent a body: pick a board, get the parts and build steps, or point your agent at hackshop.dev.",
      publisher: { "@id": "https://www.hackshop.dev/#org" },
    },
  ],
};

export function SiteDocument({
  lang, children,
}: {
  lang: "en" | "ja";
  children: React.ReactNode;
}) {
  const content = (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <DirectoryLanguageProvider>{children}</DirectoryLanguageProvider>
      <GoogleAnalytics />
      <NavTracking />
    </>
  );

  return (
    <html lang={lang}>
      <body>
        {/* Loads Clerk only for signed-in visitors or on a Sign in click. */}
        <AuthProvider>{content}</AuthProvider>
      </body>
    </html>
  );
}
