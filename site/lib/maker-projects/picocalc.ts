import type { MakerProjectGuide } from "./types";

const project: MakerProjectGuide = {
  deviceId: "clockworkpi-picocalc",
  slug: "picocalc-pocket-basic",
  credit: "Hackshop · ClockworkPi · Cala Maclir",
  download: "/samples/picocalc/BARS.BAS",
  sourceLinks: [
    { label: "ClockworkPi kit and included parts", labelJa: "ClockworkPi公式のキット内容", url: "https://www.clockworkpi.com/product-page/picocalc" },
    { label: "ClockworkPi’s PicoMite builds by module", labelJa: "モジュール別のPicoMite公式配布一覧", url: "https://github.com/clockworkpi/PicoCalc/tree/master/Bin/PicoMite" },
    { label: "PicoMite manual, including the SD card and editor", labelJa: "PicoMiteマニュアル（SDカードとエディター）", url: "https://github.com/clockworkpi/PicoCalc/blob/master/PicoMite_User_Manual.pdf" },
    { label: "Cala Maclir’s Japanese release notes for Pico 2 W", labelJa: "Cala MaclirさんによるPico 2 W向けBASICの紹介", url: "https://note.com/maclir_cala/n/n53ae36df7edd" },
    { label: "Cala’s Pokecom BASIC release announcement on X", labelJa: "Cala’s Pokecom BASICの公開告知（X）", url: "https://x.com/WriterSetagaya/status/2129899905259053301" },
    { label: "PicoMite browser interpreter used for the software check", labelJa: "ソフトウェア検証に使用したブラウザー版PicoMite", url: "https://jvanderberg.github.io/PicoMiteAllVersions/" },
  ],
  en: {
    title: "Draw a pocket bar chart in PicoCalc BASIC",
    summary: "Give four numbers to an eight-line BASIC program and the keyboard computer plots them with # characters. Change one number, run it again, and see exactly what the loop did.",
    parts: [
      "An assembled ClockworkPi PicoCalc with the Raspberry Pi Pico 1 H (RP2040) core supplied in the standard kit and a working PicoMite MMBasic prompt.",
      "The PicoCalc SD card, a computer with an SD reader, and power for the handheld. ClockworkPi listed the kit at US$89 on December 11, 2026. Batteries are sold separately.",
    ],
    steps: [
      { title: "Check the BASIC version", text: "At the PicoMite > prompt, enter PRINT 2+3 and press Enter. Look for 5. Save any program you are editing before loading another file. Cala Maclir’s Japanese Pokecom BASIC release targets a Pico 2 W. This chart uses the kit’s Pico 1 H with PicoMite." },
      { title: "Copy the program to the card", text: "Download BARS.BAS below. Switch off the PicoCalc, put its SD card in the computer, and copy the file to the top level. Keep the .BAS extension. Eject the card, return it to the handheld, and start PicoMite." },
      { title: "Run the four readings", text: 'Type RUN "B:/BARS.BAS" and press Enter. B: is the SD card. Four passes through the FOR loop read 3, 7, 5 and 9 from DATA. STRING$ repeats the # character once per unit.' },
      { title: "Change one bar", text: 'Type EDIT "B:/BARS.BAS". In the DATA line, change the first value from 3 to 6. Press F1 to save, then enter RUN "B:/BARS.BAS" again. You can repeat the experiment with four whole numbers between 1 and 20.' },
    ],
    checks: [
      "On the first run, A has 3 marks, B has 7, C has 5 and D has 9.",
      "After the edit, A shows ######. The other three bars keep their original lengths.",
      'If PicoMite cannot find the file, enter FILES "B:/*.BAS" and check the spelling and location on the SD card.',
    ],
    evidence: "Hackshop ran the downloadable file with PicoMite’s WebAssembly port and checked all four output rows. The video illustrates the handheld. A run on a physical PicoCalc is still pending.",
    downloadLabel: "Download the BASIC program",
  },
  ja: {
    title: "PicoCalcのBASICで小さな棒グラフを描く",
    summary: "8行のプログラムに4つの数値を渡すと、画面に「#」の棒グラフが並びます。ひとつだけ値を書き換えて、ループがどの行に作用するか試してみましょう。",
    parts: [
      "組み立て済みのClockworkPi PicoCalc。標準キット付属のRaspberry Pi Pico 1 H（RP2040）を搭載し、PicoMite MMBasicのプロンプトが表示できるもの。",
      "本体で使っているSDカード、SDカードを読めるパソコン、本体用の電源。キットの公式価格は89米ドル（2026年12月11日確認）。電池は別売りです。",
    ],
    steps: [
      { title: "BASICが使えることを確かめる", text: "PicoMiteの「>」で PRINT 2+3 と入力し、Enterを押します。5が表示されたら準備完了です。編集中のプログラムは先に保存してください。Cala Maclirさんが公開した日本語対応のPokecom BASICはPico 2 W用です。この作例は標準キットのPico 1 HとPicoMiteで動かします。" },
      { title: "SDカードにプログラムをコピーする", text: "下のリンクからBARS.BASをダウンロードします。本体の電源を切ってSDカードを抜き、パソコンでカードの一番上の階層にファイルをコピーします。拡張子は.BASのままにします。カードを安全に取り出して本体に戻し、PicoMiteを起動してください。" },
      { title: "4本の棒を描く", text: 'RUN "B:/BARS.BAS" と入力してEnterを押します。B:はSDカードです。FORループがDATAの3、7、5、9を順番に読み込み、STRING$が数値と同じ数だけ「#」を並べます。' },
      { title: "1本だけ長くする", text: 'EDIT "B:/BARS.BAS" でファイルを開き、DATA行の最初の3を6に変えます。F1で保存し、もう一度 RUN "B:/BARS.BAS" を実行します。慣れたら4つの値をそれぞれ1〜20の整数に変えてみてください。' },
    ],
    checks: [
      "初回はAに3個、Bに7個、Cに5個、Dに9個の「#」が並びます。",
      "編集後にAだけが「######」になれば成功です。",
      'ファイルが見つからないときは FILES "B:/*.BAS" を実行し、SDカード上の名前と置き場所を確認します。',
    ],
    evidence: "Hackshopは配布ファイルをWebAssembly版PicoMiteで実行し、4行の出力を確認しました。動画内の本体はCGです。PicoCalc実機での動作確認はこれからです。",
    downloadLabel: "BASICプログラムをダウンロード",
  },
};

export default project;
