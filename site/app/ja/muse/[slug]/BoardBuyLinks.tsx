import styles from "@/components/japanese/japanese.module.css";
import { retailerLabel, sellerSelection } from "@/lib/store-links";
import { japaneseDate, japaneseSellersFor, overseasStoreLabel, yen } from "@/lib/japanese-sellers";

/** Where to buy a board, for Japanese readers: domestic shops first, then the catalog seller in USD. */
export function BoardBuyLinks({ deviceId, buyUrl, priceLabel }: {
  deviceId: string;
  buyUrl: string | null;
  priceLabel: string | null;
}) {
  const domestic = japaneseSellersFor(deviceId);
  const hint = sellerSelection(deviceId, "ja");
  if (domestic.length === 0 && !buyUrl) return null;
  const usd = buyUrl && retailerLabel(buyUrl) !== "Amazon" && priceLabel && priceLabel !== "Price unknown"
    ? priceLabel.replace(/\$/g, "US$") : null;
  return (
    <section className={styles.section} aria-labelledby="where-to-buy-title" id="where-to-buy">
      <h2 id="where-to-buy-title">購入先</h2>
      {domestic.length > 0 && (
        <>
          <h3>国内ショップ（円・税込）</h3>
          <ul className={styles.list}>
            {domestic.map((entry) => (
              <li key={entry.url}>
                {entry.alternative && <strong>別仕様 </strong>}
                <a href={entry.url} target="_blank" rel="noreferrer" data-shop-device={deviceId} data-shop-kind="board" data-buy-link="jp">
                  {entry.seller}で見る：{entry.product} ↗
                </a>
                <span className={styles.meta}>
                  {" "}{yen(entry.priceJpy)}・{entry.inStock ? "在庫あり" : "在庫切れ"}（{japaneseDate(entry.checked)}確認）
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {buyUrl && (
        <>
          <h3>海外ショップ（米ドル表示）</h3>
          {hint && <p>{hint}</p>}
          <p>
            <a href={buyUrl} target="_blank" rel="noreferrer" data-shop-device={deviceId} data-shop-kind="board" data-buy-link="overseas">{overseasStoreLabel(buyUrl)} ↗</a>
            {usd && <span className={styles.meta}> ボード参考価格 {usd}（米ドル）</span>}
          </p>
        </>
      )}
      <p className={styles.meta}>価格と在庫は確認日時点のものです。送料・関税・在庫は注文前に販売店でご確認ください。</p>
    </section>
  );
}
