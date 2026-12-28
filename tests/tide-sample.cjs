// Actual frame submissions of a single LivingWorld, separate from chest and reader.
const {build}=require('esbuild'), {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
 try{
 for(const dir of process.argv.length>2?process.argv.slice(2):['.']){
   const source=(await build({stdin:{contents:`
   import {createRoot} from 'react-dom/client'
   import {LivingWorld} from './src/components/LivingWorld'
   import {seaPass} from './src/engine3d/tide'
   import {ocean} from './src/engine/ocean'
   const pass=seaPass(),r=pass.r
   const render=r.render.bind(r)
   window.stats=[]
   window.inspect=()=>({time:ocean.seconds,realm:r.domElement.dataset.realm,gl:r.getContext().getError()})
   r.render=(...args)=>{
     const start=performance.now()
     const output=render(...args)
     if(args[0]===pass.scene){
       const {calls,triangles}=r.info.render
       let rail
       if(r.domElement.dataset.realm){
         // Project the centre of the Emerald gatepost in the same
         // reference viewport as the photo. The sky and sea can roll.
         const {x,y}=pass.u.crop.value
         rail=[(838-x)/y,488/720]
       }else if(pass.vessel){
         const post=pass.vessel.root.getObjectByName('turned oak')
         const p=post.position.clone().set(.94,1.395,.39)
         p.applyMatrix4(post.matrixWorld).project(pass.camera)
         rail=[p.x,p.y]
       }
       stats.push([start,performance.now()-start,calls,triangles,r.domElement.width,r.domElement.height,rail])
     }
     return output
   }
   createRoot(document.body).render(<LivingWorld index={1} id={2} active reduced={false} quality="mobile"/>)
   `,loader:'tsx',resolveDir:path.resolve(dir)},bundle:true,write:false,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}})).outputFiles[0].text
   const page=await b.newPage({viewport:{width:390,height:844},offline:true,deviceScaleFactor:1})
   page.on('pageerror',e=>console.error(e.message.slice(0,150)))
   await page.setContent('<style>body{margin:0;overflow:hidden}.absolute{position:absolute}.inset-0{inset:0}.h-full{height:100%}.w-full{width:100%}.object-cover{object-fit:cover}</style>')
   await page.evaluate(data=>window.treasureSnapshot={assets:{'world-2.webp':data}},'data:image/webp;base64,'+fs.readFileSync('public/images/world-2.webp','base64'))
   await page.addScriptTag({content:source})
   await page.waitForFunction(()=>stats.length>=38,null,{timeout:120000})
   await page.evaluate(()=>stats.length=0)
   await page.waitForFunction(()=>stats.length>=25,null,{timeout:150000})
   const {info,samples}=await page.evaluate(()=>({info:inspect(),samples:stats.slice(0,25)}))
   const dt=samples.slice(1).map(([t],j)=>t-samples[j][0]),sorted=dt.slice().sort((a,b)=>a-b)
   const avg=idx=>samples.reduce((s,r)=>s+r[idx],0)/samples.length
   const range=idx=>{const a=samples.map(s=>s[6]?.[idx]??0);return Math.max(...a)-Math.min(...a)}
   console.log(JSON.stringify({dir,version:b.version(),info,dt,fps:24000/(samples.at(-1)[0]-samples[0][0]),p95:sorted[22],submit:avg(1),calls:avg(2),triangles:avg(3),size:samples.at(-1).slice(4,6),railNDC:samples[0][6]?[range(0),range(1)]:null}))
   if(info.gl||samples[0][6]&&Math.max(range(0),range(1))>1e-5)throw Error('GL error or rail drift')
   await page.close()
 }
 }finally{await b.close()}
})()
