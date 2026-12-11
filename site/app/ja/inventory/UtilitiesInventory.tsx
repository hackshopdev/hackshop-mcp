"use client";

import { useEffect, useState } from "react";
import { addToInventory, removeFromInventory, clearInventory, loadInventory } from "@/lib/inventory";
import styles from "@/components/japanese/japanese.module.css";

export function UtilitiesInventory({ devices }: { devices: { id: string; name: string; category: string }[] }) {
  const [owned, setOwned] = useState<string[] | null>(null);
  const [filter, setFilter] = useState("");
  useEffect(() => {
    const refresh = () => setOwned(loadInventory());
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("hackshop:inventory-changed", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("hackshop:inventory-changed", refresh);
    };
  }, []);
  if (!owned) return <p role="status">登録内容を読み込み中…</p>;
  const visible = devices.filter(d => (d.name + " " + d.id + " " + d.category).toLowerCase().includes(filter.trim().toLowerCase()));
  return <section className={styles.section}>
    <h2>登録済みの機器（{owned.length} 件）</h2>
    <ul>{devices.filter(d => owned.includes(d.id)).map(d => <li key={d.id}>{d.name}</li>)}</ul>
    {owned.length > 0 && <button type="button" data-agent-danger="true" onClick={() => {
      if (window.confirm("登録した機器をすべて削除しますか？")) clearInventory();
    }}>登録をすべて解除</button>}
    <h2>カタログから選ぶ</h2>
    <label>機種名・型番で絞り込み <input type="search" value={filter} onChange={e => setFilter(e.target.value)} /></label>
    <p aria-live="polite">{visible.length} 件が該当</p>
    <ul className={styles.list}>{visible.map(d => {
      const has = owned.includes(d.id);
      return <li key={d.id}><button type="button" aria-pressed={has} data-agent-danger={has || undefined}
        disabled={!has && owned.length >= 100} onClick={() => has ? removeFromInventory(d.id) : addToInventory(d.id)}>
        {has ? "登録済み ✓" : "追加 ＋"}　{d.name}</button>　<a href={`/ja/devices/${d.id}#reviews`}>{d.name} の評価</a></li>;
    })}</ul>
  </section>;
}
