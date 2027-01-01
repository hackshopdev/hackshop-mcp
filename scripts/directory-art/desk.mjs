// Regenerate with node scripts/directory-art/desk.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Detail studies of physical controls and in-box accessories, without characters or logos.
// Rebuild with node scripts/directory-art/desk.mjs
const shades=new Map()
const art=new Map()
function paint(id,colors,direction='vertical'){
  const radial=direction==='round'
  const tag=radial?'radialGradient':'linearGradient'
  const vector=radial?'cx="33%" cy="22%" r="79%"':
    direction==='horizontal'?'x2="100%" y2="8%"':'x2="18%" y2="100%"'
  const stops=colors.split(' ')
  shades.set(id,`<${tag} id="${id}" ${vector}>${stops.map((c,i)=>`<stop offset="${(i/(stops.length-1)).toFixed(3)}" stop-color="#${c}"/>`).join('')}</${tag}>`)
  return `url(#${id})`
}
function ink(fill,stroke,w=1,opacity=1){
  return `fill="${fill || 'none'}"${stroke?` stroke="${stroke}" stroke-width="${w}"`:''}${opacity===1?'':` opacity="${opacity}"`}/>`
}
const rect=(x,y,w,h,r,...a)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${ink(...a)}`
const oval=(x,y,a,b,...c)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" ${ink(...c)}`
const path=(d,...a)=>`<path d="${d}" ${ink(...a)}`
const line=(d,c,w=1,o=1)=>path(d,null,c,w,o)
const group=(tf,s)=>`<g transform="${tf}">${s}</g>`
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const shade=(x,y,rx,ry,alpha=.8)=>oval(x,y,rx,ry,'url(#shade)',null,1,alpha)
const white='#ffffff', dark='#1a2231'
const metal=paint('metal','5f7480 e8f3f7 b9c7ce f4fafb 637685','horizontal')
const snow=paint('snow','9daab8 f0f3f8 ffffff dce4ec 8f9eab','horizontal')
const bevel=paint('bevel','98aab7 dce5ed f2f8fb','vertical')
const rim=paint('rim','f6f8fb dbdfe6 a2a9b5 737d88','vertical')
const pearl=paint('pearl','edf1f5 dde1e8 bcc6d1 858f9a','round')
const silver=paint('silver','acbac7 cad5db f8f8fa ced5df 8a9baa 77818e','horizontal')
const cord=paint('cord','dddfe6 f4f1ec fffefa d0d3d1','horizontal')
const port=paint('port','060c16 273141 141923')
const shadowDef='<radialGradient id="shade"><stop stop-color="#141e18" stop-opacity=".65"/><stop offset=".5" stop-color="#182620" stop-opacity=".29"/><stop offset="1" stop-color="#0a1a13" stop-opacity="0"/></radialGradient>'

