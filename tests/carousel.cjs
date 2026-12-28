// Diagnostic latch on the book only. Timing is not a normal load benchmark.
const fs=require('node:fs'),os=require('node:os'),assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
;(async()=>{
 const {serve}=await import('../serve.mjs'),root=fs.mkdtempSync(os.tmpdir()+'/carousel-')
 const server=await serve(0,root,'')
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-accelerated-2d-canvas','--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
 const errors=[]
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'})
  p.setDefaultTimeout(180000)
  p.on('pageerror',e=>errors.push(e.message.slice(0,140)))
  const ready=i=>p.waitForFunction(i=>window.__lt?.isFocused&&__lt.world===i&&__lt.heroes.state==='INTERACTION_ENABLED'&&document.querySelector('.pt-method button:first-child:not(:disabled)'),i)
  await p.goto('http://127.0.0.1:'+server.address().port)
  await ready(0)
  await p.evaluate(()=>{
   const d=__lt,b=d.book,load=b.load,h=d.heroes,requireHero=h.require
   const latch=new Promise(r=>window.releaseBook=r)
   b.load=async function(...a){window.waiting=true;await latch;return load.apply(this,a)}
   h.require=async function(...a){const r=await requireHero.apply(this,a);window.rig=true;return r}
   document.querySelector('[data-slot="4"]').closest('button').click()
  })
  await p.waitForFunction(()=>window.waiting&&window.rig)
  const held=await p.waitForFunction(()=>__lt.world===4&&__lt.isFocused,null,{timeout:13000}).then(()=>true,()=>false)
  const state=await p.evaluate(()=>({world:__lt.world,selected:document.querySelector('[data-selected-chest]').dataset.slot,label:document.querySelector('.pt-info').innerText.split('\n')[0],button:document.querySelector('.pt-method button').disabled}))
  console.log('held',held,state)
  await p.evaluate(()=>window.releaseBook())
  await ready(4)
  console.log('released',await p.evaluate(()=>[__lt.world,__lt.book.arch.worldIdx,__lt.stage.chest.worldIdx]))
  assert.ok(held&&state.button&&state.selected==='4'&&state.label.includes('05'))
  assert.deepEqual(errors,[])
 }finally{await browser.close();server.closeAllConnections();server.close();fs.rmSync(root,{recursive:true,force:true})}
})()
