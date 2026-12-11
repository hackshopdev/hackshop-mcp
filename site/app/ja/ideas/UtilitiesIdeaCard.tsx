import { GalleryDeviceCover } from "@/components/gallery/GalleryDeviceCover";
import Link from "next/link";
import { BuildThisLink } from "@/components/ideas/BuildThisLink";
import { ideaBoard } from "@/lib/ideas/boards";
import { buildThisHref } from "@/lib/ideas/present";
import { answerCount, type PublicIdea } from "@/lib/ideas/types";
import { UtilitiesIdeaActions } from "./UtilitiesIdeaActions";
import styles from "@/components/japanese/japanese.module.css";

export function UtilitiesIdeaCard({ idea, detail = false }: { idea: PublicIdea; detail?: boolean }) {
  const board = ideaBoard(idea.suggested_device_id);
  return <article className={styles.card}>
    {detail ? <h1>{idea.title}</h1> : <h2><Link href={`/ja/ideas/${idea.id}`}>{idea.title}</Link></h2>}
    <p className={styles.meta}>投稿者　{idea.display_name} · <time dateTime={idea.created_at}>{new Date(idea.created_at).toLocaleDateString("ja-JP", { timeZone: "UTC" })}</time></p>
    {idea.body && <p>{idea.body}</p>}
    {board && <div>
      <p>候補のボード　{board.href ? <Link href={"/ja" + board.href}>{board.name}</Link> : board.name}</p>
      <GalleryDeviceCover deviceId={board.deviceId} name={board.name} ja />
    </div>}
    <UtilitiesIdeaActions id={idea.id} initial={idea.vote_count} detail={detail} />
    <BuildThisLink className={styles.secondary} href={"/ja" + buildThisHref(idea)} ideaId={idea.id} surface={detail ? "detail" : "list"} answerCount={answerCount(idea)}>この案で製作プランを作る</BuildThisLink>
  </article>;
}
