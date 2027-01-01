"use client";
import Link from "next/link";
import { useState } from "react";
import { filterDevices, type SearchDevice } from "@/lib/devices/search";
import { modelGuideFor } from "@/lib/search/match";
import { ProductTile } from "../ProductTile";
import styles from "./devices.module.css";

export function DeviceDirectory({ devices, locale }: {
  devices: (SearchDevice & { illustration?: string })[]; locale: "en" | "ja";
}) {
  const [query, filter] = useState("");
  const ja = locale === "ja";
  const results = filterDevices(devices, query);
  const help = !results.length && modelGuideFor(query, locale);
  return <section className={styles.panel}><label htmlFor="device-search">{ja ? "機種名・型番を検索" : "Find a model"}</label>
    <input id="device-search" className={`${styles.search} ${styles.directorySearch}`} placeholder={ja ? "例：M5Stack、C152、ラズパイ" : "Model, brand or code, e.g. M5Stack or C152"} type="search" value={query} onChange={e => filter(e.target.value)} />
    <p role="status">{ja ? `${results.length} 件` : `${results.length} devices`}</p>
    <ul className={`${styles.list} ${styles.directory}`}>{results.map(d => <li key={d.id}>
      <Link href={`${ja ? "/ja" : ""}/devices/${d.id}`} prefetch={false}>
        {d.illustration ? <img src={d.illustration} loading="lazy" width="72" height="54" alt="" className={styles.artThumb}/>
          : <ProductTile deviceId={d.id} name="" alt="" className={styles.directoryThumb} sizes="72px" />}
        <span>{d.name}</span>
      </Link>
    </li>)}</ul>
    {help && <p>{help.message} <Link href={help.href} prefetch={false}>{help.label}</Link></p>}
    {results.length === 0 && <a href="#suggest">{ja ? "この機器を提案する" : "Suggest this model"}</a>}
  </section>;
}
