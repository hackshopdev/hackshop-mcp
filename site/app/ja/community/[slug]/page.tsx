import Link from "next/link";
import { notFound } from "next/navigation";
import { HardwareLink, HardwarePage } from "@/components/japanese/HardwareUI";
import styles from "@/components/japanese/japanese.module.css";
import { communityEditorialEntries, communityEditorialEntry } from "@/lib/community/editorial";
import { hardwareRecipeCopy } from "@/lib/japanese/HardwareRecipes";
import { japaneseMetadata } from "@/lib/japanese/metadata";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return communityEditorialEntries().map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: Props) {
  const entry = communityEditorialEntry((await params).slug) ?? notFound();
  const copy = hardwareRecipeCopy[entry.slug];
  return japaneseMetadata(`/community/${entry.slug}`, `${copy.title} の設計案`, `${copy.title} の設計映像と 3D モデルを公開しています。${copy.limit}`);
}
export default async function Page({ params }: Props) {
  const entry = communityEditorialEntry((await params).slug) ?? notFound();
  const copy = hardwareRecipeCopy[entry.slug];
  return <HardwarePage title={copy.title} intro={copy.intro}>
    <p className={styles.meta}>Hackshop チームの設計案 · レシピ {entry.recipe.version}</p>
    <section className={styles.section}><h2>完成時のイメージ</h2>
      <video aria-label="設計アニメーション" controls loop muted playsInline preload="metadata" src={entry.demo.href} poster={entry.demo.posterHref} />
      <p>設計モデルによる映像（{entry.demo.durationSeconds} 秒）です。実機での撮影や完成品の写真はまだありません。</p></section>
    <section className={styles.section}><h2>手元で試すときの確認項目</h2><p>{copy.check}</p><p>{copy.limit}</p>
      <div className={styles.actions}><HardwareLink href={`/ja${entry.recipe.href}`}>部品と設計レシピを見る</HardwareLink>
        <Link href={`/ja${entry.modelHref}`}>3D モデルを操作する</Link></div>
    </section><Link href="/ja/community">ほかの設計案を見る</Link>
  </HardwarePage>;
}
