"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SignInButton, useUser } from "@/components/auth/ClientAuth";
import styles from "@/components/japanese/japanese.module.css";
import { track } from "@/lib/analytics";
import { clerkEnabled } from "@/lib/auth-config";
import { IDEA_QUESTIONS, IDEA_BODY_MAX, IDEA_NAME_MAX, IDEA_TITLE_MIN, IDEA_TITLE_MAX } from "@/lib/ideas/types";
import { questionLabels, optionLabels } from "@/lib/japanese/PlannerCopy";

const errors: Record<string, string> = {
  links_not_allowed: "URL を削除してから投稿してください。", blocked_words: "利用できない言葉があります。表現を変えてください。",
  daily_limit: "投稿は 1 日 5 件までです。明日またお試しください。", rate_limited: "少し時間をおいてお試しください。",
  sign_in_required: "もう一度ログインしてください。", invalid_input: "文字数と入力内容を確認してください。",
};
export function UtilitiesIdeaForm() {
  const { isLoaded, isSignedIn } = useUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  if (!clerkEnabled) return <p>現在ログインを利用できないため、投稿の受付を休止しています。公開中のアイデアは閲覧できます。</p>;
  if (!isLoaded) return <p>ログイン状態を確認中…</p>;
  if (!isSignedIn) return <section><h2>投稿するにはログインしてください</h2><p>投稿内容と表示名は公開されます。閲覧と製作プランの作成はログインなしで利用できます。</p>
    <SignInButton mode="modal"><button className={styles.primary} onClick={() => track("sign_in_clicked", { surface: "idea_submit" })}>ログイン</button></SignInButton></section>;
  return <form className={styles.section} onSubmit={async e => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const answers = Object.fromEntries(IDEA_QUESTIONS.map(q => [q.id, data.get(q.id) || null]));
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...answers, title: data.get("title"), body: data.get("body"), display_name: data.get("display_name") }) });
      const result = await response.json();
      if (!response.ok || !result.idea) { setError(errors[result.error] ?? "投稿できませんでした。時間をおいて再度お試しください。"); setBusy(false); return; }
      track("idea_submitted", { answer_count: Object.values(answers).filter(Boolean).length, has_body: !!String(data.get("body") ?? "").trim(), has_display_name: !!String(data.get("display_name") ?? "").trim() });
      router.push("/ja/ideas/" + result.idea.id);
    } catch { setError("通信できませんでした。接続を確認してください。"); setBusy(false); }
  }}><fieldset disabled={busy}><legend>公開するアイデア</legend>
    <p><label>題名（{IDEA_TITLE_MIN}～{IDEA_TITLE_MAX} 文字）<input required minLength={IDEA_TITLE_MIN} maxLength={IDEA_TITLE_MAX} name="title" /></label></p>
    <p><label>どんな端末を作りたいですか？（任意）<textarea name="body" maxLength={IDEA_BODY_MAX} /></label></p>
    <p><label>表示名（任意）<input name="display_name" maxLength={IDEA_NAME_MAX} /></label></p>
    {IDEA_QUESTIONS.map(q => <p key={q.id}><label>{questionLabels[q.id]} <select name={q.id} defaultValue=""><option value="">未定</option>
      {q.options.map(o => <option key={o.value} value={o.value}>{q.id === "budget" ? (o.value === "none" ? "上限なし" : o.value + " ドルまで") : optionLabels[o.value]}</option>)}</select></label></p>)}
    <p>URL は投稿できません。</p><button className={styles.primary}>{busy ? "投稿中…" : "アイデアを公開する"}</button></fieldset>{error && <p role="alert">{error}</p>}</form>;
}
