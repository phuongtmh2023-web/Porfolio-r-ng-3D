const {chromium}=require('playwright-core'),fs=require('fs'),os=require('os'),assert=require('assert/strict')
// Isolated frozen-pose test, never an animation FPS measurement.
// node tests/mobile-depth.cjs [01234] [inspection]
const [seq='01234',dest='inspection']=process.argv.slice(2)
fs.mkdirSync(dest,{recursive:true})
;(async()=>{
const {serve}=await import('../serve.mjs')
const tmp=fs.mkdtempSync(os.tmpdir()+'/lt-w25-')
const srv=await serve(0,tmp,'')
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-accelerated-2d-canvas','--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
p.on('pageerror',e=>console.log('error',e.message.slice(0,350)))
p.on('console',e=>{if(e.type()==='error'||e.text().includes('INVALID'))console.log(e.text().slice(0,230))})
p.setDefaultTimeout(260000)
const ready=i=>p.waitForFunction(i=>window.__lt&&__lt.world===i&&__lt.isFocused&&__lt.heroes.state==='INTERACTION_ENABLED'&&__lt.phase==='idle'&&document.querySelector('.pt-method button:not(:disabled):first-child'),i)
try{
await p.goto('http://127.0.0.1:'+srv.address().port+'/',{waitUntil:'domcontentloaded'})
await ready(0)
await p.evaluate(()=>{__lt.heroes.cancelWarm();__lt.heroes.predict=()=>{}})
for(const c of seq){
 const i=Number(c)
 if(i!==await p.evaluate(()=>__lt.world))await p.evaluate(i=>document.querySelector('[data-slot="'+i+'"]').closest('button').click(),i)
 await ready(i)
 const start=Date.now()
 const v=await p.evaluate(i=>{
   const d=__lt,s=d.stage,r=s.renderer,gl=r.getContext(),old=s.scene.userData.occlusion,o=s.prepass,draw=r.renderBufferDirect
   if(old||!o)throw Error('Unexpected mobile depth policy')
   const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
   let ref=null,rows=[]
   const drain=()=>gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   const metric={}
   let tag=''
   r.renderBufferDirect=function(cam,scene,g,m,obj,group){
     tag=m.isMeshDepthMaterial?'depth':m.isMeshDistanceMaterial?'point':m.transparent?'blend':'color'
     const t=r.info.render.triangles
     const res=draw.apply(this,arguments)
     let count=r.info.render.triangles-t
     if(count>0){let q=metric[tag]??=[0,0];q[0]++;q[1]+=count}
     return res
   }
   r.info.autoReset=false
   s.render();drain()
   for(const variant of [true,false,false,true]){
     for(const k of Object.keys(metric))delete metric[k]
     s.scene.userData.occlusion=variant?o:null
     r.info.reset()
     let a=performance.now()
     s.render()
     const cpu=performance.now()-a
     drain()
     const cost=performance.now()-a
     if(!ref)ref=pixels.slice()
     let diff=0,changes=0,delta=0
     for(let j=0;j<pixels.length;j++){const e=Math.abs(pixels[j]-ref[j]);if(e>0){changes++;delta+=e;diff=Math.max(diff,e)}}
     rows.push({variant,cost,cpu,calls:r.info.render.calls,tri:r.info.render.triangles,passes:{...metric},changes,max:diff,delta,gl:gl.getError()})
   }
   s.scene.userData.occlusion=old;r.renderBufferDirect=draw;r.info.autoReset=true
   return {i,rows,uuid:s.chest.root.uuid,quality:s.quality,canvas:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
 },i)
 fs.writeFileSync(dest+'/depth'+i+'.json',JSON.stringify(v))
 assert.equal(v.quality,'mobile')
 assert.deepEqual(v.canvas,[390,844])
 assert.ok(v.rows.every(a=>a.gl===0&&a.changes===0),'unexpected changed pixels or GL error at '+i)
 assert.ok(v.rows[0].tri>v.rows[1].tri&&v.rows[1].tri>0)
 console.log(i,Date.now()-start,JSON.stringify(v.rows.map(t=>[t.variant,Math.round(t.cost),t.tri,t.calls,t.changes,t.max,t.gl])),JSON.stringify(v.rows[0].passes))
}
} finally{await b.close();srv.closeAllConnections();await new Promise(resolve=>srv.close(resolve));fs.rmSync(tmp,{recursive:true,force:true})}
})()
