"use client";
import Link from "next/link";
import { useState } from "react";
import styles from "./devices.module.css";

export function DeviceDirectory({ devices, locale }: {
  devices: { id: string; name: string; category: string }[]; locale: "en" | "ja";
}) {
  const [query, filter] = useState("");
  const ja = locale === "ja";
  const search = query.normalize("NFKC").trim().toLowerCase();
  const results = devices.filter(d => [d.name, d.id, d.category].join(" ").toLowerCase().includes(search));
  return <section className={styles.panel}><label htmlFor="device-search">{ja ? "機種名・型番を検索" : "Find a model"}</label>{" "}
    <input id="device-search" className={styles.search} type="search" value={query} onChange={e => filter(e.target.value)} />
    <p role="status">{ja ? `${results.length} 件` : `${results.length} devices`}</p>
    <ul className={styles.list}>{results.map(d => <li key={d.id}>
      <Link href={`${ja ? "/ja" : ""}/devices/${d.id}`} prefetch={false}>{d.name}</Link>
    </li>)}</ul>
    {results.length === 0 && <a href="#suggest">{ja ? "この機器を提案する" : "Suggest this model"}</a>}
  </section>;
}
