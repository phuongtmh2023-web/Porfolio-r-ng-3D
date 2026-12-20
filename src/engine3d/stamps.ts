import * as T from "three"
import {wire,put,oval,batch} from "./royal"
const {PI,sin,cos}=Math
type Mat=T.MeshStandardMaterial
export function rose(p:T.Group,m:Mat,x:number,y:number,z:number,r:number){
 for(const q of [1,.935,.687,.22]){
  const g=new T.TorusGeometry(r*q,r*(q===1?.028:.015),8,64)
  put(p,g,m,x,y,z)
 }
 for(let j=0;j<32;j++){
  const a=j*PI/16
  oval(p,m,x+.843*r*sin(a),y+.843*r*cos(a),z,r*.017,r*.017,r*.02,8)
  if(j%4)continue
  const v=(u:number,h:number,d:number)=>[x+r*(u*cos(a)+h*sin(a)),y+r*(h*cos(a)-u*sin(a)),z+r*d]
  const pt=v(0,j%8?.71:.93,0),ridge=v(0,.285,.051),base=v(0,.153,.013)
  for(const side of [-1,1]){
   const root=v(.096*side,.203,0),g=new T.BufferGeometry()
   g.setAttribute("position",new T.Float32BufferAttribute([...base,...ridge,...root,...pt],3))
   g.setAttribute("uv",new T.Float32BufferAttribute([0,0,.5,.15,.6,.3,.5,1],2))
   g.setIndex(side<0?[0,1,2,2,1,3]:[0,2,1,2,3,1]);g.computeVertexNormals();put(p,g,m)
  }
 }
 oval(p,m,x,y,z,.159*r,.159*r,.104*r,24)
}
export function crescent(p:T.Group,m:Mat,x:number,y:number,z:number,r:number){
 const shape=new T.Shape()
 shape.moveTo(0,r);shape.bezierCurveTo(-1.5*r,.8*r,-.98*r,-1.58*r,.69*r,-.66*r)
 shape.bezierCurveTo(-.24*r,-.76*r,-.6*r,.58*r,0,r)
 const g=new T.ExtrudeGeometry(shape,{depth:r*.024,bevelThickness:r*.016,bevelSize:r*.015,bevelSegments:3,curveSegments:40})
 put(p,g,m,x,y,z)
}
export function stamp(leaf:T.Group,i:number,z:number,W:number,H:number,hide:Mat,metal:Mat){
 const p=new T.Group();p.position.set(W*.5,0,z+.0002);leaf.add(p);p.name="Embossed cover"
 const foil=metal.clone();foil.color.set([0xf1ce8a,0xd3ad68,0xffffff,0xcb8365,0xffe5ac][i])
 for(const s of [-1,1]){
  const x=W*.438*s,y=H*.45*s
  for(const d of [0,.003]){
   wire(p,foil,[[x-s*d,-H*.45+d,0],[x-s*d,0,0],[x-s*d,H*.45-d,0]],.00048)
   wire(p,foil,[[-W*.438+d,y-s*d,0],[0,y-s*d,0],[W*.438-d,y-s*d,0]],.00048)
  }
  for(const dir of [-1,1])for(let j=0;j<20;j++){
   const yy=(j-9.5)*H*.046
   if(dir===1)wire(p,foil,[[x+s*.005,yy,0],[x+s*.005,yy+.001,.00032],[x+s*.005,yy+.003,0]],.00029,4)
  }
 }
 if(i===0){
  rose(p,foil,0,.034,0,.053)
  for(let j=0;j<32;j++){
   const a=2*PI*j/32
   wire(p,foil,[.047,.051].map(r=>[r*cos(a),.034+r*sin(a),.00032]),.00032,3)
  }
 }
 if(i===0||i===4||i===3)for(const s of [-1,1])for(const t of [-1,1]){
   const x=s*(W*.438-.005),y=t*(H*.45-.005)
   for(const d of [0,1]){
    const pts=Array.from({length:46},(_,k)=>{
     const a=k*.18,r=.012*(1-k/51),u=.013+r*cos(a),v=.013+r*sin(a)
     return [x-s*(d?v:u),y-t*(d?u:v),.00053]
    })
    wire(p,foil,pts,.00057,52)
   }
   oval(p,foil,x,y,0,.0025,.0025,.0009,12)
 }
 if(i===4){
  crescent(p,foil,0,.023,0,.029)
  for(let j=1;j<102;j++)oval(p,foil,sin(43*j)*.071,cos(83*j)*.1,.0001,.00077,.00077,.00035,8)
  for(let j=0;j<3;j++){
   const g=new T.TorusGeometry(.054+j*.009,.00045,6,64)
   g.scale(1,.55,1);g.rotateZ(j*PI/3);put(p,g,foil,0,.009,0)
  }
 }
 if(i===3){
  const pts=[[-33,15],[33,15],[28,9],[14,6],[7,-3],[15,-16],[19,-17],[19,-20],[-19,-20],[-19,-17],[-13,-16],[-7,-3],[-14,6],[-33,15]]
  const copper=foil.clone()
  copper.color.set(0xfa5728);copper.metalness=.45;copper.emissive.set(0x451406)
  const flat=new T.Shape(pts.map(([x,y])=>new T.Vector2(x*.00116,y*.00116+.033)))
  const cold=hide.clone();cold.color.set(0x452a27)
  put(p,new T.ExtrudeGeometry(flat,{depth:.0011,bevelSegments:3,bevelThickness:.0009,bevelSize:.00074}),cold)
  wire(p,copper,pts.map(([x,y])=>[x*.00116,y*.00116+.033,.0016]),.00091,79)
  for(let j=0;j<22;j++){
   const a=j*PI/11
   const crack=Array.from({length:7},(_,k)=>{
    const r=.033+k*(.003+.0014*sin(j*12)),u=a+.096*sin(11*j+4.7*k)
    return [r*sin(u),.033+r*cos(u),.00055]
   })
   wire(p,copper,crack,.00054,12)
  }
  for(const s of [-1,1])for(let k=0;k<3;k++){
   oval(p,foil,.086-.005*k,s*(.133-k*.005),.002,.0016,.0016,.0012)
  }
 }
 if(i===1){
  const bark=hide.clone();bark.color.set(0xf1c687);bark.normalScale.setScalar(.93)
  const grain=hide.clone();grain.color.set(0x82754a)
  // Relief derived from the branching form on plate C7. Split the trunk
  // into successively smaller, twisted limbs instead of parallel strokes.
  let seed=143
  const f=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const twig=(x:number,y:number,a:number,l:number,r:number,n:number)=>{
   const pts:number[][]=[]
   for(let k=0;k<=7;k++){
    const angle=a+(f()-.5)*1.24+.42*sin(k*1.2+n)
    x=Math.min(.087,Math.max(-.086,x+sin(angle)*l/8))
    y=Math.min(.128,Math.max(-.128,y+cos(angle)*l/8))
    pts.push([x,y,.00032+.42*r])
   }
   wire(p,bark,pts,r,17)
   wire(p,grain,pts.map(([x,y,z],k)=>[x+r*.59*cos(k),y,z+r*.78]),r*.31,16)
   if(n>0){
    for(const s of [-1,1]){
     const [u,v]=pts[s>0?7:5]
     twig(u,v,a+s*(.33+f()*.75),l*.64,r*.6,n-1)
    }
   }
  }
  for(const t of [-1,1]){
   for(const s of [-1,1])twig(-.026,.006,(t<0?PI:0)+s*.53,.077,.004,3)
   twig(-.026,.006,(t<0?PI:0)-.024,.076,.0046,3)
  }
  for(const s of [-1,1])for(let k=0;k<3;k++){
    const a=k*2*PI/3
    const pts=Array.from({length:38},(_,j)=>{
      const r=.013*(1-j/42)
      return [.037+.014*sin(a)+r*sin(a+j*.26),s*.066+.014*cos(a)+r*cos(a+j*.26),.0008]
    })
    wire(p,foil,pts,.0008,42)
  }

 }
 batch(p,'Stamped leather')
}
