import {paintInSlices} from './surface-detail'
import * as T from 'three'
import {Skin} from '../src/engine3d/wildlife'
import {SurfaceDetail,grain,fleck} from './surface-detail'
type Bird='eagle'|'gull'|'tropic'
const {sin,cos,PI,exp,abs,pow}=Math
const smooth=T.MathUtils.smoothstep

// Distinct atlases for the crown of each shoulder and its flight plumage.
// A central pale rachis splits oblique barbs. Dark roots sit below the
// neighbouring row. Isolated narrow gaps break up the exposed tips.
function* paintVanes(kind:Bird,small:boolean,layer:'down'|'covert'|'primary'){
 const w=small?128:256,h=small?40:80,count=12,texture=new SurfaceDetail(w,h*count)
 const eagle=kind==='eagle',gull=kind==='gull',down=layer==='down',primary=layer==='primary'
 for(let f=0;f<count;f++){
   yield
   for(let i=0;i<w;i++)for(let j=0;j<h;j++){
   const u=i/w,v=(j-h*.5)/(h*.475),n=grain(f,8)
   const shift=.067*sin(u*PI)*(n-.5),d=abs(v-shift)
   const side=v>0?1:-1
   // Vanes separate along the curved paths of individual barbs. A few
   // split tips break the silhouette without translucent particle layers.
   const t=u-(down?.52:.24)*d-.065*v*v+.019*sin(6*u+f)*d
   const strand=sin(t*(small?273:483)+side*cos(73*t)+2*f)
   const fringe=grain(Math.floor(97*t),f+side*53)
   const bleach=smooth(u,.49,.94)*(.34+.66*fringe)*smooth(d,.12,.86)
   const barb=grain(Math.floor(t*72),f+20*side)
   const split=grain(Math.floor(t*33),f+19*side)
   const root=.46+.54*smooth(u,0,.62),tip=smooth(u,.63+.15*n,.97)
   const quill=exp(-v*v*390)*(.74-.67*u)
   const band=smooth(sin(t*(13+6*n)+f*.57),.22,.74)
   const patch=fleck(7*u+f,3*v+f)
   const rough=.81+.12*barb-.15*quill+.043*strand+.04*bleach
   const pale=eagle&&primary&&f>4?.49*band:.08*band
   const tone=root*(.65+.27*n+.11*strand+.19*barb+.38*quill+.09*tip+.21*bleach+pale+.18*(patch-.5))
   const k=4*(i+w*(j+f*h))
   const level=eagle?(primary?68:down?81:72)+35*n:gull?(primary&&f<5?49+163*tip:down?231:182+33*n):primary?35:46
   const green=eagle?level*(.65+.16*tip):gull?level*1.027:primary?83:126+27*n
   const blue=eagle?level*(.39+.19*tip):gull?level*1.066:primary?105+44*band:151+47*n
   texture.write(k,level*tone,green*tone,blue*tone,.22*quill+.048*strand+.078*barb+.034*fringe+.04*patch,rough)
   const cutoff=down?.45+.49*barb:primary?.88+.09*barb:.83+.143*barb
   const notch=(split>.89?.25:0)*smooth(u,.39,.83)
   if(d>cutoff-notch-.09*bleach||u>1-(down?.23:.085)*d*d-.046*(1-barb))texture.pixels[k+3]=0
   }
 }
 return new T.MeshStandardMaterial({...texture.finish(.82,false),side:T.DoubleSide,alphaTest:.39})
}

