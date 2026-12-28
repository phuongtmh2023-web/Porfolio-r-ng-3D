import * as T from 'three'
import {Skin} from '../src/engine3d/wildlife'
import {SurfaceDetail,grain} from './surface-detail'

type Kind='eagle'|'gull'|'tropic'|'pterosaur'
const {sin,cos,PI,max,sqrt}=Math
const smooth=T.MathUtils.smoothstep

// Local UV is divided into a corneal bed and two lid strips. Specular
// highlights come from the lights. Only the radial iris fibres are painted.
function iris(kind:Kind){
 const atlas=new SurfaceDetail(256,256)
 const gold=kind==='eagle',dark=kind==='tropic'
 for(let j=0;j<256;j++)for(let i=0;i<256;i++){
   const x=(i-128)/125,y=(j-82)/76,n=grain(i,j)
   const r=sqrt(x*x+y*y),theta=Math.atan2(y,x)
   const k=4*(i+256*j)
   if(j<164){
     const pigment=.69+.13*sin(theta*82+2.4*r)+.24*n+.11*cos(34*theta)
     const inner=smooth(r,dark?.55:.398,dark?.57:.426)
     const rim=1-smooth(r,.65,.78)
     const amber=inner*rim*pigment*(.68+.43*y)
     atlas.write(k,5+amber*(gold?191:dark?72:145),5+amber*(gold?127:dark?43:91),4+amber*39,.022*amber,.153+.13*r)
   }else{
     const fold=(j-164)/91
     const tone=(.38+.36*fold+.14*n+.08*cos(49*x+9*fold))*(kind==='gull'?1.78:1)
     atlas.write(k,84*tone,57*tone,36*tone,.03*n+.045*sin(x*77+fold*3),.64+.19*n)
   }
 }
 const maps=atlas.finish(.64,false)
 return new T.MeshPhysicalMaterial({...maps,side:T.DoubleSide,clearcoat:.48,clearcoatRoughness:.18})
}

// Conform all three surfaces to the current deformed skull instead of
// parenting separate eyes to a world-space pivot.
export function eyelids(group:T.Group,kind:Kind){
 const geo=(group.children[0] as T.Mesh).geometry
 const pos=geo.attributes.position
 const w=20,h=8,block=(w+1)*(h+1)
 const detail=new Skin(6*(w+1)-1,h,false)
 const uv=detail.geo.attributes.uv,idx:number[]=[]
 const eagle=kind==='eagle',ptera=kind==='pterosaur'
 const du=ptera?.016:eagle?.026:.021
 const dv=eagle?.041:.044
 for(let part=0;part<6;part++)for(let i=0;i<=w;i++)for(let j=0;j<=h;j++){
   const n=part*block+i*(h+1)+j,x=2*i/w-1,y=j/h
   const a=Math.sqrt(1-x*x)
   uv.setXY(n,.5+.484*x,part%3===0?(82+76*(2*y-1)*a)/256:(167+85*(1-y))/256)
   if(i<w&&j<h)idx.push(n,n+9,n+1,n+1,n+9,n+10)
 }
 detail.geo.setIndex(idx)
 const mesh=new T.Mesh(detail.geo,iris(kind))
 mesh.name='Orbital rims';mesh.frustumCulled=false
 group.add(mesh)
 const pt=new T.Vector3(),norm=new T.Vector3()
 function sample(attr:T.BufferAttribute|T.InterleavedBufferAttribute,row:number,col:number,out:T.Vector3){
   const a=Math.floor(row),b=Math.floor(col),x=row-a,y=col-b,n=a*33+b
   const l=(1-x)*(1-y),m=(1-x)*y,r=x*(1-y),q=x*y
   return out.set(attr.getX(n)*l+attr.getX(n+1)*m+attr.getX(n+33)*r+attr.getX(n+34)*q,
     attr.getY(n)*l+attr.getY(n+1)*m+attr.getY(n+33)*r+attr.getY(n+34)*q,
     attr.getZ(n)*l+attr.getZ(n+1)*m+attr.getZ(n+33)*r+attr.getZ(n+34)*q)
 }
 return (t:number)=>{
   const a=(t+(eagle?0:ptera?.86:kind==='gull'?.63:1.15))%13.8
   const q=a<4.6?a-1.47:a<8.36?a-6.12:a-11.37
   const blink=smooth(q,-.095,.018)*(1-smooth(q,.054,.206))
   const refocus=.032*sin(t*1.34)+.09*(smooth(a,2.24,2.38)-smooth(a,3.29,3.54))
   for(let i=0;i<=w;i++){
     const x=2*i/w-1
     const edge=sqrt(max(0,1-x*x))
     const arch=(eagle?.14:.064)*x
     const top=(-.78+.24*eagleFactor(x))*edge+arch
     const base=.87*edge+arch,meet=.18*edge+arch
     for(let p=0;p<6;p++)for(let j=0;j<=h;j++){
       const k=p%3,v=j/h
       const y=k===0?arch+(v*2-1)*edge:k===1?
         -1.23*edge+arch+v*((top+blink*(meet-top))+1.23*edge-arch):
          1.23*edge+arch+v*((base+blink*(meet-base))-1.23*edge-arch)
       const u=(.238+du*x)*96,c=(.5+(p<3?1:-1)*(.204+dv*y))*32
       sample(pos,u,c,pt)
       sample(geo.attributes.normal,u,c,norm).normalize()
       const dome=max(0,1-x*x-(y-arch)**2)
       const d=.001+.0092*dome+(k?.0016+.0016*sin(PI*v):0)
       pt.addScaledVector(norm,d)
       const n=p*block+i*(h+1)+j
       detail.xyz.setXYZ(n,pt.x,pt.y,pt.z)
       if(!k)uv.setX(n,.5+.484*x+refocus*(1-x*x))
     }
   }
   uv.needsUpdate=true;detail.commit()
 }
 function eagleFactor(x:number){return eagle?1-x:0}
}
