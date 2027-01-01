import { paint, group, half, tau, signs, white, bone, silver, dark, black, ink, lens, glint } from "./geometry.mjs";
import { illustration, panel, cyan, lit, orange, blue } from "./details.mjs";

export function qwenClip() {
  const d=illustration("qwen-clip"), a=d.root;
  const enamel=paint("Deep blue enamel",0x354264,.3,.34);
  const rim=paint("Blue rim",0x677896,.24,.46);
  const pool=paint("Inner blue",0x141b36,.29,.19);
  const midnight=paint("Earphone shell",0x202946,.2,.47);
  const mirror=paint("Blue mirror",0x7a95c8,.15,.72);
  const blush=paint("Soft glimmer",0x9fb0ce,.16,.52);
  d.loft(a,"Blue charging case|青い充電ケース",enamel,[0,0,0],[
    [12,5,-17,.84],[19,8,-16.14,.77],[25,10.86,-13,.67],[28,12.51,-9,.63],
    [30.3,14.25,-2,.59],[31.24,14.83,5,.57],[31.29,14.9,13,.58],[30.99,14.81,14.65,.61],
  ],"y",56);
  d.loft(a,"Case rim|ケースの縁",rim,[0,0,0],[
    [31.1,14.82,14.14,.61],[31.25,14.92,14.72,.6],[30.6,14.54,15.32,.6],
  ],"y",56);
  d.loft(a,"Earphone tray|イヤホンのトレイ",pool,[0,0,0],[
    [29.8,13.72,15.25,.62],[28.94,13.11,15.84,.62],[27.3,12.21,16.14,.64],
  ],"y",56);
  d.disk(a,"Case light recess|表示灯のくぼみ",pool,[0,8.7,14.94],.86,.41);
  d.disk(a,"Charging light|充電ランプ",cyan,[0,8.7,15.21],.56,.22);
  d.disk(a,"Lid hinge|ふたのヒンジ",midnight,[0,15.3,-13.08],2.17,32.8,"x");
  const lid=group(a,"Lid",[0,15.7,-13.9],[-.23,0,0]);
  d.loft(lid,"Open lid|開いたふた",enamel,[0,13.7,0],[
    [11.24,5.1,-10.67,.8],[21.61,10.39,-9.48,.71],[26.87,12.52,-7.11,.67],
    [30.45,14.39,-3.55,.63],[31.21,14.78,-.6,.61],[30.86,14.52,.13,.61],
  ],"z",56);
  d.loft(lid,"Inner lid border|ふたの内枠",rim,[0,13.7,0],[
    [30.81,14.52,.12,.61],[30.6,14.3,.56,.62],[30.11,14.16,.72,.62],
  ],"z",56);
  d.loft(lid,"Inner lid|ふたの内側",pool,[0,13.7,0],[
    [29.37,13.62,.69,.62],[28.82,13.17,.93,.64],
  ],"z",56);
  for(const s of signs) {
    d.oval(lid,"Earbud recess|イヤホンのくぼみ",panel,[s*12.44,14.64,.93],[13.13,9.55,.71],24);
    const ear=group(a,"Earphone "+s,[s*14.7,16.3,-.6],[0,-s*.15,s*.08]);
    d.oval(ear,"Charging seat|充電用のくぼみ",ink,[0,-.57,0],[12.34,9.16,.99],24).rotation.x=half;
    d.oval(ear,"Lower earphone shell|イヤホンの下部",midnight,[s*2.08,.18,2.24],[8.73,5.22,6.54]);
    d.oval(ear,"Lower shell reflection|下部の反射",mirror,[s*3.14,2.81,3.97],[6.13,2.96,4.72]);
    d.cable(ear,"Curved ear clip|イヤークリップ",mirror,[
      [s*.22,1.85,6.37],[-s*5.24,1.34,8.25],[-s*10.1,3.54,9.45],
      [-s*11.89,9.14,8.55],[-s*9.93,13.27,6.27],[-s*6.07,14.48,3.96],[0,13.31,2.48],
    ],1.44,34,10);
    d.oval(ear,"Upper earphone shell|イヤホンの上部",midnight,[s*.72,12.64,.39],[9.38,7.61,6.85]);
    d.oval(ear,"Polished outer cap|光沢のあるカバー",mirror,[s*1.31,13.24,2.22],[8.43,6.91,5.76]);
    d.oval(ear,"Cap highlight|カバーのハイライト",blush,[s*2.38,15.24,7.09],[3.21,1.64,.58],14);
    d.oval(ear,"Small opening|小さな穴",ink,[-s*4.88,13.72,6.15],[.4,.69,.41],12);
  }
  return a;
}

