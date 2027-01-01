import { paint, group, half, signs, dark, black, ink, gold, steel, silver, glint } from "./geometry.mjs";
import { illustration } from "./details.mjs";

// Freestanding study of Bittle's silhouette. The four lower links are shown
// at different angles, as in a walk. The co-ordinates are not servo targets.
export function bittle() {
  const d=illustration("petoi-bittle-x-v2"), a=d.root;
  const saffron=paint("Signal yellow",0xffc800,.33);
  const goldEdge=paint("Golden edge",0xefa204,.44);
  const rubber=paint("Rubber",0x1c1c20,.95);
  const slate=paint("Joint cover",0x33343b,.54);
  const gloss=paint("Obsidian lens",0x08080a,.13,.23);
  const body=group(a,"Walking pose",[0,0,0],[0,-.4,0]);
  d.loft(body,"Lower body|胴体の下部",black,[0,86,0],[
    [20,43,-20,.48],[26,49,-17,.43],[31,56,-10,.39],[32,57,-4,.37],
  ],"y");
  d.loft(body,"Yellow frame|黄色いフレーム",saffron,[0,86,0],[
    [32.1,57.3,-4.15,.37],[32.8,57.5,-3,.38],[32.7,57,1.48,.38],[32,56,2.13,.39],
  ],"y");
  d.loft(body,"Curved back|背中のカバー",dark,[0,86,0],[
    [31.9,56,2,.39],[31,54,5.5,.43],[29.7,50,9.1,.44],[27.2,44,12,.47],[22,34,14.5,.54],[15,21,15.9,.66],
  ],"y");
  d.cable(body,"Raised tail|しっぽ",dark,[[0,86,-54],[0,84,-77],[2,85,-97],[5.4,89,-111],[8,93,-121]],2.19,28,10);
  d.oval(body,"Tail tip|しっぽの先端",dark,[8,93,-121],[2.21,2.21,2.25],12);
  d.box(body,"Tail root|しっぽの付け根",black,[0,84,-55],[10.5,11,10],2.8);
  for (const s of signs) {
    d.box(body,"Side frame|胴体の側面",saffron,[s*32.1,84,0],[2.4,7.4,69],1.1);
    for(const g of signs) {
      d.disk(body,"Frame stud|フレームの留め具",goldEdge,[s*33.32,84,g*28],2,.55,"x",16);
      d.disk(body,"Frame fastener|フレームのねじ",dark,[s*33.8,84,g*28],1.12,.64,"x",6);
    }
  }
  // Head rising from the front joint, turned slightly towards the viewer.
  const head=group(body,"Head",[0,94,63],[.05,.34,0]);
  d.disk(body,"Neck pivot|首の回転部",black,[0,88,57],13,16,"y");
  d.disk(head,"Collar|首のリング",slate,[0,5,1],11,10,"y");
  d.loft(head,"Lower head|頭の下部",black,[0,14,6],[
    [11,9,-17,.53],[16,13,-14,.58],[18,14,0,.58],[14,9,12,.58,0,1],[11,5,21,.5,0,3],[10,3,31,.6,0,3],
  ],"z",36);
  d.loft(head,"Yellow muzzle|黄色い顔カバー",saffron,[0,21,6],[
    [11,8,-16,.6],[16,14,-12,.72],[18,15,-5,.78],[17,14,3,.75],
    [14.8,11,11,.76,0,-.6],[11.6,7.5,17,.62,0,-1.5],[10.3,6.2,29.5,.61,0,-.6],[9,4.3,32,.6],
  ],"z",40);
  for(const s of signs) {
    d.loft(head,"Pointed ear|立ち耳",saffron,[s*10.3,27,-1],[
      [6.1,9,0,.69],[5.47,8.8,6,.7,s*.61,1.2],[4,7,13,.66,s*1.21,2.58],
      [2.32,4.7,18,.68,s*1.9,4.82],[.93,1.28,23,.82,s*2.2,6.85],
    ],"y",22);
    d.disk(head,"Head joint|頭の関節",dark,[s*17.1,17,1],9,3.3,"x",28);
    d.disk(head,"Head joint cap|頭の関節カバー",saffron,[s*18.97,17,1],2.37,.66,"x",20);
    d.oval(head,"Black eye|黒い目",gloss,[s*12,25.7,17],[2.97,3.02,2.6],16);
    d.oval(head,"Eye reflection|目のハイライト",glint,[s*12.77,26.83,19.02],[.65,.69,.49],12);
  }
  for (const s of signs) for (const end of signs) {
    // All four joints are independently selectable, down to the contact pads.
    const hip=[s*37,85,end*48];
    const knee=[s*40,53,end*48-34+s*end*6];
    const toe=[s*42,5,knee[2]+20+s*end*13];
    const entry=group(body,"Shoulder " + s + " " + end,hip);
    d.box(entry,"Shoulder housing|脚の付け根のケース",black,[s*-7,0,0],[23.1,24,35],5.3);
    d.box(entry,"Yellow shoulder trim|脚の付け根の黄色い縁",saffron,[s*-1.6,4,end*6.3],[12,17,22],4.1);
    d.disk(entry,"Hip bearing|脚の付け根の軸",slate,[0,0,0],11,10,"x",28);
    const link=group(body,"Upper leg",hip,[Math.atan2(hip[2]-knee[2],hip[1]-knee[1]),0,0]);
    // Local -Y maps to the bent upper leg in the YZ plane.
    const length=Math.hypot(knee[1]-hip[1],knee[2]-hip[2]);
    d.box(link,"Upper leg|上脚",black,[s*2,-length/2,0],[11.4,length,14.1],4.2);
    d.box(link,"Outer strut|外側の支柱",saffron,[s*7.1,-length/2,0],[5.1,length,13.9],2.39);
    for(const y of [0,-length]) {
      d.disk(link,"Yellow joint guard|黄色い関節カバー",saffron,[s*7,y,0],9.25,6.3,"x",24);
      d.disk(link,"Joint inset|関節のくぼみ",slate,[s*10.16,y,0],5.63,.72,"x",20);
      d.disk(link,"Axle tip|軸の端",silver,[s*10.71,y,0],2.82,.78,"x",16);
      d.disk(link,"Hex recess|六角のくぼみ",ink,[s*11.2,y,0],1.58,.42,"x",6);
    }
    d.box(link,"Strut opening|支柱の開口部",ink,[s*9.7,-length*.49,0],[.55,11,6.55],.23,1);
    for(let j=-2;j<=2;j++) d.box(link,"Strut rib|支柱のリブ",steel,[s*10.19,-length*.49+j*1.87,0],[.79,.76,5.89],0);
    const shin=group(body,"Lower leg",knee,[Math.atan2(knee[2]-toe[2],knee[1]-toe[1]),0,0]);
    const reach=Math.hypot(knee[1]-toe[1],knee[2]-toe[2]);
    d.disk(shin,"Knee hinge|ひざのヒンジ",dark,[0,0,0],10.4,13.8,"x",24);
    d.box(shin,"Lower leg housing|下脚のケース",black,[0,-11.2,0],[12.7,23.4,16],3.6);
    d.box(shin,"Outer plate|下脚の外板",slate,[s*6.33,-13.45,0],[2.9,15.8,13.11],1.38,1);
    d.disk(shin,"Lower leg stud|下脚の留め具",gold,[s*7.93,-16.77,0],1.47,.77,"x",14);
    d.plaque(shin,"Open shin link|中空のすね",dark,[s*1.6,0,0],[
      [-6.8,-18],[-5,-31],[-2.8,-reach],[2.8,-reach],[5,-31],[6.8,-18],
    ],5.42,.62,[[[-3.87,-22],[0,-reach+6.8],[3.87,-22]]]).rotation.y=half;
    d.oval(shin,"Rounded foot|丸い足先",rubber,[s*2,-reach,0],[5.6,5.15,5.17],16);
    d.disk(shin,"Foot fastener|足先のねじ",silver,[s*7.38,-reach,0],1.46,.54,"x",12);
  }
  return a;
}
