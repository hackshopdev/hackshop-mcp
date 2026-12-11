"use client";

import { useState } from "react";
import { SignInButton } from "@/components/auth/ClientAuth";
import { useIdeaVotes } from "@/components/ideas/IdeaVotes";
import { track } from "@/lib/analytics";

export function UtilitiesIdeaActions({ id, initial, detail }: { id: string; initial: number; detail: boolean }) {
  const { auth, voted, setVoted } = useIdeaVotes();
  const [count, setCount] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);
  const [message, setMessage] = useState("");
  const surface = detail ? "detail" : "list";
  if (auth !== "signed-in") return <div><span>{count} 票　</span>{auth === "signed-out" ?
    <SignInButton mode="modal"><button type="button" onClick={() => track("sign_in_clicked", { surface: "idea_vote_" + surface })}>ログインして投票</button></SignInButton>
    : <small>{auth === "disabled" ? "現在、投票にはログインできません。" : "ログイン状態を確認中…"}</small>}</div>;
  const hasVoted = voted.has(id);
  return <div><button disabled={busy} aria-pressed={hasVoted} type="button" onClick={async () => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/ideas/${id}/vote`, { method: hasVoted ? "DELETE" : "POST" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setVoted(id, !hasVoted);
      setCount(typeof data.vote_count === "number" ? data.vote_count : Math.max(0, count + (hasVoted ? -1 : 1)));
      track("idea_voted", { idea_id: id, surface, action: hasVoted ? "remove" : "add" });
    } catch { setMessage("投票を保存できませんでした。時間をおいてお試しください。"); }
    finally { setBusy(false); }
  }}>{count} 票 · {hasVoted ? "投票を取り消す" : "作ってほしい"}</button>
    {detail && <button disabled={busy || reported} type="button" onClick={async () => {
      if (!window.confirm("この投稿をスパムまたは不適切な内容として報告しますか？")) return;
      setBusy(true);
      try {
        const response = await fetch(`/api/ideas/${id}/report`, { method: "POST" });
        if (!response.ok) throw new Error();
        setReported(true);
        setMessage("報告を受け付けました。");
      } catch { setMessage("報告できませんでした。時間をおいて再度お試しください。"); }
      finally { setBusy(false); }
    }}>{reported ? "報告済み" : "この投稿を報告"}</button>}
    <p role="status">{message}</p></div>;
}
