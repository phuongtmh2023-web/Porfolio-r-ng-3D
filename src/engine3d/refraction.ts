import * as T from 'three'

const clusters=new WeakMap<T.BufferGeometry,{start:number,count:number,box:T.Box3}[]>()
// Refraction rays only touch a small part of the chest. Keep the original
// indices and submit contiguous intersecting spans, including every seam.
function partition(g:T.BufferGeometry){
 const pos=g.attributes.position,index=g.index?.array,n=index?.length??pos.count
 if(n<10000||clusters.has(g))return
 const ranges=[],point=new T.Vector3()
 for(let start=0;start<n;start+=576){
   const count=Math.min(576,n-start),box=new T.Box3()
   for(let k=start;k<start+count;k++)box.expandByPoint(point.fromBufferAttribute(pos,index?index[k]:k))
   ranges.push({start,count,box})
 }
 clusters.set(g,ranges)
}
const warmStones=new WeakSet<T.Mesh>()
const local=new T.Frustum(),clip=new T.Matrix4()
function intersecting(items:Item[],frontOnly:boolean,gem:T.Mesh){
 const result:Item[]=[]
 for(const item of items){
   const o=item.object
   // An opaque, bevelled setting backs the beryl. At front incidence
   // the only possible refracted hits are on the stone and its mount.
   if(frontOnly && (o.parent!==gem.parent || /Moss|bark|twill|burl/.test(o.name)))continue
   if(o.frustumCulled&&!frustum.intersectsObject(o))continue
   const parts=clusters.get(o.geometry)
   if(!parts||!o.frustumCulled||o.geometry.groups.length){result.push(item);continue}
   local.setFromProjectionMatrix(clip.multiplyMatrices(vp,o.matrixWorld))
   let span:{start:number,count:number}|undefined
   for(const part of parts){
     if(!local.intersectsBox(part.box))continue
     if(span&&part.start-span.start-span.count<=(frontOnly?1152:7168))span.count=part.start+part.count-span.start
     else{
       span={start:part.start,count:part.count}
       const draw={...item,group:span}
       result.push(draw)
     }
   }
 }
 return result
}

type Item={object:T.Mesh,material:T.MeshPhysicalMaterial}
const bounds=new T.Box3(), vp=new T.Matrix4(),crop=new T.Matrix4(),projection=new T.Matrix4(),frustum=new T.Frustum()
const tile={value:new T.Vector4(1,1,0,0)}, fullWidth={value:1}
export function prepareGems(root:T.Object3D){
 root.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  partition(o.geometry)
  for(const m of [o.material].flat())if(m.transmission>0){
   m.onBeforeCompile=(sh:T.WebGLProgramParametersWithUniforms)=>{
    sh.uniforms.frameToTile=tile
    sh.uniforms.sourceWidth=fullWidth
    sh.fragmentShader=sh.fragmentShader.replace('#include <transmission_pars_fragment>',
     'uniform vec4 frameToTile; uniform float sourceWidth;\n'+T.ShaderChunk.transmission_pars_fragment
     .replace('log2( transmissionSamplerSize.x )','log2( sourceWidth )')
     .replace('transmissionSamplerMap, fragCoord.xy, lod','transmissionSamplerMap, fragCoord.xy * frameToTile.xy + frameToTile.zw, lod'))
   }
  }
 })
}

// Render the physical transmission backplate at 1:1 pixels, cropped to the
// projected stone plus the maximum displacement of a refracted ray.
// Keep the original mip level, colour space, MSAA and full physical shader.
export function refractionTile(camera:T.PerspectiveCamera,opaque:Item[],glass:Item[],viewport:T.Vector4){
 const W=viewport.z,H=viewport.w
 fullWidth.value=W;tile.value.set(1,1,0,0)
 if(glass.length!==1 || !glass[0].material.name.endsWith('transparent crown'))return
 const {material,object}=glass[0]
 projection.copy(camera.projectionMatrix)
 vp.multiplyMatrices(projection,camera.matrixWorldInverse)
 bounds.setFromObject(object).expandByScalar(material.thickness*object.matrixWorld.getMaxScaleOnAxis()).applyMatrix4(vp)
 const px=(bounds.max.x-bounds.min.x)*W*.5,py=(bounds.max.y-bounds.min.y)*H*.5
 const w=Math.min(W,Math.max(128,Math.ceil((px+40)/128)*128)),h=Math.min(H,Math.max(128,Math.ceil((py+40)/128)*128))
 if(!Number.isFinite(w+h)||w*h>=W*H)return
 const x=Math.max(0,Math.min(W-w,Math.round(((bounds.max.x+bounds.min.x)*.5+1)*W*.5-w/2)))
 const y=Math.max(0,Math.min(H-h,Math.round(((bounds.max.y+bounds.min.y)*.5+1)*H*.5-h/2)))
 tile.value.set(W/w,H/h,-x/w,-y/h)
 crop.set(W/w,0,0,(W-2*x-w)/w, 0,H/h,0,(H-2*y-h)/h, 0,0,1,0, 0,0,0,1)
 camera.projectionMatrix.multiplyMatrices(crop,projection)
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 const toward=camera.position.clone().applyMatrix4(clip.copy(object.matrixWorld).invert()).normalize()
 // Let the very first pass warm materials used later at oblique angles.
 const front=warmStones.has(object)&&material.name.startsWith('beryl')&&toward.z>.84
 warmStones.add(object)
 const objects=intersecting(opaque,front,object)
 return {w,h,objects,restore(){
   camera.projectionMatrix.copy(projection)
   camera.projectionMatrixInverse.copy(projection).invert()
 }}
}
