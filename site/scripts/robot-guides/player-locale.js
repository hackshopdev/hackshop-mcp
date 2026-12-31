// Only replace text in the rendered copy. Keep the published drawings,
// geometry, part IDs and dimension values intact.
const labels = {
  'DIMENSIONS IN MM / REV 01': '単位 mm　/　改訂 01',
  'Bench layout / top view': '作業台の配置図（上面）',
  'Front edge below. Orange and blue indicate the two work areas. Dimensions start at the cross in the centre.':
    '図の下が手前です。オレンジと青はそれぞれの作業範囲を示します。中央の十字を基準に測ります。',
  'Swivel A': '旋回軸A',
  'Swivel B': '旋回軸B',
  '534.33 swivel centres': '旋回軸の間隔 534.33',
  'from end': '端から',

  'Foot hardware / optional raised bench': '脚の取り付け（作業台をかさ上げする場合）',
  'Eight holes for feet only. Clamp both arms to the short edges. Verify screw dimensions on a scrap first.':
    '穴は脚用の八か所だけです。両腕は天板の短辺にクランプで固定します。ねじは端材で先に試してください。',
  '01 FOOT PLAN': '01　脚の配置',
  'Foot centres X ±258 / Y ±135': '脚の中心　X ±258 / Y ±135',
  'Bores X ±248 and ±268 / Y ±135': '穴　X ±248、±268 / Y ±135',
  '02 CUT THROUGH ONE SCREW': '02　ねじ部分の断面',
  'Ø9.5 × 4.9 deep': 'Ø9.5 深さ4.9',
  'Ø4.5 through': 'Ø4.5 貫通',
  '4 × 50 screw': '4 × 50ねじ',
  'Pilot to suit wood': '木材に合う下穴',
  '100 tall foot + 6 nonslip pad': '脚の高さ100＋滑り止め6',
  'Section shortened below the screw.': 'ねじより下は一部省略。',

  'Jaw inserts / enlarged side profiles': 'グリッパー用パッド（側面拡大図）',
  'Profile shapes come from the print geometry. Compare the full-size template with both unpowered jaws first.':
    '輪郭は造形データから作成しました。まず電源を外し、左右の爪を実寸型紙と照合してください。',
  'FIXED / fixed.stl': '固定側 / fixed.stl',
  'CAD gap 0.3 mm': '隙間 0.3 mm',
  'MOVING / moving.stl': '可動側 / moving.stl',
  'CAD gap 0.301 mm': '隙間 0.301 mm',
  'Grip faces': '把持面',
  '34 at grip': '把持幅34',
  '9 across each jaw': '各爪の幅9',
  'Flat faces inward': '平面を内側へ',
  'Tip end below': '下が先端',

  'Independent power and data paths': '電源と通信の配線図',
  'Each line is a cable. USB carries data. Read every supply label. The table simulation has no motor connection.':
    '各線はケーブルです。USBは通信用です。各電源の表示を確認してください。シミュレーションは実機に接続しません。',
  'Host computer': '操作用PC',
  '2 USB per pair': '各組にUSB 2口',
  '4 for both pairs': '合計4口',
  'STATION A': '作業台A',
  'STATION B': '作業台B',
  'Follower + bus': 'フォロワー＋バス',
  'USB data': 'USB通信',
  'Matched supply': '対応電源',
  'Leader + bus': 'リーダー＋バス',
  'Seeed versions / Leader 5 V · Standard follower 5 V · Pro follower 12 V':
    'Seeed版 / リーダー 5 V・標準フォロワー 5 V・Proフォロワー 12 V',

  'Transfer / simulated tool path': '移動経路のシミュレーション',
  'Simulation coordinates only. A physical test starts with one empty gripper and a person at the controls.':
    '座標はシミュレーション用です。実機では空のグリッパーを一台だけ使い、人が操作して試します。',
  Pick: '把持',
  Place: '配置',
  '55 lift': '上昇55',
  '74 high': '高さ74',
  '01 Close low': '01 低く把持',
  '02 Carry': '02 運ぶ',
  '03 Release': '03 放す',
  '19 mm low grip centre': '下端の把持中心19 mm',
  '34 mm cube': '一辺34 mm',

  'Faceplate / front at top': '天板（図の上が前方）',
  'The mounting grid is from the iRobot STEP file. The outer circle is a reference outline. Use existing openings only.':
    '穴の位置はiRobotのSTEPデータに基づきます。外周は目安です。既存の穴だけを使ってください。',
  '01 FIND CENTRE': '01　中心を探す',
  'Positive X points toward the front.': 'X軸の正方向が前です。',
  '02 MOVE BACK': '02　後ろへ移動',
  'Use rows 24 and 72 mm aft.': '後方24 mmと72 mmの列を使います。',
  '03 CHOOSE PAIRS': '03　穴の組を選ぶ',
  '48 and 60 mm left and right.': '左右それぞれ48 mmと60 mm。',
  '04 CHECK BELOW': '04　裏側を確認',
  'Clear all four pins and the latch.': 'ピン四本と留め具を避けます。',
  '8 holes / 4 loops / 12 pitch': '8穴 / 4ループ / 間隔12',

  'Cradle / print dimensions': 'スマホホルダーの造形寸法',
  'Do not scale the STL to fit a small bed. Keep every hole open. Print the broad underside flat.':
    '造形台が小さくてもSTLを縮小しないでください。穴は塞がず、広い底面を下にして平らに造形します。',
  'Pocket 152.5 × 9.4': '溝 152.5 × 9.4',
  '4 mm foot / 20 mm rails / 3 mm walls': '底部4 mm / レール20 mm / 壁厚3 mm',
  'Cross section / phone and cradle': 'スマホとホルダーの断面図',
  'The simulated base is 90 mm high. Measure your own floor-to-deck height and add 74.1 mm. Verify the total.':
    'シミュレーションの車体の高さは90 mmです。床から天板までの実測値に74.1 mmを足し、全高を確認します。',
  '8.2 phone': '本体厚8.2',
  '70.1 high': '高さ70.1',
  'POCKET DETAIL': '溝の詳細',
  '0.6 each side': '片側0.6',
  '4 mm floor': '底厚4 mm',

  'Cable tie / one of four return paths': '結束バンドの通し方（全四か所のうち一か所）',
  'Ties run across the short gap within a pair. Check bends and lock clearance on the actual removable plate.':
    '結束バンドは間隔の狭いほうの穴に通します。実際の着脱式天板で折り返しと留め具の隙間を確認してください。',
  'TOP / CRADLE SIDE': '上面 / ホルダー側',
  '12 centre pitch': '中心間隔12',
  Inner: '内側',
  'Outer lock': '外側の留め具',
  '4 mm print': '造形4 mm',
  '2.75 plate': '板厚2.75',
  'UNDERSIDE / CHECK FOR FOULING': '裏面 / 干渉を確認',
  '3.6 print bore / 3 plate hole / 2.5 tie width': '造形穴径3.6 / 天板穴径3 / バンド幅2.5',

  'Bluetooth control and recording': 'Bluetoothでの操作と録画',
  'The smartphone is an independent recorder. There is no electrical connection between it and the robot.':
    'スマホは単独で録画します。ロボットとは電気的に接続しません。',
  '01 MOTION': '01　走行',
  Laptop: 'ノートPC',
  'Unique name': '固有の名前',
  'Onboard battery': '本体の電池',
  '02 VIDEO': '02　録画',
  'Phone battery': 'スマホの電池',
  'Camera app': 'カメラアプリ',
  'User starts recording': '手動で録画を開始',
  'Local clip': '端末に保存',
  'Review after stopping': '停止後に再生',
  'Bench trial / 20 cm with a dummy first. Keep the stop accessible.':
    '走行試験 / 最初はダミーを載せて20 cmだけ進めます。いつでも停止できるようにしてください。',
}

export function translateDrawing(sheet) {
  for (const label of sheet.querySelectorAll('text')) {
    const original = label.textContent.trim().replace(/\s+/g, ' ')
    if (Object.hasOwn(labels, original)) label.textContent = labels[original]
  }
}
