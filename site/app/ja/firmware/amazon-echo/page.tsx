import Link from "next/link";
import { MakeThis } from "@/components/uses/MakeThis";
import { ContentPage, ContentSection } from "@/components/japanese/ContentPage";
import styles from "@/components/japanese/japanese.module.css";
import {
  ECHO_HUB_CHECKED,
  ECHO_HUB_COPY,
  ECHO_HUB_SOURCES,
  ECHO_NOT_SUPPORTED,
  ECHO_RECOVERY_NOTES,
  ECHO_SHOW_BASE_BUILDS,
  buildEchoHubFaqs,
  buildEchoHubJsonLd,
  buildEchoHubRows,
  type EchoHubSourceRef,
} from "@/lib/firmware-echo-hub";
import { jsonForScript } from "@/lib/firmware-pages";
import { japaneseMetadata } from "@/lib/japanese/metadata";
import { compatibility, families, firmwareTitle } from "../ContentFirmware";

const copy = ECHO_HUB_COPY.ja;
const intro =
  "Amazon Echo を改造してカスタムファームウェア（TECHO5 という Linux 環境）を導入できる機種を、型番ごとに整理しました。第3世代の Echo Show 5 と Echo Show 15 は対応機種に含まれていません。導入には文鎮化（起動不能）のおそれがあり、機器を書き換える作業は持ち主本人が行います。";

// [slug] の隣に置く固定ルートです。「amazon-echo」を ID に持つ記録は作れません。
export const metadata = japaneseMetadata("/firmware/amazon-echo", copy.title, copy.description);

const riskLabels = { low: "低", medium: "中", high: "高" };
const riskAxes = [
  ["brick", "起動不能のリスク"],
  ["privacy_security", "プライバシーとセキュリティ"],
  ["warranty_legal", "保証と利用条件"],
  ["electrical", "電気的な危険"],
  ["physical_safety", "身体の安全"],
] as const;

/** ほかの Echo の記録と同じく、上流の資料はリンクにせず、所在と確認日を文字で示します。 */
function sourceText(source: EchoHubSourceRef) {
  const url = new URL(source.url);
  const place = [url.hostname, url.pathname.split("/").filter(Boolean).slice(0, 2).join("/")].join(" / ");
  return `${source.label ? source.label.ja + " · " : ""}${place} · ${source.checked} 確認`;
}

function SourceLines({ sources }: { sources: EchoHubSourceRef[] }) {
  return <>{sources.map(source => <span key={source.url} style={{ display: "block" }}>{sourceText(source)}</span>)}</>;
}