// Yield between tiles so changing the selected chest never waits on
// an entire coat of feathers. Build just one set of primary textures.
export async function featherMaps(kind:Bird,small=false){
 const paint=(layer:'down'|'covert'|'primary')=>paintInSlices(paintVanes(kind,small,layer))
 return {down:await paint('down'),covert:await paint('covert'),primary:await paint('primary')}
}
type Maps=Awaited<ReturnType<typeof featherMaps>>
function neck(group:T.Group,kind:Bird,plume:T.MeshStandardMaterial){
 const feathers=group.getObjectByName('Nape and scapulars') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
 const uv=feathers.geometry.attributes.uv
 const color=feathers.geometry.attributes.color
 plume.vertexColors=true
 feathers.material.dispose();feathers.material=plume
 for(let n=0;n<uv.count;n++){
   const f=Math.floor(n/15),s=Math.floor(n%15/3)/4,v=n%3/2
   const a=(f%39)/39,variation=grain(f,74)
   const breast=smooth(Math.abs(a-.5),.225,.35)
   uv.setXY(n,s,(Math.floor(variation*12)+.05+.9*v)/12)
   const ivory=kind==='eagle'?breast*.46:0
   const tone=(.77+.24*variation+.21*s)*(kind==='gull'?1.19:1)
   if(kind==='tropic'){
     color.setXYZ(n,tone*(.68+17*breast),tone*(.82+.7*breast),tone*(.91-.85*breast))
   }else color.setXYZ(n,tone+ivory,tone+ivory*1.45,tone+ivory*2.21)
 }
}
export function mantle(group:T.Group,kind:Bird,maps:Maps,small=false){
 neck(group,kind,maps.down)
 const material=maps.covert
 const rows=small?3:5,across=small?17:27,n=rows*across,length=6,width=4
 const mesh=new Skin(n*(length+1)*2-1,width,false)
 const idx:number[]=[],uv=mesh.geo.attributes.uv
 const surfaces=[1,2].map(id=>(group.children[id] as T.Mesh).geometry)
 const strip=(length+1)*(width+1)
 const roots:number[]=[],reach:number[]=[],breadth:number[]=[],variation:number[]=[]
 for(let id=0;id<2*n;id++){
   const row=Math.floor((id%n)/across),f=id%across
   const r=grain(f,row+5),seed=Math.floor(12*grain(id,6))
   roots.push(.81+(f+(row%2)*.5+.26*r)*(51.84/across))
   reach.push((small?3.36:2.67)+.83*r+.092*row)
   breadth.push((small?2.15:1.51)+.25*grain(id,8))
   variation.push(6.28*r)
   for(let i=0;i<=length;i++)for(let j=0;j<=width;j++){
     const k=id*strip+i*(width+1)+j
     uv.setXY(k,i/length,(seed+.06+.88*j/width)/12)
     if(i<length&&j<width)idx.push(k,k+5,k+1,k+1,k+5,k+6)
   }
 }
 mesh.geo.setIndex(idx)
 const cover=new T.Mesh(mesh.geo,material)
 cover.name='Scapulars and wing coverts';cover.frustumCulled=false
 group.add(cover)
 const point=new T.Vector3(),out=new T.Vector3()
 function sample(attr:T.BufferAttribute|T.InterleavedBufferAttribute,u:number,v:number,p:T.Vector3){
   const x=Math.floor(u),y=Math.floor(v),a=u-x,b=v-y,k=21*x+y
   const l=(1-a)*(1-b),m=(1-a)*b,r=a*(1-b),s=a*b
   p.set(attr.getX(k)*l+attr.getX(k+1)*m+attr.getX(k+21)*r+attr.getX(k+22)*s,
     attr.getY(k)*l+attr.getY(k+1)*m+attr.getY(k+21)*r+attr.getY(k+22)*s,
     attr.getZ(k)*l+attr.getZ(k+1)*m+attr.getZ(k+21)*r+attr.getZ(k+22)*s)
 }
 return (time:number)=>{
   for(let id=0;id<2*n;id++){
     const geo=surfaces[id<n?0:1]
     const row=Math.floor((id%n)/across),x=roots[id]
     const wind=.0026*sin(10*time-.36*x+variation[id])
     for(let i=0;i<=length;i++){
       const f=i/length,w=breadth[id]*pow(sin(PI*f),.37)
       const sweep=x+f*(.95+1.35*smooth(x,26,49))
       const a=.36+(small?2.18:1.31)*row+.46*sin(x*.19+row)+reach[id]*f
       for(let j=0;j<=width;j++){
         const v=2*j/width-1
         const u=Math.max(.02,Math.min(57.85,sweep+v*w))
         const b=Math.max(.02,Math.min(9.94,a-.14*v*v))
         sample(geo.attributes.position,u,b,point)
         sample(geo.attributes.normal,u,b,out)
         // The two wings mirror their winding around the longitudinal axis.
         out.normalize().multiplyScalar(id<n?-1:1)
         point.addScaledVector(out,(-.003+(.016+wind)*f+.003*(1-v*v))*(1-.42*smooth(x,38,54)))
         mesh.xyz.setXYZ(id*strip+i*5+j,point.x,point.y,point.z)
       }
     }
   }
   mesh.commit()
 }
}