export function charm() {
  const d=illustration("meta-muse-charm"), a=d.root;
  const casing=paint("Smoke polymer",0x34343b,.21,.16,{transparent:true,opacity:.81});
  const edge=paint("Shell edge",0x55565c,.26,.36);
  const charcoal=paint("Speaker surround",0x303036,.54);
  const strap=paint("Charcoal cord",0x292833,.77);
  const plum=paint("Iris",0x8058e9,.19,.16,{emissive:0x321255,emissiveIntensity:.63});
  d.loft(a,"Smoke shell|スモーク色のシェル",casing,[0,0,0],[
    [9.1,8.87,-10.94,.84],[16.4,16,-10.02,.78],[21.84,21.72,-8.29,.74],[25.1,25.01,-5.69,.72],
    [26.5,26.4,-2.75,.7],[26.8,26.7,3.31,.7],[26.23,26.16,6.14,.7],[25.19,25.1,8.56,.7],[23.13,23.07,10.2,.72],
  ],"z",64);
  d.loft(a,"Front surround|前面の外枠",black,[0,0,0],[
    [24.51,24.38,7.2,.7],[24.36,24.25,9.11,.71],[23.52,23.45,10.25,.7],[22.24,22.18,10.8,.7],
  ],"z",64);
  d.loft(a,"OLED face|有機EL画面",panel,[0,0,0],[
    [19.44,19.44,10.68,.68],[19.26,19.26,10.99,.68],[18.46,18.46,11.06,.66],
  ],"z",64);
  // Abstract status dial, drawn expressly for this model.
  d.disk(a,"Status disc|状態表示の円",lens,[0,0,11.12],13.56,.16,"z",48);
  d.hoop(a,"Light ring|光の輪",plum,[0,0,11.21],12.94,.42,"z",48);
  for (let i=0;i<28;i++) {
    const angle=tau*i/28, r=9.69;
    const h=1.3+3.14*Math.pow(Math.cos(2*angle),2);
    d.line(a,"Dial segment|円形の目盛り",i<8?cyan:i<16?blue:plum,[r*Math.cos(angle),r*Math.sin(angle),11.3],h,.97,angle);
  }
  [1.4,3.4,6.1,4.3,2.1].forEach((h,k)=>d.line(a,"Waveform|波形",lit,[(k-2)*1.61,0,11.42],.85,h));
  d.line(a,"Screen indicator|画面の表示バー",lit,[0,-16.65,11.21],9,.56);
  for(const s of signs) {
    const back=s<0;
    const camera=group(a,"Camera "+s,[0,back?19.3:18.42,back?-9:11.04],[0,back?Math.PI:0,0]);
    d.disk(camera,back?"Rear camera ring|背面カメラの縁":"Front camera ring|前面カメラの縁",charcoal,[0,0,.05],back?3.8:2.57,.52);
    d.disk(camera,back?"Rear camera|背面カメラ":"Front camera|前面カメラ",ink,[0,0,.31],back?2.81:1.84,.39);
    d.oval(camera,"Camera cover|カメラのカバー",lens,[0,0,.56],back?[1.98,1.98,.5]:[1.21,1.21,.34],16);
    d.oval(camera,"Camera glint|カメラの反射",glint,[-.4,.53,.89],[.37,.32,.21],12);
  }
  d.disk(a,"Button surround|ボタンの縁",charcoal,[0,26.51,.65],6.99,.92,"y");
  d.disk(a,"Fingerprint button|指紋センサー付きボタン",edge,[0,27.14,.65],6.11,.64,"y");
  d.hoop(a,"Button trim|ボタンの外周",silver,[0,27.38,.65],5.82,.18,"y");
  for(const s of signs) d.box(a,"Volume key|音量ボタン",[dark,edge][s>0?0:1],[26.47,s*4.25,.58],[1.31,7.38,3.68],.61);
  d.disk(a,"Rear speaker|背面スピーカー",charcoal,[0,0,-10.52],12.54,1.33,"z",48);
  d.hoop(a,"Speaker ring|スピーカーの縁",black,[0,0,-11.32],11.74,.64,"z",44);
  d.disk(a,"Speaker centre|スピーカーの中央",edge,[0,0,-11.3],7.31,.43,"z",36);
  for(let i=0;i<24;i++) {
    const t=tau*i/24;
    d.disk(a,"Speaker vent|スピーカーの穴",ink,[8.95*Math.sin(t),8.95*Math.cos(t),-11.28],.64,.29,"z",10);
  }
  d.box(a,"Cord seat|ストラップの取付部",black,[0,-26.08,-1.4],[8.65,1.88,5.47],.85);
  for(const s of signs) {
    d.cable(a,"Wrist cord|ストラップの紐",strap,[[s*2,-26.2,-1.57],[s*1.24,-32.61,-1.61],[s*.8,-38.31,-1.21],
      [s*5.3,-44.1,.66],[s*6.21,-50.7,1.33],[s*3.28,-54.3,2.11],[0,-54.89,2.51]],1.03,29,8);
  }
  d.hoop(a,"Cord knot|ストラップの結び目",strap,[0,-38,-1],2.34,1.47,"y").rotation.z=.44;
  return a;
}

