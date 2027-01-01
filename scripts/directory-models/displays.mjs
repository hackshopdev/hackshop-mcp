import { group, paint, half, signs, white, bone, dark, black, ink, silver, steel } from "./geometry.mjs";
import { illustration, panel, paper, graphite, print, lit, cyan, blue, orange, yellow, red } from "./details.mjs";

const porcelain=paint("Frost",0xf6f5f1,.39);
const gasket=paint("Seal",0x171a22,.51);
const sapphire=paint("Indigo",0x192641,.29);
const sage=paint("Graphite frame",0x363837,.56);

// Generic blocks suggest the rear color-coded legend without reproducing text,
// logos, pin designations or board artwork.
function legend(d, parent, x,y,z,width) {
  const card=group(parent,"Rear color key",[x,y,z],[0,Math.PI,0]);
  d.slab(card,"Rear information panel|背面の案内パネル",paper,[0,0,0],[width,width,.25],1.2);
  const bands=[[cyan],[orange,red,sapphire],[blue,steel,blue],[dark],[red,sapphire,cyan],[orange,black,blue,cyan]];
  bands.forEach((row,i) => row.forEach((color,k) => {
    const step=(width-1.1)/row.length;
    d.line(card,"Legend block|凡例の色帯",color,[(k-(row.length-1)/2)*step,(2.5-i)*width*.159,.2],step-.25,width*.143);
  }));
}

export function waveS3() {
  const d=illustration("waveshare-esp32-s3-touch-amoled-1-8"), a=d.root;
  d.slab(a,"Graphite housing|黒いケース",dark,[0,0,-1.32],[37.6,45.2,12.36],7.65,1.9);
  d.slab(a,"Back seam|背面の継ぎ目",black,[0,0,-5.32],[37.65,45.24,.35],7.72,.08);
  d.slab(a,"Front bezel|前面の枠",black,[0,0,5.18],[37.25,44.78,2.51],7.25,.68);
  d.slab(a,"Cover glass|カバーガラス",panel,[0,0,6.68],[34.53,41.7,1.1],6.2,.34);
  d.slab(a,"AMOLED panel|有機EL画面",sapphire,[0,0,7.26],[28.7,34.94,.19],4.5,.036);
  const face=group(a,"Clock study",[0,2.7,7.44]);
  d.disk(face,"Dial|時計の文字盤",panel,[0,0,0],11.52,.11,"z",48);
  d.hoop(face,"Dial rim|文字盤の縁",cyan,[0,0,.12],11.18,.21,"z",48);
  d.ticks(face,"Hour mark|時刻の目盛り",lit,[0,0,.19],12,9.51,.43,1.4);
  d.shaft(face,"Hour hand|短針",lit,[0,0,.3],[-4.02,3.25,.3],.48);
  d.shaft(face,"Minute hand|長針",cyan,[0,0,.55],[5.3,5.7,.55],.31);
  d.disk(face,"Dial centre|文字盤の中心",orange,[0,0,.81],.85,.34);
  for (const x of [-5,0,5]) d.disk(a,"Page dot|ページ表示の点",x?print:lit,[x,-12.33,7.48],x ? .55 : .86,.1,"z",12);
  d.socket(a,[18.8,-.7,.15]);
  for(const s of signs){
    d.box(a,"Side key|側面ボタン",black,[18.85,s*10.6,-.32],[1.4,4.86,3.43],.68);
    d.disk(a,"Side opening|側面の穴",ink,[-18.82,s*11,-.21],s>0?1.14:.55,.28,"x",14);
    for(const t of signs) d.screw(a,[s*13.8,t*17.83,-7.53],1.66);
  }
  d.box(a,"Card slot|カードスロット",ink,[-18.87,.6,-.72],[.42,9,.98],.16,1);
  legend(d,a,0,0,-7.59,27.4);
  return a;
}

