export const hardwareRecipeCopy: Record<string, { title: string; intro: string; check: string; limit: string }> = {
  "muse-desk-orb": {
    title: "丸い画面で応答を読む Muse 卓上端末",
    intro: "Waveshare の丸型 AMOLED ボードを卓上スタンドに置き、上部ボタンを押して Muse に話しかける構成です。",
    check: "上部ボタンを押して質問し、離したあとで丸い画面にテキストの返事が表示されるか確認します。",
    limit: "スタンドは公開寸法を基に設計しています。実機とケーブルの収まりは未確認です。読み上げには別途、音声合成の組み込みが必要です。",
  },
  "muse-respeaker-voice-node": {
    title: "reSpeaker Lite で作る Muse の音声端末",
    intro: "はんだ付け済みの reSpeaker Lite と XIAO、スピーカー、アクリルケースを組み合わせる構成です。",
    check: "XIAO の BOOT ボタンを押して質問し、離したあとで Muse アプリにテキストの返事が表示されるか確認します。",
    limit: "スピーカーからの応答再生は実機で未確認です。最初の動作確認にはアプリ上のテキスト応答を使います。",
  },
};
