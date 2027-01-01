// Regenerate with node scripts/directory-art/robots.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Each drawing is an original visual study of a product. Geometry here is for
// illustration only. Use the manufacturer's drawings for sizes and assembly.
const white='#f3f5f4', ice='#d6dfe4', metal='#9aaab4', silver='#c6cfd1',
  ink='#111924', black='#202632', graphite='#3c4753', rubber='#25292f',
  blue='#2379c6', cyan='#42deee', teal='#16949b', gold='#faad18',
  orange='#ff7628', red='#dc3744', cream='#f5e0ad', brass='#ddae59'
const art = new Map()
const draw = (id, build) => art.set(id,build)
const round=n=>Math.round(n*100)/100
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const mix=(hex,t)=>'#'+[1,3,5].map(i=>{
  const a=parseInt(hex.slice(i,i+2),16)
  return Math.round(a+(t>0?255-a:a)*t).toString(16).padStart(2,'0')
}).join('')
const defs=new Map()
function grad(base,variant='front'){
  const id=variant[0]+base.slice(1)
  if(!defs.has(id)){
    const stops={
      front:[.24,.03,-.09,-.28],top:[.46,.31,.13,.16],side:[-.14,-.18,-.3,-.43],
      lathe:[-.25,.18,.42,.08,-.22,-.46],rim:[.2,.45,.12,-.1,-.25],
      ball:[.34,.1,-.03,-.38],glass:[.24,.05,-.34,-.08],
    }[variant]
    const type=variant==='ball'?'radialGradient':'linearGradient'
    const axis=variant==='ball'?'cx="29%" cy="21%" r="78%"':variant==='lathe'?'x2="100%" y2="0%"':'x2="19%" y2="100%"'
    defs.set(id,`<${type} id="${id}" ${axis}>${stops.map((t,i)=>`<stop offset="${round(i/(stops.length-1))}" stop-color="${mix(base,t)}"/>`).join('')}</${type}>`)
  }
  return `url(#${id})`
}
function attrs(fill,stroke,sw=1,opacity=1) {
  return `fill="${fill||'none'}"${stroke?` stroke="${stroke}" stroke-width="${sw}"`:''}${opacity!==1?` opacity="${opacity}"`:''}`
}
const path=(d,...a)=>`<path d="${d}" ${attrs(...a)}/>`
const line=(d,c=ink,w=2,o=1)=>path(d,null,c,w,o)
const rect=(x,y,w,h,r,...a)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${attrs(...a)}/>`
const oval=(x,y,w,h,...a)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" ${attrs(...a)}/>`
const circ=(x,y,r,...a)=>`<circle cx="${x}" cy="${y}" r="${r}" ${attrs(...a)}/>`
const g=(tf,body)=>`<g transform="${tf}">${body}</g>`
const at=(x,y,body,a=0,s=1,sy=s)=>g(`translate(${x} ${y})${a?` rotate(${a})`:''}${s!==1||sy!==1?` scale(${s} ${sy})`:''}`,body)
const rot=(x,y,a,body)=>g(`rotate(${a} ${x} ${y})`,body)
const face=(x,y,body)=>g(`matrix(1 .11 0 1 ${x} ${y})`,body)
const deck=(x,y,body)=>g(`matrix(1 .11 1 -.49 ${x} ${y})`,body)
const flank=(x,y,body)=>g(`matrix(1 -.49 0 1 ${x} ${y})`,body)
function box(x,y,w,h,d,r,c,front='',top='',side=''){
  const stroke=mix(c,-.35)
  return deck(x,y,rect(0,0,w,d,Math.min(r,6),grad(c,'top'),stroke,.85)+top)+
    flank(x+w,y+.11*w,rect(0,0,d,h,Math.min(r,6),grad(c,'side'),stroke,.85)+side)+
    face(x,y,rect(0,0,w,h,r,grad(c),stroke,.85)+line(`M${r+2} 1H${w-r-2}`,white,1.8,.52)+front)
}
function drum(x,y,r,h,c,b=.24){
  const eh=round(r*b)
  return path(`M${x-r} ${y}v${h}a${r} ${eh} 0 0 0 ${2*r} 0v${-h}Z`,grad(c,'lathe'),mix(c,-.32),.9)+
    oval(x,y,r,eh,grad(c,'top'),mix(c,-.35),.85)
}
function shaft(x,y,x2,y2,w,c,detail='',flat=false){
  const l=round(Math.hypot(x2-x,y2-y)), a=round(Math.atan2(y-y2,x-x2)*180/Math.PI+90)
  return at(x,y,rect(-w/2,-w/2,w,l+w,w*(flat ? .15 : .47),grad(c,'lathe'),mix(c,-.42),.9)+detail,a)
}
function bolt(x,y,r=3){
  return circ(x,y,r+1,ink)+circ(x,y,r,grad(metal,'rim'))+line(`M${x-r*.47} ${y+r*.34}l${r*.94} ${-r*.68}`,black,Math.max(1,r*.52))
}
const four=(x,y,w,h,r=2.4)=>repeat(4,i=>bolt(x+w*(i%2),y+(i>1?h:0),r))
function slots(x,y,n,gap,len,c=ink,sw=2.6){
  return line(repeat(n,i=>`M${x} ${y+i*gap}h${len}`),c,sw,.85)
}
function joint(x,y,r=15,c=graphite,core=metal){
  return at(x,y,circ(0,0,r,grad(c,'rim'),mix(c,-.6),1)+circ(0,0,r*.75,mix(c,-.35))+
    circ(0,0,r*.59,grad(core,'ball'))+bolt(0,0,r*.22),0,.91,1)
}
function lens(x,y,r,trim=graphite){
  const rr=round(r*.8)
  return at(x,y,circ(0,0,r,grad(trim,'rim'),mix(trim,-.55),1)+circ(0,0,rr,'#070f19')+
    circ(0,0,rr*.78,grad('#153041','glass'),'#4e6f7a',1)+circ(0,0,r*.42,'#070b1b')+
    circ(-r*.23,-r*.21,r*.19,'#cff3ff',null,0,.89)+circ(r*.24,r*.27,r*.09,'#6f8bfb'),0,.92,1)
}
function panel(x,y,w,h,r,c=ink){
  return rect(x,y,w,h,r,grad(c,'glass'),mix(c,-.5),1.6)+line(`M${x+r} ${y+1.8}H${x+w-r}`,white,1,.35)
}
function pcb(x,y,w,h,c=teal){
  return rect(x,y,w,h,3,grad(c),ink,.8)+four(x+5,y+5,w-10,h-10,1.6)+
    repeat(Math.max(1,Math.floor((w-26)/10)),i=>rect(x+12+i*10,y+4,5,6,.8,brass))+
    rect(x+w*.32,y+h*.29,w*.36,h*.42,2,grad(black))+
    repeat(3,i=>rect(x+8,y+h*.32+i*6,9,3,.5,silver))+
    rect(x+w*.72,y+h*.34,8,h*.34,1,metal)
}
function twinEyes(x,y,gap,height,c=cyan,width=.55){
  return repeat(2,i=>{
    const w=round(height*width)
    return rect(x+(i?gap/2:-gap/2)-w/2,y-height/2,w,height,Math.min(w/2,8),c,c,4,.19)+
      rect(x+(i?gap/2:-gap/2)-w/2,y-height/2,w,height,Math.min(w/2,8),grad(c,'top'))
  })
}