// Sharp's SR-C02M manual locates the slide switch on the left side, power at
// the tail root, the USB-C port at lower center and charging contacts underneath.
function portC(){
  return rect(0,0,75,32,15,bevel,'#64707d',1.3)+rect(4,4,67,24,12,port,'#c0ccd4',1.3)+
    rect(11,13,51,6,3,'#7c8591',dark,1.4)+
    repeat(11,i=>rect(16+i*4,14,2,2,.5,'#e3c29f'))
}
function chargePlug(){
  return group('translate(471 282) rotate(33)',
    rect(-10,105,20,38,8,snow,'#8399a6')+
    rect(-24,1,48,58,12,metal,'#435563',1.2)+
    oval(0,7,23,9,metal,'#6a7c8b')+oval(0,7,18,5,port)+
    line('M-13 6h26','#8996a1',1.6)+
    rect(-32,39,64,78,18,snow,'#81939e')+oval(0,46,31,10,'#e9eff4','#9eadb9')+
    oval(0,46,25,7,'#acb5bf')+rect(-24,28,48,18,3,metal)+
    line('M-15 63v36',white,2,.78))
}
{
  const cable='M394 395C397 414 457 426 515 407C563 392 512 355 500 324'
  const shell=shade(295,381,207,38)+shade(291,383,131,18)+
    path('M176 329L191 374Q197 389 266 391L274 371L314 375L321 392Q392 391 401 373L416 334Z',silver,'#6b7e8e')+
    path('M158 275Q157 323 174 349Q195 368 283 368Q392 368 418 351Q435 329 436 287Z',silver,'#768796')+
    path('M158 289Q154 129 228 82Q287 49 351 78Q433 105 437 287Q435 311 304 317Q168 316 158 289Z',pearl,'#8495a2')+
    path('M239 83Q282 36 352 76L373 88Q327 101 253 94Z',rim,'#9aa5b0')+
    oval(299,84,69,13,bevel,'#a3b0bb',1.5)+oval(299,83,64,10,'#7f8995')+
    line('M173 292Q179 153 237 92','#8b95a0',1.6,.75)+
    line('M178 291Q184 157 239 96',white,1.7,.42)+
    line('M165 291Q222 337 427 299','#f5f9fb',1.8,.74)+
    group('matrix(.78 -.14 -.07 1 184 210)',rect(0,0,36,71,16,bevel,'#647586')+
      rect(5,5,26,60,13,port)+rect(6,34,24,29,10,rim,'#12212c')+line('M12 44h12M12 49h12M12 54h12','#606f7d',2))+
    group('translate(292 326) rotate(-2)',portC())+
    line('M221 358Q249 363 275 363M378 363Q398 362 409 356','#748594',1.3)+
    path('M242 367Q234 339 250 329Q268 326 274 351Q275 378 232 390Q204 390 198 377Z',pearl,'#8e9ba6')+
    oval(245,364,8,6,bevel,'#738695')
  art.set('sharp-poketomo-sr-c02m-h',shell+
    shade(454,396,124,23)+line(cable,'#616b70',17,.42)+line(cable,cord,13)+line(cable,white,5,.8)+group('translate(499 326) rotate(-23) scale(.73) translate(-471 -429)',group('rotate(-33 471 282)',chargePlug()))+chargePlug())
}

