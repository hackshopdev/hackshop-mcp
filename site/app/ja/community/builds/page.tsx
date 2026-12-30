import Link from "next/link";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { BuildGroupLinks, CommunityBuildList } from "@/components/community/CommunityBuilds";
import ui from "@/components/ui.module.css";
import { COMMUNITY_BUILDS } from "@/lib/community/builds";
import { japaneseMetadata } from "@/lib/japanese/metadata";

const title = "作ってみたいオープンソース作品";
const intro = "ほかの人が設計して公開している、ロボット、センサー、画面、音楽プレーヤーなどの作品集です。部品、難易度、ライセンス、安全上の注意を確認できます。";
export const metadata = japaneseMetadata("/community/builds", title, intro);

export default function Page() {
  return (
    <div className={`${ui.page} ${catalogue.page}`}>
      <div className={`${ui.shell} ${catalogue.shell}`}>
        <header className={catalogue.hero}>
          <p className={ui.eyebrow}>みんなの作例</p>
          <h1>{title}</h1>
          <p className={catalogue.lede}>{intro}</p>
          <p className={catalogue.note}>
            全 {COMMUNITY_BUILDS.length} 件。各プロジェクトのページとライセンスは確認しましたが、Hackshop では製作・動作確認をしていません。「セットアップの詳細あり」以外の作品名と説明は英語です。
          </p>
          <BuildGroupLinks locale="ja" />
        </header>
        <CommunityBuildList locale="ja" />
        <p className={catalogue.note}>
          載せてほしい作品があれば、<Link href="/ja/ideas/new">こちらからお知らせください</Link>。
        </p>
      </div>
    </div>
  );
}
