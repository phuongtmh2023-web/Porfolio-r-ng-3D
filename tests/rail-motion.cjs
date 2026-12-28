// Deterministic browser capture, one real simulation/render step per frame.
// Intentionally isolate the background so the chest does not hide the posts.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict')
const dest=process.env.QA_OUT||'dist/rail'
fs.mkdirSync(dest,{recursive:true})
;(async()=>{
 const bundle=(await require('esbuild').build({stdin:{contents:`
 import {createRoot} from 'react-dom/client'
 import {useRef} from 'react'
 import {flushSync} from 'react-dom'
 import {LivingWorld} from './src/components/LivingWorld'
 import {ocean} from './src/engine/ocean'
 import {useDeckMotion} from './src/engine/seaMotion'
 import {seaPass} from './src/engine3d/tide'
 import {windowMatte} from './src/engine/shore'
 const root=createRoot(document.body)
 const director={current:null}
 function View({i}){
  const bg=useRef(null),rig=useRef(null)
  useDeckMotion(bg,rig,i,false,director)
  return <><div id="deck" ref={bg} className="absolute inset-0"><LivingWorld index={i} id={i+1} active reduced={false} quality="high"/></div><div ref={rig} id="rig"/></>
 }
 const jobs=new Map()
 let id=0,ms=performance.now()
 // Keep resize, load and animation on one timebase in software Chromium.
 Object.defineProperty(performance,'now',{value:()=>ms})
 window.requestAnimationFrame=cb=>{jobs.set(++id,cb);return id}
 window.cancelAnimationFrame=n=>jobs.delete(n)
 const layer=document.createElement('canvas'),final=document.createElement('canvas')
 layer.width=1280;layer.height=720;final.width=800;final.height=300
 const ctx=layer.getContext('2d',{willReadFrequently:true}),out=final.getContext('2d',{willReadFrequently:true})
 let ref,sea,fx,model,read,stencil,deck,rig,k,frame
 const left=[520,480,420,418,480],top=[330,386,390,370,400]
 window.preRoll=(count,n)=>{
   for(let i=0;i<count;i++){
     ocean.advance(i,ms)
     for(let j=0;j<n;j++){ms+=1000/24;ocean.advance(i,ms)}
   }
 }
 window.prepare=async i=>{
   k=i;frame=0
   flushSync(()=>root.render(<View key={k} i={i}/>))
   ref=document.images[0];await ref.decode()
   deck=document.querySelector('#deck');rig=document.querySelector('#rig')
   fx=document.querySelector('canvas[data-world-motion]')
   sea=seaPass().r.domElement
   read=document.createElement('canvas');read.width=1280;read.height=720
   model=read.getContext('2d',{willReadFrequently:true})
   stencil=windowMatte(ref,k).getContext('2d').getImageData(0,0,1280,720).data
 }
 window.capture=(audit,record)=>{
   ms+=1000/24
   const callbacks=Array.from(jobs.values());jobs.clear()
   callbacks.forEach(cb=>cb(ms))
   if(deck.style.transform!==rig.style.transform)throw Error('Rigid pose mismatch')
   ctx.drawImage(ref,0,0)
   ctx.drawImage(fx,0,0,1280,720)
   model.clearRect(0,0,1280,720)
   model.drawImage(sea,0,0,1280,720)
   ctx.drawImage(read,0,0)
   const matrix=new DOMMatrix(deck.style.transform)
   const x=left[k],y=top[k]
   out.setTransform(1,0,0,1,640-x,360-y)
   out.transform(matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f)
   out.scale(1.105,1.105)
   out.drawImage(layer,-640,-360)
   const data={angle:matrix.b,heave:matrix.f,frame:frame++}
   if(record)data.jpg=final.toDataURL('image/jpeg',.965).split(',')[1]
   if(audit){
     const rgba=model.getImageData(0,0,1280,720).data
     let missed=0,leak=0,open=0,x0=1280,x1=0,y0=720,y1=0
     for(let j=4*1280*380+3;j<rgba.length;j+=4){
       if(stencil[j]===255){open++;if(rgba[j]<250){
         missed++
         const x=(j>>2)%1280,y=Math.floor(j/5120)
         x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
       }}
       if(!stencil[j]&&rgba[j]===255)leak++
     }
     Object.assign(data,{open,missed,leak,box:[x0,y0,x1,y1],gl:sea.getContext('webgl2').getError(),width:sea.width,elapsed:Math.round(ms-seaPass().lastDraw),world:seaPass().world,actual:sea.dataset.realm,mounted:sea.isConnected,low:seaPass().low})
     if(frame===1){
       ctx.drawImage(ref,0,0)
       data.original=layer.toDataURL().split(',')[1]
       ctx.drawImage(read,0,0)
       data.fixed=layer.toDataURL().split(',')[1]
     }
   }
   return data
 }
 `,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}})).outputFiles[0].text
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-gpu-compositing','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
 try{
 const p=await b.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,100)))
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('unavailable'))errors.push(m.text().slice(0,130))})
 await p.setContent('<style>body{margin:0;overflow:hidden}.absolute{position:absolute}.inset-0{inset:0}.h-full{height:100%}.w-full{width:100%}.object-cover{object-fit:cover}</style>')
 const assets={}
 for(let j=1;j<=5;j++)assets['world-'+j+'.webp']='data:image/webp;base64,'+fs.readFileSync('public/images/world-'+j+'.webp','base64')
 await p.evaluate(assets=>window.treasureSnapshot={assets},assets)
 await p.addScriptTag({content:bundle})
 const frames=Number(process.env.FRAMES||120)
 if(process.env.START_AT)await p.evaluate(([k,n])=>preRoll(k,n),[Number(process.env.START_AT),frames])
 for(const w of process.argv[2]||'01234'){
   await p.evaluate(i=>prepare(i),+w)
   const rows=[]
   for(let j=0;j<frames;j++){
     const row=await p.evaluate(j=>capture(true,true),j)
     for(const [tag,file] of [['jpg',String(j).padStart(3,'0')+'.jpg'],['original','original.png'],['fixed','fixed.png']]){
       if(row[tag]){fs.writeFileSync(dest+'/'+w+'-'+file,Buffer.from(row[tag],'base64'));delete row[tag]}
     }
     rows.push(row)
     if(j===0)console.log(w,row.open,row.gl,errors.slice(0,1))
     if(row.open && (row.missed||row.leak||row.gl||row.elapsed||row.world!==+w))console.log('CHECK',w,j,row.missed,row.leak,row.elapsed,row.gl,row.box)
   }
   fs.writeFileSync(dest+'/'+w+'.json',JSON.stringify(rows))
   console.log('done',w,Math.min(...rows.map(v=>v.angle)),Math.max(...rows.map(v=>v.angle)))
   assert.deepEqual(errors,[])
   if(frames>=120)for(const key of ['heave','angle']){
     const values=rows.map(v=>v[key])
     assert.ok(Math.min(...values)<0&&Math.max(...values)>0,'Missing both sides of '+key)
   }
   assert.ok(rows.every(v=>v.open>0&&!v.missed&&!v.leak&&!v.elapsed&&!v.gl&&v.world===+w&&v.mounted))
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,380));process.exitCode=1})
