const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const esbuild=require('esbuild')
;(async()=>{
 const dir=process.env.LABS||'dist/labs'
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
 const errors=[]
 try{
 const js=(await esbuild.build({stdin:{resolveDir:process.cwd(),contents:`import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
 import {AnimationMixer} from 'three'
 window.verify=async file=>{
   const g=await new GLTFLoader().parseAsync(await file.arrayBuffer(),'')
   const m=new AnimationMixer(g.scene),clip=g.animations[0]
   m.clipAction(clip).play();m.setTime(1.5)
   let meshes=0,moving=0,vertices=0,pbr=0,keys=0
   g.scene.traverse(o=>{
     if(!o.isMesh)return
     const a=o.geometry.morphAttributes.position
     const mid=(a.length-1)/2
     if(![25,37,49].includes(a.length)||o.morphTargetInfluences[mid]!==1||!o.material.map)throw Error('missing keys or skin')
     if(a.some(v=>!v.array.every(Number.isFinite)))throw Error('nonfinite mesh')
     if(a[mid].array.some((x,i)=>Math.abs(x-a[0].array[i])>1e-4))moving++
     if(o.material.normalMap&&o.material.roughnessMap)pbr++
     keys=a.length;meshes++;vertices+=o.geometry.attributes.position.count
   })
   return {meshes,moving,vertices,pbr,keys,duration:clip.duration}
 }`},bundle:true,write:false})).outputFiles[0].text
 for(const [kind,n] of [['pterosaur',4],['whale',5],['eagle',8],['gull',7],['tropic',7]]){
   if(process.argv.length>2&&!process.argv.slice(2).includes(kind))continue
   const p=await b.newPage({viewport:{width:850,height:480},offline:true,reducedMotion:'reduce'})
   p.setDefaultTimeout(150000)
   p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,140))})
   await p.goto(pathToFileURL(dir+'/creature-lab.html').href+'?kind='+kind)
   await p.waitForSelector('body[data-ready]')
   const download=p.waitForEvent('download')
   await p.evaluate(()=>document.querySelector('#export').click())
   const file=dir+'/'+kind+'-pass.glb'
   await (await download).saveAs(file)
   await p.addScriptTag({content:js})
   await p.evaluate(()=>document.body.append(Object.assign(document.createElement('input'),{type:'file',id:'src'})))
   await p.setInputFiles('#src',file)
   const report=await p.evaluate(()=>verify(document.querySelector('#src').files[0]))
   console.log(kind,fs.statSync(file).size,report)
   assert.equal(report.duration,3);assert.ok(report.moving>=n)
   assert.equal(report.keys,kind==='whale'?25:kind==='gull'||kind==='tropic'?49:37)
   assert.ok(report.pbr>=report.meshes-1)
   await p.close()
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
