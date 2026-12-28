import './lab.css'
import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
import {ocean} from '../src/engine/ocean'
import {prepared,encounter,Flyer,Marine,type Kind} from '../src/engine3d/wildlife'
import {Anaconda} from './anaconda'

const select=document.querySelector('select')!
select.value=new URL(location.href).searchParams.get('kind')||'snake'
if(!select.value)select.value='snake'
const kind=select.value as Exclude<Kind,'fin'>
select.onchange=()=>location.search='?kind='+select.value
const world={snake:1,whale:4,eagle:2,pterosaur:3,gull:0,tropic:1}[kind]
const time=document.querySelector('input')!,status=document.querySelector('output')!
const camera=new T.PerspectiveCamera(37,1,.008,110)
const scene=new T.Scene()
const r=new T.WebGLRenderer({antialias:true})
r.setClearColor(0x273239)
document.body.append(r.domElement)
const orbit=new OrbitControls(camera,r.domElement)
orbit.enableDamping=true
orbit.autoRotate=true;orbit.autoRotateSpeed=1.36
const lamp=new T.DirectionalLight(0xfff6ed,2.76)
lamp.position.set(-3,5,3)
const bounce=new T.DirectionalLight(0xcce0ff,2.04)
bounce.position.set(2,2,-3)
scene.add(lamp,bounce,new T.HemisphereLight(0xf4f5ff,0xc9c4b5,1.48))
const light=document.querySelector<HTMLButtonElement>('#light')!
let local=false
light.onclick=()=>{
 local=!local
 lamp.color.setHex(local?[0xffbd7a,0xffedaa,0xffcc76,0xff8145,0x9ebaff][world]:0xfff6ed)
 r.setClearColor(local?[0x473328,0x152c28,0x392e21,0x351a1a,0x101b31][world]:0x273239)
 light.textContent=local?'Trung tính':'Ánh sáng cảnh'
}
const marine=kind==='snake'||kind==='whale'
const start=marine?kind==='snake'?8:8:0
const stop=marine?kind==='snake'?65:41:84
let t=marine?kind==='snake'?31:16:5
time.valueAsNumber=100*(t-start)/(stop-start)
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches
let close=false
const motion=document.querySelector<HTMLButtonElement>('#motion')!
function label(){motion.textContent=paused?'Chạy':'Dừng';orbit.autoRotate=!paused}
motion.onclick=()=>{paused=!paused;label()};label()
time.oninput=()=>{t=start+(stop-start)*time.valueAsNumber/100}
function frame(){
 const scale=Math.max(1,1/camera.aspect)
 const span=marine?1:.63
 if(close)camera.position.set(-.78,.34,.86).multiplyScalar(scale)
 else camera.position.set(-2,7.2,11.4).multiplyScalar(scale*span)
 orbit.target.set(0,0,0);orbit.update()
}
function resize(){
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 r.setPixelRatio(Math.min(devicePixelRatio,2));r.setSize(innerWidth,innerHeight,false);frame()
}
resize();window.addEventListener('resize',resize)
const head=document.querySelector<HTMLButtonElement>('#head')!
head.hidden=kind!=='snake'
head.onclick=()=>{close=!close;head.textContent=close?'Toàn thân':'Cận đầu';frame()}
const noop={emit(){}}
function startRig(){
 if(!prepared(kind)||kind==='whale'&&!prepared('fin')){setTimeout(startRig,18);return}
 const swimmer=marine?new Marine(kind==='snake',{}):null
 const bird=marine?null:new Flyer(kind,{})
 const snake=kind==='snake'?new Anaconda():null
 const asset=snake?snake.mesh:(swimmer||bird)!.group
 // Inspect uncut geometry without a screen mask, water tint or forced rim light.
 asset.traverse(o=>{
   if(o instanceof T.Mesh&&!snake){
     const old=o.material as T.MeshStandardMaterial
     o.material=new T.MeshStandardMaterial({map:old.map,normalMap:old.normalMap,roughness:marine?.47:.81,side:T.DoubleSide})
     old.dispose()
   }
 })
 // GLTFExporter bakes tangent handedness with drawImage. Give it a
 // drawable source once, retaining the unflipped data texture UVs.
 asset.traverse(o=>{
   if(!(o instanceof T.Mesh)||!o.material.normalMap?.isDataTexture)return
   const old=o.material.normalMap
   const {width,height,data}=old.image
   const canvas=document.createElement('canvas')
   canvas.width=width;canvas.height=height
   canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data),width,height),0,0)
   const map=new T.CanvasTexture(canvas)
   map.flipY=false;map.wrapT=old.wrapT;map.offset.copy(old.offset);map.repeat.copy(old.repeat)
   o.material.normalMap=map
 })
 scene.add(asset)
 const save=document.querySelector<HTMLButtonElement>('#export')!
 if(snake)save.textContent='GLB chuyển động'
 save.onclick=async()=>{
   paused=true;label();save.disabled=true
   let copy:T.Mesh|undefined
   const animations:T.AnimationClip[]=[]
   try{
     if(snake&&swimmer){
       // Bake a finite performance, not a reset-to-start loop. Each key is a
       // complete constrained pose. Reuse a single index, UV set and material.
       const material=snake.mesh.material.clone()
       material.metalnessMap=material.roughnessMap
       material.metalness=0
       const geometry=snake.mesh.geometry.clone()
       const positions:T.BufferAttribute[]=[],normals:T.BufferAttribute[]=[]
       const samples=25,times=[],weights=[]
       const from=Math.min(62,t)
       for(let j=0;j<samples;j++){
         const age=from+j/8
         const path=swimmer.pose(age,encounter(world,age).travel)
         snake.pose(path)
         const g=snake.mesh.geometry
         const v=g.getAttribute('position') as T.BufferAttribute
         const n=g.getAttribute('normal') as T.BufferAttribute
         positions.push(v.clone());normals.push(n.clone())
         times.push(j/8)
         for(let k=0;k<samples;k++)weights.push(+(k===j))
       }
       geometry.morphAttributes={position:positions,normal:normals}
       copy=new T.Mesh(geometry,material);copy.name='Eunectes'
       copy.position.copy(asset.position);copy.quaternion.copy(asset.quaternion)
       copy.morphTargetInfluences![0]=1
       const track=new T.NumberKeyframeTrack('Eunectes.morphTargetInfluences',times,weights)
       animations.push(new T.AnimationClip('Pass',3,[track]))
       snake.pose(swimmer.pose(t,encounter(world,t).travel))
     }
     const glb=await new GLTFExporter().parseAsync(copy||asset,{binary:true,animations})
     const link=document.createElement('a')
     link.download=kind+(snake?'-pass.glb':'-pose.glb')
     link.href=URL.createObjectURL(new Blob([glb as ArrayBuffer],{type:'model/gltf-binary'}))
     link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
   }finally{
     copy?.geometry.dispose()
     save.disabled=false
   }
 }
 let prev=0
 const center=new T.Vector3()
 function draw(ms:number){
   const dt=Math.min(.1,(ms-prev)/1000);prev=ms
   if(!paused){
     t+=dt;if(t>=stop)t=start
     time.valueAsNumber=100*(t-start)/(stop-start)
   }
   ocean.advance(world,1000*t)
   if(swimmer){
     const {state,travel}=encounter(world,t)
     const points=swimmer.pose(t,travel)
     if(snake)snake.pose(points)
     else swimmer.bendDry()
     center.set(0,0,0)
     if(close){
       center.copy(points[4])
       asset.rotation.y=Math.atan2(points[7].z-points[0].z,points[7].x-points[0].x)
       center.applyQuaternion(asset.quaternion)
     }else{
       asset.rotation.y=0
       for(const p of points)center.add(p)
       center.multiplyScalar(1/points.length)
     }
     asset.position.copy(center).negate()
     status.value=state+' · '+t.toFixed(1)+' s'
   }else{
     bird!.update(world,t,noop,-1e4,1e4)
     asset.position.set(0,0,0);asset.rotation.y=0
     status.value=kind+' · '+t.toFixed(1)+' s'
   }
   orbit.update(dt)
   r.render(scene,camera)
   if(!document.body.dataset.ready)document.body.dataset.ready=kind
   requestAnimationFrame(draw)
 }
 requestAnimationFrame(draw)
}
startRig()