draw('reachy-mini-wireless',()=>{
  const shell='#f4f5f3'
  return drum(321,376,78,17,black,.21)+
    path('M228 346C212 302 231 233 258 203C269 191 369 187 383 201C408 227 430 302 412 346L396 381C380 409 257 406 244 378Z',grad(shell,'lathe'),metal)+
    line('M225 339C241 378 396 382 417 340',metal,1.8)+
    line('M226 341C244 381 395 385 416 342',white,2.4)+
    line('M249 368L255 378Q316 399 383 384',white,1.1,.62)+
    line('M272 216L282 188M356 205L357 171',graphite,7)+
    rot(310,161,-9,
      shaft(244,134,209,46,3.5,graphite)+shaft(381,119,422,40,3.5,graphite)+
      shaft(241,123,235,106,9,black)+shaft(382,123,389,105,9,black)+
      path('M206 160C206 129 219 111 245 108Q316 91 381 109C405 115 422 143 414 179Q404 208 381 210Q348 206 327 199Q305 191 276 201Q242 222 220 202Q205 190 206 160Z',grad(shell,'ball'),metal,1.1)+
      line('M224 128Q289 91 376 114',white,3,.8)+
      line('M245 160L339 166',ink,12)+
      lens(248,159,29,black)+lens(337,165,31,black)+
      repeat(4,i=>circ(383+i*3,150+i*7,1.3,metal)))
})
function bipedLeg(x,y,kx,ky,ax,ay,c,foot,far=false){
  const tone=far?mix(foot,-.17):foot
  return shaft(x,y,kx,ky,38,black)+shaft(kx,ky,ax,ay,26,graphite)+
    line(`M${kx-6} ${ky+7}L${ax-6} ${ay-5}`,metal,3)+
    box(ax-54,ay+15,59,13,43,5,tone,rect(2,8,55,4,2,graphite))+
    path(`M${ax-27} ${ay+15}l10 -25q8 -10 25 -3l14 18 -17 18Z`,grad(tone),mix(tone,-.38))+
    joint(ax,ay,11,black)+joint(kx,ky,15,c)+
    shaft(x+6,y,kx+6,ky,28,c)+bolt(x+6,y,4)+bolt(kx+6,ky,4)
}
draw('xgo-duck',()=>{
  const yellow='#ffb214'
  return bipedLeg(270,243,244,301,257,373,ice,yellow,true)+
    bipedLeg(370,249,350,315,364,387,white,yellow)+
    box(251,218,104,55,46,9,white,pcb(15,6,28,34,graphite)+four(6,6,92,41), '',joint(27,26,19,white))+
    box(278,184,71,59,31,11,white,lens(29,24,13), '',slots(7,23,3,6,17))+
    shaft(313,201,294,149,31,black)+shaft(305,195,286,158,6,silver)+joint(315,195,13,ink)+
    rot(289,143,5,box(214,137,121,14,50,6,yellow)+
    path('M215 130Q223 68 269 65Q355 52 377 106L380 130L329 144Z',grad(white,'ball'),metal)+
    path('M331 143Q336 114 317 85Q360 93 380 117L380 138L334 154Z',grad(ice,'side'))+
    line('M217 124L329 137L378 121',yellow,9)+
    lens(267,102,26,yellow)+rect(300,108,14,5,2,graphite)+rect(232,100,8,4,2,graphite)+
    joint(364,133,13,yellow,yellow)+line('M215 135L328 148',rubber,5))
})
draw('pollen-microduck',()=>{
  const sky='#8ac8d5', apricot='#fe8a25'
  return bipedLeg(331,262,288,309,300,371,graphite,apricot,true)+
    box(281,211,91,66,42,13,sky,four(8,9,74,44),'',slots(9,16,4,6,22))+
    bipedLeg(387,261,350,311,386,385,sky,apricot)+
    shaft(336,214,331,142,32,black)+slots(320,169,4,9,24,metal,3)+joint(335,200,13)+
    rot(310,125,-5,
      path('M214 130C218 91 238 67 291 60C345 51 380 84 385 108L384 133L313 152Z',grad(sky,'ball'),mix(sky,-.4))+
      path('M212 131Q219 74 256 76Q303 73 310 149Z',grad(graphite,'glass'),ink)+
      path('M208 126L311 141L384 119L375 139L314 156L209 137Z',grad(apricot),mix(orange,-.3))+
      path('M202 151L298 162L373 139L367 150L298 173L208 164Z',grad(gold),mix(orange,-.32))+
      lens(261,106,22,gold)+line('M331 119L346 114',black,5)+bolt(365,111,3))
})
draw('hiwonder-wonderduck',()=>{
  return bipedLeg(270,267,267,307,248,364,black,gold,true)+
    box(253,226,102,56,49,10,gold,rect(10,9,80,31,10,grad(black))+four(6,6,90,43), '',slots(8,23,3,5,23))+
    bipedLeg(385,268,408,329,377,384,black,gold)+
    shaft(319,225,306,157,44,black)+slots(298,174,5,8,29,metal)+joint(330,197,17,graphite)+
    rot(300,131,-8,
      path('M213 140Q192 112 218 84Q245 58 298 59Q372 68 391 117Q402 154 375 170Q346 185 290 178Q241 173 213 140Z',grad(gold,'ball'),mix(gold,-.45))+
      path('M222 149Q202 116 225 91Q252 71 283 92Q313 114 319 158L371 143Q405 144 378 171Q292 200 222 149Z',grad(black,'glass'),ink)+
      lens(258,112,15,graphite)+lens(285,84,11,gold)+
      path('M206 133L299 146L325 136L318 151L298 158L208 145Z',grad(gold),mix(orange,-.15))+
      line('M216 153L295 165L320 157',gold,5)+bolt(354,120,3)+slots(339,107,2,4,17,graphite,2))
})
draw('flashcat-flashduck',()=>{
  const chartreuse='#d4e456'
  return box(202,363,74,19,58,7,chartreuse)+box(229,281,38,82,33,6,black,bolt(19,60,6))+
    box(227,232,142,70,68,10,graphite,pcb(22,9,61,45), '',slots(9,18,5,6,42))+
    box(337,381,74,19,60,7,chartreuse)+box(365,290,40,88,35,6,black,bolt(20,62,5))+
    box(225,347,47,19,33,6,chartreuse)+box(362,360,47,24,35,6,chartreuse)+
    box(277,173,51,73,38,6,ink)+joint(337,206,15)+
    rot(303,154,-5,
      path('M187 167L193 120Q199 78 259 73L355 59Q431 49 442 121L442 144L350 187Z',grad('#e9e3d7','ball'),metal)+
      path('M187 166L192 119Q201 80 262 82Q335 85 348 141L350 184Z',grad(black,'glass'),ink)+
      lens(260,130,40,brass)+
      path('M181 174L347 192L431 154L430 167L345 204L183 188Z',grad(red),mix(red,-.3))+line('M185 184L344 201L428 164',ink,4)+
      joint(376,148,18,metal)+line('M388 158L425 141',graphite,4)+bolt(422,126))
})

