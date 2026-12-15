// Run against a production build using an isolated Chrome process. No login or hardware required.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict'),fs=require('node:fs')
const origin=process.env.ORIGIN||'http://127.0.0.1:4389'
const folder=process.env.STUDIO_QA||'/tmp/studio-checks'
fs.mkdirSync(folder,{recursive:true})
;(async()=>{
 const {unzipSync,strFromU8}=await import('three/addons/libs/fflate.module.js')
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
 try{
 const p=await b.newPage({viewport:{width:1350,height:830},acceptDownloads:true})
 const errors=[],models=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,160))})
 p.on('response',r=>{if(r.url().includes('/model.bin'))models.push(new URL(r.url()).pathname)
 if(r.url().startsWith(origin)&&r.status()>=400)console.log(r.status(),new URL(r.url()).pathname)})
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,180))})
 const f=p.frameLocator('iframe[title^=Hackshop]')
 const wait=async s=>f.locator(s).waitFor({state:'visible',timeout:45000})
 const tap=async id=>f.locator('#'+id).click({timeout:20000})
 const snap=async name=>{await p.waitForTimeout(320);await p.screenshot({path:folder+'/'+name+'.jpg',quality:85})}
 const checkPage=async path=>{await p.goto(origin+path,{waitUntil:'domcontentloaded'});await p.locator('iframe[aria-hidden="false"]').waitFor({timeout:65000})}
 const dl=async(id,name)=>{
   const event=p.waitForEvent('download',{timeout:25000});await tap(id);const file=await event
   assert.match(file.suggestedFilename(),/\.zip$/)
   const pack=folder+'/'+name+'.zip'
   await file.saveAs(pack)
   const entries=unzipSync(new Uint8Array(fs.readFileSync(pack)))
   const how=strFromU8(entries['START-HERE.md'])
   assert.equal(how.match(/^### [0-9]+\. /gm)?.length,10,'Expected ten separate headings in '+name)
   const plan=JSON.parse(strFromU8(entries['plan.json']))
   assert.equal(plan.project,name)
   assert.equal(plan.physicalTest,false)
   assert.ok(entries['guide.pdf'].length>1000 && entries['print.zip'].length>1000)
   if(name==='tracking-camera')assert.equal(JSON.parse(strFromU8(entries['simulation.json'])).passed,true)
 }
 await checkPage('/studio')
 await wait('#ptBadge:text-is("TRACKING")')
 assert.deepEqual(models,['/robot-guides/tracking-camera/model.bin'])
 console.log('Tracker ready, only the selected model loaded')
 await snap('start')
 await tap('sweepPT')
 await p.waitForFunction(()=>Math.abs(parseFloat(document.querySelector('iframe').contentDocument.querySelector('#ptYaw').textContent))>9,null,{timeout:25000})
 await tap('sweepPT');await snap('sweep');await tap('dock')
 await tap('buildPT')
 for(const i of [0,1,2]){
   assert.ok(await f.locator('#nextPT').isDisabled())
   await tap('seatPT');await tap('nextPT')
 }
 await tap('ribbonPT');await tap('panOne');await tap('tiltTwo')
 assert.ok(await f.locator('#nextPT').isDisabled())
 await tap('panTwo');await tap('tiltOne');await tap('nextPT')
 await tap('planPT');await f.locator('#ptDiagram').evaluate(im=>im.decode());await tap('closePT')
 await tap('seatPT');await tap('nextPT');await tap('loadPT');await tap('nextPT')
 await wait('#ptBadge:text-is("LOCKED")');await tap('followPT');await tap('sweepPT');await wait('#ptTip:has-text("PASS")')
 await tap('sweepPT');await dl('ptPack','tracking-camera')
 console.log('PASS assembly gates, wiring, drawing, simulated tracker, sweep and ZIP')
 for(const slug of ['voice-assistant','twin-arm-table','camera-rover']){
   await tap('guides');await f.locator('[data-slug="'+slug+'"]').click()
   await wait('#fieldGuide[data-model="'+slug+'"]')
   await f.locator('[data-pane="kit"]').click()
   await dl('fieldPack',slug);console.log('PASS',slug)
 }
 await tap('build');await wait('#buildPanel[data-step=identify]')
 await tap('phys');await tap('drop');await tap('renders');await f.locator('#plate').evaluate(im=>im.decode())
 console.log('PASS calendar, physics and stills')
 await p.setViewportSize({width:390,height:796})
 await checkPage('/studio#assemble');await wait('#seatPT');await snap('mobile')
 await p.reload({waitUntil:'domcontentloaded'});await wait('#seatPT')
 await p.locator('iframe[aria-hidden="false"]').waitFor({timeout:65000})
 assert.ok(await f.locator('#ptPanel').evaluate(el=>el.getBoundingClientRect().right<=innerWidth))
 assert.deepEqual(errors,[])
 console.log('PASS calendar, physics, renders and phone-size direct assembly link')
 }catch(e){console.error(e);process.exitCode=1}finally{await b.close()}
})()
