// Run with Node 24, playwright-core on NODE_PATH and CHROME_BIN set to Chrome.
// Arguments: built checkout, world index, label, optional artifact directory.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright-core')
const [checkout,slot='1',label='current',dest='inspection']=process.argv.slice(2)
const i=Number(slot)
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'treasure-browser-'))
fs.mkdirSync(dest,{recursive:true})
const output=name=>path.join(dest,label+'-'+i+'-'+name)
const args=['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-accelerated-2d-canvas','--disable-gpu-compositing']
const errors=[]
const pct=(a,k)=>Math.round(a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*k)-1]*10)/10
function summarize(samples,phase){
 const frames=samples.filter(f=>f[0]===phase)
 assert.ok(frames.length>2,'missing '+phase)
 const dt=frames.slice(1).map((f,j)=>f[1]-frames[j][1])
 const gpu=frames.map(x=>x[7]).filter(x=>Number.isFinite(x)&&x>0)
 const max=k=>Math.max(...frames.map(f=>f[k]))
 return {frames:frames.length,fps:+(dt.length*1000/(frames.at(-1)[1]-frames[0][1])).toFixed(2),
   p95:pct(dt,.95),maxMs:pct(dt,1),over50:dt.filter(v=>v>50).length,
   cpuSubmitP95:pct(frames.map(f=>f[2]),.95),gpuP95:gpu.length?pct(gpu,.95):null,
   drawPeak:max(3),trianglesPeak:max(4),texturePeak:max(5),geometryPeak:max(6)}
}
async function measure(){
 const {serve}=await import(pathToFileURL(path.resolve(checkout,'serve.mjs')))
 const server=await serve(0,folder,'')
 let browser
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args})
  const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'no-preference'})
  p.setDefaultTimeout(900000)
  p.on('pageerror',e=>errors.push(e.message.slice(0,420)))
  p.on('console',e=>{if(/GL_INVALID|GL ERROR|WebGL: INVALID|CONTEXT_LOST|Framebuffer incomplete|Shader Error|Hero readiness/i.test(e.text()))errors.push(e.text().slice(0,500))})
  p.on('response',r=>{if(r.status()>=400)errors.push([new URL(r.url()).pathname,r.status()])})
  const ready=world=>p.waitForFunction(k=>window.__lt?.world===k&&__lt.isFocused&&__lt.heroes.state==='INTERACTION_ENABLED'&&__lt.phase==='idle'&&document.querySelector('.pt-method button:not(:disabled):first-child'),world)
  await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'})
  await ready(0)
  const device=await p.evaluate(()=>{
    const d=__lt,s=d.stage,r=s.renderer,g=r.getContext(),debug=g.getExtension('WEBGL_debug_renderer_info')
    const fn=s.render,ext=g.getExtension('EXT_disjoint_timer_query_webgl2'),pending=[]
    window.records=[];window.tasks=[]
    new PerformanceObserver(list=>{for(const e of list.getEntries())tasks.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true})
    r.info.autoReset=false
    s.render=function(...args){
      let q
      if(ext){
        const invalid=g.getParameter(ext.GPU_DISJOINT_EXT)
        while(pending.length&&(invalid||g.getQueryParameter(pending[0][0],g.QUERY_RESULT_AVAILABLE))){
          const [old,frame]=pending.shift()
          if(!invalid)frame[7]=g.getQueryParameter(old,g.QUERY_RESULT)/1e6
          g.deleteQuery(old)
        }
        if(pending.length<10){q=g.createQuery();g.beginQuery(ext.TIME_ELAPSED_EXT,q)}
      }
      r.info.reset()
      const start=performance.now(),v=fn.apply(this,args),cpu=performance.now()-start
      if(q)g.endQuery(ext.TIME_ELAPSED_EXT)
      const sample=[d.phase,start,cpu,r.info.render.calls,r.info.render.triangles,r.info.memory.textures,r.info.memory.geometries,null,d.state]
      records.push(sample);if(q)pending.push([q,sample])
      return v
    }
    return {gpu:debug?g.getParameter(debug.UNMASKED_RENDERER_WEBGL):null,quality:s.quality,buffer:[r.domElement.width,r.domElement.height],shadow:s.key.shadow.mapSize.x,boot:Math.round(performance.now())}
  })
  assert.equal(device.quality,'mobile');assert.deepEqual(device.buffer,[390,844])
  console.log('DEVICE',label,i,browser.version(),os.cpus()[0].model,JSON.stringify(device))
  await p.waitForTimeout(1200)
  // Observe actual UI mutation and the following animation frame separately
  // from full 3D readiness. Do not conflate these with input-to-photon time.
  await p.evaluate(k=>{
    window.chosen=performance.now()
    if(!k)return
    const el=document.querySelector('.pt-bottom')
    const observer=new MutationObserver(()=>{
      if(!el.querySelector('.preparing')&&!el.querySelector('[data-target="'+k+'"]'))return
      observer.disconnect();window.feedback=performance.now()-chosen
      requestAnimationFrame(()=>window.nextPaint=performance.now()-chosen)
    })
    observer.observe(el,{subtree:true,childList:true,attributes:true})
    document.querySelector('[data-slot="'+k+'"]').closest('button').click()
  },i)
  await ready(i)
  const transition=await p.evaluate(()=>({readyMs:Math.round(performance.now()-chosen),domMs:window.feedback??null,nextRaf:window.nextPaint??null,pose:[__lt.stage.cam.az,__lt.stage.cam.el,__lt.stage.cam.dist],hero:__lt.stage.chest.root.uuid}))
  console.log('SELECT',label,i,JSON.stringify(transition))
  await p.waitForTimeout(950)
  await p.screenshot({path:output('idle.jpg'),quality:90})
  await p.evaluate(()=>{records.length=0;document.querySelector('.pt-method button').click()})
  await p.waitForFunction(()=>__lt.phase==='reading'&&document.querySelector('.reader-hud')&&!__lt.book.busy)
  await p.waitForTimeout(400)
  await p.screenshot({path:output('book.jpg'),quality:88})
  const opened=await p.evaluate(()=>records)
  fs.writeFileSync(output('opened.json'),JSON.stringify({device,transition,opened}))
  console.log('OPEN',label,i,JSON.stringify(summarize(opened,'opening')))
  const click=sel=>p.evaluate(selector=>{
    const el=document.querySelector(selector)
    if(!el||el.disabled)throw Error(selector+' unavailable')
    el.click()
  },sel)
  const wait=fn=>p.waitForFunction(fn,null,{timeout:120000})
  try{
    await wait(()=>document.querySelector('.reader-hud > button:nth-of-type(2):not(:disabled)'))
    await click('.reader-hud > button:nth-of-type(2)')
    await wait(()=>__lt.book.t>=2&&!__lt.book.busy)
    await click('.zoom > button:last-child')
    await wait(()=>__lt.stage.optics.currentZoom>1.18)
    await click('.zoom > button:nth-child(2)')
    await wait(()=>__lt.stage.optics.currentZoom<1.01)
    await click('.reader-hud > button:first-child')
    await wait(()=>__lt.book.t===1&&!__lt.book.busy)
    console.log('READER',label,i,'next, zoom, reset, previous')
  }catch(e){errors.push('Reader '+e.message.slice(0,180))}
  await p.evaluate(()=>document.querySelector('.reader-hud > button:last-child').click())
  await ready(i)
  const result=await p.evaluate(()=>({samples:records,longTasks:tasks,gl:__lt.stage.renderer.getContext().getError(),hero:__lt.stage.chest.root.uuid,tie:__lt.book.strap,
    resources:performance.getEntriesByType('resource').map(r=>[r.name.split('/').at(-1).slice(0,75),r.startTime,r.duration,r.transferSize])}))
  const summary={label,i,chrome:browser.version(),device,transition,opening:summarize(result.samples,'opening'),closing:summarize(result.samples,'closing'),errors}
  fs.writeFileSync(output('frames.json'),JSON.stringify({...summary,...result}))
  console.log('RESULT',JSON.stringify(summary))
  assert.equal(result.hero,transition.hero);assert.equal(result.tie,0);assert.equal(result.gl,0);assert.deepEqual(errors,[])
 }finally{
  if(errors.length)console.error(errors.slice(0,4))
  await browser?.close();server.close();server.closeAllConnections()
  fs.rmSync(folder,{recursive:true,force:true})
 }
}
measure().catch(e=>{console.error(e);process.exitCode=1})
