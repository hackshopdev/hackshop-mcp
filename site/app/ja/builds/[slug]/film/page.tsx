import { OrbFilm } from "@/components/exploded/OrbFilm";
import { MUSE_DESK_ORB_PACKAGE } from "@/lib/models/assemblies/muse-desk-orb";
import { RESPEAKER_VOICE_NODE_PACKAGE } from "@/lib/models/assemblies/respeaker-voice-node";
import { notFound } from "next/navigation";
import { HardwareLink, HardwarePage } from "@/components/japanese/HardwareUI";
import { embodimentRecipe, embodimentRecipeSlugs } from "@/lib/embodiment-recipes";
import { hardwareRecipeCopy } from "@/lib/japanese/HardwareRecipes";
import { japaneseMetadata } from "@/lib/japanese/metadata";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return embodimentRecipeSlugs().map(slug => ({ slug })); }
const intro = "設計モデルから制作したアニメーションです。実機の動作や組み付けの検証映像はまだありません。";
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const copy = hardwareRecipeCopy[slug] ?? notFound();
  return { ...japaneseMetadata(`/builds/${slug}/film`, `${copy.title} の設計映像`, intro), robots: { index: false, follow: false } };
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const demo = embodimentRecipe(slug)?.proof.demo_video ?? notFound();
  return <HardwarePage title={`${hardwareRecipeCopy[slug].title} の設計映像`} intro={intro}>
    {slug === "muse-respeaker-voice-node"
      ? <OrbFilm model={RESPEAKER_VOICE_NODE_PACKAGE.model} variant="voice-node" assembly={RESPEAKER_VOICE_NODE_PACKAGE} />
      : <OrbFilm model={MUSE_DESK_ORB_PACKAGE.model} variant="orb" assembly={MUSE_DESK_ORB_PACKAGE} />}
    <details><summary>6秒の設計アニメーションを再生する</summary><video aria-label="設計アニメーション" controls loop muted playsInline preload="metadata" poster={demo.poster_href ? `/${demo.poster_href}` : undefined} src={`/${demo.href}`} /></details>
    <p>{demo.duration_seconds} 秒。Blender で制作した別の設計アニメーションです。</p>
    <HardwareLink href={`/ja/builds/${slug}#interactive-build`}>3D モデルで配置を確認する</HardwareLink>
  </HardwarePage>;
}
