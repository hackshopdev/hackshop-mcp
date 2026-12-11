import styles from "./stopwatch.module.css";

const media = "/renders/m5stack-stopwatch/projects";

export function StopwatchProjectsVideo() {
  return (
    <section id="projects-video" aria-labelledby="projects-video-title" className={styles.detail}>
      <h2 id="projects-video-title">動画で見る、作例の選び方と保存方法</h2>
      <video
        controls
        playsInline
        preload="none"
        width={840}
        height={840}
        style={{ display: "block", width: "100%", maxWidth: "32rem", height: "auto", borderRadius: 12 }}
        poster={`${media}/guide-ja-poster.webp`}
        aria-label="C152の3つの作例を選び、スマホからPCにリンクを送る方法"
      >
        <source src={`${media}/guide-ja.mp4`} type="video/mp4" />
        <track kind="captions" srcLang="ja" label="日本語" src={`${media}/guide-ja.vtt`} />
        <a href={`${media}/guide-ja.mp4`}>動画を開く</a>
      </video>
      <details>
        <summary>動画の内容をテキストで読む</summary>
        <p>「作れるものを比較する」をタップすると、3つの作例を順に見られます。動画内の機器はCGです。</p>
        <ul>
          <li>Hackshopの部品カウンターは、Aで1個増やし、Bで1個戻す設計です。スケッチはコンパイル確認済みで、実機操作は未検証です。</li>
          <li>Hawkie’s App and Game Labのトラックパッドは、丸い画面をなぞってMacを操作します。作者が確認したタッチコントローラーを作例欄でチェックします。</li>
          <li>tsukurugakariのCYBER WATCHは、観測データを表示する地球儀です。作例欄から作者の実機映像と対応状況を確認できます。</li>
        </ul>
        <p>選んだ作例の「PCで続けるリンクをコピー」をタップします。自分宛てのメッセージに貼り付けて送り、PCからリンクを開くと同じ作例に移動します。</p>
      </details>
    </section>
  );
}