export default function Page() {
  const rows = buildEchoHubRows();
  const faqs = buildEchoHubFaqs(rows, "ja");
  const builds = ECHO_SHOW_BASE_BUILDS;
  const noneVerified = rows.supported.every(row => row.compatibility !== "verified");

  return <ContentPage category={families["amazon-echo"]} title={copy.title} intro={intro}>
    <MakeThis projects={["old-echo-muse-speaker"]} locale="ja" surface="firmware_page" boardName={null} />
    <ContentSection title="このページでわかること">
      <p>Hackshop に記録がある Echo は {rows.supported.length} 機種です。このほか {rows.upstreamOnly.length} 機種が上流プロジェクト（TECHO5）の対応機種一覧に掲載されていますが、Hackshop では内容を確認していません。どちらの表にも型番がない Echo は、非対応と考えてください。</p>
      <p>{noneVerified
        ? "Echo の記録に、Hackshop が実機で導入を確かめたものはありません。下の区分は、上流プロジェクトの報告と、その資料を Hackshop が読んだ結果に基づいています。"
        : "記録ごとの区分を確認してからご利用ください。"}
        Hackshop と MCP ツールが書き込みを実行することはなく、ファームウェアのファイルも配布しません。</p>
    </ContentSection>

    <ContentSection title="型番の確認方法" id="find-model">
      <p>型番は本体の底面に印字されています。Alexa アプリのデバイス設定でも確認できます（上流の導入ガイドによる）。このページでは、商品名ではなく型番で照合します。</p>
      <ul className={styles.list}>
        <li>商品名だけでは判断できません。Echo Show 8 の第1世代（C7H6N3）と第2世代（A8H3N2）は外観がよく似ています。上流の資料は、出品情報、シリアル番号、箱では見分けられないことがあり、本体ラベルの型番で区別するよう勧めています。</li>
        <li>Amazon の適合情報では、C76N8S は Echo Show 5（第2世代）の型番です。同じ型番がキッズモデルにも記載されていますが、TECHO5 の資料にキッズモデルの記述はなく、Hackshop でも確認していません。</li>
        <li>日本で販売された個体の型番が、上流の資料にある型番と同じかどうかは確認できていません。必ずお手元の本体ラベルの表記で照合してください。</li>
      </ul>
    </ContentSection>

    <ContentSection title="Hackshop に記録がある機種" id="supported">
      <p>機種名から、その型番に限定した記録（識別情報、リスクの区分、出典）を開けます。</p>
      <table className={styles.table}>
        <thead><tr><th scope="col">機種</th><th scope="col">型番</th><th scope="col">コードネーム</th><th scope="col">Hackshop の区分</th><th scope="col">上流（TECHO5）の記載</th><th scope="col">記録</th></tr></thead>
        <tbody>{rows.supported.map(row => <tr key={row.slug}>
          <th scope="row">{row.upstream?.name.ja ?? row.name}</th>
          <td>{row.modelNumbers.join(" ／ ")}</td>
          <td>{row.codenames.join(" ／ ")}</td>
          <td>{compatibility[row.compatibility]}（最終確認日 {row.lastVerified}）</td>
          <td>{row.upstream ? `「${row.upstream.statusJa}」（README、${row.upstream.sources[0]?.checked} 確認）` : "上流の一覧と照合できていません"}</td>
          <td><Link href={row.href.ja}>{firmwareTitle(row.playbook)}</Link></td>
        </tr>)}</tbody>
      </table>
      <p>「Hackshop の区分」は Hackshop 独自の資料区分です。「上流の記載」は TECHO5 の README にある対応機種の表の状況欄を訳したものです。両者が食い違う場合、Hackshop は厳しいほうの区分を採用しています。</p>
    </ContentSection>

    <ContentSection title="上流の一覧にあり、Hackshop に記録がない機種" id="upstream-only">
      <p>上流プロジェクトの対応機種一覧に掲載されている機種です。Hackshop には記録がなく、内容を確認していません。下の表は {ECHO_HUB_CHECKED} 時点の上流の資料の記載をまとめたもので、Hackshop による互換性の評価ではありません。</p>
      <table className={styles.table}>
        <thead><tr><th scope="col">機種</th><th scope="col">型番</th><th scope="col">コードネーム</th><th scope="col">上流の記載</th><th scope="col">上流の資料にある相違点</th><th scope="col">出典と確認日</th></tr></thead>
        <tbody>{rows.upstreamOnly.map(row => <tr key={row.modelNumber}>
          <th scope="row">{row.name.ja}（{row.year}年）</th>
          <td>{row.modelNumber}</td>
          <td>{row.codename}</td>
          <td>「{row.statusJa}」</td>
          <td>{row.note?.ja ?? "特記事項なし"}</td>
          <td><SourceLines sources={row.sources} /></td>
        </tr>)}</tbody>
      </table>
    </ContentSection>

    <ContentSection title="対応していない機種" id="not-supported">
      <p>次の機種は Hackshop に記録がなく、TECHO5 の対応機種一覧にも掲載がありません。機種名は Amazon の資料の表記に合わせています。</p>
      <table className={styles.table}>
        <thead><tr><th scope="col">機種</th><th scope="col">理由</th><th scope="col">出典と確認日</th></tr></thead>
        <tbody>{ECHO_NOT_SUPPORTED.map(entry => <tr key={entry.name.ja}>
          <th scope="row">{entry.name.ja}</th>
          <td>{entry.reason.ja}</td>
          <td><SourceLines sources={entry.sources} /></td>
        </tr>)}</tbody>
      </table>
      <p>「一覧に掲載がありません」は、{ECHO_HUB_CHECKED} に README の表を確認した時点で、その機種が載っていなかったという意味です。ほかのプロジェクトの状況や、アンロックに成功した人がいるかどうかを示すものではありません。</p>
    </ContentSection>

    <ContentSection title="置き換わるものと、導入後にできること" id="what-changes">
      <p>TECHO5 の README によると、TECHO5 は Fire OS と Alexa を小さな Alpine Linux 環境に置き換えます。導入後は Alexa、Amazon アカウント、Amazon のクラウドを使わなくなるため、Amazon での買い物や Alexa スキルは利用できません。機器は Home Assistant などの自前の環境につなぐ音声・画面端末になります。利用者自身のキーが必要な外部の音声サービスも、任意で使えるとされています。</p>
      <p>動作する機能は機種によって異なり、上流のリリースごとに変わります。機種ごとの記録と上流の資料を確認してから判断してください。</p>
    </ContentSection>

    <ContentSection title="リスク" id="risk">
      <ul className={styles.list}>
        <li>アンロックにはブートローダーの脆弱性を利用します。上流の導入ガイドは、機器が起動しなくなる（文鎮化する）おそれがあること、残っている保証が無効になること、機器のデータが消去されることを警告し、失っても困らない個体で行うよう求めています。</li>
        <li>上流は TECHO5 を製品ではなく、趣味のプロジェクトと位置づけています。</li>
        <li>純正ファームウェアが新しすぎると導入できないことがあります。上流の資料には、新品の Echo Show 5（第1世代）はアンロックできない版で出荷されている場合があること、Echo Dot（第5世代）は新しいビルドでは導入が中止されることが書かれています。</li>
        <li>Echo Spot のアンロックが対応する Fire OS は、5.5.6.9、5.5.5.2、5.5.3.4 の3つの版だけです。上流の導入ガイドは、これより古い版の個体は先に更新するよう案内しています。</li>
        <li>上流の手順書は、Echo Show のアンロックを、基板を特殊な起動モードに入れる操作を伴う別個の手法として説明しています。第2世代 Echo、第3世代・第4世代の Echo Dot では、基板のパッドへのはんだ付けが必要とされています。Echo Dot（第5世代）も基板に触れる作業が必要で、底面のゴム足の下にある 3×3 のテストパッドに USB を接続するとされています。</li>
        <li>Echo Show 系では、USB のシリアルコンソールにパスワードがなく、ケーブルを接続できる人は誰でも機器を完全に操作できると記載されています。</li>
      </ul>
      <p>Hackshop の記録でのリスク区分：{riskAxes.map(([axis, label]) =>
        `${label} ${[...new Set(rows.supported.map(row => riskLabels[row.playbook.risks[axis]]))].join("〜")}`).join("、")}。機器を書き換える作業は、すべての記録で持ち主本人が行うものとしています。</p>
      <p>作業を検討する際は、正規サポートの対象範囲と、その個体の設定や工場出荷時のデータを復元できるかを、メーカーの資料で確認してください。</p>
    </ContentSection>

    <ContentSection title="元に戻せる範囲" id="recovery">
      <p>元に戻す方法は機種ごとに異なり、資料が Alexa の使える状態までを扱っていない機種もあります。いずれの手順も Hackshop では実機で確認していません。</p>
      <ul className={styles.list}>
        {ECHO_RECOVERY_NOTES.map(note => <li key={note.modelNumbers.join("-")}>{note.text.ja}
          <span style={{ display: "block" }}>出典：{note.sources.map(sourceText).join("／")}</span></li>)}
        <li>Hackshop に記録がない機種にも、上流の資料にそれぞれの戻し方が書かれています。Hackshop では確認していません。</li>
        <li>TECHO5 を入れる前の段階でアンロックに失敗した場合について、上流の資料は各アンロック手法の配布元にある復旧の説明を参照するよう案内し、ブートローダーのイメージを自己流で書き換えないよう警告しています。</li>
      </ul>
      <p>Fire OS に戻した後に Alexa が通常どおり使えるかどうかは、このページのために確認したどの資料にも書かれていません。別のコンピューターで読めることを確かめたバックアップがない限り、元に戻せない変更だと考えてください。</p>
    </ContentSection>

    <ContentSection title="Echo Show 5 と初代 Echo Show 8 で指定されている LineageOS" id="lineage-build">
      <p>この3機種では、TECHO5 は LineageOS 18.1 の特定のビルドを前提にしています。上流の手順書は {builds.buildDate} のビルドを指定し、{builds.unsupportedDate} のビルドはカーネルが異なるため、まだ対応していないとしています。最新版が正しいとは限りません。</p>
      <table className={styles.table}>
        <thead><tr><th scope="col">型番</th><th scope="col">コードネーム</th><th scope="col">指定されているビルド（{builds.buildDate}）</th><th scope="col">未対応のビルド（{builds.unsupportedDate}）</th></tr></thead>
        <tbody>{builds.boards.map(board => <tr key={board.codename}>
          <th scope="row">{board.modelNumber}</th><td>{board.codename}</td><td>{board.supported}</td><td>{board.unsupported}</td>
        </tr>)}</tbody>
      </table>
      <p>{builds.unsupportedDate} のビルドの版番号は上流の導入ガイドに書かれているものです。手順書には日付とカーネルの記載しかありません。{ECHO_HUB_CHECKED} に確認した内容で、上流の資料はその後に更新されている可能性があります。</p>
    </ContentSection>

    <ContentSection title="よくある質問" id="faq">
      {faqs.map(item => <div key={item.q}><h3>{item.q}</h3><p>{item.a}</p></div>)}
    </ContentSection>

    <ContentSection title="出典と確認日" id="sources">
      <p>TECHO5 に関する記述は、すべて次の資料（原文は英語）を下記の日付に読んで確認したものです。機種ごとの記録には、それぞれの出典と確認日を掲載しています。</p>
      <ul className={styles.list}>
        {Object.values(ECHO_HUB_SOURCES).map(source => <li key={source.url}>{sourceText(source)}</li>)}
      </ul>
    </ContentSection>

    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(buildEchoHubJsonLd(rows, faqs, "ja")) }} />
    <Link className={styles.secondary} href="/ja/firmware">対応表へ戻る</Link>
  </ContentPage>;
}