export function waveC6() {
  const d=illustration("waveshare-esp32-c6-touch-amoled-2-16"), a=d.root;
  d.slab(a,"White enclosure|白いケース",porcelain,[0,0,-.85],[46,46,20.8],5.8,1.19);
  d.slab(a,"Rear cover seam|背面カバーの継ぎ目",bone,[0,0,-8.2],[46.04,46.04,.44],5.86);
  d.slab(a,"Black bezel|黒い外枠",black,[0,0,9.99],[43.3,43.3,1.74],5.4,.52);
  d.slab(a,"Square AMOLED|正方形の有機EL画面",panel,[0,0,10.94],[38.99,38.99,.62],4.85);
  const face=group(a,"Voice indicator",[0,.59,11.34]);
  d.disk(face,"Listening dial|音声入力の表示",sapphire,[0,0,0],14.1,.16,"z",56);
  d.hoop(face,"Blue light ring|青い発光リング",blue,[0,0,.07],13.9,.37,"z",56);
  d.hoop(face,"Inner light ring|内側の発光リング",cyan,[0,0,.13],12.95,.18,"z",56);
  [2,4.6,6.5,3.7,8.8,11.1,6.35,3.9,7.5,4.1,2].forEach((h,i)=>
    d.line(face,"Sound level|音量の表示",i%3?lit:cyan,[(i-5)*1.63,0,.25],.93,h));
  d.line(a,"Navigation bar|ナビゲーションバー",lit,[0,-17.4,11.38],14,.65);
  for(const x of [-10,0,10]) {
    d.disk(a,"Top key rim|上面ボタンの縁",silver,[x,23,.85],2.74,.45,"y");
    d.disk(a,"Round top key|上面の丸ボタン",white,[x,23.36,.85],2.52,.7,"y");
  }
  for (const s of signs) {
    d.disk(a,"Microphone opening|マイクの開口部",dark,[s*15.6,23,-2.1],.48,.26,"y",12);
    for(const t of signs) d.screw(a,[s*18.5,t*17,-11.27],1.85);
  }
  for(let row=-2;row<=2;row++) {
    const count=3-Math.abs(row);
    for(let i=0;i<count;i++) d.disk(a,"Speaker vent|スピーカーの穴",dark,[23.03,row*2.45,(i-(count-1)/2)*2.22],.74,.22,"x",14);
  }
  d.box(a,"Card slot|カードスロット",ink,[-23.06,0,2.95],[.33,12.6,1.55],.15);
  d.socket(a,[0,-23,2.65],"y",-1);
  legend(d,a,0,0,-11.37,29);
  return a;
}

export function trmnl() {
  const d=illustration("trmnl-x"), a=d.root;
  d.slab(a,"Rear enclosure|背面ケース",sage,[0,0,-2.2],[230,178,10.3],7,2);
  d.slab(a,"Frame seam|枠の継ぎ目",ink,[0,0,1.6],[230.15,178.15,.83],6.95);
  d.slab(a,"Dark frame|濃色フレーム",sage,[0,0,3.7],[230,178,4.1],6.35,.98);
  d.slab(a,"Inner reveal|画面の内枠",black,[0,0,5.71],[211,158,.82],2.6);
  d.slab(a,"E-paper display|電子ペーパー画面",paper,[0,0,6.1],[208,156,.43],1.17,.06);
  d.box(a,"Touch bar|タッチバー",dark,[0,89.12,1],[100,1.02,2.46],.42);
  const plan=group(a,"Weekly planner",[0,0,6.47]);
  d.line(plan,"Planner heading|予定表の見出し",graphite,[-73,67,0],42,4.2);
  d.line(plan,"Date marker|日付の表示",print,[81,67,0],26,2.5);
  d.line(plan,"Heading rule|見出しの区切り線",graphite,[0,59,0],190,1.1);
  for(let k=0;k<7;k++) {
    const x=(k-3)*27;
    d.line(plan,"Weekday heading|曜日の見出し",k===3?paper:graphite,[x,50,.19],12,2.4);
    if(k===3)d.line(plan,"Today marker|今日の強調表示",graphite,[x,50,.01],24,9.6);
    if(k>0)d.line(plan,"Column divider|縦の区切り線",print,[x-13.5,-11,0],.51,108);
    for(let n=0;n<3;n++) {
      if((k+n)%5===0)continue;
      const len=10+(n*17+k*7)%12;
      d.line(plan,"Calendar entry|予定の表示",n===1?print:graphite,[x-10+len/2,30-n*33-(k*9+n*3)%13,.17],len,3.24);
    }
  }
  for(const y of [41,8,-25,-58]) d.line(plan,"Row divider|横の区切り線",print,[0,y,0],190,.54);
  d.disk(a,"Rear mount|背面マウント",dark,[0,2,-9.65],30,5.1,"z",52);
  d.hoop(a,"Mount edge|マウントの縁",black,[0,2,-12.2],25,1.76,"z",48);
  d.disk(a,"Kickstand hub|スタンドの支点",sage,[0,2,-14.2],18.1,6.5,"z",40);
  d.disk(a,"Hinge pin|ヒンジの軸",dark,[0,-5,-19],5.5,32,"x");
  const leg=group(a,"Propped stand",[0,-5,-19],[.61,0,0]);
  d.slab(leg,"Kickstand|背面スタンド",sage,[0,-50,-.33],[32,105,7.7],14,1.62);
  d.slab(leg,"Stand pad|スタンドのパッド",dark,[0,-95,-4.14],[22,7,.94],3.4);
  return a;
}

