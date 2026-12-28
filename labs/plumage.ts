import * as T from 'three'
import {flightBody} from './flight-body'
import {tailFan} from './feathers'
import {flightMotion} from './flight-motion'
import {SurfaceDetail,grain} from './surface-detail'
import {Skin} from '../src/engine3d/wildlife'
const {PI,sin,cos,abs,pow,exp,floor}=Math
const smooth=T.MathUtils.smoothstep
type Kind='eagle'|'tropic'|'gull'

// Twelve different vanes occupy a single atlas. The barbs converge on each
// rachis, with staggered dark bands on the primaries and abraded pale ends.
function vanes(kind:Kind){
 const surface=new SurfaceDetail(384,12*64)
 for(let i=0;i<384;i++)for(let j=0;j<12*64;j++){
   const f=floor(j/64),u=i/384,v=(j%64-32)/32,d=abs(v)
   const seed=grain(f,4),fiber=u-.103*d+.015*d*d+.012*seed
   const striae=cos(640*fiber+5*seed+.64*sin(64*fiber))
   const bars=smooth(cos((15+5*seed)*fiber+seed*3.4+.4*sin(6*v)),.18,.8)
   const shaft=exp(-v*v*255)*(1-u*.72)
   const tip=smooth(u,.77+.09*seed,1)
   const worn=grain(i,j)
   const edge=smooth(d,.77,1)*.15+tip*.21
   const m=.75+.27*seed+.11*striae+.08*worn+edge
   const ink=kind==='eagle'?(.405+.33*bars+.51*shaft)*(1-.37*tip):1
   const level=(kind==='gull'?(f<5?63+tip*166:191):kind==='eagle'?124:72)*m*ink
   const green=kind==='tropic'?level*1.38:kind==='eagle'?level*.79:level*1.05
   surface.write(4*(i+j*384),level,green,kind==='tropic'?level*1.65:kind==='eagle'?level*.58:level*1.1,
     .48*shaft+.056*striae+.012*worn,.83-.24*shaft+.089*worn)
 }
 return new T.MeshStandardMaterial({...surface.finish(.94,false),side:T.DoubleSide})
}
function coverts(kind:Kind){
 const w=512,h=192,s=new SurfaceDetail(w,h)
 for(let i=0;i<w;i++)for(let j=0;j<h;j++){
   const u=i/w,v=j/h,r=5*v+.42*sin(5*u),band=floor(r)
   const column=u*(34-band*2)+band*.47
   const x=column-floor(column)-.5
   const arc=r+1.52*x*x,level=arc-floor(arc)
   const rand=grain(floor(column),floor(arc))
   const barb=sin(122*level-14*abs(x)+2*rand)
   const lip=smooth(level,.71,.99)
   const value=.68+.24*level+.19*lip+.47*rand+.06*barb
   const prim=kind==='eagle'?94:kind==='gull'?181-112*u**4:49
   s.write(4*(i+w*j),prim*value,(kind==='eagle'?67:kind==='gull'?prim*1.035:118)*value,
     (kind==='eagle'?42:kind==='gull'?prim*1.11:136)*value,.22*level+.05*barb+.06*rand,.8+.13*rand-.09*lip)
 }
 return new T.MeshStandardMaterial({...s.finish(.91,false),side:T.DoubleSide})
}
export async function plumage(group:T.Group,kind:Kind='eagle',studio=false,primary?:T.MeshStandardMaterial){
 const watch=await flightBody(group,kind,studio),flight=flightMotion(kind,studio)
 const e=kind==='eagle',g=kind==='gull'
 const feathers=primary??vanes(kind),mantle=coverts(kind)
 const tail=tailFan(group,kind,feathers)
 const wings=[1,2].map(id=>{
   const wing=group.children[id] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
   const sign=id===1?-1:1
   const base=new Skin(58,20)
   wing.geometry=base.geo;wing.material=mantle
   const count=26,rows=12,cols=6
   const sheet=new Skin(count*(rows+1)-1,cols,false),index=[]
   const uv=sheet.geo.attributes.uv
   for(let f=0;f<count;f++)for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
     const k=(f*(rows+1)+i)*(cols+1)+j
     const pattern=f>20?25-f:5+(f*5)%7
     uv.setXY(k,i/rows,(pattern+.08+.84*j/cols)/12)
     if(i<rows&&j<cols)index.push(k,k+7,k+1,k+1,k+7,k+8)
   }
   sheet.geo.setIndex(index)
   const layer=new T.Mesh(sheet.geo,feathers)
   layer.frustumCulled=false;group.add(layer)
   const leading=new Float32Array(59),width=new Float32Array(59)
   const raw=base.geo.attributes.uv
   for(let k=0;k<raw.count;k++)raw.setY(k,.5-.5*cos(PI*(k%21)/10))
   return (time:number)=>{
     const {dy,dz,twist,stroke,phase,up}=flight(time,group.rotation.x,sign)
     for(let i=0;i<=58;i++){
       const u=i/58,outer=smooth(u,.45,1)
       const elbow=sin(PI*u*2)
       const x=leading[i]=-.27+(e?.069:.115)*elbow-(e?.19:.12)*sin(PI*u)+
         (g?.42:.27)*u**3+.16*outer*up*stroke
       const chord=width[i]=(e?.68:g?.45:.48)*(1-.58*outer-.16*u)*(.99-.84*smooth(u,.82,1))
       for(let j=0;j<=20;j++){
         const a=j*PI/10,v=.5-.5*cos(a)
         const bulge=sin(a)*(.104*(1-u)**2+.026)*(1-.92*v)
         const h=chord*(.104*sin(v*PI)-twist[i]*v)
         base.xyz.setXYZ(i*21+j,x+chord*v,dy[i]+h+bulge,sign*dz[i])
       }
     }
     base.commit()
     // Drive each primary from its own attachment point and shoulder tangent.
     for(let f=0;f<count;f++){
       const u=f/(count-1),n=e&&f>=18?42+2*(f-18):Math.round(2+55*u),outer=smooth(u,.62,.99)
       const scale=e?1:g?.78:.89
       const spread=e?.42:g?.29:.35
       const x=leading[n]+width[n]*.51,y=dy[n]+width[n]*(.078-.53*twist[n])
       const z=dz[n]
       const digit=e&&f>=19?(f-19)/6:0
       let reach=scale*(.555-.12*u-.36*outer**2+.017*sin(f*5.1))-.21*digit**2
       let sweep=.01+outer*(spread+.053*sin(f*2.34))+.22*sin(digit*PI)
       if(e&&f>=18){
         const index=(f-18)/7
         // The primaries radiate from the carpus. Their vanes narrow after
         // the notch and project well beyond the trailing edge.
         reach=.53-.87*index**1.55-x*.74
         sweep=.14+.58*sin(index*1.93)-.105*index
       }
       const slope=(dy[n+1]-dy[n-1])/(dz[n+1]-dz[n-1])
       const soft=.013*sin(phase*1.7-f*.83)+.019*outer*sin(time*4.23-u*8+sign*.48)+.052*stroke*cos(phase-2.29-u)
       for(let i=0;i<=rows;i++){
         const t=i/rows,w=(.096-.025*outer+.035*outer*(1-smooth(t,.55,.85)))*pow(sin(PI*t),.35)
         const bend=t*t*(soft-.025*outer+.033*digit*sin(f*2.3)+(studio?.068*stroke*outer*sin(phase-2*t+.27*f):0))
         for(let j=0;j<=cols;j++){
           const v=j/cols*2-1
           const along=t*sweep+v*w*(1-.83*outer)
           const chord=t*reach-v*w*outer+(studio?.14*stroke*up*outer*t*t:0)
           sheet.xyz.setXYZ((f*(rows+1)+i)*(cols+1)+j,x+chord,
             y+along*slope-twist[n]*chord+bend+.016*(1-v*v)+.003*v,sign*(z+along))
         }
       }
     }
     sheet.commit()
   }
 })
 return (t=0)=>{watch(t);for(const bend of wings)bend(t);tail(t,group.rotation.x)}
}