// Five activity cards, a coiled headset and a USB cable are shown in FoloToy's
// F-801 package photo. Geometric card motifs here are original illustrations.
function card(x,y,a,c,i){
  const motifs=[
    'M20 58L49 34L78 58ZM27 65v22M41 65v22M56 65v22M70 65v22M20 94h57',
    'M29 43h40v55H29ZM36 38v10M49 38v10M61 38v10M38 62h21M38 73h18M38 84h12',
    'M20 53Q35 43 49 54Q65 43 79 53V89Q61 82 49 93Q34 82 20 89ZM49 54V93',
    'M21 41H77V80H54L36 95V80H21ZM33 54H64M33 65H56',
    'M60 38A29 29 0 1 0 75 88A32 32 0 0 1 60 38ZM74 38v17M66 47h16'
  ]
  return group(`translate(${x} ${y}) rotate(${a}) skewX(-4) scale(1 .86)`,
    rect(1,5,106,164,8,'#433521',null,1,.4)+rect(0,3,105,163,8,'#af936c')+
    rect(0,0,105,163,8,c,'#ecdbb7',1.1)+rect(6,7,93,147,6,null,'#f4dfaf',1,.57)+
    line(motifs[i],'#fff6d5',3.2,.89)+
    repeat(3,j=>line(`M${45-j*4} ${137-j*5}q${6+j*4} ${-8-j*5} ${12+j*8} 0`,'#f9edc8',2.7,.85))+oval(51,140,2,2,'#f9edc8')+
    path('M0 69L103 11L103 27L0 93Z',white,null,0,.075))
}
function earbud(x,y,a){
  return group(`translate(${x} ${y}) rotate(${a})`,rect(-6,0,13,51,6,snow,'#94959b')+
    oval(-3,-3,16,17,pearl,'#939aa3')+
    oval(-8,-7,12,12,rim,'#807f80')+oval(-8,-7,8,7,port)+
    repeat(3,i=>line(`M-12 ${-10+3*i}h9`,'#b5aea1',1,.67)))
}
function headset(){
  const sleeve=paint('sleeve','886d54 e4b680 a8754d e7b57b 8e6445')
  return group('translate(360 85) rotate(12) skewX(-12)',
    rect(0,16,214,135,19,'#393125','#88827b',2)+rect(0,9,214,136,19,rim,'#66615c',2)+
    rect(1,0,213,132,19,'#746f66','#ccc9be',3)+
    repeat(5,i=>rect(9+i*6,8+i*6,193-i*12,110-i*12,30,'none',i%2?'#fffef0':'#d9d5cc',5))+
    line('M19 85Q29 55 64 48M197 87Q173 120 153 82',white,5)+
    earbud(53,67,-18)+earbud(170,69,20)+
    rect(3,1,209,130,16,null,'#fffcec',4,.52)+
    path('M6 29Q9 5 32 3L177 3L10 81Z',white,null,0,.17)+rect(87,-2,44,150,4,sleeve)+
    line('M91 3v140M126 3v140','#e2be90',1.2))
}
{
  const cardColors=[
    paint('amber','f7d6a1 c17b3e 965026'),
    paint('navy','193875 4a538c ba7334'),
    paint('sepia','c37934 996434 81411d'),
    paint('iris','54508c 7a558e a7714f'),
    paint('cinnabar','dfae65 c1572b 9c351f')
  ]
  const cable='M405 335C391 371 456 391 501 355C531 332 521 299 488 303Q450 308 441 362'
  art.set('folotoy-bobo-f-801',
    shade(258,358,215,42)+shade(434,234,158,52)+shade(456,372,122,23)+
    headset()+
    card(122,103,-16,cardColors[0],0)+card(207,82,-4,cardColors[1],1)+
    card(111,222,-10,cardColors[2],2)+card(185,206,3,cardColors[3],3)+card(277,192,14,cardColors[4],4)+
    line(cable,'#716b62',14,.64)+line(cable,cord,11)+line(cable,white,3,.68)+
    group('translate(405 335) rotate(-45) scale(.4)',group('translate(-21 -138)',rect(-1,26,43,44,5,metal,'#737776')+rect(-11,60,60,86,15,snow,'#a1a49f')+oval(20,27,18,5,port)))+
    group('translate(439 344) rotate(11)',rect(-16,-21,29,35,4,snow,'#949085')+rect(-14,-43,25,24,1,metal)+line('M-8 -36v5M4 -36v5',dark,4)))
}

const frame=body=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" stroke-linecap="round" stroke-linejoin="round"><defs>${shadowDef}${[...shades.values()].join('')}</defs><rect width="640" height="480" fill="#aeb6af"/>${body}</svg>\n`

const here=dirname(fileURLToPath(import.meta.url))
const catalog=JSON.parse(readFileSync(resolve(here,'../../site/lib/directory-data/desk.json'),'utf8'))
const folder=resolve(here,'../../site/public/directory-art')
const files=new Map()
for(const {id} of catalog){
  if(!/^[a-z0-9-]+$/.test(id) || !art.has(id)) throw Error(`Missing companion illustration for ${id}`)
  const svg=frame(art.get(id))
  if(/NaN|undefined|Infinity|<(image|text|foreignObject|script)\b|href=/i.test(svg)) throw Error(`Invalid illustration for ${id}`)
  files.set(id,svg)
}
if(files.size !== catalog.length || files.size !== art.size) throw Error('Companion illustrations and records do not match.')
mkdirSync(folder,{recursive:true})
for(const [id,svg] of files) writeFileSync(resolve(folder,`${id}.svg`),svg)
console.log(`Drew ${files.size} companion illustrations.`)
