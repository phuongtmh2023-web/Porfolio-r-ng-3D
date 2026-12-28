import './lab.css'
import {spume} from './spume'
import * as T from 'three'
import {ocean,weather} from '../src/engine/ocean'
import {Spray,oceanVS,oceanFS} from '../src/engine3d/tide'
import {floor,ship} from './ship'

async function run(){
 const plate=new Image()
 plate.src='/images/world-1.webp'
 await plate.decode()
 const renderer=new T.WebGLRenderer({antialias:true})
 document.body.append(renderer.domElement)
 const camera=new T.PerspectiveCamera(52,1,.08,220)
 const scene=new T.Scene(),{root,light}=ship()
 const key=new T.DirectionalLight(0xffd29b,3.8)
 key.position.set(4,5,-6)
 key.castShadow=true
 Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.mapSize.setScalar(1024)
 key.shadow.normalBias=.01
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 scene.add(key,new T.HemisphereLight(0xe1edff,0xaa7951,1.75),root)
 // Only the far harbour is retained. The source rectangle ends above the handrail.
 const sky=new T.Texture(plate)
 sky.colorSpace=T.SRGBColorSpace;sky.needsUpdate=true
 scene.background=sky
 const canvas=document.createElement('canvas')
 canvas.width=128;canvas.height=96
 const ctx=canvas.getContext('2d')!
 // Open water between two posts, without a deck aperture.
 ctx.drawImage(plate,710,487,57,47,0,0,128,96)
 const surface=new T.CanvasTexture(canvas)
 surface.wrapS=surface.wrapT=T.MirroredRepeatWrapping
 const coverage=new T.DataTexture(new Uint8Array([255,255,0,255]),1,1)
 coverage.needsUpdate=true
 const u={
   spume:{value:spume()},surface:{value:surface},coverage:{value:coverage},waves:{value:ocean.waves},rings:{value:ocean.ripples},
   girth:{value:0},spine:{value:new Float32Array(28)},extent:{value:new T.Vector2()},
   crop:{value:new T.Vector4()},time:{value:0},moon:{value:0},eye:{value:2},density:{value:1},drift:{value:0},
   sun:{value:new T.Vector3(.79,6,.94)},deepColor:{value:new T.Color(.15,.28,.34)},lightColor:{value:new T.Color(1,.78,.53)}
 }
 const water=new T.Mesh(new T.PlaneGeometry(1,1,160,100),new T.ShaderMaterial({
   transparent:true,defines:{OPEN_SEA:1},uniforms:u,vertexShader:oceanVS,fragmentShader:oceanFS
 }))
 water.frustumCulled=false
 scene.add(water)
 const spray=new Spray(scene,u)
 function resize(){
   const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio,2)
   renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
   camera.aspect=w/h
   camera.fov=Math.min(54,Math.max(39,47/camera.aspect))
   camera.updateProjectionMatrix()
   const half=500*camera.aspect*Math.tan(camera.fov*Math.PI/360)
   u.extent.value.set(-half-48,half+48)
   u.density.value=dpr
   u.crop.value.set(0,1280,1/renderer.domElement.width,1/renderer.domElement.height)
   const width=Math.min(652,560*camera.aspect)
   const range=width/camera.aspect
   const edge=.5-.046/Math.tan(camera.fov*Math.PI/360)
   sky.repeat.set(width/1280,range/720)
   sky.offset.set((711-width*.5)/1280,(720-434-range*(1-edge))/720)
 }
 window.addEventListener('resize',resize);resize()
 let fixed=matchMedia('(prefers-reduced-motion: reduce)').matches,amount=+!fixed
 const move=document.querySelector('button#move')!
 function label(){move.textContent=fixed?'Cho tàu trôi':'Cố định tàu'}
 move.addEventListener('click',()=>{fixed=!fixed;label()});label()
 document.querySelector('#hit')!.addEventListener('click',()=>{
   ocean.hit(.78,2,.48);spray.emit(.78,2,3.3,62)
 })
 let outside=false
 const side=document.querySelector<HTMLButtonElement>('#side')!
 side.onclick=()=>{
   outside=!outside
   side.textContent=outside?'Về boong':'Sát mạn'
 }
 const cargo=document.querySelector<HTMLButtonElement>('#cargo')!
 cargo.onclick=async()=>{
   cargo.disabled=true
   const {Chest3D,CHEST_STYLES,DIM}=await import('../src/engine3d/chest')
   const chest=new Chest3D(CHEST_STYLES[0],0,true)
   chest.root.position.set(0,floor+DIM.FOOT,1.4)
   chest.root.rotation.y=-.24
   const bounce=new T.DirectionalLight(0xffdaae,2.36)
   bounce.position.set(-3,3,4)
   scene.add(bounce)
   root.add(chest.root);cargo.remove()
 }
 let last=0
 function render(ms:number){
   amount+=(+!fixed-amount)*(1-Math.exp(-Math.min(100,ms-last)/300));last=ms
   const b=ocean.advance(0,ms).hull
   root.position.y=amount*b.rise/6.6
   root.rotation.set(amount*b.pitch/19,0,-amount*b.bank/23)
   camera.position.set(0,2.25+root.position.y*.61,6)
   camera.rotation.set(-.12+.32*root.rotation.x,0,.53*root.rotation.z)
   light(ocean.seconds)
   u.time.value=ocean.seconds;u.drift.value=weather(0,ocean.seconds).drift
   if(outside){
     camera.position.set(.45,1.03,-3.04)
     camera.rotation.set(-.174,Math.PI,0,'YXZ')
   }else camera.rotation.order='YXZ'
   u.eye.value=camera.position.y
   spray.update(false)
   renderer.render(scene,camera)
   if(!document.body.dataset.ready)document.body.dataset.ready='sea'
   requestAnimationFrame(render)
 }
 requestAnimationFrame(render)
}
void run()
