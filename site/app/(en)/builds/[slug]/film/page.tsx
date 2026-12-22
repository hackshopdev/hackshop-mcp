import { pageMetadata } from "@/lib/page-metadata";
import { notFound } from "next/navigation";
import { OrbFilm } from "@/components/exploded/OrbFilm";
import { embodimentRecipe, embodimentRecipeSlugs } from "@/lib/embodiment-recipes";
import { MUSE_DESK_ORB_PACKAGE } from "@/lib/models/assemblies/muse-desk-orb";
import { RESPEAKER_VOICE_NODE_PACKAGE } from "@/lib/models/assemblies/respeaker-voice-node";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const recipe = embodimentRecipe(slug) ?? notFound();
  return {
    ...pageMetadata(`${recipe.title} concept film | Hackshop`, "Watch the animated 3D assembly concept for " + recipe.title + ".", `/builds/${slug}/film`),
    robots: { index: false, follow: false },
  };
}

export function generateStaticParams() {
  return embodimentRecipeSlugs().map((slug) => ({ slug }));
}

export default async function BuildFilmPage({ params }: Props) {
  const { slug } = await params;
  const recipe = embodimentRecipe(slug);
  if (!recipe) notFound();
  if (slug === "muse-respeaker-voice-node") {
    return <OrbFilm model={RESPEAKER_VOICE_NODE_PACKAGE.model} variant="voice-node" assembly={RESPEAKER_VOICE_NODE_PACKAGE} />;
  }
  return <OrbFilm model={MUSE_DESK_ORB_PACKAGE.model} variant="orb" assembly={MUSE_DESK_ORB_PACKAGE} />;
}
