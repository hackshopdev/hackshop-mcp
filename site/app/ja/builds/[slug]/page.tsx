import Link from "next/link";
import { notFound } from "next/navigation";
import { AssemblyExperienceLazy } from "@/components/exploded/AssemblyExperienceLazy";
import { ExplodedViewerLazy } from "@/components/exploded/ExplodedViewerLazy";
import { HardwareLink, HardwarePage, HardwareParts } from "@/components/japanese/HardwareUI";
import styles from "@/components/japanese/japanese.module.css";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { embodimentRecipe, embodimentRecipeSlugs } from "@/lib/embodiment-recipes";
import { MUSE_DESK_ORB_PACKAGE } from "@/lib/models/assemblies/muse-desk-orb";
import { RESPEAKER_VOICE_NODE_ASSEMBLY } from "@/lib/models/assemblies/respeaker-voice-node";
import { hardwareRecipeCopy } from "@/lib/japanese/HardwareRecipes";
import { japaneseMetadata } from "@/lib/japanese/metadata";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return embodimentRecipeSlugs().map(slug => ({ slug })); }
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const copy = hardwareRecipeCopy[slug] ?? notFound();
  return japaneseMetadata(`/builds/${slug}`, copy.title, copy.intro);
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const recipe = embodimentRecipe(slug) ?? notFound();
  const copy = hardwareRecipeCopy[slug];
  const plan = buildPlanForDevice(recipe.device_id) ?? notFound();
  return <HardwarePage title={copy.title} intro={copy.intro}>
    <p>設計段階のレシピです。Hackshop による実機製作・動作確認はまだ行っていません。</p>
    <div className={styles.actions}><HardwareLink href={`/ja/build/${recipe.device_id}`}>製作計画を開く</HardwareLink>
      <Link href={`/ja/builds/${slug}/film`}>設計アニメーションを見る</Link></div>
    <section className={styles.section} id="interactive-build"><h2>組み付けを 3D で見る</h2><p>ドラッグして角度を変え、部品の重なりとケーブルの位置を確認できます。操作パネルは英語です。</p>
      <div lang="en">{slug === "muse-desk-orb" ? <AssemblyExperienceLazy pkg={MUSE_DESK_ORB_PACKAGE} /> :
        <ExplodedViewerLazy model={RESPEAKER_VOICE_NODE_ASSEMBLY.model} steps={RESPEAKER_VOICE_NODE_ASSEMBLY.steps} variant="recipe" />}</div></section>
    <section className={styles.section}><h2>最初の動作確認</h2><p>{copy.check}</p><p>{copy.limit}</p>
      <p>対象プロファイル <code>{recipe.software.board_profile}</code> · ESP-IDF <code>{recipe.software.esp_idf}</code></p>
      <p>レシピ {recipe.version} · 資料確認日 <time>{recipe.reviewed_at}</time></p>
    </section><HardwareParts plan={plan} />
    <section className={styles.section}><h2>参照資料（英語）</h2><ul>{recipe.sources.map(s => <li key={s.url}><a href={s.url} lang="en">{s.label}</a></li>)}</ul></section>
  </HardwarePage>;
}