function dogLeg(x,y,kx,ky,fx,fy,color,lower=black,style='pads',w=30){
  let pad=style==='wheel'?joint(fx,fy,20,black,red):style==='toe'?oval(fx,fy,17,8,grad(lower,'ball')):oval(fx,fy,w*.36,w*.44,grad(rubber,'ball'))
  return shaft(kx,ky,fx,fy-6,w*.56,lower)+shaft(x,y,kx,ky,w,color)+
    line(`M${x} ${y}L${kx} ${ky}`,mix(color,-.35),w*.16)+
    joint(x,y,w*.55,color,metal)+joint(kx,ky,w*.44,lower,metal)+pad
}
function ear(x,y,c,size,a=0){
  return at(x,y,path('M-21 0Q-19 -26 -5 -47Q0 -54 5 -46L22 2Z',grad(c,'ball'),mix(c,-.3))+
    path('M-13 -4L0 -36L10 -4Z',mix(c,-.19)),a,size)
}
function muzzle(x,y,c,r=16){
  return at(x,y,oval(0,0,r*1.6,r,grad(c,'ball'))+oval(-6,-3,r*.52,r*.3,grad(black,'ball'))+
    line('M-6 1v4M-10 6q4 1 5 -2q3 4 7 2',ink,1))
}
draw('petoi-bittle-x-v2',()=>{
  const lemon='#ffc127'
  return path('M418 180Q496 143 544 57Q548 45 551 79Q529 150 441 196Z',grad(rubber))+
    dogLeg(423,199,370,275,411,350,mix(lemon,-.2))+
    dogLeg(248,218,263,281,219,369,mix(lemon,-.28))+
    box(208,197,82,52,212,12,lemon,panel(12,12,56,29,8), '',rect(23,18,154,20,6,black))+
    path('M202 185Q230 152 346 112Q389 97 447 116L506 142Q513 151 495 165L312 238L207 220Z',grad(black,'ball'),ink)+
    line('M312 231L491 161',lemon,4)+line('M246 169L372 118L434 129',metal,2,.4)+
    dogLeg(480,174,417,255,475,351,lemon)+dogLeg(310,232,346,308,308,393,lemon)+
    shaft(259,203,183,169,47,black)+
    rot(187,163,5,ear(147,136,lemon,1.1,-13)+ear(224,137,lemon,1.16,10)+
      path('M121 150Q126 112 168 112L207 115Q244 119 247 159L229 211Q181 228 130 201Z',grad(lemon,'ball'),mix(lemon,-.42))+
      lens(152,155,10,lemon)+lens(206,161,10,lemon)+muzzle(173,189,lemon,20)+joint(236,173,11,lemon,lemon))
})
draw('petoi-nybble-q',()=>{
  const sand='#efd594'
  return line('M444 202Q544 212 553 137Q557 74 513 87',mix(sand,-.5),22)+
    line('M443 199Q538 210 550 135Q551 77 511 85',grad(sand,'top'),19)+
    dogLeg(428,218,475,286,528,348,mix(sand,-.13),cream,'toe',33)+
    dogLeg(231,220,194,269,191,352,mix(sand,-.17),graphite,'toe',31)+
    path('M181 211Q240 128 379 153Q448 163 479 224L463 270Q385 225 294 253Q215 263 181 211Z',grad(cream,'ball'),mix(sand,-.4))+
    line('M260 224Q380 171 471 223',mix(sand,-.24),2)+
    repeat(6,i=>line(`M${307+i*19} ${182+i*2}l14 25`,mix(sand,-.42),3))+
    dogLeg(452,234,386,311,454,364,sand,sand,'toe',39)+
    dogLeg(266,236,276,308,246,379,cream,sand,'toe',31)+
    rot(200,165,-12,ear(138,128,sand,1.16,-18)+ear(222,128,sand,1.28,13)+
      path('M111 148Q118 108 185 108Q262 114 261 171Q240 220 169 204Q111 193 111 148Z',grad(cream,'ball'),mix(sand,-.29))+
      lens(144,152,18,'#5c9d72')+lens(204,157,19,'#3a8ec6')+muzzle(170,183,cream,12)+
      repeat(3,i=>line(`M141 ${174+i*5}L107 ${169+i*9}M195 ${181+i*4}L232 ${179+i*8}`,mix(sand,-.48),1.8)))
})
draw('petoi-quaddle',()=>{
  const indigo='#1f67bc'
  const leg=(x,y,z)=>shaft(x,y,x+z,y+99,19,ice)+shaft(x+z,y+128,x+z,y+94,20,blue)+
    shaft(x,y,x+z*.48,y+50,34,indigo)+joint(x,y,17,white,red)+joint(x+z,y+96,13,red)
  return leg(392,184,63)+leg(154,253,-40)+
    box(146,188,149,76,207,9,white,panel(14,10,120,53,7)+four(8,9,130,55)+
    lens(42,38,15,blue)+lens(105,38,15,blue),
    rect(7,10,134,185,7,grad(indigo,'top'))+pcb(37,42,77,104,blue)+four(13,16,121,168),
    rect(13,13,182,49,8,grad(blue,'side'))+slots(75,25,4,6,52))+
    leg(451,171,61)+leg(313,245,-24)+
    line('M335 212Q374 233 387 210',red,5)+line('M334 217Q373 240 389 214',black,5)
})
draw('mangdang-mini-pupper-4q',()=>{
  const sun='#fcd935'
  return dogLeg(388,164,421,226,376,320,graphite,black,'pads',22)+
    dogLeg(194,230,204,294,149,367,graphite,black,'pads',22)+
    box(174,184,133,80,172,9,graphite,panel(6,8,121,59,6)+twinEyes(69,37,49,31,sun,.5),
      rect(9,8,116,151,6,grad(sun,'top'))+pcb(29,42,77,100,black),
      rect(12,8,148,58,8,grad(sun))+rect(38,18,91,35,4,black)+slots(53,27,3,8,62,metal,3))+
    dogLeg(457,171,518,244,475,329,black,graphite,'pads',25)+
    dogLeg(317,237,374,309,304,399,black,graphite,'pads',24)+
    line('M312 189L319 261L474 184',sun,5)+
    box(289,113,43,37,24,2,sun)+box(273,81,68,42,30,3,black,lens(24,20,15)+circ(49,19,3,red))+
    repeat(6,i=>circ(192+i*18,256+i*1.9,1.5,silver))
})
draw('py-apple-dog-5',()=>{
  const crimson='#e72c37'
  return dogLeg(399,147,454,206,499,289,crimson,silver,'wheel',30)+
    dogLeg(219,235,135,258,95,342,red,white,'wheel',32)+
    box(190,170,145,120,153,22,white,panel(15,8,118,103,47)+
      twinEyes(70,50,43,24,cyan,.64)+line('M57 78Q69 85 82 80',cyan,3),
      rect(18,12,102,127,12,grad(white,'top')),rect(16,13,120,87,12,grad(ice))+
      slots(50,39,4,9,60,metal,3))+
    dogLeg(472,144,520,221,471,310,crimson,white,'wheel',33)+
    dogLeg(351,225,411,310,357,395,crimson,white,'wheel',39)+
    joint(204,212,29,crimson,white)+joint(357,209,32,crimson,white)+
    line('M328 259Q317 318 368 304',orange,3)
})
draw('sunfounder-pidog',()=>{
  const alu='#b9c2c8'
  return dogLeg(386,187,461,246,446,320,metal,metal,'pads',22)+
    dogLeg(215,234,208,291,163,363,silver,metal,'pads',22)+
    box(164,188,133,89,206,6,silver,four(8,11,114,65)+slots(32,49,3,7,66),pcb(11,14,114,161,graphite),
      four(15,14,170,61)+panel(57,23,84,41,2)+slots(69,34,3,8,52,metal,2))+
    repeat(4,i=>line(`M317 ${150+i*5}Q377 ${62+i*7} 419 ${125+i*5}`,[ink,red,orange,black][i],4))+
    shaft(368,138,405,72,18,white)+
    dogLeg(478,172,529,235,486,325,silver,white,'pads',25)+
    dogLeg(304,246,321,327,263,393,alu,silver,'pads',24)+
    shaft(221,182,175,122,29,metal)+joint(218,179,19,alu)+
    rot(169,113,-8,box(94,103,106,55,75,7,ice,lens(52,23,15,black)+four(7,8,91,39),
      pcb(23,10,54,48,graphite),slots(17,13,4,7,37))+
      joint(239,110,13,metal)+rect(115,153,70,7,3,graphite))
})
draw('luwu-rig-puppy',()=>{
  function paddle(x,y,r,c){
    return at(x,y,path('M-19 0Q-18 -21 2 -18Q27 -15 21 15L11 112Q3 124 -4 112Z',grad(c,'lathe'),mix(c,-.44))+joint(1,2,16,graphite),r)
  }
  return paddle(197,235,12,mix(orange,-.28))+paddle(384,187,-11,mix(orange,-.28))+
    box(189,181,130,96,150,14,graphite,rect(8,17,117,64,9,ink), '',slots(25,30,6,7,95,black,5))+
    shaft(398,127,416,86,21,graphite)+path('M359 71L485 48L541 57L420 87Q386 92 359 71Z',grad(orange),mix(orange,-.45))+
    repeat(4,i=>line(`M${390+i*10} 71l25 -6`,mix(orange,-.42),3))+
    paddle(453,185,-22,orange)+paddle(321,255,14,orange)+
    rot(227,198,7,ear(155,154,ice,.75,-5)+ear(251,158,ice,.75,4)+
      box(125,155,150,111,53,18,ice,rect(32,22,94,80,40,grad(orange,'rim'))+panel(36,26,86,72,37)+
      twinEyes(77,57,33,11,'#90d7fb')+line('M72 77Q77 86 84 79',orange,3), '',slots(12,34,5,8,29,graphite,3)))
})

