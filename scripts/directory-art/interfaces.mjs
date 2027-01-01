// Original industrial-design illustrations. These are visual references only.
import { writeFileSync } from "node:fs";
const paint = id => id.startsWith("#") ? id : "url(#" + id + ")";
const tile = (x,y,w,h,r,c,edge="none",border=1) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+paint(c)+'" stroke="'+edge+'" stroke-width="'+border+'"/>';
const disc = (x,y,r,c,edge="none",b=1) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+paint(c)+'" stroke="'+edge+'" stroke-width="'+b+'"/>';
const line = (d,c,w=2) => '<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>';
const area = (d,c) => '<path d="'+d+'" fill="'+paint(c)+'"/>';
const repeat = (n,f) => Array.from({length:n},(_,i)=>f(i)).join("");
const gradient = (name,colors,x=1,y=1) => '<linearGradient id="'+name+'" x2="'+x+'" y2="'+y+'">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
const steel = (x,y) => disc(x,y,8,"#121b20")+disc(x,y,6,"screw","#798183")+line('M'+(x-3)+' '+(y-2)+'l6 4m-1 -5l-4 6','#3f4340',1.7);
const dark = '#0b1216';
function image(id,shape,x=320,y=395,rx=255) {
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480" stroke-linecap="round" stroke-linejoin="round"><defs>'+
   '<radialGradient id="shade"><stop stop-color="#29302d" stop-opacity=".55"/><stop offset=".65" stop-color="#273531" stop-opacity=".21"/><stop offset="1" stop-color="#19201d" stop-opacity="0"/></radialGradient>'+
   gradient('shell',['#66696b','#333b40','#12191f','#232e31'])+gradient('ink',['#1f2529','#0a1014','#050b0e'])+gradient('glass',['#253b41','#122126','#0c1217','#161f24'])+
   gradient('screw',['#e8eee8','#969997','#d4d3c9','#6b726c'])+gradient('teal',['#66d8bf','#159d8a','#12554e'])+
   gradient('rose',['#fff6dc','#ffc779','#eb8954'])+gradient('aqua',['#eaefe7','#b7c6b5','#829a89'])+gradient('black',['#30373a','#101416','#2b3134','#101416'],1,0)+
   gradient('lilac',['#c8c2f1','#8784c5','#504e8d'])+gradient('orange',['#ffbe51','#ea7431','#bf4836'])+
   '</defs>'+tile(0,0,640,480,0,'#aeb6af')+'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="44" fill="url(#shade)"/>'+shape+'</svg>\n';
 writeFileSync(new URL('../../site/public/directory-art/'+id+'.svg',import.meta.url),svg);
}
// A seven-inch touchscreen with a mock day planner, inset display and a side view of the carrier.
image('sunton-esp32-8048s070','<g transform="translate(313 237) rotate(-8) skewX(-6) scale(.94 .94)">'+
 tile(-257,-128,527,304,7,'#64481a')+tile(-259,-133,527,304,7,'#d2a447')+
 repeat(2,i=>tile(238,4+62*i,39,42,4,'screw')+repeat(5,j=>tile(266,9+i*62+j*7,9,4,1,dark)))+
 tile(-258,-135,521,298,8,'screw')+tile(-268,-147,532,303,8,'#282f30')+tile(-270,-151,532,303,8,'ink','#565f62',2)+
 tile(-242,-133,478,267,4,'glass','#040607',3)+
 disc(99,-11,89,'#27444a')+disc(99,-11,79,'#0e2026')+
 line('M99 -95A84 84 0 1 1 25 29','#f8ac5e',10)+
 repeat(12,i=>{const a=i*Math.PI/6;return disc(99+64*Math.cos(a),-11+64*Math.sin(a),i%3===0?3.5:1.5,'#91c7c3')})+
 line('M99 -57v46l31 13','#d2e8e0',6)+disc(99,-11,6,'rose')+
 tile(-216,-100,65,8,4,'#b6cfca')+tile(-216,-80,172,4,2,'#466269')+
 repeat(3,i=>tile(-216,-52+i*48,175,38,7,'#293f45')+tile(-206,-43+i*48,5,20,2,['#f5b66f','#77caba','#9ba7d3'][i])+tile(-190,-41+i*48,76+i*13,5,2,'#cfdfdc')+tile(-190,-30+i*48,44+i*10,4,2,'#668890'))+
 area('M-253 -145H-8L-148 142H-253Z','#dcfcfd0b')+line('M-261 -147H242','#8d9896',1.2)+'</g>',334,401,298);
