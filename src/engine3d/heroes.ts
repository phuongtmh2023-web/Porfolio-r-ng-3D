import {packedFinish} from './visibility'
import {bindFacing} from './facing'
import * as T from 'three'
import {CHEST_STYLES,Chest3D} from './chest'
import type {HeroPacket} from './hero.worker'
import type {Stage3D} from './stage'
import {archiveForWorld} from '../content/archives'

function restore(p:HeroPacket){
 const geos:Record<string,T.BufferGeometry>={},materials:Record<string,T.Material>={},textures:Record<string,T.Texture>={}
 for(const [id,t] of Object.entries(p.textures)){
  const {width,height,data}=t.pixels
  const map=new T.DataTexture(new Uint8Array(data.buffer,data.byteOffset,data.length),width,height)
  map.needsUpdate=true
  Object.assign(map,t.props,{uuid:id})
  map.offset.fromArray(t.offset);map.repeat.fromArray(t.repeat);map.center.fromArray(t.center)
  textures[id]=map
 }
 const loader=new T.MaterialLoader()
 for(const [id,m] of Object.entries(p.materials)){
  const mat=loader.parse(m.data)
  if(p.packed[m.maps.normalMap])packedFinish(mat)
  for(const [k,uuid] of Object.entries(m.maps))Reflect.set(mat,k,textures[uuid])
  for(const [k,rgb] of Object.entries(m.colors))Reflect.get(mat,k).fromArray(rgb)
  Object.assign(mat,{uuid:id});materials[id]=mat
 }
 for(const [id,d] of Object.entries(p.geometries)){
  const g=geos[id]=new T.BufferGeometry()
  Object.assign(g,{name:d.name,uuid:id,groups:d.groups,drawRange:d.range})
  if(d.index)g.setIndex(new T.BufferAttribute(d.index.array,1))
  bindFacing(g,d.facing)
  for(const a of d.attrs)g.setAttribute(a.k,new T.BufferAttribute(a.array,a.size,a.normalized))
 }
 const root=new T.ObjectLoader().parseObject(p.hierarchy,geos,materials,{})
 const nodes=new Map<string,T.Object3D>();root.traverse(o=>nodes.set(o.uuid,o))
 const ch=Object.create(Chest3D.prototype) as Chest3D
 Object.assign(ch,{worldIdx:p.i,style:CHEST_STYLES[p.i],disposables:[],lidAngle:0,dialGrp:new T.Group(),mats:{all:Object.values(materials),pbrs:[]}})
 for(const [k,id] of Object.entries(p.refs))if(nodes.has(id))Reflect.set(ch,k,nodes.get(id))
 root.userData.builtBy='worker'
 return ch
}
function inventory(ch:Chest3D){
 const geometry=new Set<T.BufferGeometry>(),material=new Set<T.Material>(),maps=new Set<T.Texture>()
 let bytes=0
 ch.root.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  if(!o.geometry.attributes.position?.count)throw Error('Missing vertices')
  geometry.add(o.geometry)
  for(const m of [o.material].flat()){
   if(!m?.isMaterial)throw Error('Missing finish')
   material.add(m)
   for(const v of Object.values(m) as T.Texture[])if(v?.isTexture)maps.add(v)
  }
 })
 for(const g of geometry){
  for(const a of Object.values(g.attributes))bytes+=a.array.byteLength
  bytes+=g.index?.array.byteLength||0
  const v=g.userData.facing
  if(v)bytes+=(v.eye?.array.byteLength||0)+(v.sun?.array.byteLength||0)+(v.raised?.array.byteLength||0)+(v.raisedSun?.array.byteLength||0)
 }
 for(const t of maps){
  const bitmap=t.image as HTMLCanvasElement
  if(!bitmap?.width||!bitmap?.height)throw Error('Incomplete texture')
  bytes+=bitmap.width*bitmap.height*16/3
 }
 const rig=[ch.body,ch.lidPivot,ch.lockPivot,ch.boltPart,ch.contents,ch.bookSlot,ch.innerLight,ch.leftHandle,ch.rightHandle]
 if(!rig.every(o=>o&&ch.root.getObjectById(o.id)===o)||!geometry.size||!maps.size)throw Error('Incomplete rig')
 return {ch,geometry,material,maps,rig,bytes,archive:archiveForWorld(ch.worldIdx).id,master:'treasure-'+ch.worldIdx,peripheral:'/images/slot-'+ch.worldIdx+'.webp'}
}
type Entry=ReturnType<typeof inventory>
function heroWorker(){
 return window.treasureSnapshot
  ?new Worker(window.treasureSnapshot.worker)
  :new Worker(new URL('./hero.worker.ts',import.meta.url),{type:'module'})
}
let initial:{worker:Worker,result:Promise<HeroPacket|null>}|undefined
export function startHero(){
 if(initial||typeof OffscreenCanvas==='undefined')return
 try{
  const worker=heroWorker()
  const result=new Promise<HeroPacket|null>(resolve=>{
    worker.onmessage=e=>resolve(e.data?.failure?null:e.data)
    worker.onerror=e=>{e.preventDefault();resolve(null)}
    worker.onmessageerror=()=>resolve(null)
    worker.postMessage({i:0,hi:true})
  })
  initial={worker,result}
 }catch{/* The renderer retains its synchronous fallback. */}
}
export function cancelHero(){initial?.worker.terminate();initial=undefined}