function wheel(x,y,r,c,style='spoke',width=.73,tire=rubber){
  const n=style==='solid'?0:style==='vent'?5:7
  return at(x,y,
    circ(-r*.24,-r*.06,r,grad(tire,'lathe'),mix(tire,-.5),1.5)+
    repeat(11,i=>rot(0,0,95+i*16,line(`M0 ${r*.96}l${-r*.25} ${-r*.055}`,mix(tire,.19),r*.052)))+
    circ(0,0,r,grad(tire,'ball'),mix(tire,-.54),1)+circ(0,0,r*.88,mix(tire,-.19),mix(tire,.27),1.1)+
    circ(0,0,r*.74,grad(c,'rim'),ink,1.3)+
    repeat(n,i=>rot(0,0,i*360/n,style==='vent'?oval(0,r*.47,r*.13,r*.19,ink):
      path(`M${-r*.05} ${r*.26}l${-r*.11} ${r*.3}q${r*.25} ${r*.12} ${r*.31} 0l${-r*.09} ${-r*.3}Z`,mix(c,-.69))))+
    circ(0,0,r*.255,grad(c,'ball'),mix(c,-.28),1)+bolt(0,0,Math.max(3,r*.084)),0,width,1)
}
draw('luwu-rig-tars',()=>{
  function column(x,y,h,ang){
    return rot(x+36,y+32,ang,
      box(x,y,73,h,65,4,white,repeat(4,i=>line(`M${11+i*16} 4v${h-9}`,metal,1))+
        four(6,13,60,h-27,1.8),line('M21 6v51M40 6v51M57 6v51',metal,1),slots(12,38,4,5,20,graphite,2)+line(`M10 4v${h-7}M54 5v${h-9}`,metal,1)))
  }
  return column(173,99,285,14)+
    box(245,77,116,305,65,3,ice,
      line('M15 4v297M95 4v297',metal,1.2)+panel(2,40,112,78,2)+lens(54,17,7,graphite)+
      repeat(8,i=>rect(12,48+8*i,20+(i*17)%31,2,.6,i===4?gold:teal))+
      repeat(6,i=>rect(70,48+i*11,17+(i%3)*5,2,.6,i===0?gold:cyan))+
      slots(37,159,10,10,20,metal,2)+rect(72,175,9,9,2,gold)+rect(72,193,9,9,2,orange)+four(8,8,100,285),
      repeat(5,i=>line(`M${12+21*i} 4v57`,metal,1)))+
    column(370,91,310,9)
})
draw('luwu-rig-hover',()=>{
  return wheel(267,326,83,ice,'solid',.69,silver)+wheel(345,330,83,white,'vent',.77,ice)+
    repeat(5,i=>rot(345,330,i*72,oval(345,289,6,13,orange)))+
    shaft(315,263,322,211,42,white)+drum(319,234,41,11,metal)+
    rot(308,150,-7,box(192,102,127,144,114,8,white,
      panel(9,35,109,104,44)+oval(44,86,12,22,black,ice,4)+oval(84,86,12,22,black,ice,4)+
      circ(48,81,4,cyan)+circ(88,81,4,cyan)+lens(55,16,8)+four(7,9,112,122),
      four(10,9,103,93)+slots(32,53,5,7,50,metal,2),
      line('M4 35h104M4 106h104',metal,2)+rect(78,18,23,5,1,orange)+slots(16,116,3,6,36,graphite)))
})
draw('xgo-rider2',()=>{
  return wheel(233,313,84,white,'spoke',.62,silver)+
    shaft(262,169,233,309,25,graphite)+shaft(236,323,188,243,14,ice)+
    box(190,123,159,151,86,9,white,
      panel(6,29,147,109,7)+
      oval(50,78,19,24,ink,'#b19dff',7)+oval(115,78,19,24,ink,'#91a4fa',7)+
      line('M70 110q12 11 24 0',red,4)+lens(36,16,8)+four(7,7,143,132),
      pcb(10,9,143,68,black),
      panel(12,24,64,90,6)+rect(19,40,47,5,2,gold)+slots(29,68,6,5,38,metal))+
    box(207,89,129,35,72,5,black,slots(29,8,3,6,78),pcb(11,8,107,54,graphite))+
    shaft(426,170,471,232,29,black)+shaft(471,232,420,345,33,white)+joint(471,232,17,graphite)+
    wheel(423,339,80,white,'spoke',.71,metal)+
    repeat(7,i=>rot(423,339,i*360/7,circ(423,295,5,gold)))
})
draw('figurobot-fr-nia-pro',()=>{
  const porcelain='#f4eff0', alloy='#b3c6d7'
  return drum(320,376,113,21,black)+drum(320,364,112,22,white)+
    path('M263 350Q271 331 245 283L232 255L238 218L288 204H345L395 227L403 267Q373 296 376 343L372 367Q326 393 269 366Z',grad(black,'lathe'),graphite)+
    path('M298 263L263 269Q291 311 281 364L313 378L344 364Q344 319 365 270L338 259Z',grad(ice,'lathe'),metal)+
    path('M209 221L280 196L309 213L348 197L423 224L408 268L371 243L346 292L309 304L265 286L246 238L217 251Z',grad(porcelain,'ball'),metal)+
    path('M311 218L330 244L309 274L288 243Z',grad(blue,'ball'),graphite,2)+path('M310 227L323 243L309 266L299 243Z',grad(cyan,'ball'))+
    line('M309 305L311 371M264 280L310 292L354 279',metal,1.6)+
    shaft(314,192,317,142,53,graphite)+
    rot(308,123,-5,
      path('M222 200Q209 85 248 57Q279 19 354 43Q409 55 400 181Q389 202 363 205L344 177L262 204Z',grad(ice,'lathe'),metal)+
      path('M242 100Q270 51 330 71L370 103L357 165L318 199Q303 207 288 198L244 157Z',grad(porcelain,'ball'),metal)+
      path('M242 116Q266 108 295 118L310 118Q338 110 360 119L348 142L315 145L301 139L283 145L254 139Z',grad(graphite,'glass'),ink)+
      lens(273,129,11,teal)+lens(328,130,11,teal)+line('M289 174Q304 180 317 174',graphite,2)+
      path('M221 189Q200 44 296 38Q402 36 400 157L363 126L309 67Q287 100 241 116L240 193Z',grad(white,'ball'),metal)+
      repeat(3,i=>line(`M${278+i*16} 55q-13 28 -41 38`,ice,2))+
      joint(377,139,17,white,teal))+
    bolt(282,345)+bolt(346,345)+slots(301,327,6,5,19,graphite,2)
})
draw('livingai-emo',()=>{
  const aubergine='#343247'
  return rot(322,351,5,
    path('M126 360Q99 338 139 313Q174 295 405 300Q486 301 505 331Q524 366 477 387Q445 402 197 389Q142 387 126 360Z',grad(black,'lathe'),ink,2)+
    rect(122,321,376,54,27,grad(aubergine),graphite)+line('M159 375L464 375',metal,2)+
    box(204,292,68,46,44,15,aubergine)+box(328,298,69,47,49,15,aubergine)+
    shaft(247,286,262,219,43,graphite)+shaft(366,301,366,220,43,graphite))+
    rot(307,158,-10,
      rect(178,66,268,204,66,grad(aubergine,'lathe'),ink,2)+
      rect(172,79,228,188,62,grad(graphite,'ball'),ink,1.6)+
      panel(187,94,197,155,49)+twinEyes(282,172,80,49,'#25f5e6',.9)+
      path('M171 198Q116 78 245 55L350 49Q441 58 446 150',null,ink,15)+
      line('M169 197Q118 83 241 54L350 49Q445 61 446 157','#8e8dbf',6)+
      oval(429,158,32,59,grad(black,'lathe'),ink,2)+oval(438,160,23,49,grad(aubergine),cyan,3)+
      oval(441,161,14,36,grad(black,'glass'),'#8b61c4',2)+lens(285,86,4,black))
})
draw('loona-petbot',()=>{
  const earShell=(x,y,a)=>at(x,y,rect(-26,-7,58,135,27,grad(ice,'lathe'),metal)+
    rect(-21,0,41,108,20,grad(white,'lathe'))+oval(-2,51,12,34,grad(silver,'ball')),a)
  return wheel(208,308,58,white,'solid',.74,silver)+wheel(391,283,70,ice,'solid',.76,metal)+
    path('M185 280Q222 221 321 215L382 207Q440 215 451 267L428 323Q278 386 219 321Z',grad(white,'ball'),metal)+
    oval(380,314,70,23,grad(ice,'lathe'))+
    wheel(414,322,78,white,'solid',.8,metal)+wheel(289,353,59,white,'solid',.81,metal)+
    shaft(272,271,236,197,54,white)+joint(266,249,24,silver)+
    rot(248,159,4,earShell(144,88,23)+
      rect(132,69,234,158,68,grad(white,'lathe'),metal)+panel(134,83,180,138,60)+
      oval(186,148,21,32,grad('#27e3f8','ball'))+oval(261,150,24,33,grad('#27e3f8','ball'))+
      oval(180,145,10,19,ink)+oval(256,147,11,20,ink)+circ(178,137,6,white)+circ(254,139,6,white)+
      lens(222,93,8,graphite)+line('M210 190Q223 201 237 192',cyan,3)+earShell(339,88,-28))
})

