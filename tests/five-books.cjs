const {chromium}=require('playwright-core'),fs=require('fs'),os=require('os'),assert=require('assert/strict')
const [seq='012340',mode='reduce']=process.argv.slice(2)
const path=(process.env.QA_OUT||'dist/qa')+'/'
fs.mkdirSync(path,{recursive:true})
;(async()=>{
const {serve}=await import('../serve.mjs')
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
 await p.addInitScript(()=>{
  window.tasks=[]
  new PerformanceObserver(l=>{for(const e of l.getEntries())tasks.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true})
  window.counts={}
  for(const k of ['compileShader','linkProgram','texSubImage2D','bufferData']){
    const gl=WebGL2RenderingContext.prototype,old=gl[k]
    gl[k]=function(...a){
      const count=counts[k]??=[0,0];count[0]++;if(k==='bufferData')count[1]+=a[1]?.byteLength||0
      return old.apply(this,a)
    }
  }
 })
 await p.goto('http://127.0.0.1:'+srv.address().port+'/',{waitUntil:'domcontentloaded'})
 await ready(0)
 console.log('ready',await p.evaluate(()=>[performance.now(),__lt.stage.quality,document.querySelector('[data-tide]')?.dataset.tide]))
 let done=new Set()
 for(let c of seq){
   const i=+c
   await p.evaluate(i=>{
     window.start=performance.now();window.feedback=null;window.next=null;window.counts={};window.tasks=[]
     if(__lt.world===i)return
     const el=document.querySelector('.pt-bottom')
     const mo=new MutationObserver(()=>{
      if(!el.querySelector('.preparing')&&!el.querySelector('[data-target="'+i+'"]'))return
      mo.disconnect();window.feedback=performance.now()-start
      requestAnimationFrame(()=>window.next=performance.now()-start)
     })
     mo.observe(el,{subtree:true,childList:true,attributes:true})
     document.querySelector('[data-slot="'+i+'"]').closest('button').click()
   },i)
   await ready(i)
   const stats=await p.evaluate(()=>({feedback,next,ready:Math.round(performance.now()-start),counts,tasks:tasks.length,heap:performance.memory?.usedJSHeapSize,gl:__lt.stage.renderer.getContext().getError(),mem:__lt.stage.renderer.info.memory,uuid:__lt.stage.chest.root.uuid,pose:[__lt.stage.cam.az,__lt.stage.cam.el,__lt.stage.cam.dist]}))
   console.log('SELECT',i,JSON.stringify(stats))
   if(done.has(c))continue
   done.add(c)
   await p.waitForFunction(i=>document.querySelector('canvas[data-tide]')?.dataset.realm===String(i),i)
   await shot('idle'+i)
   if(process.env.NO_OPEN)continue
   await click('.pt-method button')
   await p.waitForFunction(()=>__lt.phase==='reading'&&document.querySelector('.reader-hud')&&!__lt.book.busy)
   console.log('OPENED',i)
   await shot('book'+i)
   await click('.reader-hud > button:nth-of-type(2)')
   await p.waitForFunction(()=>__lt.book.t>=2&&!__lt.book.busy)
   await click('.zoom > button:last-child')
   await p.waitForFunction(()=>__lt.stage.optics.currentZoom>1.18)
   await click('.zoom > button:nth-child(2)')
   await p.waitForFunction(()=>__lt.stage.optics.currentZoom<1.01)
   await click('.reader-hud > button:first-child')
   await p.waitForFunction(()=>__lt.book.t===1&&!__lt.book.busy)
   console.log('TURN ZOOM RETURN',i)
   await click('.reader-hud > button:last-child')
   await ready(i)
   const result=await p.evaluate(()=>[__lt.stage.renderer.getContext().getError(),__lt.stage.chest.root.uuid,__lt.book.strap])
   console.log('CLOSED',i,result)
   assert.equal(result[0],0);assert.equal(result[1],stats.uuid);assert.equal(result[2],0)
 }
 console.log('done',failures);assert.deepEqual(failures,[])
} catch(e){console.log(String(e).slice(0,500));console.log((await p.locator('body').innerText()).slice(0,500));await shot('error');process.exitCode=1}
finally{await b.close();srv.closeAllConnections();await new Promise(r=>srv.close(r));fs.rmSync(tmp,{recursive:true,force:true})}
})()