export function note() {
  const d=illustration("zectrix-note4c-devkit"), a=d.root;
  d.slab(a,"Pale enclosure|背面ケース",bone,[0,0,-1.24],[106,110,13.5],6.5,1.3);
  d.slab(a,"Face panel|前面パネル",porcelain,[0,0,5.44],[106,110,4.66],6.45,1.1);
  d.slab(a,"Screen inset|画面の縁",silver,[0,12.2,7.72],[94,74,.92],3.5);
  d.slab(a,"Four-color e-paper|4色の電子ペーパー",paper,[0,12.2,8.12],[91.7,71.7,.48],2.61);
  const f=group(a,"Weather study",[0,12.2,8.52]);
  d.line(f,"Forecast heading|天気予報の見出し",graphite,[25,23,0],27,3.5);
  d.line(f,"Alert heading|注意報の表示",red,[25,17,.02],19,3.4);
  d.disk(f,"Sun|太陽",yellow,[-20,17,0],9,.15,"z",32);
  d.ticks(f,"Sun ray|日差し",yellow,[-20,17,.04],8,13,1.65,3.85);
  for(const [x,y,r] of [[-29,7,5.1],[-19,9.6,8.2],[-9,6.7,5.65]]) {
    d.disk(f,"Cloud outline|雲の輪郭",graphite,[x,y,.17],r,.13);
    d.disk(f,"Cloud fill|雲の面",paper,[x,y,.35],r-1.28,.14);
  }
  d.line(f,"Cloud base|雲の下端",graphite,[-19,2,.37],24,1.15);
  d.line(f,"Forecast divider|予報の区切り線",graphite,[0,-3,0],83,.6);
  for(let i=0;i<9;i++){
    const h=[4,7,12,9,13,10,6,3,5][i];
    d.line(f,"Forecast bar|予報の棒グラフ",i===4?red:i%2?graphite:yellow,[(i-4)*9,-20+h/2,0],5.1,h);
  }
  d.line(f,"Footer stripe|下部の表示帯",graphite,[0,-28,0],82,6.2);
  d.line(f,"Footer highlight|下部の強調表示",yellow,[-19,-28,.17],35,1.5);
  for(let j=0;j<3;j++)for(let i=0;i<6;i++)
    d.disk(a,"Speaker vent|スピーカーの穴",dark,[-41+i*3+(j%2)*1.5,-44+j*2.56,7.85],.62,.28,"z",10);
  d.disk(a,"Light window|表示灯の窓",silver,[-22,-41.5,7.83],.9,.35,"z",16);
  d.disk(a,"Microphone opening|マイクの穴",ink,[29,-41.5,7.82],.78,.24,"z",16);
  d.disk(a,"Button rim|ボタンの縁",silver,[41,-41.5,7.98],5.94,.69);
  d.disk(a,"Confirm button|決定ボタン",white,[41,-41.5,8.51],5.47,1.12);
  for(const s of signs) d.box(a,s>0?"Up key|上ボタン":"Power and down key|電源兼下ボタン",white,[53.1,s*11,-.12],[1.3,7.8,3],.64);
  d.disk(a,"Reset opening|リセット穴",dark,[-53.01,-11,0],.7,.14,"x",12);
  d.socket(a,[0,-55,.1],"y",-1);
  return a;
}

