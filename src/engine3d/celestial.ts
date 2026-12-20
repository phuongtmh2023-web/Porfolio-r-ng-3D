import * as T from 'three'
import {wire,oval,put,block} from './royal'
import profiles from './profiles.json'
type M=T.MeshStandardMaterial
const {PI,sin,cos}=Math
// Positions and dotted routes recorded from the C5 plate in reference pixels.
export function stars(body:T.Group,D:number,gold:M){
 const pt=(u:number,v:number)=>[(u-798)*.001036,(675-v)*.001+.022,D+.00125]
 for(const [u,v,w] of profiles.stars){
   const a=515+498*u,b=357+289*v
   if(a<605||a>988||b<380||b>650||(a>650&&a<829&&b>416&&b<615)||(a>765&&a<903&&b<506)||(a>764&&a<888&&b>612))continue
   const [x,y,z]=pt(a,b),r=.0011+.0019*w*w
   oval(body,gold,x,y,z,r,r,.0014,8)
 }
 const routes=[
  [[864,599],[890,574],[908,554],[941,471],[962,503]],
  [[891,574],[866,554],[853,535]],[[941,471],[912,468],[892,442]],[[941,471],[957,422]],
  [[629,591],[678,605],[699,582]],[[753,526],[746,488],[740,470]],[[923,619],[932,598],[957,615]]
 ]
 for(const rail of routes)for(let i=0;i<rail.length;i++){
   const [a,b]=rail[i],[x,y,z]=pt(a,b)
   oval(body,gold,x,y,z,.0031,.0031,.0017,9)
   if(!i)continue
   const [c,d]=rail[i-1],steps=Math.ceil(Math.hypot(c-a,d-b)/6)
   for(let j=0;j<steps;j++){
     const path=[j/steps,(j+.46)/steps].map(k=>pt(a+k*(c-a),b+k*(d-b)))
     wire(body,gold,path,.00052,2)
   }
 }
}
export function moonlock(body:T.Group,lid:T.Group,H:number,z:number,band:M,trim:M,iron:M){
 const path=(obj:T.Group,pts:number[][],s:number,r:number,mat:M,depth:number)=>{
   wire(obj,mat,pts.map(([u,v])=>[s*u*.001,H+v*.001,z+depth*.001]),r*.001,pts.length*5)
 }
 for(const s of [-1,1]){
   path(lid,[[86,9],[73,8],[56,21],[62,43],[78,44],[88,34],[83,23],[75,24]],s,6.6,band,5)
   path(lid,[[64,14],[62,55],[47,83],[15,99],[0,112]],s,7,band,4)
   path(lid,[[55,24],[46,62],[24,78],[0,89]],s,4.7,trim,14)
   path(lid,[[33,15],[33,44],[18,59],[0,63]],s,5.4,trim,26)
   for(const [u,v] of [[31,17],[61,16],[77,31],[0,86],[0,65]])oval(lid,trim,u*s*.001,H+v*.001,z+.026,.0068,.007,.006)
   path(body,[[47,-22],[56,-57],[46,-114],[17,-143],[0,-171]],s,7.5,band,18)
   path(body,[[21,-35],[40,-52],[37,-103],[11,-128],[0,-144]],s,3,trim,22)
   for(let j=0;j<4;j++){
    const u=.074-j*.009,v=H-.045-j*.027,r=.018-.0014*j
    const coords=Array.from({length:44},(_,i)=>{
     const a=i*.18,f=r*(1-.9*i/44)
     return [s*(u+f*cos(a)),v+f*sin(a),z+.019+.003*sin(a)]
    })
    wire(body,band,coords,.0057,48)
    oval(body,trim,s*u,v,z+.023,.005,.005,.006)
   }
   path(body,[[0,-182],[16,-163],[23,-147],[40,-132]],s,4.6,trim,14)
 }
 for(const h of [-.16,-.145])oval(body,trim,0,H+h,z+.022,.005,.005,.005)
 for(const y of [.023,.044])oval(lid,iron,0,H+y,z+.043,.004,.003,.002)
}
export function instrument(p:T.Group,cy:number,band:M,gold:M,trim:M){
 for(const [a,b,r] of [[0,-.42,.114],[.84,.82,.104],[1.37,-.1,.092],[.54,-1.09,.073]]){
   const ring=new T.Shape()
   ring.absarc(0,0,r,0,PI*2,false)
   const hole=new T.Path();hole.absarc(0,0,r-.008,0,PI*2,true);ring.holes.push(hole)
   const geo=new T.ExtrudeGeometry(ring,{depth:.009,bevelSize:.00091,bevelThickness:.0008,bevelSegments:3,curveSegments:64})
   geo.translate(0,0,-.0045)
   const pivot=new T.Euler(a,b,.22)
   geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(pivot));put(p,geo,band,0,cy)
   for(const z of [-.0046,.0046]){
     const hoop=new T.TorusGeometry(r-.0011,.0011,6,84)
     hoop.translate(0,0,z);hoop.applyMatrix4(new T.Matrix4().makeRotationFromEuler(pivot))
     put(p,hoop,gold,0,cy)
   }
   for(let k=0;k<72;k++){
     const t=k/72*PI*2,w=k%6?.0035:.007
     const spot=new T.Vector3((r+.00056)*cos(t),(r+.00056)*sin(t),.0038-w/2).applyEuler(pivot)
     const mark=block(p,k%6?gold:trim,spot.x,cy+spot.y,spot.z,.0016,.001,w,.00023)
     mark.rotation.copy(pivot);mark.rotateZ(t)
   }
 }
}
