const {chromium}=require('playwright-core'),fs=require('fs'),os=require('os'),assert=require('assert/strict')
const mode=process.argv[2]||'reduce'
const path=(process.env.QA_OUT||'dist/qa')+'/'
fs.mkdirSync(path,{recursive:true})
;(async()=>{
const {serve}=await import(process.env.QA_SERVER||'../serve.mjs')
const tmp=fs.mkdtempSync(os.tmpdir()+'/lt-qa-')
const srv=await serve(0,tmp,'')
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-accelerated-2d-canvas','--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:mode})
const failures=[]
p.on('pageerror',e=>{console.log(e.message.slice(0,320));failures.push(e.message.slice(0,320))})
p.on('response',r=>{if(r.status()>=400)failures.push([new URL(r.url()).pathname,r.status()])})
p.on('console',m=>{if(m.type()==='error'||/Water pass unavailable|WebGL: INVALID/.test(m.text())){console.log(m.text().slice(0,300));failures.push(m.text().slice(0,300))}})
p.setDefaultTimeout(350000)
const shot=name=>p.screenshot({path:path+name+'.jpg',quality:90,timeout:90000})
const click=sel=>p.evaluate(sel=>{const btn=document.querySelector(sel);if(!btn||btn.disabled)throw Error(sel);btn.click()},sel)
const ready=i=>p.waitForFunction(i=>window.__lt&&__lt.world===i&&__lt.isFocused&&__lt.heroes.state==='INTERACTION_ENABLED'&&__lt.phase==='idle'&&document.querySelector('.pt-method button:not(:disabled):first-child'),i)
try{
 await p.goto('http://127.0.0.1:'+srv.address().port+'/')
 await ready(0)
 await p.evaluate(()=>{
  const d=window.__lt,h=d.heroes,s=d.stage
  window.events=[];window.long=[];window.frames=[];window.bytes=0;window.buffers=0
  const record=(name,t)=>events.push([name,Math.round(t),Math.round(performance.now()-window.start)])
  for(const [obj,key] of [[h,'require'],[h,'compile'],[d,'present'],[d.book,'load'],[s,'render'],[s,'useChest'],[d,'prepareArchive']]){
   const fn=obj[key]
   obj[key]=function(...args){
    const t=performance.now(),v=fn.apply(this,args)
    const finish=()=>record(key+(args[1]===true?'-book':''),performance.now()-t)
    if(v?.then)v.then(finish,finish)
    else finish()
    return v
   }
  }
  const g=s.renderer.getContext(),buffer=g.bufferData
  g.bufferData=function(...a){window.bytes+=a[1]?.byteLength||0;window.buffers++;return buffer.apply(this,a)}
  new PerformanceObserver(l=>{for(const e of l.getEntries())long.push(Math.round(e.duration))}).observe({type:'longtask'})
  function frame(){frames.push(performance.now()-start);if(!document.querySelector('.pt-method button:not(:disabled):first-child'))requestAnimationFrame(frame)}
  window.start=performance.now()
  document.querySelector('[data-slot="1"]').closest('button').click()
  requestAnimationFrame(frame)
 })
 await ready(1)
 const report=await p.evaluate(()=>{
   const s=__lt.stage,asset=__lt.heroes.assets.get(1),groups=[]
   s.chest.root.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry,v=g.userData.facing
    const bytes=a=>a?.array?.byteLength||0
    groups.push([o.material.name||o.name,g.attributes.position.count,g.index?.count,Math.round((Object.values(g.attributes).reduce((v,a)=>v+bytes(a),0)+[g.index,v?.eye,v?.sun,v?.raised,v?.raisedSun].reduce((v,a)=>v+bytes(a),0))/1024)])
   })
   const intervals=frames.map((t,i)=>t-(frames[i-1]||0)).sort((a,b)=>a-b)
   return {ready:Math.round(performance.now()-start),events,bytes,buffers,assetBytes:asset.bytes,long,raf:[frames.length,Math.round(intervals[Math.floor(.95*intervals.length)]),Math.round(intervals.at(-1))],render:s.renderer.info.render,groups:groups.sort((a,b)=>b[3]-a[3]).slice(0,10),gl:s.renderer.getContext().getError()}
 })
 console.log(JSON.stringify(report))
 assert.equal(report.gl,0)
 await shot('emerald')
 await p.evaluate(()=>{window.start=performance.now();document.querySelector('.pt-method button').click()})
 await p.waitForFunction(()=>__lt.phase==='reading'&&!__lt.book.busy)
 console.log('reading',await p.evaluate(()=>Math.round(performance.now()-start)))
 await shot('reading')
 console.log('readingCaptured',await p.evaluate(()=>Math.round(performance.now()-start)))
 await click('.reader-hud > button:last-child')
 await ready(1)
 assert.deepEqual(failures,[]);console.log('PASS')
}finally{await b.close();srv.closeAllConnections();await new Promise(r=>srv.close(r));fs.rmSync(tmp,{recursive:true,force:true})}
})()
