import { pageMetadata } from "@/lib/page-metadata";
import { Studio } from "../../(en)/studio/Studio";

export const metadata = pageMetadata(
  "Hackshop Studio | 3Dで組み立てを試せる工作室",
  "追尾カメラを3Dで組み立て、青い立方体を動かしてレンズの動きを確認できます。部品表や組立図、3Dプリント用データも入手できます。操作画面は英語です。",
  "/ja/studio",
  {
    url: "/robot-guides/tracking-camera/poster.jpg",
    width: 2048,
    height: 1152,
    type: "image/jpeg",
    alt: "作業台に置かれた追尾カメラと青い立方体の3Dモデル",
  },
);

export default function JapaneseStudioPage() {
  return <Studio locale="ja" />;
}