function sonar(x,y,r,c=silver){
  return at(x,y,circ(0,0,r,grad(c,'rim'),mix(c,-.48))+
    circ(0,0,r*.77,grad(black,'ball'),ink,2)+
    repeat(5,i=>line(`M${(i-2)*r*.2} ${-r*.45}v${r*.9}`,metal,1,.62))+
    repeat(5,i=>line(`M${-r*.45} ${(i-2)*r*.2}h${r*.9}`,metal,1,.62)),0,.9,1)
}
draw('robomation-hamster-s',()=>{
  const jade='#2ebd9c'
  return wheel(192,255,90,silver,'solid',.73,metal)+
    box(131,172,232,178,142,13,white,
      rect(11,13,207,144,12,grad(white,'ball'),ice,2)+
      repeat(2,i=>rect(25+146*i,22,37,16,6,grad(ice))+lens(40+i*150,100,11,ink))+
      rect(71,146,85,17,5,grad(metal))+rect(77,150,71,8,2,black)+line('M7 127h216',ice,1.6),
      rect(21,17,192,111,5,grad(white,'top'),ice,1.5)+
      repeat(2,i=>rect(35+i*129,22,35,10,4,grad(jade)))+circ(116,95,11,ice)+circ(116,95,7,white),
      rect(4,4,134,170,14,grad(jade,'side'))+four(13,17,115,133,3))+
    wheel(440,267,95,white,'solid',.75,jade)+
    repeat(4,i=>rot(440,267,90*i,bolt(440,221,4)))
})
draw('arduino-alvik',()=>{
  const alvikBlue='#1664bb'
  return drum(209,335,30,10,graphite)+box(116,218,225,109,168,8,white,
    four(17,19,190,70,4)+rect(72,28,84,44,6,grad(ink))+lens(116,50,17)+
    circ(45,46,8,ice)+circ(183,46,8,ice),
    rect(2,3,220,161,5,grad(alvikBlue,'top'))+
    rect(18,26,187,90,5,grad(white))+
    path('M71 37h52l-26 24ZM69 102h48L93 81ZM57 46v48L82 70ZM135 48V96L110 70Z',alvikBlue)+
    circ(96,70,12,alvikBlue)+circ(169,55,12,blue)+circ(169,90,12,blue)+
    line('M164 55h10M169 50v10M164 90h10',white,2.6)+
    pcb(41,120,143,37,'#1e608a')+repeat(13,i=>rect(45+i*11,7,6,11,1,brass))+four(10,11,201,143,3),
    four(12,14,144,69,3)+repeat(8,i=>circ(12+i*19,27,4,metal)))+
    wheel(433,284,65,graphite,'spoke',.75,black)
})
draw('makeblock-mbot2',()=>{
  const oxide='#1493cf'
  return wheel(207,261,105,metal,'solid',.76)+
    box(122,225,245,110,139,9,oxide,four(15,13,216,83,4)+
      repeat(8,i=>circ(42+i*22,84,4,metal))+
      line('M104 54Q127 73 151 54',ink,4),
      rect(18,18,205,103,5,grad(black)),repeat(8,i=>circ(7+i*14,21,4,graphite)))+
    box(148,145,194,77,97,7,silver,rect(18,10,158,50,4,grad(graphite)),
      panel(13,13,99,72,5)+repeat(4,i=>rect(26,26+i*12,70-i*9,4,2,i===0?gold:cyan))+
      circ(138,47,17,graphite)+circ(173,62,11,red)+circ(172,34,10,teal),
      rect(15,21,39,19,4,ink)+slots(12,47,4,5,53))+
    box(159,194,170,84,21,11,black,sonar(46,41,32,cyan)+sonar(126,41,32,cyan)+four(9,9,151,65))+
    wheel(487,261,104,black,'spoke',.67)
})
draw('sunfounder-picar-x',()=>{
  return wheel(167,285,76,ice)+wheel(361,184,71,ice)+
    box(146,258,211,42,164,5,metal,slots(32,13,3,6,127,black),pcb(25,18,150,129,graphite))+
    box(243,151,138,49,91,3,graphite,slots(15,10,5,6,99),pcb(6,6,126,77,teal))+
    repeat(4,i=>line(`M${208+i*7} 219Q${228+i*5} ${95-i*6} 315 ${138-i*3}`,[red,gold,orange,ink][i],3))+
    box(170,253,124,52,14,4,ice,sonar(32,25,22)+sonar(90,25,22))+
    box(149,314,164,14,19,3,graphite,four(8,4,142,6,1.4))+
    shaft(214,224,207,154,36,ice)+joint(211,189,16,white)+
    box(146,101,98,71,48,7,white,panel(19,6,57,56,3)+lens(47,31,19)+four(8,8,82,54,2), '',slots(14,14,5,7,23))+
    wheel(500,226,77,white)+wheel(366,311,83,white)
})
draw('dfrobot-maqueen-plus-v2-huskylens',()=>{
  return wheel(251,247,102,white,'solid')+
    box(149,282,198,40,160,7,black,repeat(5,i=>rect(18+i*36,13,16,16,3,grad(metal))),pcb(5,8,186,131,graphite))+
    box(151,235,122,53,20,7,red,sonar(32,27,24)+sonar(90,27,24))+
    box(273,155,133,70,54,5,black,pcb(8,9,116,52,graphite))+
    box(330,99,105,74,11,5,black,repeat(5,i=>repeat(5,j=>rect(35+i*8,9+j*8,5,5,1,(i===j||i+j===4)?red:graphite)))+
      repeat(5,i=>rect(6+i*19,55,16,18,3,brass))+
      repeat(2,i=>circ(15+i*75,24,8,metal)))+
    line('M365 209Q432 211 421 163',orange,4)+
    shaft(247,216,246,175,22,graphite)+
    box(183,104,122,79,20,6,black,rect(21,9,76,56,3,grad(graphite))+lens(59,36,25)+four(8,9,106,59))+
    wheel(443,259,102,white,'solid',.72,black)
})
function lidar(x,y,r,c=black){
  return drum(x,y,r,29,ink,.27)+drum(x,y-13,r,18,c,.28)+oval(x,y-14,r*.64,r*.17,grad(c,'top'),ink,.7)+
    rect(x-18,y+r*.24+9,26,5,1,'#0e1523')+circ(x-11,y+r*.24+11,1.7,red)
}
draw('robotis-turtlebot3-burger',()=>{
  const plate=(y,holes=true)=>box(171,y,185,17,111,6,black,
      repeat(10,i=>circ(12+i*18,9,3,metal)),holes?repeat(6,i=>repeat(5,j=>circ(21+i*29,10+j*21,4,ink,graphite,1.4))):'',
      repeat(7,i=>circ(7+i*16,8,3,metal)))
  const rods=y=>repeat(2,i=>shaft(187+i*158,y+i*17,187+i*158,y+68+i*17,8,silver))+
    shaft(445,y-28,445,y+44,9,silver)
  return wheel(209,321,79,graphite,'vent')+
    plate(317)+box(220,263,115,54,73,6,'#254da7')+rods(251)+
    plate(245)+box(213,222,121,24,73,3,graphite,rect(12,4,40,14,3,silver),pcb(7,5,109,61))+
    rods(181)+plate(173)+rods(105)+pcb(266,113,60,55,teal)+
    line('M328 230q53 -28 38 -80',red,4)+line('M332 230q59 -25 39 -80',orange,3)+
    plate(101)+lidar(313,55,65,graphite)+wheel(406,330,81,graphite,'vent')
})
draw('turtlebot-4-standard',()=>{
  return drum(309,326,185,61,black,.24)+
    path('M133 350Q240 419 480 363',null,ink,10)+
    drum(309,315,185,22,graphite)+drum(309,312,157,12,black)+
    shaft(227,316,227,75,10,black)+shaft(412,291,412,69,10,black)+
    box(265,236,105,58,62,6,graphite,panel(12,6,84,42,5)+slots(23,17,3,8,38,teal,3))+
    drum(311,214,137,10,black)+lidar(327,177,50)+
    drum(309,76,139,10,black)+oval(313,75,110,24,grad(graphite),ink)+
    shaft(199,330,199,95,11,black)+shaft(398,337,398,104,11,black)+
    shaft(313,99,313,143,19,graphite)+box(219,123,156,43,32,9,blue,lens(28,21,13,black)+lens(79,21,14,black)+lens(129,21,13,black)+four(8,7,140,29,1.7))+
    face(209,348,rect(0,0,74,19,3,ink)+slots(12,5,3,4,48,metal,1.3))
})
draw('waveshare-ugv-rover-pi-ros2',()=>{
  const t='#363941'
  return wheel(164,306,65,graphite,'vent')+wheel(309,244,64,graphite,'vent')+
    box(132,232,228,115,186,5,black,panel(13,44,201,53,5)+slots(39,56,4,9,138,graphite,4),
      pcb(52,42,114,110,graphite))+
    box(128,214,238,38,197,6,t,repeat(2,i=>lens(32+i*173,19,14,ice))+slots(64,11,3,7,110,metal),
      four(13,10,210,172,4)+slots(41,48,6,13,105,black,7))+
    drum(357,151,42,23,black)+shaft(359,151,359,101,33,graphite)+
    line('M364 98C457 66 442 137 493 156',ink,4)+
    box(291,69,114,60,41,7,black,lens(58,28,22)+lens(21,22,10,metal)+four(8,8,99,43,2),'',slots(8,10,5,6,23))+
    repeat(3,i=>wheel(534-i*82,253+i*39,62,graphite,'vent',.72))+
    flank(363,257,line('M-10 11L185 10',t,13)+slots(21,4,2,4,132,black,2))
})

