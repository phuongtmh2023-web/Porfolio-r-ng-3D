// Measure the projected mask against the actual plate in the React background.
// No foreground rig or book is needed. The browser is offline throughout.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {build}=require('esbuild'),{chromium}=require('playwright-core')
const dest=process.env.QA_OUT||'dist/background'
fs.mkdirSync(dest,{recursive:true})
;(async()=>{
 const bundle=(await build({stdin:{contents:`
 import {createRoot} from 'react-dom/client'
 import {LivingWorld} from './src/components/LivingWorld'
 import {seaPass} from './src/engine3d/tide'
 const root=createRoot(document.body)
 window.show=i=>root.render([0,1,2,3,4].map(k=><div key={k} className="absolute inset-0" style={{opacity:+(k===i)}}><LivingWorld index={k} id={k+1} active={i===k} reduced/></div>))
 window.inspect=()=>{
  const pass=seaPass(),{r,u}=pass,c=r.domElement,img=document.images[pass.world]
  const rect=img.getBoundingClientRect(),box=c.getBoundingClientRect()
  const scale=Math.max(rect.width/1280,rect.height/720)
  const y=rect.top+(rect.height-720*scale)*.6
  const excess=1280*scale-rect.width
  const percent=[50,67,70.9,50,50][pass.world],vw=[0,11.6,16.5,0,0][pass.world]
  const x=rect.left-Math.max(excess/2,excess*percent/100-innerWidth*vw/100*rect.width/img.clientWidth)
  const dy=Math.max(...[430,510,550].map(v=>Math.abs(box.top+v*box.height/720-y-v*scale)))
  const dx=Math.abs(box.left-x-u.crop.value.x*scale)
  return {world:pass.world,dy,dx,span:u.crop.value.y,gl:r.getContext().getError()}
 }
 `,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}})).outputFiles[0].text
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
 try{
  const page=await b.newPage({viewport:{width:960,height:380},offline:true})
  const errors=[],rows=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,150)))
  page.on('console',s=>{if(s.type()==='error'||s.text().includes('Water pass unavailable'))errors.push(s.text().slice(0,200))})
  await page.setContent('<style>body{margin:0;overflow:hidden}.absolute{position:absolute}.inset-0{inset:0}.h-full{height:100%}.w-full{width:100%}.object-cover{object-fit:cover}</style>')
  const assets={}
  for(let j=1;j<=5;j++)assets['world-'+j+'.webp']='data:image/webp;base64,'+fs.readFileSync('public/images/world-'+j+'.webp','base64')
  await page.evaluate(assets=>window.treasureSnapshot={assets},assets)
  await page.addScriptTag({content:bundle})
  for(const [width,height] of [[960,380],[390,844],[960,540]]){
    await page.setViewportSize({width,height})
    for(const i of [0,1,2,3,4]){
     await page.evaluate(i=>show(i),i)
     await page.waitForFunction(i=>document.querySelector('canvas[data-tide]')&&inspect().world===i&&document.images[i].naturalWidth===1280,i,{timeout:60000})
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
     const sample=await page.evaluate(()=>inspect())
     rows.push({width,height,...sample})
     if(width===960&&height===380||i===1)await page.screenshot({path:dest+'/'+width+'x'+height+'-'+i+'.jpg',quality:91})
    }
  }
  console.log(JSON.stringify({rows,errors}))
  assert.deepEqual(errors,[])
  assert.ok(rows.every(r=>r.gl===0&&r.dy<1&&r.dx<1))
 }finally{await b.close()}
})()
