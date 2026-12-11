export const questions: Record<string, string> = {
  size: "どこで使いますか？", interaction: "どのように操作しますか？",
  sensing: "周囲の情報を取得しますか？", budget: "予算はいくらですか？",
};

export const choices: Record<string, string> = {
  pocket: "ポケットに入れて持ち歩く", desk: "机や棚に置く", wall: "壁や冷蔵庫に取り付ける", hidden: "画面なしで設置する",
  voice: "ボタンを押して話す", touch: "タッチ画面で操作する", "light-button": "ランプとボタンで操作する",
  camera: "カメラで見る", "air-quality": "空気の状態を測る", none: "不要",
  "under-25": "25 ドル以内", "under-50": "50 ドル以内", "under-100": "100 ドル以内", "no-limit": "上限なし",
};