draw('sunfounder-pisloth',()=>{
  function strut(x,y,a,depth) {
    return rot(x,y,a,
      box(x-49,y+153,112,12,depth,6,white, '',four(7,10,96,depth-20))+
      box(x-24,y+80,53,67,29,4,silver,panel(9,13,35,37,5),'',joint(17,40,10))+
      shaft(x,y,x+3,y+89,30,ice)+joint(x+2,y+76,19,white))
  }
  return strut(246,223,11,85)+strut(374,233,-7,77)+
    box(201,220,196,15,114,4,white)+
    box(223,140,147,70,73,5,black,four(10,13,127,42)+slots(50,20,5,6,44,metal),pcb(9,10,122,53))+
    shaft(198,212,198,151,11,silver)+shaft(397,228,397,162,11,silver)+
    box(181,138,224,12,88,4,white)+
    repeat(4,i=>line(`M${233+i*7} 87Q${198+i*18} 6 ${311+i*9} 50Q355 65 349 111`,[black,red,gold,silver][i],5))+
    rot(268,119,-6,box(195,74,183,87,41,6,white,
      sonar(51,40,31,metal)+sonar(133,40,31,metal)+four(9,11,161,62,3),
      '',slots(9,19,5,7,21,graphite)))+bolt(385,228,5)
})
draw('robotical-marty-v2',()=>{
  const blueMat='#1aa0e8',amber='#ffad1c'
  const limb=(x,y,a)=>rot(x,y,a,
    box(x-25,y,60,75,36,5,blueMat,slots(9,13,3,7,41,graphite)+rect(12,38,32,17,3,black))+
    shaft(x+6,y+61,x+5,y+132,42,blueMat)+
    rect(x-2,y+76,14,62,5,grad(black,'lathe'))+
    joint(x+31,y+66,14,blue)+box(x-39,y+142,83,17,52,4,amber, '',four(9,5,65,37))+
    joint(x+20,y+138,13,blueMat))
  function ring(x,y){
    return path(repeat(6,i=>`${i?'L':'M'}${round(x+21*Math.cos(i*Math.PI/3))} ${round(y+21*Math.sin(i*Math.PI/3))}`)+'Z',null,amber,11)
  }
  return shaft(201,153,132,93,17,amber)+ring(117,79)+
    shaft(424,172,461,285,17,amber)+ring(466,301)+
    limb(261,243,6)+limb(350,251,-5)+
    box(217,179,153,75,42,7,blueMat,rect(35,17,78,32,3,grad(graphite))+four(10,12,130,49), '',slots(8,21,4,6,26))+
    box(186,70,210,139,56,6,blueMat,
      repeat(2,i=>oval(57+i*95,62,46,45,grad(white,'ball'),ice)+
        circ(62+i*95,66,17,ink)+circ(57+i*95,62,5,white)+
        line(`M${21+i*99} ${7+i*7}l66 ${i?-8:9}`,black,8))+
      path('M85 110Q102 96 122 111Q103 139 85 110Z',red,ink,2)+
      four(8,10,190,119),slots(49,17,4,6,88,blue),joint(31,70,17,amber,metal))
})
draw('hiwonder-tonypi',()=>{
  function shin(x,y,a){
    return rot(x,y,a,
      box(x-30,y+141,64,15,54,3,silver,'',four(6,6,51,40))+
      shaft(x,y+65,x+7,y+134,34,black)+
      shaft(x,y,x,y+66,38,white)+
      repeat(3,i=>box(x-19,y-3+i*56,43,30,21,3,graphite,four(5,5,32,19,1.9),'',joint(14,15,11)))+
      rect(x-18,y+83,48,27,3,grad(white))+bolt(x-9,y+95,3))
  }
  function elbow(x,y,flip){
    return at(x,y,shaft(0,0,46,45,30,white)+shaft(46,45,35,92,31,black)+
      joint(0,0,20,black)+joint(45,46,19,white)+
      rect(14,79,41,23,5,grad(ice))+line('M24 101L15 119L22 134M42 102L49 119L44 135',metal,9),0,flip,1)
  }
  return shin(256,240,9)+shin(346,247,-6)+
    box(235,196,132,39,41,6,graphite,four(9,8,113,23))+
    elbow(217,147,-1)+elbow(394,147,1)+
    box(225,118,143,95,44,7,white,
      path('M16 24L73 43L124 24L70 53Z',metal)+rect(66,20,10,43,2,grad(ice))+four(9,9,124,75), '',slots(10,23,5,7,24))+
    shaft(318,118,318,81,31,graphite)+
    rot(308,73,5,box(272,54,63,57,36,8,white,lens(29,28,19)+four(6,6,50,45,1.9),
      pcb(6,6,49,23,metal),joint(18,28,14,white)))
})

