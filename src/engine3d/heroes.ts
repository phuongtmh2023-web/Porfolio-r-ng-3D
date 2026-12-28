import {prepareGems} from './refraction'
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
// Warm the exact buffers the selected model will use. No preview geometry or
// off-screen scene render. The generator holds references only for one job.
type WarmRenderer=T.WebGLRenderer&{warmAttribute?:(g:T.BufferGeometry,a:T.BufferAttribute|T.InterleavedBufferAttribute,element:boolean)=>void}
function* vertexJobs(renderer:WarmRenderer,e:Entry){
 if(!renderer.warmAttribute)return
 for(const g of e.geometry){
   for(const a of Object.values(g.attributes)){
     renderer.warmAttribute(g,a,false)
     yield a.array.byteLength
   }
   const v=g.userData.facing
   for(const a of [g.index,v?.eye,v?.sun,v?.raised,v?.raisedSun]){
     if(!a)continue
     renderer.warmAttribute(g,a,true)
     yield a.array.byteLength
   }
 }
}
function uploadBatch(jobs:Generator<number>,ms:number){
 const start=performance.now()
 let bytes=0
 do{
   const job=jobs.next()
   if(job.done)return true
   bytes+=job.value
 }while(bytes<6*1024*1024&&performance.now()-start<ms)
 return false
}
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
 private readonly memory=(navigator as Navigator&{deviceMemory?:number}).deviceMemory??4
 private readonly small=this.memory<=4||innerWidth<769
 private idle=0
 private warmToken=0
 private cancelWarm(){
   this.warmToken++
   window.clearTimeout(this.idle)
   this.pending=[]
 }
 private schedule(task:()=>void,ms:number){
   const token=this.warmToken
   this.idle=window.setTimeout(()=>{
     const run=()=>{if(token===this.warmToken&&!this.disposed&&!document.hidden&&!this.locked&&this.state==='INTERACTION_ENABLED')task()}
     if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:800})
     else run()
   },ms)
 }
 private readonly cap=this.small?2:3
 private readonly budget=(this.memory<=2?130:this.small?182:330)*1024*1024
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
  this.cancelWarm();this.state='PREPARING'
  if(this.job&&this.job.i!==i)this.job.stop()
  try{return await this.load(i,true)}
  catch(e){if(e instanceof DOMException)throw e;return this.load(i,true)}
 }
 async compile(i:number,bookOnly=false){
  const e=this.assets.get(i)!
  const st=this.st,r=st.renderer
  if(!bookOnly){
    for(const m of e.material){
     const p=m as T.MeshStandardMaterial
     if(p.map&&p.isMeshStandardMaterial&&(!p.normalMap||!p.roughnessMap))throw Error('Missing PBR channels '+m.name)
    }
    prepareGems(e.ch.root)
    // Yield between upload batches on a cold switch. A superseded selection
    // cannot touch disposed geometries or publish its old camera pose.
    let start=performance.now()
    const token=this.warmToken
    for(const t of e.maps){
      if(this.disposed||this.assets.get(i)!==e||this.warmToken!==token)return
      r.initTexture(t)
      if(performance.now()-start>4){
        await new Promise<void>(resolve=>setTimeout(resolve,0))
        start=performance.now()
      }
    }
    if(this.disposed||this.assets.get(i)!==e||this.warmToken!==token)return
    if(st.chest&&st.chest!==e.ch){
      const jobs=vertexJobs(r,e)
      while(!uploadBatch(jobs,3)){
        await new Promise<void>(resolve=>setTimeout(resolve,0))
        if(this.disposed||this.assets.get(i)!==e||this.warmToken!==token)return
      }
    }
  }else{
    // Initialize cover, page and binding maps even on currently hidden leaves.
    const warm=new Set<T.Texture>()
    st.book.group.traverse(o=>{
      if(o instanceof T.Mesh)for(const m of [o.material].flat())
        for(const t of [m.map,m.normalMap,m.roughnessMap])if(t)warm.add(t)
    })
    warm.forEach(t=>r.initTexture(t))
  }
  const lights=new T.Scene()
  lights.environment=st.prepareEnvironment(i)
  lights.add(st.key.clone(),st.rim.clone(),st.fill.clone(),st.read.clone(),st.readFill.clone(),e.ch.innerLight.clone())
  const group=new T.Group()
  // Target scene models the live lighting even when a previous hero is still displayed.
  group.children=bookOnly?[st.book.group]:e.ch.root.children.filter(o=>o!==e.ch.innerLight)
  await r.compileAsync(group,st.camera,lights)
  group.children=[]
  if(r.getContext().isContextLost())throw Error('WebGL unavailable')
 }
 reveal(i:number){
  const st=this.st,e=this.assets.get(i)
  if(!e||e.ch!==st.chest||!st.scene.environment||!st.key.shadow.map||!st.renderer.info.render.triangles||st.renderer.getContext().isContextLost())throw Error('Incomplete render')
  this.trim(i)
  // A 1024 cube has six faces. Keep the rig, release its inactive point atlas.
  for(const old of this.assets.values())if(old!==e){
    const lamp=old.ch.innerLight.shadow
    if(lamp.map){lamp.dispose();lamp.map=null}
  }
  this.state='HERO_READY'
  st.canvas.dataset.hero=String(i)
 }
 predict(i:number,direction=1){
  if(this.disposed||this.locked||this.state!=='INTERACTION_ENABLED'||typeof OffscreenCanvas==='undefined')return
  this.cancelWarm()
  const ahead=(i+5+direction)%5
  this.pending=[ahead,(i+5-direction)%5].slice(0,this.cap-1).filter(n=>!this.assets.has(n))
  this.schedule(()=>{
    this.st.book.warmStock(archiveForWorld(ahead),this.st.quality)
    if(this.memory>2)this.pump()
  },450)
 }
 private pump(){
  if(!this.pending.length||this.job||this.disposed||this.locked||this.state!=='INTERACTION_ENABLED')return
  const i=this.pending.shift()!,token=this.warmToken
  void this.load(i,false).then(e=>{
    const valid=()=>token===this.warmToken&&this.assets.get(i)===e&&!this.locked&&!this.disposed
    if(!valid())return
    const textures=[...e.maps],jobs=vertexJobs(this.st.renderer,e)
    const step=()=>{
      if(!valid())return
      const t=performance.now(),r=this.st.renderer
      while(textures.length&&performance.now()-t<3)r.initTexture(textures.pop()!)
      if(textures.length||performance.now()-t>=3||!uploadBatch(jobs,2)){this.schedule(step,16);return}
      prepareGems(e.ch.root)
      this.schedule(()=>{
        if(!valid())return
        const lights=new T.Scene()
        lights.environment=this.st.prepareEnvironment(i)
        lights.add(this.st.key.clone(),this.st.rim.clone(),this.st.fill.clone(),this.st.read.clone(),this.st.readFill.clone(),e.ch.innerLight.clone())
        const group=new T.Group()
        group.children=e.ch.root.children.filter(o=>o!==e.ch.innerLight)
        void r.compileAsync(group,this.st.camera,lights).catch(()=>{}).finally(()=>{
          group.children=[]
          if(valid())this.schedule(()=>this.pump(),180)
        })
      },60)
    }
    this.schedule(step,50)
  },()=>{})
 }
 hint(i:number){
  if(this.state!=='INTERACTION_ENABLED'||this.locked||this.assets.has(i)||this.job?.i===i)return
  this.pending=[i];this.schedule(()=>this.pump(),90)
 }
 lock(i:number){
  if(this.state!=='INTERACTION_ENABLED'||this.st.chest!==this.get(i))return false
  this.locked=this.assets.get(i);this.state='LOCKED';this.cancelWarm();this.job?.stop();return true
 }
 unlock(){this.locked=undefined;this.state='INTERACTION_ENABLED'}
 dispose(){
  this.disposed=true;this.cancelWarm();this.job?.stop();this.worker?.terminate()
  this.assets.forEach(e=>this.drop(e));this.assets.clear()
 }
}
