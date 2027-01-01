// Catalog part names are display copy. Their stored IDs and seller queries stay unchanged.
const partNames: Record<string, string> = {
  "3.7 V Li-ion cell with MX1.25 connector": "MX1.25 コネクター付き 3.7 V リチウムイオン電池",
  "Acrylic enclosure for reSpeaker Lite": "reSpeaker Lite 用アクリルケース",
  "Case with active cooler": "冷却ファン付きケース",
  "Micro-USB data cable": "Micro-USB データケーブル",
  "Micro-USB power supply (5 V / 2.5 A)": "Micro-USB 電源（5 V / 2.5 A）",
  "Mono enclosed speaker (4 ohm / 5 W)": "ケース入りモノラルスピーカー（4 Ω / 5 W）",
  "Official 27 W USB-C power supply": "純正 27 W USB-C 電源",
  "Printed enclosure": "3D プリントのケース",
  "Printed desk stand": "3D プリントの卓上スタンド",
  "Pick the D1S or D1Pro variant for air sensors": "空気質センサーを使う場合は D1S または D1Pro を選択",
  "USB Bluetooth LE adapter": "USB Bluetooth LE アダプター",
  "USB Bluetooth LE adapter (only if yours has none)": "USB Bluetooth LE アダプター（本体非搭載時のみ）",
  "USB data cable": "USB データケーブル",
  "USB power adapter (5 V / 2 A or more)": "USB 電源アダプター（5 V / 2 A 以上）",
  "USB stick for the Debian/Ubuntu installer": "Debian/Ubuntu インストール用 USB メモリー",
  "USB-C data cable": "USB-C データケーブル",
  "USB-C power adapter (5 V / 2 A or more)": "USB-C 電源アダプター（5 V / 2 A 以上）",
  "USB-C power supply (5 V / 2 A)": "USB-C 電源（5 V / 2 A）",
  "USB-C power supply (5.1 V / 3 A)": "USB-C 電源（5.1 V / 3 A）",
  "microSD card, 16 GB or larger": "microSD カード（16 GB 以上）",
  "microSD card, 32 GB or larger": "microSD カード（32 GB 以上）",
};

export function partNameJa(name: string) {
  return partNames[name] ?? name;
}
