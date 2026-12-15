import device from './Hackshop-device.json'
import report from './calendar-kit.json'
import replayData from './replay.json'
import {createInstrument} from './instruments.js'
import {calendarDay,drawCalendar} from './calendar.js'
import {checkFit} from './fit.mjs'

export async function makeBench({T,loader,scene,cam,gl,controls,refresh,restore,end,focus}){
 const $=id=>document.getElementById(id),data={device,report:report.samples,replay:replayData}
 const kit=(await loader.loadAsync('/kitchen-calendar/assembly.glb')).scene
 const vec=(...a)=>new T.Vector3(...a), rad=d=>d*Math.PI/180
 const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 const stage=group(scene), assembly=group(stage,0,.004,.042)
 const pivot=group(assembly,0,.01),tablet=group(pivot,0,-.01),plug=group(assembly)
 const feet=[],ink=new T.Color(0x151e1e)
 const cal=createInstrument(T,'caliper'),driver=createInstrument(T,'driver')
 for(const t of [cal,driver]){stage.add(t.root);t.root.position.set(0,.03,.057);t.root.rotation.x=-Math.PI/2;t.root.position.y+=.0082-new T.Box3().setFromObject(t.root,true).min.y}
 const screen=document.createElement('canvas');drawCalendar(screen)
 const map=new T.CanvasTexture(screen);map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.anisotropy=8
 const live=new T.MeshBasicMaterial({map,toneMapped:false}),sleep=new T.MeshStandardMaterial({color:0x091415,roughness:.28,metalness:.24,envMapIntensity:.13})
 const solid=new T.MeshStandardMaterial({color:0xee632d,roughness:.53,metalness:.036})
 let display,housing
 kit.traverse(o=>{
    if(!o.isMesh)return
    o.castShadow=o.receiveShadow=true
    if(o.name.startsWith('Foot')){feet.push(o);o.material=solid}
    else if(o.name.startsWith('Aluminium')){housing=o;o.material.metalness=.67;o.material.roughness=.35}
    else if(o.name==='Bezel'){o.material=new T.MeshStandardMaterial({color:0x11161a,roughness:.27,metalness:.2,envMapIntensity:.24})}
    else if(o.name.startsWith('Sample')){display=o;o.material=live;o.castShadow=false}
 })
 if(!housing||!display||feet.length!==2)throw Error('Assembly file is incompatible')
 for(const o of [...kit.children]){
    if(feet.includes(o))assembly.add(o)
    else if(/Lightning|Cable/.test(o.name))plug.add(o)
    else tablet.add(o)
 }
 const wire=new T.CatmullRomCurve3([[.136,.0756,-.0157],[.176,.0755,-.017],[.212,.067,-.029],[.267,.009,-.086],[.302,.002,-.098],[.392,.002,-.106],[.51,.001,-.135]].map(a=>vec(...a)))
 plug.add(new T.Mesh(new T.TubeGeometry(wire,64,.00155,16,false),new T.MeshStandardMaterial({color:0xe4dfd0})))
 const tongue=new T.Mesh(new T.BoxGeometry(.007,.0065,.0015),new T.MeshStandardMaterial({color:0xcbbaa0,metalness:.74}))
 tongue.position.set(.0985,.0756,-.0157);tongue.rotation.x=-rad(16);plug.add(tongue)
 function sign(w,h,painter){
   const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w)
   painter(c.getContext('2d'),c.width,c.height)
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
   return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false}))
 }
 const upright=group(pivot);upright.rotation.x=-rad(16)
 const engraved=sign(.087,.042,(c,w,h)=>{
   c.textAlign='center';c.fillStyle='#43413f';c.font='550 134px sans-serif';c.fillText('iPad',w/2,195);c.font='66px sans-serif';c.fillText('Model A1538',w/2,357)
 })
 engraved.rotation.y=Math.PI;engraved.position.set(0,.051,-.000055);upright.add(engraved)
 const lens=new T.Mesh(new T.CylinderGeometry(.0035,.0035,.00045,32),sleep)
 lens.rotation.x=Math.PI/2;lens.position.set(-.091,.124,-.00016);upright.add(lens)
 const witness=sign(.112,.024,(c,w,h)=>{
   c.lineWidth=8;c.strokeStyle='#fcf4dc';c.beginPath()
   for(const x of [5,w-5]){c.moveTo(x,0);c.lineTo(x,h*.83);c.moveTo(x,h/2);c.lineTo(x===5?306:w-306,h/2)}
   c.stroke();c.font='bold 78px monospace';c.textAlign='center';c.fillStyle='#fcf4dc';c.fillText('112 mm',w/2,h/2+25)
 })
 witness.rotation.x=-Math.PI/2;witness.position.set(0,.00035,.046);assembly.add(witness)
 const matShadow=(x,z,w,h)=>{
   const sh=sign(w,h,(c,W,H)=>{c.scale(W,H);let g=c.createRadialGradient(.5,.5,.01,.5,.5,.52)
     g.addColorStop(0,'#000c');g.addColorStop(.58,'#0007');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,1,1)})
   sh.rotation.x=-Math.PI/2;sh.position.set(x,.00013,z);assembly.add(sh);return sh
 }
 const pads=[matShadow(-.056,-.021,.048,.132),matShadow(.056,-.021,.048,.132)]
 const printer=group(stage,-2.29,.09,.114)
 gl.localClippingEnabled=true

 const flatMat=solid.clone();flatMat.side=T.DoubleSide
 for(const [i,o] of feet.entries()){
    const p=o.clone();p.material=flatMat
    p.rotation.z=-Math.PI/2;p.position.set(-.074+.082*i,.0115+(i?1:-1)*.056,0)
    printer.add(p)
 }
 const tray=group(stage)
 const strip=new T.Mesh(new T.BoxGeometry(.249,.004,.132),new T.MeshStandardMaterial({color:0x354343,metalness:.48,roughness:.43}))
 strip.position.set(0,.006,.056);tray.add(strip)
 function save(name){
   const a=document.createElement('a')
   a.href='/kitchen-calendar/'+name;a.download=name;a.click()
 }
 $('getKit').onclick=()=>save('Kitchen-Calendar.zip')
 $('getPDF').onclick=()=>save('Kitchen-Calendar-Plans.pdf')
 const showPage=n=>{
   $('sheet').src='/kitchen-calendar/plan-'+n+'.webp';$('sheet').classList.remove('big')
   document.querySelectorAll('[data-sheet]').forEach(b=>b.classList.toggle('on',+b.dataset.sheet===n))
   $('paper').scrollTo(0,0)
 }
 $('tabs').onclick=e=>{if(e.target.dataset.sheet)showPage(+e.target.dataset.sheet)}
 $('sheet').onclick=()=>$('sheet').classList.toggle('big')
 $('closePlan').onclick=()=>$('plans').close()
 $('sheets').onclick=()=>{stop();showPage(index>=6?3:[1,2,3].includes(index)?2:1);$('plans').showModal()}
 $('match').dataset.device=data.device.id
 const label=document.createElement('small')
 label.textContent='HACKSHOP   /   DEVICE RECORD'
 $('match').append(label,document.createTextNode(data.device.name))
 for(const {minute,dom} of data.report.filter(s=>[0,5,10].includes(s.minute))){
   const row=document.createElement('div')
   for(const [tag,text] of [['span',minute+' min'],['span',dom.events[0][1]],['b',dom.events[0][0]],['small',dom.status]]){
     const v=document.createElement(tag);v.textContent=text;row.append(v)
   }
   $('samples').append(row)
 }
 $('showProof').onclick=()=>{stop();$('evidence').showModal()}
 $('returnBuild').onclick=()=>$('evidence').close()
 const steps=[
 ['identify','Find the model','“Can my old iPad show our family calendar?” Read the number on the back. Back up the iPad before any optional erase. Keep iPadOS.'],
 ['measure','Close the jaws','Measure the bare edge. Slide the caliper until both jaws touch the glass and aluminum.','Jaw opening',6.1,24,.1,18,6.1],
 ['fit','Test the slot','The slot is 7.40 mm wide. Try a case, then adjust back to 6.10 mm.','Tablet + case',6.1,10,.1,8,6.1],
 ['print','Print two feet','Check the 50 mm scale bar on sheet 2. Print the test slot first. Lay both feet flat on their sides.','Print progress',0,100,1,12,100],
 ['space','Set the spacing','Use the centers of the two feet as your reference. Match the 112 mm spacing on sheet 1.','Center to center',70,155,1,90,112],
 ['seat','Seat the tablet','Tilt the display back 16° to match the channels. Support it as you lower it behind both front lips.','Lean from vertical',0,28,1,2,16],
 ['connect','Connect power','Line up the Lightning plug on the right. Set up display.py on an awake Mac with one dedicated calendar. Keep its private address on the Mac.','Plug travel',0,100,1,0,100],
 ['calendar','Check the day','On the same trusted Wi-Fi, open the Mac’s display link in Safari. Choose Share → Add to Home Screen. Move one sample event to test the screen.']
 ]
 let state='',index=0,tool='caliper',moved=false,auto=false,timer=0,anim=null
 function changeDay(v){
    moved=v;drawCalendar(screen,v);map.needsUpdate=true
    $('moveEvent').textContent=moved?'Undo time change':'Move soccer to 5 PM'
    $('check').textContent=(moved?'Soccer moved to 5 PM. ':'Sample day · 4:30 PM. ')+'Live feed and physical fit still need testing.';refresh()
 }
 $('moveEvent').onclick=()=>{stop();changeDay(!moved)}
 function modelBounds(){
    stage.updateWorldMatrix(true,true)
    const center=o=>new T.Box3().setFromObject(o,true).getCenter(vec())
    const loc=vec(0,.07556,-.0157).applyMatrix4(releaseBody.matrix)
    return {frame:experiment?.frame,centerHeight:loc.y*1000,centerX:loc.x*1000,
     headHeight:127+gantry.position.y,span:1000*Math.abs(center(feet[1]).x-center(feet[0]).x),length:1000*new T.Box3().setFromObject(housing,true).getSize(vec()).x,time:calendarDay(moved).events[0].time}
 }
 // Apply MuJoCo rigid transforms to the very same assembly meshes, relative to the tabletop.
 const replay=data.replay, transforms=feet.map(o=>{const holder=group(assembly);holder.add(o);return holder})
 const releaseBody=group(assembly);releaseBody.add(pivot)
 let experiment=null,grab=null
 const canvas=gl.domElement, ray=new T.Raycaster()
 const head=scene.getObjectByName('Extruder'),gantry=scene.getObjectByName('PrintGantry')
 if(!head||!gantry)throw Error('Printer axes missing')
 const initialHead=head.position.clone(),initialGantry=gantry.position.clone()
 function resetPrinter(){
   head.position.copy(initialHead);gantry.position.copy(initialGantry)
 }
 function cancelTrial(){
   experiment=null
   for(const obj of [...transforms,releaseBody]){obj.position.set(0,0,0);obj.quaternion.identity()}
   for(const id of ['offCenter','centered'])$(id).classList.remove('on')
 }
 function replayFrame(now){
   if(!experiment||experiment.frame===120)return
   const f=Math.max(0,Math.min(120,Math.floor((now-experiment.start)*.060)))
   if(experiment.frame===f)return
   const {key}=experiment;experiment.frame=f
   const pos=replay[key][f]
   const ok=key==='center'
   for(const [obj,mat] of [[releaseBody,pos.tablet],[transforms[0],pos.left],[transforms[1],pos.right]]){
      new T.Matrix4().fromArray(mat).decompose(obj.position,obj.quaternion,obj.scale)
   }
   $('reading').textContent=(f/60).toFixed(2)+' s'
   $('check').className=!ok?'warn':''
   $('check').textContent=f===120?(ok?'Both feet in contact at 2 s. No table strike.':'Tablet hit the table. Choose Centered to retry.'):'MuJoCo replay · '+(ok?'centered':'100 mm to the right')
   $('nextStep').disabled=f<120||!ok
   refresh()
 }
 function releaseTest(key){
    stop();cancelTrial();draw()
    experiment={key,frame:-1,start:performance.now()+340}
    $(key==='center'?'centered':'offCenter').classList.add('on')
    $('operation').textContent='Gravity release';$('adjust').hidden=true
    $('guide').textContent='Replay the 2-second simulation on both feet, then move the tablet 100 mm to the right. Foot mass (25 g) and friction (0.45) are estimates.'
    replayFrame(0);camera()
 }
 $('centered').onclick=()=>releaseTest('center');$('offCenter').onclick=()=>releaseTest('offset')
 function begin(e){
   if(!state||e.button!==0||grab||experiment||state!=='lab'&&[0,7].includes(index))return
   const lab=state==='lab', el=lab?$('motion'):$('adjust')
   const eligible=lab?[tool==='caliper'?cal.root:driver.root]:[[],[cal.root],[cal.root],[printer,head],[...feet],[pivot],[plug]][index]
   ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},cam)
   const hit=ray.intersectObjects(eligible,true)[0]
   if(!hit)return
   stop();e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId)
   controls.enabled=false;canvas.style.cursor='grabbing'
   const dir=lab?(tool==='driver'?-1:1):index===6||index===4&&hit.point.x<0?-1:1
   grab={el,x:e.clientX,y:e.clientY,dir,base:+el.value,id:e.pointerId}
 }
 function move(e){
   if(!grab||grab.id!==e.pointerId)return
   e.stopImmediatePropagation()
   const {el,x,y,base,dir}=grab,dx=e.clientX-x,dy=e.clientY-y
   const travel=(state==='build'&&[3,5].includes(index)&&Math.abs(dy)>Math.abs(dx))?-dy:dir*dx
   let n=base+travel*(el.max-el.min)/Math.min(innerWidth*.49,263)
   const snap=state==='build'?steps[index][8]:null
   if(snap!=null&&Math.abs(n-snap)<(el.max-el.min)*.033)n=snap
   el.value=n;draw()
 }
 function finishDrag(e){
   if(!grab||e&&e.pointerId!==grab.id)return
   if(e)e.stopImmediatePropagation()
   if(canvas.hasPointerCapture(grab.id))canvas.releasePointerCapture(grab.id)
   grab=null;controls.enabled=true;canvas.style.cursor='grab'
 }
 canvas.addEventListener('pointerdown',begin,true)
 canvas.addEventListener('pointermove',move,true)
 for(const ev of ['lostpointercapture','pointercancel','pointerup'])canvas.addEventListener(ev,finishDrag,true)
 window.addEventListener('blur',()=>finishDrag())
 function draw(){
    let id=steps[index][0],lab=state==='lab',sample=lab?+$('motion').value:+$('adjust').value
    const measuring=lab?tool==='caliper':index===1||index===2
    assembly.visible=!lab&&![1,2,3].includes(index)
    cal.root.visible=measuring;driver.root.visible=lab&&!measuring
    tray.visible=lab||measuring
    printer.visible=!lab&&index===3
    if(measuring)cal.update(sample)
    if(lab&&!measuring)driver.update(sample/100)
    if(lab){
       const r=driver.root.userData
       $('reading').textContent=(measuring?sample:r.travelMm).toFixed(2)+' mm'
       $('check').textContent=measuring?(sample===6.1?'Both jaws touch. 1.30 mm of nominal clearance.':'The screen reads the gap between the jaws.'):(r.seated?'Screw seated · 7.50 mm of travel.':'Advance the driver to seat the screw.')
       refresh();return
    }
    const checking=index===2
    const idShot=index===0
    const thickness=checking?sample:6.1,spacing=index===4?sample:112,tilt=index===5?sample:16
    const result=checkFit({thickness,spacing,tilt})
    const fail=!result.ok
    const ready=idShot||index===7||(!fail&&sample===steps[index][8])
    $('nextStep').disabled=!ready
    $('check').className=ready?'':fail&&checking?'warn':'wait'
    if(index>0&&index<7){
       $('reading').textContent=sample.toFixed(index<=2?2:0)+(['','','','%','','°','%'][index]||' mm')
       $('check').textContent=[
       '',ready?'Both jaws touch · 6.10 mm.':'Close to 6.10 mm to make contact.',
       fail?'Too wide for the slot. Remove the case.':ready?'1.30 mm of nominal clearance.':'Check the bare iPad at 6.10 mm.',
       ready?'Two feet complete · 23 mm wide each.':'Simulated layers · advance to 100%.',
       ready?'Spacing matches the drawing.':'Align the feet with the white ticks.',
       ready?'Six centered trials held. Check the printed fit by hand.':'Tilt to 16° to seat the tablet.',
       ready?'Power connected. Use Safari for data.':'Push the plug fully into the port.'
       ][index]
    }else if(idShot)$('check').textContent='A1538 · Wi-Fi model confirmed.'
    $('trials').hidden=index!==5||!ready
    if(printer.visible){
       printer.scale.y=Math.max(.001,sample/100)
       gantry.position.y=initialGantry.y-37+sample*.23
       head.position.x=initialHead.x-1+16*Math.sin(sample*.39)+(Math.floor(sample/9)%2)*82
    }else resetPrinter()
    witness.visible=index===4
    feet.forEach((foot,i)=>{
       foot.visible=!idShot;pads[i].visible=!idShot
       foot.position.x=(i?1:-1)*(spacing-112)*.0005
       pads[i].position.x=(i?1:-1)*spacing*.0005
    })
    pivot.visible=idShot||index>=5
    pivot.rotation.x=idShot?rad(106):rad(16-tilt)
    pivot.position.set(0,idShot?.0062:.010+(index===5?Math.min(.046,Math.abs(tilt-16)*.0045):0),idShot?-.0674:0)
    display.material=index===7?live:sleep
    plug.visible=index>=6
    plug.position.x=index===6?.062*(1-sample/100):0
    refresh()
 }
 function camera(){
   if(!state)return
   const wide=innerWidth>800&&innerHeight>620
   const windowW=innerWidth-(wide?370:8)
   const bottom=wide?0:$('buildPanel').getBoundingClientRect().height+10
   const windowH=Math.max(96,innerHeight-(wide?92:105)-bottom)
   const [eye,target,w,h]=[
    [[-.014,.37,-.075],[0,.009,.042],.295,.197],
    [[.003,.378,.08],[0,.026,.06],.28,.15],
    [[-.009,.302,.113],[-.013,.025,.078],.277,.155],
    [[-2.146,.227,.358],[-2.29,.108,.094],.266,.188],
    [[0,.414,.072],[0,.026,.034],.283,.17],
    [[.256,.21,.347],[0,.095,.02],.322,.24],
    [[.256,.136,.237],[.123,.079,.024],.208,.14],
    [[.069,.192,.411],[0,.077,.024],.314,.211]
   ][state==='lab'?1:index]
   if(experiment){
      const x=experiment.key==='offset'?.073:0
      eye.splice(0,3,x+.061,.138,.492);target.splice(0,3,x,.08,.028)
   }
   const p=vec(...eye),at=vec(...target)
   const vert=Math.max(h/windowH,(experiment?.key==="offset"?.404:w)/windowW)*innerHeight
   const fov=Math.min(110,2*Math.atan(.5*vert/p.distanceTo(at))*180/Math.PI)
   focus()
   cam.clearViewOffset();cam.aspect=innerWidth/innerHeight
   cam.fov=fov;cam.position.copy(p);controls.target.copy(at)
   cam.setViewOffset(innerWidth,innerHeight,wide?-181:0,wide?-22:(bottom-101)/2,innerWidth,innerHeight)
   cam.updateProjectionMatrix();controls.update();refresh()
 }
 function slide(el,min,max,step,initial){
   Object.assign(el,{min,max,step,value:initial})
 }
 function setTool(next){
    tool=next;const m=tool==='caliper'
    $('caliper').classList.toggle('on',m);$('driver').classList.toggle('on',!m)
    $('task').textContent=m?'Digital caliper':'Ratcheting driver'
    $('operation').textContent=m?'Jaw opening':'Screw travel'
    $('guide').textContent=m?'Close both jaws on the tablet edge. Compare the reading with the 7.40 mm test slot.':'Drive an M8 screw into the practice block. Each turn advances it by 1.25 mm. The calendar stand needs no screws.'
    if(m)slide($('motion'),6.1,24,.01,19)
    else slide($('motion'),0,100,.1,0)
    draw();camera()
 }
 function step(n){
    finishDrag();cancelTrial();resetPrinter();$('trials').hidden=true;const lab=state==='lab';index=n
    $('match').hidden=lab||n!==0;$('showProof').hidden=lab||n!==7
    const [key,title,guide,control,min,max,delta,initial,target]=steps[index]
    $('buildPanel').dataset.step=lab?'tools':key
    $('chapter').textContent=lab?'Tool bench':'Kitchen Calendar'
    $('counter').textContent=lab?'PRACTICE':'0'+(n+1)+' / 08'
    $('toggle').hidden=!lab;$('files').hidden=lab;$('rail').hidden=lab
    $('adjust').hidden=lab;$('motion').hidden=!lab;$('prevStep').hidden=lab
    $('nextStep').hidden=lab;$('moveEvent').hidden=lab||n!==7
    $('check').className=''
    $('control').hidden=!lab&&!control
    $('stamp').textContent=lab?'DRAG THE TOOL   /   DRAG MAT TO ORBIT':n>0&&n<7?'DRAG PART OR USE SLIDER   /   SIMULATION':'DRAG TO ORBIT   /   SIMULATED BUILD'
    if(lab){setTool(tool);return}
    $('rail').innerHTML=steps.map((s,i)=>'<i class="'+(i===n?'here':i<n?'done':'')+'"></i>').join('')
    $('task').textContent=title;$('guide').textContent=guide
    if(control){$('operation').textContent=control;slide($('adjust'),min,max,delta,initial)}
    $('prevStep').disabled=!n
    $('nextStep').textContent=n===7?'Start again':n===0?'Measure the iPad →':n===6?'Open calendar →':'Next step →'
    if(n===7)changeDay(false)
    draw();camera()
    if(auto){
      if(n===7){
        timer=setTimeout(()=>{changeDay(true);stop()},2300)
      }else if(n===0)timer=setTimeout(()=>step(1),3400)
      else anim={start:performance.now()+870,initial,target,duration:n===3?3500:2010}
    }
 }
 function tick(now){
   replayFrame(now)
   if(!auto||!anim||now<anim.start)return
   const a=anim,f=Math.min(1,(now-a.start)/a.duration)
   $('adjust').value=a.initial+(a.target-a.initial)*(f*f*(3-2*f));draw()
   if(f===1){anim=null;timer=setTimeout(()=>step(index+1),1480)}
 }
 function stop(){auto=false;clearTimeout(timer);anim=null;$('auto').textContent='▶ Auto'}
 function close(){
    if(!state)return
    finishDrag();stop();cancelTrial();resetPrinter();state='';stage.visible=false;document.body.classList.remove('work')
    $('buildPanel').hidden=$('stamp').hidden=true
    for(const k of ['build','lab'])$(k).classList.remove('on')
    cam.clearViewOffset();cam.updateProjectionMatrix();restore()
 }
 function enter(key){
    stop();end();state=key
    $('buildPanel').hidden=$('stamp').hidden=false
    document.body.classList.add('work')
    for(const k of ['build','lab','studio'])$(k).classList.toggle('on',key===k)
    stage.visible=true;step(0)
 }
 $('auto').onclick=()=>{if(auto){stop();return}auto=true;$('auto').textContent='Ⅱ Stop';step(index===7?0:index)}
 $('build').onclick=()=>enter('build');$('lab').onclick=()=>enter('lab')
 $('caliper').onclick=()=>setTool('caliper');$('driver').onclick=()=>setTool('driver')
 $('prevStep').onclick=()=>{stop();step(Math.max(0,index-1))}
 $('nextStep').onclick=()=>{stop();step((index+1)%steps.length)}
 $('motion').oninput=$('adjust').oninput=()=>{stop();draw()}
 stage.visible=false
 return {close,active:()=>!!state,tick,camera,modelBounds}
}
