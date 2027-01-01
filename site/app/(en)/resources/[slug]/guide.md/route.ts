import { fieldGuides, fieldResponse } from "@/lib/field-guides";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return fieldGuides.map(({ slug }) => ({ slug }));
}

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  return fieldResponse((await params).slug, "en");
}
