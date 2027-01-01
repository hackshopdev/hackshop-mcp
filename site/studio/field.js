import {ja,tr} from './locale.mjs'
import {workshopFile} from './guide-file.mjs'
import {readProgress,saveProgress,shelfKey,supplyKeys} from './guide-progress.mjs'
import {gunzipSync} from "three/addons/libs/fflate.module.js"

export function makeField({docs,T,zipSync,unzipSync,loader,scene,cam,controls,props,start,finish,dirty,report=()=>{}}){
 const $=id=>document.getElementById(id),guide=$('fieldGuide'),area=$('scrollGuide')
 const vec=(...a)=>new T.Vector3(...a),all=new Map()
 const bySlug=id=>docs.find(p=>p.slug===id)
 const hidden=new Map()
 const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const pad=n=>String(n).padStart(2,'0')
 const link=(url,text,attr='')=>'<a '+attr+' href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(text)+' ↗</a>'
 let on=false,project=null,model=null,pane='step',index=0,full=true,separate=false,seq=0
 const saved={}
 function refresh(){
   for(const doc of docs){
     const row=readProgress(doc.slug,supplyKeys(doc.parts,doc.tools),doc.steps.length)
     const prev=saved[doc.slug]
     saved[doc.slug]=row
     if(model&&on&&project===doc&&prev&&
       (prev.checkedSteps.join()!==row.checkedSteps.join()||prev.packed.join()!==row.packed.join())){
       const top=area.scrollTop
       update()
       area.scrollTop=top
     }
   }
 }
 refresh()
 globalThis.addEventListener?.('storage',e=>{if(e.key===shelfKey||e.key===null)refresh()})
 globalThis.addEventListener?.('pageshow',e=>{if(e.persisted)refresh()})
 const progress=()=>saved[project.slug]
 function toggle(field,k){
   const list=progress()[field],i=list.indexOf(k)
   if(i<0)list.push(k);else list.splice(i,1)
   saveProgress(project.slug,{[field]:list})
 }
 const base=()=> 'https://www.hackshop.dev/robot-guides/'+project.slug+'/'
 const localized=name=>workshopFile(name,ja)
 const viewer=()=>base()+tr('viewer.html','viewer.ja.html')
 const online=(doc=project)=>'https://www.hackshop.dev'+(ja?'/ja':'')+'/guides/'+doc.slug
 const source=tr('Source','出典'),drawing=tr('Drawing','図面')
 const settings=x=>tr(x.material+' · '+x.layer+' mm layers · '+x.walls+' walls · '+x.infill+'% infill',
   x.material+' · 積層ピッチ '+x.layer+' mm · 外周 '+x.walls+'周 · 充填率 '+x.infill+'%')
 const file=(name,label=name)=>project.packFiles.includes(name)?'<button data-local="'+esc(name)+'">'+esc(label)+' ↓</button>':link(base()+localized(name),label)
 const encode=text=>new TextEncoder().encode(text)
 function saveBytes(name,data){
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}))
   a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 }
 function oneFile(doc,name){
   if(!doc.packFiles.includes(name))return
   const a=document.createElement("a")
   a.href='/robot-guides/'+doc.slug+'/'+localized(name)
   a.download=doc.slug+'-'+localized(name)
   a.click()
 }
 async function pack(doc,testLog) {
   const button=$(testLog?'ptPack':'fieldPack')
   if(!button || button.disabled)return
   const label=button.textContent
   button.disabled=true
   button.textContent=tr('Packing…','ZIPを作成中…')
   try{
     const response=await fetch('./'+doc.slug+tr('.zip','.ja.zip'))
     if(!response.ok)throw Error('Download failed')
     buildPack(doc,testLog,unzipSync(new Uint8Array(await response.arrayBuffer())))
     report('pack',doc.slug)
     button.textContent=label
   }catch(e){
     button.textContent=tr('Retry ZIP ↓','ZIPを再試行 ↓')
     report('pack_error',doc.slug)
     console.error(e)
   }finally{button.disabled=false}
 }
 function buildPack(doc,testLog,original){
   const status=saved[doc.slug]||{packed:[],checkedSteps:[],last:0}
   const state={project:doc.slug,guide:online(doc),revision:'b7ec7a7',physicalTest:false,
    ...status,parts:doc.parts,tools:doc.tools,steps:doc.steps,print:doc.prints,sources:doc.sources,scope:doc.scope,limits:doc.limits}
   const how=['# '+doc.title,
    tr('Digital prototype. Check the exact hardware revision against the linked source before assembly.',
       'デジタル試作段階で、実機では未検証です。組み立てる前に、手元の機器の型番と基板の版を出典と照合してください。'),
    tr('Open guide.pdf first. The A4 template, print files, checklist, connection table and step drawings are in this folder. Use your slicer to confirm clearances before printing. External resources and supplier pages require a connection.',
       'この手順と日本語版の guide.pdf を見ながら進めてください。チェックリスト、接続表、図面も日本語です。実寸型紙（英語）はA4で100%の倍率で印刷し、100 mmの基準線を測ってください。造形前にスライサーで隙間を確認してください。外部資料や販売サイトの閲覧にはネット接続が必要です。'),
    tr('## Parts','## 部品'),...Object.entries(doc.parts).map(([k,[n,title,note,url]])=>'- ['+(status.packed.includes('part/'+k)?'x':' ')+'] '+n+' × '+title+' — '+note+(url?' ['+source+']('+url+')':'')),
    tr('## Tools','## 工具'),...Object.entries(doc.tools).map(([k,[title,note]])=>'- ['+(status.packed.includes('tool/'+k)?'x':' ')+'] '+title+' — '+note),
    tr('## Build','## 組み立て'),...doc.steps.flatMap((s,i)=>['### '+(i+1)+'. '+s.title,...s.actions,
      tr('Check — ','確認事項　')+s.check,'['+drawing+']('+s.plate+'.svg)'+(s.link?' · ['+s.link[0]+']('+s.link[1]+')':'')]),
    tr('## Limits','## 未検証の点'),doc.limits,doc.scope,'['+tr('Published guide','オンラインガイド')+']('+state.guide+')']
   original['START-HERE.md']=encode(how.join('\n\n'))
   original['plan.json']=encode(JSON.stringify(state,null,2))
   if(testLog)original['simulation.json']=encode(JSON.stringify(testLog,null,2))
   saveBytes(doc.slug+'-workshop.zip',zipSync(original,{level:2}))
 }
 const color={graphite:0x333c43,slate:0x515b64,metal:0xbec8ca,rubber:0x20262b,ink:0x1a2026,cyan:0x72c2d4,orange:0xee632a,cream:0xf6ebda,blue:0x1659ef,board:0x147b68,green:0x2f9868,lens:0x09151e,brass:0xb88d44,sand:0xe3c69f}
 function cad(items){
   const root=new T.Group(),layers=new Map(),materials={}
   for(const [name,finish,group,step,source,points,faces] of items){
      const key=group+'-'+step
      if(!layers.has(key)){
         const parent=new T.Group();parent.name=key;parent.userData={step,group};root.add(parent);layers.set(key,parent)
      }
      const geo=new T.BufferGeometry(),positions=new Float32Array(points.length*3)
      for(let i=0;i<points.length;i++){
        let [x,y,z]=points[i];positions[3*i]=x;positions[3*i+1]=z;positions[3*i+2]=-y
      }
      geo.setAttribute('position',new T.BufferAttribute(positions,3))
      const ix=new Uint32Array(faces.length*3)
      for(let i=0;i<faces.length;i++)ix.set(faces[i],i*3)
      geo.setIndex(new T.BufferAttribute(ix,1));geo.computeVertexNormals()
      const metal=finish==='metal'||finish==='brass'
      materials[finish]??=new T.MeshStandardMaterial({color:color[finish]??0xabbbb7,metalness:metal?.72:.065,roughness:metal?.32:finish==='lens'?.13:.52,side:T.DoubleSide})
      const item=new T.Mesh(geo,materials[finish]);item.name=name;item.userData.source=source;layers.get(key).add(item)
   }
   return root
 }
 async function read(doc){
   const response=await fetch('/robot-guides/'+doc.slug+'/model.bin')
   if(!response.ok)throw Error(tr('Reload the project to try again.','もう一度作品を開いてください。'))
   const bytes=new Uint8Array(await response.arrayBuffer())
   const raw=bytes[0]===31&&bytes[1]===139?gunzipSync(bytes).buffer:bytes.buffer
   const arm=doc.slug==='twin-arm-table',rover=doc.slug==='camera-rover'
   let root
   if(arm||rover){
     const asset=(await loader.parseAsync(raw,'')).scene
     root=arm?asset.getObjectByName('Assembly'):asset
     if(rover){
       const dummy=new T.Mesh(new T.BoxGeometry(8.2,70.1,151.3),new T.MeshStandardMaterial({color:0xd9ccc2,roughness:.56}))
       dummy.position.copy(root.getObjectByName('Phone').position);dummy.name='Dummy';root.add(dummy)
       root.rotation.y=-1.1
     }
   }else root=cad(JSON.parse(new TextDecoder().decode(raw)))
   root.scale.setScalar(.001);root.visible=false
   scene.add(root)
   root.traverse(o=>{if(!o.isMesh)return;o.castShadow=o.receiveShadow=true
     if(/Pad$/.test(o.parent.name)){o.material=o.material.clone();o.material.color.set(0xee7032)}
   })
   for(const child of root.children)child.userData.initial=child.position.clone()
   return root
 }
 function extent(){
    model.updateWorldMatrix(true,true)
    const b=new T.Box3()
    model.traverseVisible(obj=>{
      if(!obj.isMesh)return
      b.expandByObject(obj,true)
    })
    return b
 }
 function bounds(){
   const b=extent(),s=b.getSize(vec()).multiplyScalar(1000)
   return {x:s.x,y:s.y,z:s.z,bottom:b.min.y*1000}
 }
 function frame(){
   if(!model||!on)return
   const b=extent(),at=b.getCenter(vec()),s=b.getSize(vec()),mobile=innerWidth<=820
   const flat=project.slug==='camera-rover'&&!full&&[1,4,5].includes(index)
   let dir=flat?vec(.29,1.62,.56):project.slug==='tracking-camera'?vec(.61,.52,1.45):vec(.37,.54,1.6)
   const w=Math.max(260,innerWidth-(mobile?12:406)),h=Math.max(120,innerHeight-(mobile?innerHeight*.48+160:210))
   const occupancy=Math.max((s.x+.32*s.z)/w,(s.y+.39*s.z)/h)
   const span=Math.max(.056,occupancy*innerHeight*1.21)
   let dist=span*1.27+Math.max(s.x,s.z)*.13
   cam.position.copy(at).addScaledVector(dir.normalize(),dist)
   controls.target.copy(at)
   cam.clearViewOffset()
   cam.fov=2*Math.atan(.5*span/dist)*180/Math.PI
   cam.setViewOffset(innerWidth,innerHeight,mobile?0:-190,mobile?innerHeight*.24-22:-12,innerWidth,innerHeight)
   cam.updateProjectionMatrix();controls.update();dirty()
 }
 function pose(){
   if(!model)return
   const view=project.steps[index].view,slug=project.slug
   for(const part of model.children){
      let n=part.name,show=true,lift=0
      part.position.copy(part.userData.initial)
      if(slug==='twin-arm-table'){
        if(!full){
           if(view==='bench')show=n==='Bench'
           if(view==='clamp')show=!/block|zone/.test(n)
           if(view==='jaw'||view==='pads')show=/^A(gripper|moving|fixed|wrist)/.test(n)
        }
        lift=/Pad/.test(n)?35:/wrist|gripper|moving/.test(n)?92:/upper_arm|lower_arm/.test(n)?66:/shoulder/.test(n)?39:/base/.test(n)?18:0
        if(separate&&/Pad/.test(n))part.position.z+=n.includes('fixed')?-37:37
      }else if(slug==='camera-rover'){
        const dummy=!full&&['dummy','trial'].includes(view)
        show=n!=='Control'&&(dummy?n!=='Phone':n!=='Dummy')
        if(!full){
          const sets={plate:['Drive','Deck'],foot:['Cradle'],dummy:['Cradle','Dummy'],grid:['Deck','Cradle'],loops:['Cradle','Deck','Ties'],refit:['Drive','Deck','Cradle','Ties']}
          if(sets[view])show=sets[view].includes(n)
        }
        lift={Drive:0,Deck:34,Cradle:69,Ties:91,Phone:138,Dummy:138}[n]||0
        if(view==='plate'&&!full&&n==='Deck')part.position.y+=60
      }else{
        const g=part.userData.group,st=part.userData.step
        if(!full&&index>0&&index<6)show=st<=index+1
        if(!full&&view==='prints')show=['target','tower'].includes(g)
        if(!full&&view==='optic')show=['pan','tilt','base'].includes(g)
        lift={plinth:0,speaker:18,spacers:42,board:61,controller:81,base:0,pan:25,tilt:58,tower:0,target:20}[g]||0
      }
      part.visible=show
      if(separate)part.position.y+=lift
   }
   model.position.set(0,0,0)
   const b=extent();if(b.isEmpty())throw Error(tr('No geometry for '+view,'この手順のモデルが見つかりません。'))
   const center=b.getCenter(vec())
   model.position.set(-center.x,.004-b.min.y,.052-center.z)
   $('whole').classList.toggle('on',full);$('whole').textContent=full?tr('Step view','手順表示'):tr('Full model','全体')
   $('separate').classList.toggle('on',separate);$('separate').textContent=separate?tr('Reassemble','元に戻す'):tr('Explode','分解')
   $('scope').textContent=(full?tr('ASSEMBLY','全体図'):tr('STEP ','手順')+pad(index+1))+tr('   /   DIGITAL PROTOTYPE','   /   デジタル試作')
   frame()
 }
 function inventory(){
   const p=project,rows=[]
   for(const [key,[qty,label,description,url]]of Object.entries(p.parts))if(key!=='T1')rows.push({key:'part/'+key,qty,label,description,url,optional:key==='B2'})
   for(const [key,[label,description]]of Object.entries(p.tools))rows.push({key:'tool/'+key,qty:'',label,description,optional:p.slug==='twin-arm-table'&&['saw','driver','drill','ppe'].includes(key)})
   return rows
 }
 const missing=()=>inventory().filter(r=>!r.optional&&!progress().packed.includes(r.key))
 function stepItems(){
   const s=project.steps[index]
   const keys=new Set([...s.parts.map(x=>'part/'+x),...s.tools.map(x=>'tool/'+x)])
   return inventory().filter(x=>keys.has(x.key))
 }
 function saveList(){
   const checked=progress().packed
   const row=x=>'- ['+(checked.includes(x.key)?'x':' ')+'] '+[x.qty,x.label].filter(Boolean).join(' · ')+(x.optional?tr(' (optional)','（任意）'):'')+'\n  '+x.description+(x.url?' ['+source+']('+x.url+')':'')
   const out=['# '+project.title,project.subject,
      tr('Digital prototype. No physical validation. Self-reported progress only.','デジタル試作段階で、実機では未検証です。進み具合は自分で付けたチェックに基づきます。'),
      tr('Continue at [step ','続きは[手順')+(index+1)+']('+online()+'#step-'+(index+1)+tr(').',')から。'),
      tr('## Unchecked essentials','## 未確認の必須品'),...missing().map(row),
      tr('## Checked or optional items','## 確認済みのものと任意のもの'),...inventory().filter(x=>x.optional||checked.includes(x.key)).map(row),
      tr('## Print settings','## 造形設定'),...project.prints.map(x=>'### '+x.quantity+' × '+x.copy[0]+'\n'+settings(x)+'\n\n'+x.copy[1]+' '+x.copy[2]+'\n\n'+['3mf','step','stl'].map(ext=>'['+ext.toUpperCase()+']('+base()+x.id+'.'+ext+')').join(' · ')),
      tr('## Fit checks','## 各手順の確認事項'),...project.steps.map((s,i)=>'- ['+(progress().checkedSteps.includes(i+1)?'x':' ')+'] '+(i+1)+'. ['+s.title+']('+online()+'#step-'+(i+1)+') — '+s.check+' ['+drawing+']('+base()+localized(s.plate+'.svg')+')'),
      tr('## Open questions','## 実物で確認する点'),project.match,project.limits,
      tr('## Files','## ファイル'),...['guide.pdf','checklist.csv','connections.csv','template.pdf','kit.zip','print.zip'].map(x=>'['+x+']('+base()+localized(x)+')')]
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([out.join('\n\n')],{type:'text/markdown;charset=utf-8'}))
   a.download=project.slug+'-bench-list.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 function drawSheet(){
   const s=project.steps[index]
   $('planTitle').textContent=project.title+'  /  '+s.plate
   $('planImage').classList.remove('zoomed')
   $('planImage').src=project.diagrams[s.plate]
   $('gPlan').showModal()
 }
 const summary=()=>tr(missing().length+' essentials unchecked','未確認の必須品 '+missing().length+'点')
 const stepLabel=n=>tr('Step '+n,'手順'+n)
 function stepHTML(){
    const p=project,s=p.steps[index],saved=progress()
    const tools=s.tools.map(id=>p.tools[id][0]),parts=s.parts.map(id=>p.parts[id][1])
    const count=stepItems().filter(x=>!x.optional&&!saved.packed.includes(x.key)).length
    const tag=(name,values)=>values.length?'<p><small>'+name+'</small><br>'+esc(values.join(' · '))+'</p>':''
    return '<small>'+tr('STEP ','手順')+pad(index+1)+' / '+p.steps.length+' &nbsp; · &nbsp; '+tr(saved.checkedSteps.length+' CHECKED',saved.checkedSteps.length+'件確認済み')+'</small><div id="bars">'+
      p.steps.map((a,i)=>'<button class="'+(index===i?'active ':'')+(saved.checkedSteps.includes(i+1)?'checked':'')+'" data-stage="'+i+'" title="'+esc(a.title)+'" aria-label="'+esc(stepLabel(i+1)+' · '+a.title)+'"'+(index===i?' aria-current="step"':'')+'></button>').join('')+
      '</div><h2 id="stepTitle">'+esc(s.title)+'</h2><button id="packStep">'+(count?tr(count+' unchecked for this step','この手順で未確認のもの '+count+'点'):tr('Step supplies checked','必要なものは確認済み'))+' →</button>'+
      (p.slug==='twin-arm-table'&&index===0?'<p>'+tr('The two followers are on the bench. The two teaching arms use a separate table.','作業台に置くのはフォロワー2台です。操作用のリーダー2台は別の台に固定します。')+'</p>':'')+
      tag(tr('PARTS','部品'),parts)+tag(tr('TOOLS','工具'),tools)+
      '<ol>'+s.actions.map(a=>'<li>'+esc(a)+'</li>').join('')+'</ol>'+
      '<div id="gcheck"><small>'+tr('CHECK BEFORE MOVING ON','次に進む前に')+'</small><p>'+esc(s.check)+'</p></div>'+
      '<div class="links"><button id="drawing">'+drawing+' ⤢</button>'+s.files.map(n=>file(n)).join('')+(s.link?link(s.link[1],s.link[0]):'')+link(viewer()+'#step-'+(index+1),tr('Original 3D step','この工程を3Dで開く'))+'</div>'
 }
 function checklist(){
   const items=inventory()
   const needed=new Set(stepItems().map(r=>r.key))
   items.sort((a,b)=>Number(needed.has(b.key))-Number(needed.has(a.key)))
   const list=type=>items.filter(r=>r.key.startsWith(type)).map(r=>
     '<label><input type="checkbox" data-item="'+esc(r.key)+'" '+(progress().packed.includes(r.key)?'checked':'')+'><span>'+
       (needed.has(r.key)?'<small>'+tr('STEP ','手順')+pad(index+1)+'</small><br>':'')+
       '<b>'+esc([r.qty,r.label].filter(Boolean).join(' · '))+(r.optional&&r.qty!=='任意'?tr(' (optional)','（任意）'):'')+'</b><br>'+esc(r.description)+(r.url?' '+link(r.url,source):'')+'</span></label>').join('')
   const step=pad(index+1)
   return '<small>'+tr('PARTS &amp; TOOLS','部品と工具')+'</small><h2 id="missing" role="status">'+summary()+'</h2><p>'+
      tr('Step '+step+' items appear first. Check what you have, then take the remaining list to the bench.',
         '手順'+step+'で使うものを先に表示しています。手元にあるものにチェックを付け、残りをリストで確認しましょう。')+'</p>'+
      '<button id="makeList">'+tr('Download bench list ↓','準備リストを保存 ↓')+'</button><button id="fieldPack">'+tr('Offline build pack ↓','オフライン用ZIP ↓')+'</button>'+
      '<h3>'+tr('Parts','部品')+'</h3>'+list('part/')+'<h3>'+tr('Tools','工具')+'</h3>'+list('tool/')+
      '<div class="links">'+file('checklist.csv',tr('Checklist','準備リストCSV'))+file('connections.csv',tr('Connections','接続表CSV'))+'</div>'
 }
 function printHTML(){
   return '<small>'+tr('FABRICATION','3Dプリント')+'</small><h2>'+tr('Print and check','造形と寸法の確認')+'</h2><p>'+esc(project.match)+'</p>'+
      '<div class="links">'+file('print.zip',tr('All print files','造形データ一式'))+file('template.pdf',tr('A4 template','A4型紙（英語）'))+'</div>'+
      project.prints.map(x=>'<article data-print="'+esc(x.id)+'"><h3>'+esc(x.quantity)+' × '+esc(x.copy[0])+'</h3><p>'+esc(settings(x))+'</p><p>'+esc(x.copy[1])+'</p>'+
        '<p><small>'+tr('FIT CHECK','仮合わせ')+'</small><br>'+esc(x.copy[2])+'</p><div class="links">'+['3mf','stl','step'].map(ext=>file(x.id+'.'+ext,ext.toUpperCase())).join('')+'</div></article>').join('')+
      '<p>'+tr('Reference slices only. No physical print has been checked.','スライス設定は参考値です。実際に造形した部品では未検証です。')+'</p>'
 }
 function testHTML(){
    return '<small>'+tr('SIMULATION &nbsp; / &nbsp; UNBUILT','シミュレーション　/　実機未製作')+'</small><h2>'+tr('Try the experiment','動きを試す')+'</h2>'+
    link(viewer()+'#simulate',tr('Open simulation','シミュレーションを開く'),'id="simulation"')+
    (project.slug==='tracking-camera'?'<p>'+tr('Run the cube tracking experiment in Studio. The results below come from the published guide.','Studioでキューブを追う実験を試せます。以下は公開ガイドの結果です。')+'</p>':
      '<p>'+tr('Runs in the online simulator. The results below come from the published guide.','オンラインのシミュレーターを使います。以下は公開ガイドの結果です。')+'</p>')+
    project.results.map(([name,result,description])=>'<article><small>'+esc(name)+'</small><h3>'+esc(result)+'</h3><p>'+esc(description)+'</p></article>').join('')+
    '<h3>'+tr('What remains untested','未検証の点')+'</h3><p>'+esc(project.limits)+'</p><p>'+esc(project.scope)+'</p>'+
    '<div class="links">'+file('demo.mp4',tr('Film','動画'))+file('guide.pdf',tr('Full PDF','製作ガイド（日本語PDF）'))+'</div>'+
    '<details><summary>'+tr('Sources and notices','出典と注意事項（原文）')+'</summary><p lang="en" style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(project.notices)+'</p></details>'
 }
 function update(){
   const checked=progress().checkedSteps.includes(index+1)
   document.querySelectorAll('[data-pane]').forEach(b=>{
     const active=pane===b.dataset.pane
     b.classList.toggle('on',active);b.setAttribute('aria-pressed',String(active))
   })
   $('stepNav').hidden=pane!=='step';$('gPrev').disabled=index===0
   $('done').textContent=checked?tr('✓ Checked','✓ 確認済み'):tr('Check step','確認する')
   $('done').classList.toggle('on',checked);$('done').setAttribute('aria-pressed',String(checked))
   $('gNext').textContent=index===9?tr('Test →','実験へ →'):tr('Next →','次へ →')
   area.innerHTML=({step:stepHTML,kit:checklist,print:printHTML,test:testHTML})[pane]()
   if(pane==='test'&&project.slug==='tracking-camera'){const a=$('simulation');a.textContent=tr('Run on the bench','Studioで試す');a.onclick=e=>{e.preventDefault();$('tracker').click();$('livePT').click()}}
   area.scrollTop=0
 }
 function chooseStep(i){
   if(!model)return
   index=Math.max(0,Math.min(9,i))
   if(progress().last!==index){progress().last=index;saveProgress(project.slug,{last:index})}
   full=false;separate=false;pane='step';update();pose()
 }
 function close(){
   if(!on)return
   seq++;on=false;guide.hidden=$('objects').hidden=$('scope').hidden=true
   document.body.classList.remove('inGuide','work');$('guides').classList.remove('on')
   if(model)model.visible=false
   for(const [p,v]of hidden)p.visible=v
   hidden.clear();cam.clearViewOffset();finish();dirty()
 }
 async function launch([slug,i]=[]){
   const p=bySlug(slug)||docs[0]
   if(!on){
      start();on=true
      for(const o of props){
        if(['kindle','board','robot'].includes(o.kind)||Math.abs(o.root.position.x)<.435&&Math.abs(o.root.position.z)<.285&&o.root.position.y<.36){
          hidden.set(o.root,o.root.visible);o.root.visible=false
        }
      }
   }
   document.body.classList.add('inGuide','work');$('guides').classList.add('on')
   guide.hidden=false;$('objects').hidden=$('scope').hidden=true
   if(model)model.visible=false
   model=null;project=p;guide.dataset.model=''
   const ticket=++seq
   $('projectTitle').textContent=p.title;$('thumb').src=p.image;$('hardware').textContent=p.subject
   $('sourceGuide').href=online();$('fullKit').href=base()+'kit.zip'
   area.textContent=tr('Placing parts on the bench…','作業台に部品を並べています…')
   $('stepNav').hidden=true
   if(!all.has(p.slug))all.set(p.slug,read(p).catch(e=>{all.delete(p.slug);throw e}))
   try{
     const obj=await all.get(p.slug)
     if(seq!==ticket)return
     model=obj;model.visible=true
     const initial=/^([1-9]|10)$/.test(i||'')?Number(i)-1:progress().last
     chooseStep(initial)
     $('scope').hidden=$('objects').hidden=false;guide.dataset.model=p.slug
     report('open',p.slug)
   }catch(e){if(seq!==ticket)return;report('error',p.slug);area.textContent=tr('Model unavailable. '+e.message,'モデルを読み込めませんでした。作品を選び直すか、下のガイドを開いてください。');console.error(e)}
 }
 $('guides').onclick=()=>$('chooser').showModal()
 $('choose').onclick=()=>$('chooser').showModal();$('dismiss').onclick=()=>$('chooser').close()
 $('choices').innerHTML=docs.map(p=>{
   const label=tr(p.steps.length+' STEPS  ·  '+p.prints.length+(p.prints.length>1?' DESIGNS':' DESIGN'),
     '全'+p.steps.length+'手順 · 造形'+p.prints.length+'種')
   return '<button data-slug="'+esc(p.slug)+'"><img loading="lazy" src="'+esc(p.image)+'" alt=""><b>'+esc(p.title)+'</b><small>'+label+'</small></button>'
 }).join('')
 $('choices').onclick=e=>{const el=e.target.closest('[data-slug]');if(el){$('chooser').close();launch([el.dataset.slug])}}
 $('kitchenProject').onclick=()=>{$('chooser').close();$('build').click()}
 $('whole').onclick=()=>{full=!full;pose()};$('separate').onclick=()=>{separate=!separate;pose()};$('frame').onclick=frame
 $('sections').onclick=e=>{if(e.target.dataset.pane&&model){pane=e.target.dataset.pane;update()}}
 $('gPrev').onclick=()=>chooseStep(index-1)
 $('gNext').onclick=()=>{if(index<9)chooseStep(index+1);else{pane='test';update()}}
 $('done').onclick=()=>{
   const checks=progress().checkedSteps
   toggle('checkedSteps',index+1);update()
   if(checks.includes(index+1))report('check',project.slug,index+1)
   if(checks.length===project.steps.length)report('checklist',project.slug)
 }
 area.onclick=e=>{if(e.target.dataset.local)oneFile(project,e.target.dataset.local);if(e.target.id==='fieldPack')pack(project);if(e.target.hasAttribute('data-stage'))chooseStep(+e.target.dataset.stage);if(e.target.id==='drawing')drawSheet();if(e.target.id==='packStep'){pane='kit';update()}if(e.target.id==='makeList')saveList()}
 area.onchange=e=>{if(e.target.dataset.item){toggle('packed',e.target.dataset.item);$('missing').textContent=summary()}}
 $('sheetBtn').onclick=drawSheet;$('closeDrawing').onclick=()=>$('gPlan').close();$('planImage').onclick=()=>$('planImage').classList.toggle('zoomed')
 $('handoff').onclick=()=>{
    const doc={slug:project.slug,project:project.title,guide:online(),revision:'b7ec7a7',...progress(),resumeStep:index+1,physicallyVerified:false,
      progressSource:tr('Self-reported checklist in a digital prototype','デジタル試作のチェックリスト（自己申告）'),inventory:inventory(),missing:missing(),steps:project.steps.map((s,i)=>({...s,step:i+1,drawing:base()+localized(s.plate+'.svg'),files:s.files.map(f=>base()+localized(f))})),
      print:project.prints,sources:project.sources,simulations:project.results,limitations:project.limits,
      downloads:['guide.pdf','template.pdf','kit.zip','print.zip','connections.csv','checklist.csv'].map(n=>base()+localized(n))}
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));a.download=project.slug+'-build-plan.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)
 }
 async function tracking(){
   const p=bySlug("tracking-camera")
   if(!all.has(p.slug))all.set(p.slug,read(p).catch(e=>{all.delete(p.slug);throw e}))
   return {doc:p,object:(await all.get(p.slug)).clone(true)}
 }
 return {launch,close,frame,active:()=>on,bounds,tracking,pack,oneFile}
}
