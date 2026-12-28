const {chromium}=require('playwright-core'),fs=require('fs'),esbuild=require('esbuild')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-accelerated-2d-canvas','--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
 try{
 const page=await browser.newPage({viewport:{width:850,height:480},offline:true,reducedMotion:'reduce'})
 page.on('pageerror',e=>console.log('ERROR',e.message.slice(0,240)))
 page.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,190))})
 await page.goto(require('url').pathToFileURL('dist/labs/creature-lab.html').href)
 await page.waitForSelector('body[data-ready]',{timeout:120000})
 await page.click('#head');await page.waitForTimeout(800)
 await page.screenshot({path:'dist/labs/head-still.jpg'})
 const download=page.waitForEvent('download',{timeout:120000})
 await page.click('#export')
 await (await download).saveAs('dist/labs/Anaconda-Pass.glb')
 const js=(await esbuild.build({stdin:{resolveDir:process.cwd(),contents:`import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";import * as T from "three";window.testAsset=async buffer=>{
 const gltf=await new GLTFLoader().parseAsync(buffer,""),o=gltf.scene.getObjectByName("Eunectes")
 const m=new T.AnimationMixer(gltf.scene);m.clipAction(gltf.animations[0]).play();m.setTime(1.5)
 const tongue=gltf.scene.getObjectByName("Tongue")
 const keys=tongue.geometry.morphAttributes.position
 if(keys.length!==25||!keys.some(k=>k.array.some((x,i)=>Math.abs(x-keys[0].array[i])>.01)))throw Error('Static or missing tongue')
 return [gltf.animations.length,gltf.animations[0].duration,o.geometry.attributes.position.count,o.morphTargetInfluences.length,o.morphTargetInfluences[12],o.material.map.image.width,!!o.material.normalMap,!!o.material.roughnessMap]
}`},bundle:true,write:false})).outputFiles[0].text
 await page.addScriptTag({content:js})
 await page.evaluate(()=>document.body.append(Object.assign(document.createElement('input'),{type:'file',id:'src'})))
 await page.setInputFiles('#src','dist/labs/Anaconda-Pass.glb')
 const a=await page.evaluate(async()=>testAsset(await document.querySelector('#src').files[0].arrayBuffer()))
 console.log('RELOAD',a)
 require('assert/strict').deepEqual(a,[1,3,16185,25,1,2048,true,true])
 }finally{await browser.close()}
})()