export function core2() {
  const d=illustration("m5stack-core2-v1-1"), a=d.root;
  d.slab(a,"White shell|白いケース",porcelain,[0,0,.46],[54,54,15.16],3.84,.66);
  d.slab(a,"Dark base|底面カバー",dark,[0,0,-7.35],[53.61,53.61,1.8],3.52,.39);
  d.slab(a,"Glass face|カバーガラス",panel,[0,0,8.02],[51.28,51.28,.49],2.45,.08);
  d.slab(a,"Landscape LCD|横長液晶画面",sapphire,[0,2.6,8.31],[40.64,30.48,.19],.55,.024);
  for (const x of [-16,0,16]) d.hoop(a,"Touch key mark|タッチボタンの印",print,[x,-19,8.3],2.3,.112);
  const f=group(a,"Power graph",[0,2.6,8.51]);
  d.line(f,"Chart heading|グラフの見出し",lit,[-10.9,11.3,0],13.35,1.9);
  d.disk(f,"Status dot|状態表示の点",orange,[16.36,11.3,0],1.08,.13);
  for(let i=0;i<4;i++) d.line(f,"Chart grid|グラフの横線",print,[0,6.8-i*4.72,0],35,.13);
  const samples=[-4,-4.4,-2.7,-4.8,4.1,4.7,2.7,3.52,-2.38,-2.94,-.8,-1.7,1.5];
  samples.forEach((h,i)=>{
    const x=(i-6)*2.84;
    if(i) d.shaft(f,"Graph trace|折れ線",cyan,[x-2.84,samples[i-1],.22],[x,h,.22],.32,8);
    d.disk(f,"Sample|測定点",i===5?orange:cyan,[x,h,.26],i===5 ? .78 : .35,.19,"z",12);
  });
  for(let i=0;i<3;i++)d.line(f,"Legend swatch|凡例の色見本",[orange,cyan,lit][i],[-13+i*12,-11.58,0],8.41,1.01);
  const side=group(a,"Left side",[-27,0,0],[0,-half,0]);
  d.slab(side,"Power button recess|電源ボタンのくぼみ",ink,[.65,13.8,.03],[9.7,7.54,.29],2.35);
  d.slab(side,"Power button|電源ボタン",white,[.65,13.8,.42],[8.95,6.42,1.26],2.15);
  d.socket(a,[-27,0,.43],"x",-1);
  d.box(side,"Red port trim|赤い端子の枠",red,[-.5,-14.85,.09],[5.75,10.92,.41],.2);
  d.box(side,"Connector recess|コネクターのくぼみ",ink,[-.45,-14.85,.34],[4.1,9.45,.19],.06,1);
  for (let i=0;i<4;i++) d.box(side,"Contact|接点",silver,[-.51,-17.82+i*1.98,.53],[.51,.57,.21],0);
  d.box(a,"Card slot|カードスロット",ink,[-7.2,-27.06,.06],[13.3,.36,1.58],.17);
  d.disk(a,"Microphone opening|マイクの穴",ink,[5.6,-27.04,1.51],.63,.18,"y",12);
  d.box(a,"Reset key|リセットボタン",white,[16,-27.12,.25],[6.88,1.1,3.41],.48);
  for (let r=0;r<3;r++) for (let j=0;j<9-r%2;j++) {
    d.disk(a,"Speaker vent|スピーカーの穴",ink,[(j-4+r%2*.5)*3.12-4.5,27.06,(r-1)*2.53],.61,.28,"y",12);
  }
  d.slab(a,"Back panel|背面パネル",black,[0,0,-8.17],[42.3,37.6,.71],3.11);
  for(const s of signs)for(const t of signs)d.screw(a,[s*22,t*22,-8.26],1.74);
  return a;
}
