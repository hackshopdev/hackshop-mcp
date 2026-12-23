import { notFound } from "next/navigation";
import Link from "next/link";
import styles from "@/components/japanese/japanese.module.css";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { UtilitiesProject } from "../UtilitiesProjects";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) notFound();
  return { ...japaneseMetadata("/projects/" + encodeURIComponent(id), "工作の編集", "保存した工作の部品、工程、メモを編集できます。"), robots: { index: false } };
}
export default async function Page({ params }: Props) {
  const { id } = await params;
  return <div className={styles.page}><Link href="/ja/projects">保存した工作に戻る</Link><h1>製作の部品と手順</h1><UtilitiesProject key={id} id={id} /></div>;
}
