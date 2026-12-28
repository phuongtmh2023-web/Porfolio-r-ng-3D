import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Lay the three strands along the same transported frame. A continuous
// frame avoids a twist reversal at the loose end of the belaying line.
export function hawser(path:T.Vector3[]){
 const axis=new T.CatmullRomCurve3(path)
 axis.arcLengthDivisions=1600
 const length=axis.getLength(),n=Math.ceil(length*52)
 const frame=axis.computeFrenetFrames(n,false)
 const centers=axis.getSpacedPoints(n)
 const strands=[0,1,2].map(phase=>{
   const strand=centers.map((p,i)=>{
     const a=2*Math.PI*(phase/3+length*i/(n*.189))
     return p.clone().addScaledVector(frame.normals[i],.016*Math.cos(a))
       .addScaledVector(frame.binormals[i],.016*Math.sin(a))
   })
   const g=new T.TubeGeometry(new T.CatmullRomCurve3(strand),n,.0168,7)
   const uv=g.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*length*2)
   return g
 })
 const merged=mergeGeometries(strands)
 strands.forEach(g=>g.dispose())
 return merged
}

export function lantern(root:T.Group,x:number,y:number,z:number,metal:T.Material){
 const lamp=new T.Group()
 lamp.name='Storm lantern'
 root.add(lamp);lamp.position.set(x,y,z)
 const turn=(profile:number[][])=>new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24)
 const mount=turn([[0,0],[.132,0],[.14,.019],[.137,.034],[.11,.044],[.12,.07],[.112,.084],[0,.09]])
 const hood=turn([[0,.342],[.157,.342],[.159,.356],[.142,.36],[.078,.419],[.07,.429],[.07,.467],[.082,.47],[.084,.48],[.04,.503],[0,.509]])
 const ring=new T.TorusGeometry(.058,.008,7,32).translate(0,.558,0)
 const metalwork:T.BufferGeometry[]=[mount,hood,ring]
 for(let i=0;i<8;i++){
   const a=Math.PI*i/4
   metalwork.push(new T.CylinderGeometry(.008,.008,.28,6).translate(.112*Math.cos(a),.213,.112*Math.sin(a)))
 }
 for(const h of [.113,.314])metalwork.push(new T.TorusGeometry(.114,.006,6,24).rotateX(Math.PI/2).translate(0,h,0))
 const frame=new T.Mesh(mergeGeometries(metalwork),metal)
 frame.castShadow=true;lamp.add(frame)
 metalwork.forEach(g=>g.dispose())
 const glass=new T.Mesh(turn([[.09,.08],[.108,.121],[.108,.31],[.09,.346]]),
   new T.MeshStandardMaterial({color:0xfac483,emissive:0xff780e,emissiveIntensity:.58,roughness:.32,transparent:true,opacity:.42,depthWrite:false}))
 const flame=new T.Mesh(turn([[0,0],[.032,.008],[.041,.048],[.02,.118],[0,.175]]),
   new T.MeshBasicMaterial({color:0xffefaa}))
 flame.position.y=.092
 const glow=new T.PointLight(0xff9737,.8,2.7,1.7)
 glow.position.set(0,.215,.032)
 lamp.add(glass,flame,glow)
 return (t:number)=>{
   const f=.97+.07*Math.sin(8.3*t)+.037*Math.sin(14.7*t+.5)
   glow.intensity=.82*f;flame.scale.y=f;flame.rotation.z=.08*Math.sin(6*t)
   glass.material.emissiveIntensity=.55*f
 }
}
