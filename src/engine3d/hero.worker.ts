import {facingIndices} from './facing'
import {indexBuffers} from './indexBuffers'
import * as T from 'three'
import {Chest3D,CHEST_STYLES} from './chest'

// Only the CPU constructor runs here. The WebGL context stays in Stage3D.
function build(i:number,hi:boolean){
 const chest=new Chest3D(CHEST_STYLES[i],i,hi)
 const transfers=new Set<ArrayBuffer>()
 const geometries:Record<string,ReturnType<typeof packGeo>>={}
 const materials:Record<string,ReturnType<typeof packMaterial>>={}
 const textures:Record<string,ReturnType<typeof packTexture>>={}
 function packTexture(t:T.Texture){
  const c=t.image as OffscreenCanvas
  const pixels=c.getContext('2d')!.getImageData(0,0,c.width,c.height)
  transfers.add(pixels.data.buffer as ArrayBuffer)
  const {name,wrapS,wrapT,magFilter,minFilter,anisotropy,colorSpace,flipY,generateMipmaps,rotation,channel}=t
  return {pixels,props:{name,wrapS,wrapT,magFilter,minFilter,anisotropy,colorSpace,flipY,generateMipmaps,rotation,channel},
    repeat:t.repeat.toArray(),offset:t.offset.toArray(),center:t.center.toArray()}
 }
 function packGeo(g:T.BufferGeometry,o:T.Mesh){
  indexBuffers(g)
  function attr(a:T.BufferAttribute){
   transfers.add(a.array.buffer as ArrayBuffer)
   return {array:a.array,size:a.itemSize,normalized:a.normalized}
  }
  const attrs=Object.entries(g.attributes).map(([k,a])=>({k,...attr(a as T.BufferAttribute)}))
  const facing=!Array.isArray(o.material)&&o.material.side===T.FrontSide?facingIndices(g,transfers,o.parent?.parent===chest.lidPivot):undefined
  return {facing,name:g.name,attrs,groups:g.groups,index:g.index?attr(g.index):null,range:g.drawRange}
 }
 function packMaterial(mat:T.Material){
  const maps:Record<string,string>={},colors:Record<string,number[]>={}
  const copy=mat.clone()
  for(const [k,v] of Object.entries(copy)){
   if(v?.isColor)colors[k]=v.toArray()
   if(v?.isTexture){
    textures[v.uuid]??=packTexture(v)
    maps[k]=v.uuid
    Reflect.set(copy,k,null)
   }
  }
  return {data:copy.toJSON(),maps,colors}
 }
 chest.root.updateMatrixWorld(true)
 chest.root.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  geometries[o.geometry.uuid]??=packGeo(o.geometry,o)
  for(const m of [o.material].flat())materials[m.uuid]??=packMaterial(m)
 })
 const packed:Record<string,string>={}
 const signals=new Set<string>()
 for(const {maps} of Object.values(materials)){
  const n=maps.normalMap,r=maps.roughnessMap
  if(!n||!r||packed[n])continue
  const a=textures[n],b=textures[r]
  const state=(t:typeof a)=>JSON.stringify([t.props.wrapS,t.props.wrapT,t.props.minFilter,t.props.magFilter,
   t.props.anisotropy,t.props.colorSpace,t.props.flipY,t.props.generateMipmaps,t.props.rotation,
   t.props.channel,t.offset,t.repeat,t.center,t.pixels.width,t.pixels.height])
  if(state(a)!==state(b)||a.props.colorSpace!==T.NoColorSpace)continue
  if(Object.values(materials).some(({maps:x})=>Object.entries(x).some(([key,id])=>
   id===n&&(key!=='normalMap'||x.roughnessMap!==r))))continue
  const d=a.pixels.data,g=b.pixels.data
  for(let j=3;j<d.length;j+=4)d[j]=g[j-2]
  packed[n]=r
  signals.add(r)
 }
 for(const {maps} of Object.values(materials)){
   if(packed[maps.normalMap])maps.roughnessMap=maps.normalMap
   for(const id of Object.values(maps))signals.delete(id)
 }
 for(const id of signals){
   transfers.delete(textures[id].pixels.data.buffer as ArrayBuffer)
   delete textures[id]
 }
 const refs:Record<string,string>={}
 for(const [key,o] of Object.entries(chest))if(o instanceof T.Object3D)refs[key]=o.uuid
 // Supplying the registries prevents Three from converting arrays to JSON or JPEG.
 const hierarchy=chest.root.toJSON({geometries,materials,textures,shapes:{},images:{},skeletons:{},animations:{},nodes:{}} as never).object
 return {packet:{i,refs,hierarchy,geometries,materials,textures,packed},transfers}
}
export type HeroPacket=ReturnType<typeof build>['packet']
self.onmessage=({data})=>{
 try{
  const {packet,transfers}=build(data.i,data.hi)
  self.postMessage(packet,{transfer:[...transfers]})
 }catch(e){self.postMessage({failure:String(e)})}
}
