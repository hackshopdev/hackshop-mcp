import Image from "next/image";
import Link from "next/link";
import { HardwareLink, HardwarePage } from "@/components/japanese/HardwareUI";
import styles from "@/components/japanese/japanese.module.css";
import { COMMUNITY_BUILDS } from "@/lib/community/builds";
import { communityEditorialEntries } from "@/lib/community/editorial";
import { hardwareRecipeCopy } from "@/lib/japanese/HardwareRecipes";
import { japaneseMetadata } from "@/lib/japanese/metadata";

const title = "コミュニティの製作アイデア";
const intro = "Hackshop チームの設計案を、短い映像と操作できる 3D モデルで紹介します。自分で試したいアイデアも投稿できます。";
export const metadata = japaneseMetadata("/community", title, intro);
export default function Page() {
  return <HardwarePage title={title} intro={intro}><section className={styles.section}><h2>チームの設計案</h2>
    <div className={styles.grid}>{communityEditorialEntries().map(e => <Link href={`/ja/community/${e.slug}`} key={e.slug} className={styles.card}>
      <Image alt="" width={640} height={360} src={e.cover.href} />
      <p className={styles.meta}>設計イメージ · 実機未検証</p><h3>{hardwareRecipeCopy[e.slug].title}</h3><p>{hardwareRecipeCopy[e.slug].intro}</p></Link>)}</div></section>
    <HardwareLink href="/ja/community/builds">公開されているオープンソース作品 {COMMUNITY_BUILDS.length} 件を見る</HardwareLink>{" "}
    <HardwareLink href="/ja/community/new">アイデアを投稿する</HardwareLink>
  </HardwarePage>;
}
