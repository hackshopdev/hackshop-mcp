import { roomSignHTML, signFile } from "@/lib/room-sign";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ file: signFile("en") }, { file: signFile("ja") }];
}

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const locale = file === signFile("ja") ? "ja" : file === signFile("en") ? "en" : null;
  if (!locale) return new Response("Not found", { status: 404 });
  return new Response(roomSignHTML(locale), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
    },
  });
}
