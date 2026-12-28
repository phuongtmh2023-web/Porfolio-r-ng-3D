import * as T from 'three'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'

// Bake local shape and the root motion separately. All moving parts use
// the same sample clock, even when the source rig is only used as a guide.
export async function exportPerformance(asset:T.Object3D,kind:string,age:number,end:number,pose:(t:number)=>void){
 const from=Math.min(end-3,age),root=new T.Group()
 root.name='Encounter'
 const fps=kind==='gull'||kind==='tropic'?16:kind==='eagle'||kind==='pterosaur'?12:8
 const samples=3*fps+1,times:number[]=[],weights:number[]=[],turn:number[]=[]
 const tracks:T.KeyframeTrack[]=[]
 const parts:{source:T.Mesh,mesh:T.Mesh,positions:T.BufferAttribute[],normals:T.BufferAttribute[]}[]=[]
 const initial=new T.Vector3()
 const previous=new T.Quaternion()
 try{
   for(let j=0;j<samples;j++){
     pose(from+j/fps)
     if(!j){
       initial.copy(asset.position)
       asset.traverse(o=>{
         if(!(o instanceof T.Mesh))return
         const material=o.material.clone()
         if(material.roughnessMap)material.metalnessMap=material.roughnessMap
         const mesh=new T.Mesh(o.geometry.clone(),material)
         mesh.name=kind==='snake'?(parts.length?'Tongue':'Eunectes'):kind+'_'+parts.length
         root.add(mesh)
         parts.push({source:o,mesh,positions:[],normals:[]})
       })
     }
     for(const {source,positions,normals} of parts){
       positions.push(source.geometry.attributes.position.clone())
       normals.push(source.geometry.attributes.normal.clone())
     }
     times.push(j/fps)
     for(let k=0;k<samples;k++)weights.push(+(k===j))
     const q=asset.quaternion,sign=previous.dot(q)<0?-1:1
     previous.set(q.x*sign,q.y*sign,q.z*sign,q.w*sign)
     previous.toArray(turn,j*4)
   }
   root.position.copy(initial);root.quaternion.fromArray(turn);root.scale.copy(asset.scale)
   tracks.push(
     new T.QuaternionKeyframeTrack('Encounter.quaternion',times,turn))
   for(const {mesh,positions,normals} of parts){
     mesh.geometry.morphAttributes={position:positions,normal:normals}
     mesh.updateMorphTargets()
     mesh.morphTargetInfluences![0]=1
     tracks.push(new T.NumberKeyframeTrack(mesh.name+'.morphTargetInfluences',times,weights))
   }
   const animations=[new T.AnimationClip('Pass',3,tracks)]
   return await new GLTFExporter().parseAsync(root,{binary:true,animations}) as ArrayBuffer
 }finally{
   pose(age)
   for(const {mesh} of parts){mesh.geometry.dispose();[mesh.material].flat().forEach(m=>m.dispose())}
 }
}