// Control-face exercise. Display shows a made-up pixel landscape.
export function flipper() {
  const d=illustration("flipper-zero"), a=d.root;
  const amber=paint("Amber LCD",0xf59948,.36,.08,{emissive:0xdc781e,emissiveIntensity:.23});
  const pixel=paint("Dark pixel",0x773314,.64);
  const trim=paint("Key edge",0xc45113,.46);
  const shell=paint("Ivory controller",0xf2f0ec,.43);
  const profile=(scale,shift=0)=>[
    [-48,-1],[-48,1],[-36.8,15.6],[-34,17.92],[-31,18.4],[33.6,18.4],
    [36.3,17.1],[46.99,3],[48.1,.6],[48.1,-15.56],[46,-18.2],[-34.7,-18.2],[-37,-16.55],
  ].map(([x,y])=>[x*scale,y*scale+shift]);
  d.plaque(a,"Ivory body|アイボリーの本体",shell,[0,0,-1.4],profile(1),17.2,2.05);
  d.plaque(a,"Case seam|ケースの継ぎ目",bone,[0,0,3.15],profile(1.032),.43,.22);
  d.plaque(a,"Sloping face|傾斜した前面",white,[2.71,2.34,8.25],profile(.906),2.55,2.54);
  d.slab(a,"Display outer edge|液晶の外枠",silver,[-7.69,4.59,11.97],[38.51,21.97,.68],2.15);
  d.slab(a,"Amber LCD|オレンジ色の液晶",amber,[-7.69,4.59,12.41],[37,20.54,.55],1.89);
  const scene=group(a,"Pixel hills",[-7.69,4.59,12.78]);
  d.line(scene,"Horizon|地平線",pixel,[0,-6,0],32,.49);
  const ridge=[1,2,3,5,6,8,9,8,6,5,4,5,7,9,11,13,12,10,8,7,6,4,3,3,4,5,4,2,1];
  ridge.forEach((height,i)=>d.line(scene,"Pixel ridge|山のドット絵",pixel,[i-14,-6+.42*height,0],1,.84*height));
  d.disk(scene,"Setting sun|夕日",pixel,[-10.2,4.52,0],2.41,.16,"z",12);
  d.line(scene,"Sky streak|空の筋雲",pixel,[9,4.27,0],7,.7);
  d.line(scene,"Sky streak|空の筋雲",pixel,[6,5.46,0],4,.67);
  d.disk(a,"Directional pad edge|方向キーの縁",trim,[25.32,4.74,12.3],10.99,1.16,"z",44);
  d.disk(a,"Directional pad|方向キー",orange,[25.32,4.74,13.08],10.54,1.19,"z",44);
  for(let i=0;i<4;i++) {
    const t=i*half;
    d.plaque(a,"Direction mark|方向マーク",trim,[25.32-7.52*Math.sin(t),4.74+7.52*Math.cos(t),13.74],
      [[-1.56,-1.19],[1.56,-1.19],[0,1.51]],.15,.035).rotation.z=t;
  }
  d.hoop(a,"Centre key rim|中央ボタンの縁",trim,[25.32,4.74,13.71],3.65,.37);
  d.disk(a,"OK button|決定ボタン",orange,[25.32,4.74,13.99],3.29,1.41);
  d.disk(a,"Back key rim|戻るボタンの縁",trim,[40.41,-2.91,12.14],3.61,1.06);
  d.disk(a,"Back button|戻るボタン",orange,[40.41,-2.91,12.93],3.28,1.08);
  d.cable(a,"Return mark|戻るマーク",trim,[[38.8,-3.79,13.61],[41.2,-3.79,13.61],[41.98,-2.9,13.61],
    [41.37,-2.04,13.61],[38.76,-2.04,13.61]],.28,15,7);
  d.disk(a,"Indicator|表示灯",cyan,[14.17,-4.52,11.99],.68,.54,"z",16);
  d.box(a,"Bottom slot|下側のスロット",dark,[21.1,-20.24,-3],[13.87,.41,1.46],.19);
  return a;
}
