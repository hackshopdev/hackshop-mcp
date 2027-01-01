"use client";
import { useState } from "react";
import { track } from "@/lib/analytics";
import s from "./device.module.css";
export function AgentLinks({ id, locale, privateView = false }: {id:string;locale:"en"|"ja";privateView?:boolean}) {
  const [state,setState] = useState<"copied"|"manual"|"idle">("idle");
  const ja = locale === "ja";
  const text = ja ? `Hackshop MCP で search_hardware を {"id":"${id}"} で呼び出し、出典と機種を照合してください。実機の変更や購入は行わず、次に試せる手順をまとめてください。\nhttps://www.hackshop.dev/api/directory/${id}.md`
    : `Call search_hardware with {"id":"${id}"} on Hackshop MCP. Check the exact model and its sources, then suggest the first reversible test. Do not change hardware or make purchases.\nhttps://www.hackshop.dev/api/directory/${id}.md`;
  return <div className={s.agent}>
    <button type="button" onClick={async () => {
      try {
        await navigator.clipboard.writeText(text);
        setState("copied");
        if (!privateView) track("directory_handoff_copied", {device_id:id,locale});
      }
      catch {setState("manual");}
    }}><span aria-live="polite">{state==="copied" ? (ja ? "コピーしました" : "Prompt copied") : (ja ? "AI用の依頼文をコピー" : "Copy agent prompt")}</span></button>
    <a href={"/api/directory/" + id + ".json"}>JSON ↗</a>
    <a href={"/api/directory/" + id + ".md"}>Markdown ↗</a>
    {state==="manual" && <textarea aria-label={ja?"依頼文":"Agent prompt"} readOnly rows={5} value={text} onFocus={e => e.currentTarget.select()}/>}
  </div>;
}