// A pager, with a landscape display and layers at the plate edge.
image('exploiteers-hacker-pager','<g transform="translate(315 242) rotate(-9) skewX(-5)">'+
 tile(-95,-174,190,104,18,'black')+tile(-91,-176,182,100,15,'shell')+
 tile(-251,-141,524,322,37,'#222435')+tile(-255,-146,524,322,37,'#46456a')+tile(-258,-152,524,322,37,'#6665a0')+
 tile(-264,-164,525,326,31,'lilac','#d9d6ea',2)+tile(-254,-154,505,306,24,'#262c3b','#525576',2)+
 tile(-213,-128,425,151,12,'ink','#8187a2',2)+tile(-201,-116,402,127,6,'aqua')+
 repeat(3,i=>{let v='';for(let a=0;a<[24,18,28][i];a++)for(let b=0;b<4;b++)for(let c=0;c<5;c++)if((a*11+b*2+c*7+i)%7<4&&a%6!==5)v+=tile(-178+a*12+b*2.5,-77+i*25+c*3,2,2,0,'#2d4037');return v})+
 repeat(4,i=>tile(-178+i*8,-93-i*4,5,5+i*4,1,'#36473e'))+tile(148,-105,28,12,2,'#35483b')+tile(151,-102,20,6,1,'#a9b9a6')+
 disc(-151,87,54,'ink')+area('M-169 41H-134V69H-105V104H-134V132H-169V104H-197V69H-169Z','shell')+
 disc(-151,87,12,'#1f2428')+repeat(2,i=>disc(115+62*i,97-24*i,31,'ink')+disc(113+62*i,94-24*i,24,i?'rose':'teal','#eef5e67a',2))+
 repeat(7,i=>tile(-53+i*14,69,5,35,2.5,'#10151a'))+[-232,229].flatMap(x=>[-131,128].map(y=>steel(x,y))).join('')+'</g>',328,405,280);
// Compact rounded display board with two ears and four buttons.
const outline='M-148 -100L-142 -179Q-140 -205 -119 -192L-63 -151Q-1 -170 63 -151L119 -192Q140 -205 142 -177L148 -100Q194 -65 185 7Q182 66 123 92L120 144Q118 169 88 171H-88Q-118 169 -120 144L-123 92Q-181 66 -185 7Q-194 -65 -148 -100Z';
image('retia-usb-nugget','<g transform="translate(315 244) rotate(-8)">'+
 '<g transform="translate(10 18)">'+area(outline,'#103733')+'</g><g transform="translate(5 10)">'+area(outline,'#247363')+'</g>'+area(outline,'teal')+
 area('M-127 -165L-82 -133L-126 -113Z M127 -165L82 -133L126 -113Z','rose')+
 tile(-132,-104,264,168,14,'#10352c','#8bc4a0',2)+tile(-119,-90,238,140,12,'ink')+tile(-104,-78,208,116,4,'glass')+
 line('M-89 -18H-55L-37 -45L-12 10L8 -33L23 -18H84','#a1e6dd',5)+
 [-115,115].flatMap(x=>[-89,48].map(y=>steel(x,y))).join('')+
 repeat(4,i=>disc(-81+i*54,114,22,'#122722')+disc(-82+i*54,111,17,'shell','#587b6c',2)+disc(-84+i*54,109,12,i===3?'orange':'black'))+
 disc(0,-130,10,'#134939')+disc(0,-130,7,'rose')+
 repeat(3,i=>line('M143 '+(-12+i*15)+'l24 '+(-5+5*i),'#a2e3c9',2.6)+line('M-143 '+(-12+i*15)+'l-24 '+(-5+5*i),'#a2e3c9',2.6))+'</g>',325,423,224);
// Watch case, clock face and strap only.
image('dstike-deauther-watch-v4s','<g transform="translate(318 234) rotate(-21) skewX(-5) scale(1 .85)">'+
 tile(-77,-239,158,494,39,'#141819')+tile(-82,-248,158,494,39,'black')+
 repeat(3,i=>tile(-27,157+i*29,49,12,6,'#87908a','#0f1314',2))+
 tile(-77,-245,148,35,9,'screw')+tile(-65,-236,124,17,6,'ink')+
 repeat(8,i=>line('M-71 '+(-197+i*6)+'h134','#434c4d',1))+
 tile(-141,-128,309,287,40,'#292e30')+tile(-146,-138,309,286,38,'#5d6665')+
 tile(-153,-148,308,286,38,'screw')+tile(-148,-142,298,276,34,'shell')+tile(-139,-132,279,256,31,'#1b2022','#8f9996',1.4)+
 tile(-111,-89,222,138,10,'#454d52')+tile(-105,-84,210,126,9,'glass','#0e1113',2)+
 line('M-86 -34l15 -14v59M-51 -48h29v59h-29ZM24 -48h27v29H24v30h27M70 -48v30h27M93 -48v59','#c1eceb',6)+disc(0,-32,4,'#efbe69')+disc(0,-8,4,'#efbe69')+
 repeat(3,i=>disc(-64+i*64,88,26,'#0a1013')+disc(-65+i*64,85,20,'shell','#717f81',1.5)+disc(-66+i*64,83,15,i===2?'orange':'black'))+
 [-117,117].flatMap(x=>[-109,103].map(y=>steel(x,y))).join('')+'</g>',341,418,218);
