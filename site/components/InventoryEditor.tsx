"use client";

import { useEffect, useMemo, useState } from "react";
import { clearInventory, inventoryOutsideCatalog, loadInventory, setInventoryItem, watchInventory } from "@/lib/inventory";
import { ProductTile } from "./ProductTile";
import styles from "./inventory.module.css";

interface DeviceLite {
  id: string;
  name: string;
  category: string;
  /** What the category is called on the hardware page. */
  categoryName: string;
}

const COPY = {
  en: {
    count: (n: number) => `${n} item${n === 1 ? "" : "s"} in your inventory`,
    loading: "Loading…",
    clear: "Clear all",
    missing: "No longer listed",
    full: "Your inventory holds 100 devices. Remove an item before adding another.",
    blocked: "Couldn’t save that change. Check browser storage and try again.",
    owned: "Devices you own",
    remove: "Click to remove from inventory",
    filter: "Filter devices",
    placeholder: "Filter by name or type",
    shown: (n: number, all: number) => `${n} of ${all} devices`,
    has: "✓ In your inventory",
    add: "+ Add",
    reviews: "Owner reviews",
    reviewsOf: (name: string) => `Owner reviews for ${name}`,
    none: "No matches. Want to suggest a device?",
    suggest: "Suggest a model",
  },
  ja: {
    count: (n: number) => `登録済みの機器：${n} 件`,
    loading: "登録内容を読み込み中…",
    clear: "登録をすべて解除",
    missing: "掲載終了",
    full: "登録できるのは100件までです。別の機器を追加するには、先に1件解除してください。",
    blocked: "変更を保存できませんでした。ブラウザーのストレージ設定を確認してください。",
    owned: "登録済みの機器",
    remove: "クリックで登録を解除",
    filter: "機器を絞り込む",
    placeholder: "機種名・種類で絞り込み",
    shown: (n: number, all: number) => `${all} 件中 ${n} 件`,
    has: "✓ 登録済み",
    add: "＋ 追加",
    reviews: "所有者の評価",
    reviewsOf: (name: string) => `${name} の評価`,
    none: "該当する機器がありません。",
    suggest: "機器を提案する",
  },
};

export function InventoryEditor({ devices, locale = "en" }: { devices: DeviceLite[]; locale?: "en" | "ja" }) {
  const t = COPY[locale];
  const prefix = locale === "ja" ? "/ja" : "";
  const [owned, setOwned] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [hydrated, setHydrated] = useState(false);

  const [error, setError] = useState<"blocked" | "full" | null>(null);
  useEffect(() => watchInventory(ids => {
    setOwned(new Set(ids));
    setHydrated(true);
  }), []);

  function toggle(id: string) {
    const result = setInventoryItem(id, !owned.has(id));
    setError(result === "saved" ? null : result);
    setOwned(new Set(loadInventory()));
  }

  function reset() {
    clearInventory();
    setError(loadInventory().length > 0 ? "blocked" : null);
  }

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return devices;
    return devices.filter((d) => `${d.name} ${d.category} ${d.categoryName}`.toLowerCase().includes(q));
  }, [devices, filter]);

  const ownedDevices = devices.filter((d) => owned.has(d.id));
  const unlisted = inventoryOutsideCatalog(owned, devices);

  return (
    <>
      <div className={styles.summary}>
        <strong>
          {hydrated ? t.count(owned.size) : t.loading}
        </strong>
        {owned.size > 0 && (
          <button
            type="button"
            className={styles.clear}
            onClick={reset}
            data-testid="clear-inventory"
            data-agent-danger="true"
            data-agent-confirm="Removes every device from the user's saved inventory."
          >
            {t.clear}
          </button>
        )}
      </div>

      {error && <p role="alert">{t[error]}</p>}
      {hydrated && owned.size > 0 && (
        <div className={styles.owned} role="group" aria-label={t.owned}>
          {unlisted.map(id => (
            <button key={id} type="button" onClick={() => toggle(id)} title={t.remove}
              data-agent-danger="true" data-agent-confirm={t.remove} className="ph-no-capture ph-mask">
              {t.missing} · {id} ✕
            </button>
          ))}
          {ownedDevices.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => toggle(d.id)}
              title={t.remove}
              data-agent-danger="true"
              data-agent-confirm={`Removes ${d.name} from the user's saved inventory.`}
            >
              {d.name} ✕
            </button>
          ))}
        </div>
      )}

      <div className={styles.filter}>
        <label htmlFor="device-filter" className="sr-only">
          {t.filter}
        </label>
        <input
          id="device-filter"
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={t.placeholder}
        />
        <span aria-live="polite">
          {t.shown(visible.length, devices.length)}
        </span>
      </div>

      <div className={styles.grid}>
        {visible.map((d) => {
          const has = owned.has(d.id);
          return (
            <div key={d.id} className={styles.card} data-owned={has || undefined}>
              <button type="button" aria-pressed={has} onClick={() => toggle(d.id)}
                data-agent-danger={has ? "true" : undefined} data-agent-confirm={has ? t.remove : undefined}>
                <ProductTile deviceId={d.id} name="" className={styles.picture} sizes="(max-width: 640px) 46vw, 210px" />
                <span className={styles.name}>{d.name}</span>
                <span className={styles.category}>{d.categoryName}</span>
                <span className={styles.state}>{has ? t.has : t.add}</span>
              </button>
              <a href={`${prefix}/devices/${d.id}#reviews`} aria-label={t.reviewsOf(d.name)}>
                {t.reviews}
              </a>
            </div>
          );
        })}
      </div>
      {visible.length === 0 && (
        <p className={styles.empty}>
          {t.none} <a href={`${prefix}/devices#suggest`}>{t.suggest}</a>
        </p>
      )}
    </>
  );
}
