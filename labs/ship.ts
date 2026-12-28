import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {makeWood,makeMetal,makeCloth} from '../src/engine3d/materials'
import {rail} from '../src/engine/ocean'

import {hawser,lantern} from './rigging'

export const floor=.56
export function ship(){
 const root=new T.Group()
 root.name='shipRoot'
 const oak=makeWood({size:512,dark:[26,16,12],light:[137,95,65],weather:.84,worn:.48,seed:430})
 const wood=new T.MeshStandardMaterial({...oak,roughness:.82})
 const bronze=new T.MeshStandardMaterial({...makeMetal('bronze',19,256),metalness:.62,roughness:.74})
 const iron=new T.MeshStandardMaterial({...makeMetal('iron',17,256),metalness:.47})
 const rope=new T.MeshStandardMaterial({...makeCloth([104,80,50],23),roughness:.96})
 function add(mesh:T.Mesh){
   mesh.castShadow=mesh.receiveShadow=true
   root.add(mesh)
 }
 const matrix=new T.Object3D()
 function repeat(name:string,geo:T.BufferGeometry,mat:T.Material,n:number,place:(j:number)=>void){
   const group=new T.InstancedMesh(geo,mat,n)
   group.name=name
   for(let j=0;j<n;j++){
     matrix.rotation.set(0,0,0);matrix.scale.setScalar(1)
     place(j);matrix.updateMatrix();group.setMatrixAt(j,matrix.matrix)
     group.setColorAt(j,new T.Color().setScalar(.67+.29*Math.sin(j*13.41)**2))
   }
   add(group)
 }
 // Continuous cambered timbers. Map grain by arc length, independently of viewport.
 function beam(y:number,width:number,height:number,mat:T.Material,batch=false){
   const g=new T.BoxGeometry(18,height,width,108,1,1)
   const a=g.attributes.position,uv=g.attributes.uv
   for(let i=0;i<a.count;i++){
     const x=a.getX(i)
     a.setZ(i,a.getZ(i)-rail(x)+width/2)
     uv.setX(i,uv.getX(i)*9)
   }
   g.computeVertexNormals()
   if(batch)return g
   const m=new T.Mesh(g,mat);m.position.y=y;add(m)
 }
 // A dark backing seals plank joints, including the submerged ones.
 const pitch=.245
 beam(-.17,.235,1.47,wood)
 const plank=beam(0,.25,pitch-.005,wood,true)!
 const uv=plank.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*.42)
 repeat('strakes',plank,wood,6,j=>{
   matrix.position.set(0,.565-(j+.5)*pitch,-.012)
 })
 repeat('clinch bolts',new T.SphereGeometry(.021,10,6),iron,114,j=>{
   const x=(j%19-9)*.94
   matrix.position.set(x,.565-(Math.floor(j/19)+.5)*pitch,-rail(x)-.012)
   matrix.scale.z=.57
 })
 beam(.619,.315,.133,wood);beam(.682,.313,.016,bronze)
 beam(1.46,.29,.14,wood);beam(1.423,.299,.019,bronze)
 const board=new RoundedBoxGeometry(8,.09,.34,2,.009)
 const grain=board.attributes.uv
 for(let j=0;j<grain.count;j++)grain.setXY(j,grain.getX(j)*2.3,grain.getY(j)*.29)
 repeat('teak',board,wood,51,j=>{
   const x=(j-25)*.343
   matrix.position.set(x,floor-.045,-rail(x)+4.075)
   // Alternate the sawn ends so adjacent planks do not repeat the same grain.
   matrix.rotation.y=j%3===1?-Math.PI/2:Math.PI/2
   matrix.position.z-=.07*(.5+.5*Math.sin(j*31.78))
 })
 const profile=[[0,0],[.147,0],[.15,.055],[.13,.064],[.13,.103],[.095,.111],
   [.089,.15],[.109,.23],[.117,.32],[.114,.39],[.097,.47],[.073,.544],
   [.074,.57],[.095,.581],[.096,.613],[.12,.617],[.12,.656],[.137,.664],[.137,.72],[0,.72]]
 const place=(j:number)=>{
   const x=(j-9)*.94
   matrix.position.set(x,.686,-rail(x)+.146)
 }
 repeat('turned oak',new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),24),wood,19,place)
 repeat('collars',new T.CylinderGeometry(.135,.135,.03,24),bronze,38,j=>{
   place(j%19);matrix.position.y+=j<19?.078:.64
 })
 repeat('rivets',new T.SphereGeometry(.031,10,8),iron,19,j=>{
   place(j);matrix.position.y=1.465;matrix.position.z+=.144
 })
 for(const x of [-2.82,2.82]){
   const z=-rail(x)+.145
   const pin=new T.Mesh(new RoundedBoxGeometry(.34,1.22,.35,3,.022),wood)
   pin.position.set(x,1.16,z);add(pin)
   const cap=new T.Mesh(new RoundedBoxGeometry(.36,.056,.37,2,.018),iron)
   cap.position.set(x,1.75,z);add(cap)
   const line:T.Vector3[]=[]
   for(let j=0;j<=176;j++){
     const a=j*Math.PI/16
     const r=.214/Math.pow(Math.cos(a)**6+Math.sin(a)**6,1/6)
     line.push(new T.Vector3(x+r*Math.cos(a),.88+j*.0021,z+r*Math.sin(a)))
   }
   line.push(new T.Vector3(x-.34,.76,z+.35),new T.Vector3(x-.57,.604,z+.55),
     new T.Vector3(x-.66,.598,z+1.4),new T.Vector3(x-.97,.598,z+3))
   add(new T.Mesh(hawser(line),rope))
 }
 const light=lantern(root,-2.82,1.778,-rail(-2.82)+.145,bronze)
 return {root,light}
}