export class PersistentHeroAssetManager{
 state='LOADING'
 readonly assets=new Map<number,Entry>()
 private readonly small=((navigator as Navigator&{deviceMemory?:number}).deviceMemory??8)<=4||innerWidth<769
 private readonly cap=this.small?2:3
 private readonly budget=(this.small?155:370)*1024*1024
 private worker?:Worker
 private job?:{i:number,promise:Promise<Entry>,stop:()=>void}
 private pending:number[]=[]
 private disposed=false
 private locked?:Entry
 constructor(private st:Stage3D){}
 private trim(target:number){
  let bytes=0
  this.assets.forEach(e=>bytes+=e.bytes)
  for(const [k,e] of this.assets){
   if(this.assets.size<=this.cap&&bytes<=this.budget)break
   if(k===target||e===this.locked||this.st.chest===e.ch)continue
   this.drop(e);this.assets.delete(k);bytes-=e.bytes
  }
 }
 private drop(e:Entry){
  e.ch.innerLight.shadow.dispose()
  e.geometry.forEach(g=>g.dispose());e.material.forEach(m=>m.dispose());e.maps.forEach(t=>t.dispose())
  this.st.releaseEnvironment(e.ch.worldIdx)
 }
 get(i:number){
  const e=this.assets.get(i)
  if(!e||this.locked&&this.locked!==e)throw Error('Hero not staged')
  return e.ch
 }
 private load(i:number,urgent:boolean):Promise<Entry>{
  const existing=this.assets.get(i)
  if(existing){this.assets.delete(i);this.assets.set(i,existing);return Promise.resolve(existing)}
  if(this.job?.i===i)return this.job.promise
  if(this.job)this.job.stop()
  let stop:()=>void=()=>{}
  const promise:Promise<Entry>=new Promise<Entry>((resolve,reject)=>{
   let done=false
   const finish=(ch:Chest3D)=>{
    if(done||this.disposed)return
    const entry=inventory(ch)
    done=true;this.assets.set(i,entry);this.trim(i);resolve(entry)
   }
   const fallback=(reason:unknown)=>{
    if(done)return
    this.worker?.terminate();this.worker=undefined
    if(!urgent){reject(reason);return}
    console.warn('Hero worker unavailable. Using original constructor.',String(reason))
    try{finish(new Chest3D(CHEST_STYLES[i],i,true))}catch(e){reject(e)}
   }
   stop=()=>{if(done)return;done=true;this.worker?.terminate();this.worker=undefined;reject(new DOMException('Superseded','AbortError'))}
   try{
    if(typeof OffscreenCanvas==='undefined')throw Error('Canvas')
    if(initial&&i===0){
      this.worker=initial.worker
      void initial.result.then(packet=>{
        if(done)return
        try{if(!packet)throw Error('Initial worker unavailable');finish(restore(packet))}catch(err){fallback(err)}
      })
      initial=undefined
      return
    }
    cancelHero()
    const w=this.worker??=heroWorker()
    w.onerror=e=>{e.preventDefault();fallback(e.message)}
    w.onmessage=e=>{
     if(done)return
     try{if(e.data.failure)throw Error(e.data.failure);finish(restore(e.data))}catch(err){fallback(err)}
    }
    w.postMessage({i,hi:true})
   }catch(e){fallback(e)}
  }).finally(()=>{if(this.job?.promise===promise)this.job=undefined})
  this.job={i,promise,stop}
  return promise
 }
 async require(i:number){
  this.pending=[];this.state='PREPARING'
  if(this.job&&this.job.i!==i)this.job.stop()
  try{return await this.load(i,true)}
  catch(e){if(e instanceof DOMException)throw e;return this.load(i,true)}
 }
 async compile(i:number){
  const e=this.assets.get(i)!
  const st=this.st,r=st.renderer
  for(const m of e.material){
   const p=m as T.MeshStandardMaterial
   if(p.map&&p.isMeshStandardMaterial&&(!p.normalMap||!p.roughnessMap))throw Error('Missing PBR channels '+m.name)
  }
  for(const t of e.maps)r.initTexture(t)
  // Initialize cover, page and binding maps even on currently hidden leaves.
  const warm=new Set<T.Texture>()
  st.book.group.traverse(o=>{
    if(o instanceof T.Mesh)for(const m of [o.material].flat())
      for(const t of [m.map,m.normalMap,m.roughnessMap])if(t)warm.add(t)
  })
  warm.forEach(t=>r.initTexture(t))
  const lights=new T.Scene()
  lights.environment=st.prepareEnvironment(i)
  lights.add(st.key.clone(),st.rim.clone(),st.fill.clone(),st.read.clone(),st.readFill.clone(),e.ch.innerLight.clone())
  const group=new T.Group()
  // Target scene models the live lighting even when a previous hero is still displayed.
  group.children=[...e.ch.root.children.filter(o=>o!==e.ch.innerLight),st.book.group]
  await r.compileAsync(group,st.camera,lights)
  group.children=[]
  if(r.getContext().isContextLost())throw Error('WebGL unavailable')
 }
 reveal(i:number){
  const st=this.st,e=this.assets.get(i)
  if(!e||e.ch!==st.chest||!st.scene.environment||!st.key.shadow.map||!st.renderer.info.render.triangles||st.renderer.getContext().isContextLost())throw Error('Incomplete render')
  // Release the previous hero after the swap on narrow screens. Otherwise
  // two full sets of textures, geometry and the speculative worker compete
  // with the active Emerald render for memory.
  if(this.small&&i===1){
    for(const [k,old] of this.assets)if(k!==i&&old!==this.locked){this.drop(old);this.assets.delete(k)}
    if(!this.job){this.worker?.terminate();this.worker=undefined}
  }
  this.state='HERO_READY'
  st.canvas.dataset.hero=String(i)
 }
 predict(i:number,direction=1){
  if((this.small&&i===1)||this.disposed||this.locked||this.state!=='INTERACTION_ENABLED'||typeof OffscreenCanvas==='undefined')return
  this.pending=[(i+5+direction)%5,...(this.small?[]:[(i+5-direction)%5])].filter(n=>!this.assets.has(n))
  this.pump()
 }
 private pump(){
  if(!this.pending.length||this.job||this.disposed||this.locked||this.state!=='INTERACTION_ENABLED')return
  const i=this.pending.shift()!
  void this.load(i,false).then(()=>this.pump(),()=>{})
 }
 hint(i:number){
  if(this.state!=='INTERACTION_ENABLED'||this.locked||this.assets.has(i)||this.small)return
  this.pending=[i,...this.pending.filter(n=>n!==i)];this.pump()
 }
 lock(i:number){
  if(this.state!=='INTERACTION_ENABLED'||this.st.chest!==this.get(i))return false
  this.locked=this.assets.get(i);this.state='LOCKED';this.pending=[];this.job?.stop();return true
 }
 unlock(){this.locked=undefined;this.state='INTERACTION_ENABLED'}
 dispose(){
  this.disposed=true;this.job?.stop();this.worker?.terminate()
  this.assets.forEach(e=>this.drop(e));this.assets.clear()
 }
}
