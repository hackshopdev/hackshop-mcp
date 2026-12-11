import Link from "next/link";
import { amazonSearchUrl, ebayNewestUrl, type AffiliateTags } from "@/lib/build-plan/buy-links";
import styles from "../tools.module.css";

export interface HardwareKitItem {
  name: string;
  why: string;
  amazonQuery: string;
  ebayQuery?: string;
  buildHref?: string;
  buildLabel?: string;
  estPrice?: string;
}

function affiliateTags(): AffiliateTags {
  return {
    amazonTag: process.env.AMAZON_ASSOCIATE_TAG?.trim() || undefined,
    ebayCampaignId: process.env.EBAY_CAMPAIGN_ID?.trim() || undefined,
  };
}

const descriptions: Record<string, [string, string]> = {
  "USB-C Data Sync Cable": ["USB-C データ通信ケーブル", "電源ランプが点灯しても、充電専用ケーブルではポートが表示されません。"],
  "CP2102 USB-to-TTL Adapter": ["CP2102 USB–UART アダプター", "ボードが UART 接続をサポートしている場合の候補です。対応電圧はボードの資料で確認してください。"],
  "ESP32-S3 Native USB Dev Board": ["ESP32-S3 ネイティブ USB 開発ボード", "チップ内蔵の USB を使える開発ボードです。"],
  "Seeed SenseCAP Watcher": ["Seeed SenseCAP Watcher", "画面・マイク・スピーカー・カメラを搭載した ESP32-S3 ボードです。"],
  "M5Stack StickC Plus2 / StickS3": ["M5Stack StickC Plus2 / StickS3", "画面・ボタン・バッテリーを備えた小型ボードです。"],
  "Waveshare ESP32-S3 AMOLED": ["Waveshare ESP32-S3 AMOLED", "卓上端末に使える丸型 AMOLED ディスプレイ搭載機です。"],
  "USB-C Data Cable for Flashing": ["書き込み用 USB-C データケーブル", "SDK から接続するにはデータ通信対応のケーブルが必要です。"],
};

export function HardwareKitStrip({
  locale = "en",
  heading,
  intro,
  items,
}: {
  locale?: "en" | "ja";
  heading: string;
  intro: string;
  items: HardwareKitItem[];
}) {
  const ja = locale === "ja";
  const tags = affiliateTags();
  return (
    <section className={styles.kitSection} aria-labelledby="hardware-kit-heading">
      <div className={styles.kitHeader}>
        <h2 id="hardware-kit-heading">{heading}</h2>
        <p>{intro}</p>
      </div>
      <div className={styles.kitGrid}>
        {items.map((item) => (
          <article key={item.name} className={styles.kitCard}>
            <div className={styles.kitCardHead}>
              <h3>{ja ? descriptions[item.name]?.[0] ?? item.name : item.name}</h3>
              {item.estPrice ? <span className={styles.kitPrice}>{item.estPrice}</span> : null}
            </div>
            <p className={styles.kitWhy}>{ja ? descriptions[item.name]?.[1] ?? item.why : item.why}</p>
            <div className={styles.kitActions}>
              <a
                href={amazonSearchUrl(item.amazonQuery, tags)}
                target="_blank"
                rel="sponsored noopener noreferrer"
                className={styles.kitBuyPrimary}
              >
                {ja ? "Amazon で探す ↗" : "Buy on Amazon ↗"}
              </a>
              <a
                href={ebayNewestUrl(item.ebayQuery ?? item.amazonQuery, tags)}
                target="_blank"
                rel="sponsored noopener noreferrer"
                className={styles.kitBuySecondary}
              >
                {ja ? "eBay で探す ↗" : "Check eBay ↗"}
              </a>
              {item.buildHref ? (
                <Link href={(ja ? "/ja" : "") + item.buildHref} className={styles.kitBuildLink}>
                  {ja ? item.buildHref === "/muse" ? "ボードを比較" : item.buildHref.startsWith("/tools") ? "ポートを調べる" : "製作手順" : item.buildLabel ?? "Build plan"} →
                </Link>
              ) : null}
            </div>
          </article>
        ))}
      </div>
      <p className={styles.kitDisclosure}>
        {ja ? "Amazon・eBay の検索結果が開きます。対象商品の購入で Hackshop に紹介料が入る場合があります。購入者の追加負担はありません。" : <>Affiliate disclosure: Hackshop may earn a small commission from qualifying Amazon or eBay purchases at no extra
        cost to you. Links open retailer search results so you can verify seller stock and pricing.</>}
      </p>
    </section>
  );
}
