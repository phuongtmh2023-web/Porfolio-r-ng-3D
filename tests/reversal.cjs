const {chromium}=require('playwright-core'),fs=require('fs'),os=require('os'),assert=require('assert/strict')
;(async()=>{
const {serve}=await import('../serve.mjs')
const tmp=fs.mkdtempSync(os.tmpdir()+'/lt-turn-')
const srv=await serve(0,tmp,'')
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-accelerated-2d-canvas','--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'no-preference'})
const errors=[]
p.on('pageerror',e=>errors.push(e.message.slice(0,300)))
p.on('console',e=>{if(e.type()==='error'||/Hero readiness|INVALID|Water pass unavailable/.test(e.text())){console.log('ERROR',e.text().slice(0,225));errors.push(e.text().slice(0,225))}})
p.setDefaultTimeout(165000)
const ready=i=>p.waitForFunction(i=>window.__lt?.world===i&&__lt.isFocused&&__lt.heroes.state==='INTERACTION_ENABLED'&&__lt.phase==='idle'&&document.querySelector('.pt-method button:not(:disabled):first-child')&&document.querySelector('.pt-info').dataset.target===String(i),i)
const select=async k=>p.evaluate(k=>document.querySelector('[data-slot="'+k+'"]').closest('button').click(),k)
try{
await p.goto('http://127.0.0.1:'+srv.address().port+'/',{waitUntil:'domcontentloaded'})
await ready(0)
const report=()=>p.evaluate(()=>{let s=__lt.stage;return {world:__lt.world,assets:Array.from(__lt.heroes.assets.keys()),gl:s.renderer.getContext().getError(),uuid:s.chest.root.uuid,geos:s.renderer.info.memory.geometries,tex:s.renderer.info.memory.textures,mode:document.querySelector('canvas[data-tide]')?.dataset.tide}})
console.log('START',await report())
const cdp=await p.context().newCDPSession(p)
const dest=process.env.QA_OUT
const frames=[]
if(dest){
 fs.mkdirSync(dest,{recursive:true})
 cdp.on('Page.screencastFrame',e=>{
   const filename='turn'+frames.length+'.jpg'
   frames.push({filename,t:e.metadata.timestamp})
   fs.writeFileSync(dest+'/'+filename,Buffer.from(e.data,'base64'))
   void cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})
 })
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:83,maxWidth:390,maxHeight:844})
}
await select(1);await p.waitForTimeout(90);await select(3);await p.waitForTimeout(85);await select(4);await ready(4)
const initial=await report();console.log('REVERSAL',JSON.stringify(initial))
const seen=new Map()
for(let k of [0,4,0,4,0,4]){
 await select(k);await ready(k)
 if(dest&&k===0&&!seen.size){
   await cdp.send('Page.stopScreencast')
   fs.writeFileSync(dest+'/turn.json',JSON.stringify(frames))
 }
 const data=await report();console.log('REVISIT',JSON.stringify(data))
 assert.equal(data.world,k);assert.equal(data.gl,0);assert.ok(data.assets.length<=2)
 if(seen.has(k))assert.equal(seen.get(k).uuid,data.uuid)
 seen.set(k,data)
}
assert.equal(initial.world,4)
assert.deepEqual(errors,[]);console.log('PASS')
}finally{await b.close();srv.closeAllConnections();await new Promise(r=>srv.close(r));fs.rmSync(tmp,{recursive:true,force:true})}
})()