function link(ax,ay,bx,by,w,c,cutout=true) {
  const len=round(Math.hypot(ax-bx,ay-by)), angle=round(Math.atan2(ax-bx,by-ay)*180/Math.PI)
  return at(ax,ay,rect(-w*.4,-w*.58,w*1.15,len+w,w*.26,grad(c,'side'),mix(c,-.5))+
    rect(-w*.5,-w*.45,w,len+w,w*.31,grad(c,'lathe'),mix(c,-.57))+
    (cutout?rect(-w*.24,w*.62,w*.48,Math.max(8,len-w*1.2),w*.16,grad(mix(c,-.56)),mix(c,-.29)):'')+
    bolt(-w*.28,1,w*.074)+bolt(w*.28,len-1,w*.074),angle)
}
function claw(x,y,angle,c,accent=black,s=1){
  return at(x,y,box(-26,-10,52,41,12,4,c,four(6,6,40,27,2))+
    repeat(2,i=>at(i?16:-16,26,
      path('M-4 -2L21 13L19 48L14 64L5 64L8 29L-9 5Z',grad(i?c:accent),ink,1)+
      rect(3,41,6,21,1,graphite)+bolt(0,0,3),0,i?1:-1,1))+
    joint(0,6,13,graphite,metal),angle,s)
}
function pedestal(x,y,r,c){
  return drum(x,y+12,r+14,18,black)+drum(x,y-6,r+7,27,c)+drum(x,y-30,r-1,27,c)+
    drum(x,y-36,r,8,graphite)+face(x-r*.5,y+4,panel(0,0,r*.96,12,1)+slots(4,3,2,4,r*.61,metal,1))
}
draw('luwu-rig-arm',()=>{
  const pearl='#dcdbdb'
  return shaft(205,365,420,401,38,graphite)+shaft(244,422,405,349,34,metal)+
    shaft(210,361,420,396,30,metal)+
    repeat(4,i=>box([187,227,404,390][i],[354,411,390,340][i],35,15,14,3,graphite,'',bolt(12,6,3)))+
    pedestal(320,356,44,metal)+
    link(318,299,420,193,51,pearl,false)+joint(317,299,28,metal,white)+
    link(420,193,302,112,47,white,false)+
    rot(365,155,34,slots(338,151,3,5,50,metal,2))+
    joint(420,193,27,metal,ice)+joint(302,111,23,white,metal)+
    shaft(300,116,281,82,30,white)+
    rot(260,88,-3,path('M195 45L196 14M302 44L303 13',null,metal,5)+
      rect(168,39,184,77,28,grad(white,'ball'),metal)+
      oval(197,78,33,38,grad(white,'rim'),metal)+oval(197,78,27,32,grad(ink,'glass'))+
      twinEyes(197,78,21,19,'#b8cefe',.41)+lens(295,76,7,metal)+
      slots(315,65,4,6,17,metal,2))
})
draw('robotis-openmanipulator-x',()=>{
  return box(290,374,164,15,81,4,metal,'',four(10,11,142,59))+
    drum(410,326,41,35,black)+
    box(359,286,72,50,33,5,graphite,four(7,8,58,34), '',slots(7,10,4,6,19))+
    link(396,291,450,139,41,black)+joint(396,290,23,black)+
    line('M391 297Q350 247 408 157Q422 125 448 140',ink,4)+
    link(449,139,290,72,46,graphite)+joint(450,139,28,black)+
    link(289,72,179,162,37,black)+joint(289,72,24,graphite)+
    box(138,145,59,35,23,3,black,slots(8,11,3,5,29,metal,2))+
    claw(177,172,28,graphite,black,1.18)+
    repeat(5,i=>bolt(319+i*21,85+i*9,2))
})
draw('waveshare-roarm-m2-s',()=>{
  return box(230,348,124,15,85,3,ice,'',four(9,12,104,61))+
    repeat(2,i=>shaft(255+i*83,347+i*9,255+i*83,287+i*9,9,brass))+
    shaft(294,329,294,286,29,graphite)+pedestal(309,268,52,graphite)+
    link(308,226,452,56,25,black)+
    line('M322 237L465 63',graphite,7)+line('M292 231L437 53',metal,3)+
    joint(308,226,22,black)+link(450,56,223,150,16,black)+
    line('M449 72L218 170',graphite,9)+line('M430 56L244 132',black,4)+
    joint(451,56,25,black)+joint(223,150,19,black)+
    claw(224,156,48,graphite,black,.97)+
    path('M397 331v84h-89v-10h73v-69Z',grad(graphite),black)+shaft(339,392,339,434,6,silver)+
    drum(339,383,19,7,graphite)+drum(339,428,14,12,black)
})
function follower(x,y,c,a=0,s=1){
  return at(x,y,
    box(-52,-15,84,27,43,4,c,slots(18,9,3,4,37,black,2),four(9,9,67,27))+
    box(-34,-62,63,52,20,3,graphite,panel(9,11,44,28,3))+
    link(0,-57,-54,-207,45,c)+joint(-2,-64,23,graphite,c)+
    link(-54,-207,99,-237,55,c)+joint(-53,-205,28,c,graphite)+
    link(101,-236,208,-154,38,c)+joint(98,-236,28,c,graphite)+
    line('M37 -211Q94 -197 81 -260Q107 -312 121 -206',red,3)+
    line('M43 -209Q101 -194 88 -260Q111 -294 127 -202',black,3)+
    claw(208,-154,-62,white,c,1.34)+
    rect(-10,-246,62,23,4,grad(black))+slots(0,-239,3,5,41,metal,1.5)+
    four(-28,-54,45,32),a,s)
}
draw('so-101-follower',()=>follower(200,350,'#333834'))
draw('lekiwi',()=>{
  const ruby='#cc2136'
  return wheel(246,306,56,black,'vent')+wheel(405,347,63,graphite,'vent',.95,black)+
    drum(305,306,149,39,ruby,.32)+drum(305,299,146,11,black,.32)+
    box(201,249,96,51,72,7,red,four(9,7,78,34),pcb(10,8,76,55,graphite))+
    line('M232 257Q228 202 330 270',black,4)+
    wheel(223,369,62,graphite,'vent',.93,black)+
    repeat(9,i=>rot(223,369,40*i,rect(206,310,33,11,5,grad(metal,'lathe'),black)))+
    follower(319,281,ruby,-3,.78)+box(421,122,42,29,17,4,black,lens(20,14,11))
})
draw('elephant-mycobot-280-pi',()=>{
  const milk='#f8f7ef',jade='#70c4ad'
  return box(227,346,125,62,64,10,silver,rect(8,14,107,34,5,grad(graphite))+
    repeat(3,i=>rect(16+i*25,21,18,16,1,grad(ice))+rect(19+i*25,24,12,9,1,ink))+
    rect(94,22,14,13,4,red),'',slots(9,18,5,6,42))+
    drum(319,309,56,29,white)+drum(316,306,38,11,ice)+
    shaft(316,293,316,218,50,milk)+shaft(316,218,232,205,51,milk)+
    shaft(235,205,235,116,50,milk)+shaft(235,116,342,94,50,milk)+
    shaft(342,94,342,54,42,milk)+
    joint(316,218,27,white,ice)+joint(235,205,27,white,ice)+
    joint(235,116,26,white,ice)+joint(342,94,25,white,ice)+
    rot(348,54,8,rect(318,29,69,45,19,grad(white),metal)+oval(383,51,13,22,grad(jade),metal)+
      repeat(3,i=>circ(383,43+i*8,2.5,ink)))+
    line('M283 302Q313 311 350 301',jade,4)
})
draw('niryo-ned2',()=>{
  const azure='#2098ef'
  return drum(372,378,86,18,ink)+drum(372,336,86,45,azure)+
    face(327,351,panel(0,0,77,39,7)+slots(9,10,4,6,55,graphite))+
    drum(368,324,53,14,graphite)+
    link(363,305,414,107,32,ice,false)+
    link(363,308,379,246,53,azure,false)+link(414,108,398,165,60,azure)+joint(364,297,25,azure,black)+
    link(414,109,326,70,59,black,false)+joint(415,109,31,azure,ink)+
    link(327,70,211,201,30,silver,false)+joint(328,70,26,black)+
    link(250,157,208,207,43,azure)+joint(216,199,19,azure,black)+
    line('M235 214Q254 261 202 243',black,3)+claw(202,220,41,graphite,black,.83)+
    box(425,307,41,42,15,3,black,slots(6,10,4,5,26,metal))
})
draw('hiwonder-armpi-fpv',()=>{
  const ocean='#1b94bb'
  return box(261,359,172,57,106,5,black,slots(31,19,4,6,104,graphite,4),pcb(15,12,141,68,graphite),
      rect(10,19,48,20,2,silver)+slots(72,19,4,6,19))+
    drum(316,381,110,16,black)+
    repeat(5,i=>shaft(221+48*i,381+Math.sin(i*.77)*29,221+48*i,330+Math.sin(i*.77)*29,7,brass))+
    drum(316,329,110,12,ocean)+
    box(277,266,71,63,32,6,graphite,joint(35,28,23,ocean))+
    link(315,292,405,208,40,ocean)+joint(318,291,21,black)+
    link(406,209,329,75,47,ocean)+joint(405,209,25,black)+
    link(329,72,216,154,27,black)+line('M313 112L237 167',ocean,16)+
    joint(330,75,28,black)+line('M375 198Q394 43 321 51Q241 49 233 141',red,3)+
    rot(228,118,9,box(183,91,77,52,23,4,black,lens(35,25,18)+four(7,7,64,36,2)))+
    claw(217,163,26,graphite,black,1.13)
})

