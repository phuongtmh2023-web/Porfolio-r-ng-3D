import './lab.css'
import {motion} from '../src/components/LivingWorld'
import {horizon} from './horizon'
import {passage} from './passage'
import {spume} from './spume'
import * as T from 'three'
import {ocean,weather} from '../src/engine/ocean'
import {Spray,oceanVS,oceanFS} from '../src/engine3d/tide'
import {floor,ship} from './ship'

async function run(){
 const params=new URLSearchParams(location.search)
 const realm=document.querySelector<HTMLSelectElement>('#realm')!
 const world=[0,1,2,3,4].includes(Number(params.get('realm')))?Number(params.get('realm')):0
 realm.selectedIndex=world
 realm.onchange=()=>{params.set('realm',String(realm.selectedIndex));location.search=params.toString()}
 const cinema=document.querySelector<HTMLButtonElement>('#cinema')!
 cinema.onclick=()=>{
   const clean=document.body.classList.toggle('cinema')
   cinema.textContent=clean?'Hiện nút':'Ẩn nút'
 }
 window.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&document.body.classList.contains('cinema'))cinema.click()
 })
 const plate=new Image()
 plate.src=['/images/world-1.webp','/images/world-2.webp','/images/world-3.webp','/images/world-4.webp','/images/world-5.webp'][world]
 await plate.decode()
 const renderer=new T.WebGLRenderer({antialias:true})
 document.body.append(renderer.domElement)
 const camera=new T.PerspectiveCamera(52,1,.08,220)
 const scene=new T.Scene(),{root,light}=ship()
 const key=new T.DirectionalLight([0xffd29b,0xe1fff2,0xffdc95,0xff7c4d,0xaacaff][world],world===4?2.45:3.8)
 key.position.set(4,5,-6)
 key.castShadow=true
 Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.mapSize.setScalar(1024)
 key.shadow.normalBias=.01
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 scene.add(key,new T.HemisphereLight(0xe1edff,0xaa7951,world===4?.94:1.75),root)
 const sky=horizon(plate,world,motion)
 scene.background=sky.texture
 const canvas=document.createElement('canvas')
 canvas.width=128;canvas.height=96
 const ctx=canvas.getContext('2d')!
 // Open water between two posts, without a deck aperture.
 const [sx,sy,sw,sh]=[[710,490,54,44],[646,493,126,58],[876,518,29,38],[659,524,102,15],[435,436,96,63]][world]
 ctx.drawImage(plate,sx,sy,sw,sh,0,0,128,96)
 const surface=new T.CanvasTexture(canvas)
 surface.wrapS=surface.wrapT=T.MirroredRepeatWrapping
 const coverage=new T.DataTexture(new Uint8Array([255,255,0,255]),1,1)
 coverage.needsUpdate=true
 const u={
   seam:{value:0},coast:{value:sky.texture},spume:{value:spume()},surface:{value:surface},coverage:{value:coverage},waves:{value:ocean.waves},rings:{value:ocean.ripples},
   girth:{value:0},spine:{value:new Float32Array(28)},extent:{value:new T.Vector2()},
   crop:{value:new T.Vector4()},time:{value:0},moon:{value:+(world===4)},eye:{value:2},density:{value:1},drift:{value:0},
   sun:{value:new T.Vector3([.79,.38,.34,.7,.25][world],world===3?12:6,.94)},deepColor:{value:new T.Color([0x254355,0x28635b,0x285965,0x261923,0x0a2540][world]).convertLinearToSRGB()},lightColor:{value:new T.Color([0xffcf98,0xb4e8e0,0xffda8a,0xff6621,0x94c5ff][world]).convertLinearToSRGB()}
 }
 const water=new T.Mesh(new T.PlaneGeometry(1,1,160,100),new T.ShaderMaterial({
   transparent:true,defines:{OPEN_SEA:1},uniforms:u,vertexShader:oceanVS,fragmentShader:oceanFS
 }))
 water.frustumCulled=false;water.renderOrder=1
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
 }
 window.addEventListener('resize',resize);resize()
 let dirty=true,shadowTime=-1000,memberCount=-1,shadows=true
 const active=await passage(world,scene,u,spray,document.querySelector('output'))
 let paused=matchMedia('(prefers-reduced-motion: reduce)').matches
 const pause=document.querySelector<HTMLButtonElement>('#pause')!
 const updatePause=()=>{pause.textContent=paused?'Chạy':'Dừng'}
 pause.onclick=()=>{paused=!paused;updatePause()}
 updatePause()
 let fixed=matchMedia('(prefers-reduced-motion: reduce)').matches,amount=+!fixed
 document.addEventListener('click',()=>{dirty=true;shadows=true})
 window.addEventListener('resize',()=>{dirty=true})
 const move=document.querySelector('button#move')!
 function label(){move.textContent=fixed?'Cho tàu trôi':'Cố định tàu'}
 move.addEventListener('click',()=>{fixed=!fixed;label()});label()
 document.querySelector('#hit')!.addEventListener('click',()=>{
   ocean.hit(.78,2,.48);spray.emit(.78,2,3.3,62)
 })
 let outside=false,watching=false,down=false,canopy=false
 const watch=document.querySelector<HTMLButtonElement>('#watch')!
 const forest=document.querySelector<HTMLButtonElement>('#canopy')!
 forest.hidden=world!==1
 function observe(flying=false){
   outside=false
   watching=!watching||canopy!==flying
   canopy=watching&&flying
   side.textContent='Sát mạn'
   watch.textContent=watching&&!canopy?'Về boong':world===1?'Anaconda':'Ngắm sinh vật'
   forest.textContent=canopy?'Về boong':'Chim rừng'
   if(watching)active.seek(canopy)
 }
 if(world===1)watch.textContent='Anaconda'
 watch.onclick=()=>observe(false)
 forest.onclick=()=>observe(true)
 const side=document.querySelector<HTMLButtonElement>('#side')!
 side.onclick=()=>{
   watching=false;canopy=false;forest.textContent='Chim rừng';watch.textContent=world===1?'Anaconda':'Ngắm sinh vật'
   outside=!outside
   side.textContent=outside?'Về boong':'Sát mạn'
 }
 const cargo=document.querySelector<HTMLButtonElement>('#cargo')!
 cargo.onclick=async()=>{
   cargo.disabled=true
   const {Chest3D,CHEST_STYLES,DIM}=await import('../src/engine3d/chest')
   const chest=new Chest3D(CHEST_STYLES[world],world,true)
   chest.root.position.set(0,floor+DIM.FOOT,1.4)
   chest.root.rotation.y=-.24
   const bounce=new T.DirectionalLight(0xffdaae,2.36)
   bounce.position.set(-3,3,4)
   scene.add(bounce)
   root.add(chest.root);cargo.remove();dirty=true;down=true
 }
 let last=0,clock=0
 ocean.advance(world,0)
 if(params.has('watch'))observe()
 const look=new T.Vector3()
 function render(ms:number){
   if(!dirty&&paused&&Math.abs(amount-(+!fixed))<.001){
     last=ms;requestAnimationFrame(render);return
   }
   dirty=false
   if(!paused)clock+=Math.min(100,ms-last)
   amount+=(+!fixed-amount)*(1-Math.exp(-Math.min(100,ms-last)/300));last=ms
   const b=ocean.advance(world,clock).hull
   active.update(false,false,canopy)
   root.position.y=amount*b.rise/6.6
   root.rotation.set(amount*b.pitch/19,0,-amount*b.bank/23)
   camera.position.set(0,(down?2.25:2.15)+root.position.y*.61,6)
   camera.rotation.set((down ? -.12 : world===4 ? .048 : world===3 ? .02 : -.052)+.32*root.rotation.x,0,.53*root.rotation.z)
   light(ocean.seconds)
   u.time.value=ocean.seconds;u.drift.value=weather(world,ocean.seconds).drift
   // A separate inspection view over open water. The deck and the
   // outboard views keep all foreground occluders and their shadows.
   root.visible=!watching
   // A rigid deck needs no new shadow map between small buoyancy changes.
   renderer.shadowMap.autoUpdate=false
   if(shadows||!fixed&&ms-shadowTime>130||root.children.length!==memberCount){
     renderer.shadowMap.needsUpdate=true
     shadowTime=ms;memberCount=root.children.length;shadows=false
   }
   if(watching){
     const f=active.focus
     const marine=!canopy&&(world===1||world===4)
     const distance=(canopy?3.65:world===1?3.85:world===4?9.6:world===3?12:7)*Math.max(1,.86/camera.aspect)
     if(marine){
       camera.position.set(f.x-.22*distance,1.06+distance*.067,f.z+distance)
       look.set(f.x,.13,f.z)
     }else{
       camera.position.set(f.x+distance*.37,f.y+.8,f.z+distance)
       look.copy(f)
     }
     camera.rotation.order='YXZ'
     camera.lookAt(look)
   }else if(outside){
     camera.position.set(.45,1.03,-3.04)
     camera.rotation.set(-.174,Math.PI,0,'YXZ')
   }else camera.rotation.order='YXZ'
   // Keep the projected grid over both the fixed rail and an observer
   // following a swimmer, even when the creature is far off centre.
   const half=500*camera.aspect*Math.tan(camera.fov*Math.PI/360)
   const wide=watching?Math.max(half+340,Math.abs(active.focus.x)*500/Math.max(4,6-active.focus.z)+half+220):half+48
   u.extent.value.set(-wide,wide)
   u.seam.value=outside?0:sky.update(camera,ocean.seconds)
   u.eye.value=camera.position.y
   spray.update(false)
   renderer.render(scene,camera)
   document.body.dataset.view=watching?'watch':outside?'side':'deck'
   if(!document.body.dataset.ready)document.body.dataset.ready='sea'
   requestAnimationFrame(render)
 }
 requestAnimationFrame(render)
}
void run()