// Contact patches under feet, wheels and mounting bases are placed in model space.
const feet={
  'petoi-bittle-x-v2':[[408,359],[472,360],[220,378],[307,401]],
  'petoi-nybble-q':[[190,357],[247,385],[453,369],[527,353]],
  'petoi-quaddle':[[115,391],[286,381],[454,320],[512,307]],
  'sunfounder-pidog':[[162,368],[262,401],[488,335],[447,327]],
  'luwu-rig-puppy':[[168,345],[294,364],[495,291],[406,295]],
  'mangdang-mini-pupper-4q':[[148,375],[304,404],[475,336],[377,327]],
  'py-apple-dog-5':[[95,361],[357,411],[471,328],[501,307]],
  'xgo-duck':[[241,403,52],[345,414,56]],
  'pollen-microduck':[[282,400,47],[370,414,54]],
  'hiwonder-wonderduck':[[237,390,45],[362,413,51]],
  'flashcat-flashduck':[[255,383,60],[392,403,60]],
  'xgo-rider2':[[234,394,65],[419,417,66]],
  'luwu-rig-tars':[[165,374,78],[304,389,78],[369,406,75]],
  'sunfounder-picar-x':[[167,356,56],[364,391,58],[501,298,56]],
  'loona-petbot':[[415,395,59],[289,405,52],[210,364,43]],
  'arduino-alvik':[[430,346,57],[219,343,85]],
  'makeblock-mbot2':[[486,363,83],[191,362,76]],
  'waveshare-ugv-rover-pi-ros2':[[367,391,55],[452,349,55],[535,312,50],[164,367,66]],
  'robotis-turtlebot3-burger':[[207,397,66],[405,407,68]],
  'turtlebot-4-standard':[[315,424,161]],
  'lekiwi':[[221,426,73],[411,405,70]],
  'luwu-rig-arm':[[248,426,44],[427,407,47],[203,370,44]],
  'robotis-openmanipulator-x':[[394,394,130]],
  'so-101-follower':[[211,362,97]],
  'elephant-mycobot-280-pi':[[300,411,98]],
  'niryo-ned2':[[373,411,104]],
  'hiwonder-armpi-fpv':[[368,419,140]]
}

// Keep the line work and all material shading inside each standalone drawing.
function compose(id,frame) {
  defs.clear()
  const shape=art.get(id)()
  const bounds=frame
  const [x,y,w,h]=bounds
  const s=Math.min(480/w,374/h)
  const dx=round(320-(x+w/2)*s)
  const dy=round(239-(y+h/2)*s)
  const floor=round(dy+(y+h)*s-7)
  const contacts=feet[id]||[]
  const floorX=contacts.length ? dx+contacts.reduce((sum,p)=>sum+p[0],0)*s/contacts.length : 320
  const extent=id==='so-101-follower' || id==='robotis-openmanipulator-x' ? .38 : .57
  const sw=round(Math.min(floorX-8,625-floorX,Math.max(108,w*s*extent)))
  const shadow=`<radialGradient id="ground"><stop stop-color="#17231c" stop-opacity=".53"/><stop offset=".53" stop-color="#17231c" stop-opacity=".22"/><stop offset="1" stop-color="#17231c" stop-opacity="0"/></radialGradient>`
  const surface=rect(0,0,640,480,0,'#aeb6af')+oval(floorX+7,floor,sw,31,'url(#ground)')+oval(floorX,floor+1,sw*.67,13,'url(#ground)')
  const view='0 0 640 480'
  const patches=contacts.map(([x,y,w=28])=>oval(x,y,w,Math.min(15,w*.29),'url(#ground)')).join('')
  const figure=surface+at(dx,dy,patches+shape,0,+s.toFixed(5))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" stroke-linecap="round" stroke-linejoin="round"><defs>${shadow}${[...defs.values()].join('')}</defs>${figure}</svg>\n`.replace(/\d+\.\d{6,}/g,x=>String(round(Number(x))))
}

// Intrinsic drawing bounds keep the camera distance consistent across silhouettes.
const frames = {
  'reachy-mini-wireless': [190, 21, 229, 389],
  'xgo-duck': [202, 62, 211, 360],
  'petoi-bittle-x-v2': [121, 54, 430, 353],
  'petoi-nybble-q': [98, 59, 467, 328],
  'petoi-quaddle': [101, 87, 424, 305],
  'pollen-microduck': [204, 58, 231, 362],
  'hiwonder-wonderduck': [193, 59, 236, 360],
  'flashcat-flashduck': [182, 51, 290, 357],
  'luwu-rig-arm': [163, 8, 291, 432],
  'luwu-rig-puppy': [119, 47, 423, 324],
  'luwu-rig-hover': [187, 45, 252, 369],
  'luwu-rig-tars': [113, 45, 403, 366],
  'xgo-rider2': [168, 54, 321, 366],
  'mangdang-mini-pupper-4q': [141, 66, 391, 344],
  'py-apple-dog-5': [76, 95, 462, 321],
  'figurobot-fr-nia-pro': [206, 33, 228, 392],
  'livingai-emo': [115, 35, 396, 370],
  'loona-petbot': [76, 65, 401, 348],
  'robomation-hamster-s': [110, 102, 402, 273],
  'sunfounder-picar-x': [97, 78, 460, 317],
  'sunfounder-pidog': [93, 62, 450, 342],
  'sunfounder-pisloth': [167, 32, 363, 376],
  'arduino-alvik': [115, 136, 395, 217],
  'dfrobot-maqueen-plus-v2-huskylens': [148, 94, 369, 268],
  'makeblock-mbot2': [107, 97, 450, 270],
  'robotical-marty-v2': [90, 43, 403, 372],
  'robotis-turtlebot3-burger': [137, 23, 331, 389],
  'turtlebot-4-standard': [123, 42, 372, 390],
  'waveshare-ugv-rover-pi-ros2': [104, 49, 475, 345],
  'robotis-openmanipulator-x': [95, 44, 441, 363],
  'waveshare-roarm-m2-s': [139, 30, 336, 414],
  'so-101-follower': [108, 70, 426, 302],
  'lekiwi': [150, 58, 424, 374],
  'elephant-mycobot-280-pi': [205, 27, 212, 394],
  'niryo-ned2': [134, 35, 348, 382],
  'hiwonder-tonypi': [154, 37, 303, 369],
  'hiwonder-armpi-fpv': [141, 45, 399, 390],
}

const here=dirname(fileURLToPath(import.meta.url))
const catalog=JSON.parse(readFileSync(resolve(here,'../../site/lib/directory-data/robots.json'),'utf8'))
const folder=resolve(here,'../../site/public/directory-art')
const files=new Map()
for(const {id} of catalog){
  if(!/^[a-z0-9-]+$/.test(id) || !art.has(id) || !frames[id]) throw Error(`Missing robot illustration for ${id}`)
  const svg=compose(id,frames[id])
  if(/NaN|undefined|Infinity|<(image|text|foreignObject|script)\b|href=/i.test(svg)) throw Error(`Invalid illustration for ${id}`)
  files.set(id,svg)
}
if(files.size !== catalog.length || files.size !== art.size) throw Error('Robot illustrations and records do not match.')
mkdirSync(folder,{recursive:true})
for(const [id,svg] of files) writeFileSync(resolve(folder,`${id}.svg`),svg)
console.log(`Drew ${files.size} robot illustrations.`)
