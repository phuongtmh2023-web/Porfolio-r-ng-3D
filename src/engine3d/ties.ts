import * as T from 'three'
import {Hardware} from './fasteners'
const {sin,cos,PI}=Math
const V=T.Vector3
const ramp=(x:number,lo:number,hi:number)=>{const v=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return v*v*(3-2*v)}
const hash=(i:number)=>{const v=sin(i*48.97+8.31)*373.57;return v-Math.floor(v)}
type Point=T.Vector3
type Section={u:number,v:number,c:T.Color}[]

// Bake a physical cross section for each sample. Deformation only updates
// positions and normals, preserving every ply, stitch and worn area.
function layers(id:number,seed:number,i:number,n:number):Section[]{
  const out:Section[]=[],q=i/n
  const color=(hex:number,f=1)=>new T.Color(hex).multiplyScalar(f)
  const strand=(a:number,b:number,r:number,t:number,c:T.Color,phi=0,count=7)=>{
    const ring:Section=[]
    for(let j=0;j<count;j++){
      const angle=PI*2*j/count
      const x=r*cos(angle),y=t*sin(angle)
      ring.push({u:a+x*cos(phi)-y*sin(phi),v:b+x*sin(phi)+y*cos(phi),c:c.clone().multiplyScalar(.8+.29*hash(i*5+j*29+seed))})
    }
    out.push(ring)
  }
  if(id===3){
    // A solid 27 mm double-thickness hide with rolled edges, saddle stitch and rubbed welt.
    const tone=.78+.23*sin(18*q)+.18*hash(i)+.08*sin(89*q)
    const ring:Section=[]
    for(const [u,v] of [[-13,-1.34],[-11,-1.88],[0,-1.99],[11,-1.9],[13,-1.34],[13.58,-.58],[13.58,.63],[13.13,1.36],[11.7,1.86],[9.75,1.6],[5,1.94],[0,2.16],[-5,1.94],[-9.75,1.6],[-11.7,1.86],[-13.13,1.36],[-13.58,.63],[-13.58,-.58]]){
      ring.push({u,v:v+.15*sin(i*.89+u)+.22*(hash(i+u)-.5),c:color(Math.abs(u)>12?0x61392a:0x321f1c,tone*(.6+.78*hash(u*108+i)))})
    }
    out.push(ring)
    for(const s of [-1,1]){
      strand(s*11.65,1.94,.66,.46,color(0x83523d,tone))
      const stitch=.74*Math.cos(i*PI/4.5)
      for(const h of [-1,1])strand(9.9*s,h*(1.54+stitch),.48,.47,color(0x9d7a5b,tone))
    }
  }else{
    const hemp=id===0,bark=id===1
    const phase=(hemp?20:bark?18:id===2?11:12)*q*PI*2+seed
    const shade=hemp?.73+.21*sin(q*55)+.12*cos(q*12):bark?.71+.14*cos(q*70+seed):.93+.06*sin(q*38)
    const base=hemp?[0xa5825b,0xc0a783,0x988275]:bark?[0x6e6c36,0xa69555,0x665030,0x817541]:id===2?[0x891a31,0x60172a,0xb12c40,0x741730]:[0x1e3659,0x2a4875,0x162849,0x38466a]
    const scale=hemp?1.43:bark?1.28*(1+.08*sin(32*q)):.97
    for(let j=0;j<base.length;j++){
      const a=phase+PI*2*j/base.length,irregularity=bark?.23*sin(i*.231+j*3):0
      let u=scale*cos(a),v=scale*sin(a)
      if(bark){u=1.93*cos(a);v=1.01*sin(2*a+j*PI+.44)+irregularity}
      strand(u,v,scale*.98,scale*.95,color(base[j],shade),a)
    }
    if(hemp||bark){
      // Salt on exposed crests, fine protruding fibres rooted between twists.
      for(let j=0;j<2;j++){
        const a=phase+j*PI*.67+1.3*sin(phase*1.8),r=scale*(1.68+(hash(i+j*47)>.956?.72:.11))
        strand(cos(a)*r,sin(a)*r,.19,.15,color(hemp?0xdbc6a1:0xc5a96c,shade),a,4)
      }
    }else{
      for(const k of [0,PI]){
        const a=phase+k+.36
        strand(1.88*cos(a),1.88*sin(a),.295,.33,color(id===2?0xebbb5a:0xd4deec),a,5)
      }
    }
    if(i>n-8)strand(0,0,(hemp||bark?3:2.5)+.18*cos(i*3),hemp||bark?2.76:2.12,color([0xa66f33,0x57847b,0xd59f49,0,0xb9c1cf][id]))
    else strand(0,0,.52,.52,color(base[0]))
  }
  return out
}

class Weave {
  readonly geo=new T.BufferGeometry()
  readonly path:Point[]
  private section:Float32Array
  private stride=0
  private pos:T.BufferAttribute
  private readonly tangent=new V()
  private readonly normal=new V(0,1,0)
  private readonly side=new V()
  constructor(readonly n:number,id:number,seed:number,p:T.Group,m:T.MeshStandardMaterial){
    this.path=Array.from({length:n+1},()=>new V())
    const index:number[]=[],local:number[]=[],colors:number[]=[]
    for(let i=0;i<=n;i++){
      let start=local.length/2
      for(const strand of layers(id,seed,i,n)){
        for(let j=0;j<strand.length;j++){
          const k=start+j,b=start+(j+1)%strand.length
          const {u,v,c}=strand[j]
          local.push(u,v);colors.push(c.r,c.g,c.b)
          if(i)index.push(k-this.stride,b-this.stride,k,b-this.stride,b,k)
          if(j>1&&i===0)index.push(start,k,k-1)
          if(j>1&&i===n)index.push(start,k-1,k)
        }
        start+=strand.length
      }
      if(i===0)this.stride=local.length/2
    }
    this.geo.setIndex(index)
    this.section=new Float32Array(local)
    this.pos=new T.BufferAttribute(new Float32Array(colors.length),3).setUsage(T.DynamicDrawUsage)
    this.geo.setAttribute('position',this.pos)
    this.geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const mesh=new T.Mesh(this.geo,m)
    mesh.name=m.name+' '+seed;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false
    p.add(mesh)
  }
  bend(){
    const S=this.section,P=this.pos,n=this.n,points=this.path
    const t=this.tangent,u=this.normal.set(0,1,0),v=this.side
    for(let i=0;i<=n;i++){
      const c=points[i]
      t.subVectors(points[Math.min(n,i+1)],points[Math.max(0,i-1)]).normalize()
      // Parallel transport across bends keeps strap seams on the same edge.
      v.crossVectors(t,u).normalize()
      u.crossVectors(v,t).normalize()
      for(let j=0;j<this.stride;j++){
        const k=i*this.stride+j,a=S[k*2],b=S[k*2+1]
        P.setXYZ(k,c.x+u.x*a+v.x*b,c.y+u.y*a+v.y*b,c.z+u.z*a+v.z*b)
      }
    }
    P.needsUpdate=true
    this.geo.computeVertexNormals()
    // Rope meshes are deliberately never frustum-culled. Rebuilding their
    // moving sphere after every normal pass wastes CPU and is not consumed.
    // Shadow casting, material and knot/binding movement remain unchanged.
  }
}

type Tie={weaves:Weave[],tip:T.Group,y:number,sign:number}
const descriptions=[
 'Salt-aged hemp','Braided bast','Garnet silk and gold','Blackened leather','Midnight and silver'
]
export class Binding {
  readonly group=new T.Group()
  readonly receiver=new T.Group()
  private readonly parts:Tie[]=[]
  private readonly metal:Hardware
  private readonly thread:T.MeshStandardMaterial
  private readonly join?:T.Group
  private readonly cam?:T.Group
  private readonly W:number
  private readonly H:number
  private last=-1
  constructor(private id:number,width:number,top:number){
    this.W=width*1000;this.H=top*1000
    this.group.scale.setScalar(.001)
    this.receiver.scale.setScalar(.001)
    this.receiver.name='Clasp anchors'
    this.group.name='Binding · '+descriptions[id]
    this.metal=new Hardware(id)
    this.thread=new T.MeshStandardMaterial({roughness:[.84,.89,.46,.73,.49][id],metalness:[.04,.06,.24,.07,.23][id],vertexColors:true})
    this.thread.name=descriptions[id]
    if(id===1){this.join=new T.Group();this.metal.join(this.join);this.group.add(this.join)}
    const sides=id===2||id<2?[-1,1]:[1]
    for(const sign of sides){
      const y=[-52,-49,sign*82,-12,-8][id]
      if(id>1||sign===1){
        const anchor=new T.Group()
        anchor.position.set(id<=1?this.W*.5:this.W-17,y,0)
        this.metal.anchor(anchor)
        this.group.add(anchor)
      }
      const tip=new T.Group()
      this.group.add(tip)
      if(id<=1)this.metal.pendant(tip,sign)
      else{
        this.metal.latch(tip)
        if(id===3){
          this.cam=new T.Group()
          this.metal.cam(this.cam)
          tip.add(this.cam)
        }
        const seat=new T.Group()
        this.receiver.add(seat)
        seat.position.set(this.W-(id===2?47:id===3?55:45),y,(this.H+6)*.5)
        this.metal.seat(seat)
      }
      const count=id===2?2:id===4?3:1
      const weaves=Array.from({length:count},(_,j)=>new Weave(id<2?246:147,id,sign*3+j,this.group,this.thread))
      this.parts.push({weaves,tip,y,sign})
    }
    this.set(0)
  }
  set(value:number){
    const p=Math.min(1,Math.max(0,value))
    if(p===this.last)return
    this.last=p
    for(const tie of this.parts){
      if(this.id<=1)this.lace(tie,p)
      else this.clasp(tie,p)
      for(const cord of tie.weaves)cord.bend()
    }
  }
  // Untie the crossing, draw each end beyond the correct edge, then let its
  // weight pull the slack behind the board. Both lines stay in the scene.
  private lace({weaves,tip,y,sign:s}:Tie,p:number){
    const c=weaves[0],plant=this.id===1,H=this.H,W=this.W
    const x=plant?117:86,h=H+(plant?6.9:3.3)
    const edge=s<0?2.5-(H+6)*.5-3.5:W+4
    const pull=ramp(p,s<0?.013:.05,.35),swing=ramp(p,s<0?.27:.32,.67)
    const sag=ramp(p,.655,.899),settle=ramp(p,.85,1)
    const lift=sin(PI*swing),bend=sin(PI*pull)
    const restY=y+(plant?3*s:0)
    const knots=plant?[
      [9,0,0],[-4,4*s,5+3*s],[-15,16,7],[-31,26+5*s,5],[-39,14,2],[-31,4,4],[-10,2,4],
      [4,0,7-3*s],[8,6,9],[4,7,5],[-1,-6,2],[5,-24,3],[14,-40+5*s,2],[16,-48+5*s,1]
    ]:[
      [19,-1,0],[9,-1,2],[-2,3*s,5+3*s],[-11,5*s,4+3*s],[-14,1,8],[-10,-6,5-3*s],
      [-2,-2*s,4-3*s],[8,3,8],[11,10,5],[5,14,2],[-1,7,1],[5,-5,9],[17,-11,5],[32,-17+8*s,1],[44,-23+7*s,0]
    ]
    const pts=[new V(W*.5,restY,-9.1),new V(s<0?18:W-22,restY,-9.1)]
    if(s===-1){
      for(let k=0;k<=8;k++){
        const a=k*PI/8,R=(H+6)*.5+3.57
        const v=new V(2.5-R*sin(a),restY,(H-6)*.5-R*cos(a))
        const u=k/8
        v.x-=swing*u*u*R*1.33
        v.z+=swing*10*u
        v.lerp(new V(2.5-57*u,restY-22*u,-9.1-20*u*u),sag)
        v.lerp(new V(2.5-4*sin(u*PI),restY-50*u,-9.1-17*u),settle)
        pts.push(v)
      }
    }else{
      for(const [u,d] of [[-4,-9],[2,-7],[4,-2],[4,H*.48],[4,H],[2,H+3],[-5,H+3]]){
        const f=(d+9)/(H+12)
        const v=new V(W+u+15*swing*f,restY,d+8*swing*f)
        v.lerp(new V(W-4+39*f,restY-19*f,-9.1-21*f*f),sag)
        v.lerp(new V(W-4+5*sin(f*PI),restY-48*f,-9.1-17*f),settle)
        pts.push(v)
      }
    }
    const midX=s<0?32:W-25
    pts.push(new V(midX+(edge+s*29-midX)*swing-s*29*settle,restY-9*lift-51*sag-15*settle,h+36*lift+8*swing-(h+46)*sag))
    for(const [k,[a,b,d]] of knots.entries()){
      const u=k/(knots.length-1)
      const v=new V(x+s*a,y+b,h+d)
      v.lerp(new V(x+s*(19+(plant?61:46)*u),y-42*u+5*sin(PI*2*u),h+9*sin(PI*u)),pull)
      v.z+=24*bend*sin(PI*u)
      v.lerp(new V(edge+s*(40+55*u),y-14-118*u+6*s*sin(6*u),h+9+20*sin(PI*u)),swing)
      v.z+=43*lift*(.72+u*.28)
      v.lerp(new V(edge+s*(27+17*u),y-39-92*u,-42-87*u),sag)
      v.lerp(new V(s<0?16+76*u:W-17-66*u,y-71+22*u+21*sin(4*u),-39-36*u),settle)
      if(this.join&&s===1&&k===7){
        this.join.position.copy(v)
        this.join.position.z+=4.4
        this.join.rotation.z=-.7*pull+1.31*swing
      }
      pts.push(v)
    }
    const curve=new T.CatmullRomCurve3(pts)
    curve.arcLengthDivisions=380
    for(let j=0;j<=c.n;j++){
      const v=curve.getPointAt(j/c.n,c.path[j])
      // Project the cord's swept cross section against both the rolled spine
      // and the rectangular boards, including the imperfect fibre tips.
      const allowance=3.68
      if(v.x<2.5){
        const dx=v.x-2.5,dz=v.z-(H-6)*.5
        const f=Math.max(1,((H+6)*.5+allowance)/Math.hypot(dx,dz))
        v.x=2.5+dx*f;v.z=(H-6)*.5+dz*f
      }else{
        const x0=Math.min(W,v.x),z0=Math.max(-6,Math.min(H,v.z))
        const dx=v.x-x0,dz=v.z-z0,d=Math.hypot(dx,dz)
        if(d>0&&d<allowance){v.x=x0+dx*allowance/d;v.z=z0+dz*allowance/d}
      }
    }
    tip.position.copy(c.path[c.n])
    tip.rotation.set(-.8*sag,-.24*s*lift,s*(.14+.31*pull-.57*swing+.22*sin(5*PI*p)))
  }
  // Integrate the angular field along each strip at fixed arc length. Starting
  // at the rear tab, first unfold the upper return, then the lower corner.
  private clasp({weaves,tip,y,sign}:Tie,p:number){
    const id=this.id,W=this.W
    const delay=id===2&&sign>0?.092:0
    if(this.cam)this.cam.rotation.z=-PI*.5*ramp(p,0,.112)
    const unlock=ramp(p,id===3?.105:delay,.19+delay)
    const unfurl=ramp(p,.14+delay,.51+delay)
    const drop=ramp(p,.39+delay,.85+delay)
    const settle=ramp(p,.79+delay*.45,1)
    const rise=this.H+1.39,len=id===2?47:id===3?55:45
    const length=17+18+rise+len-1
    const h=new V()
    let theta=0
    for(const [j,c] of weaves.entries()){
      const a=j-(weaves.length-1)*.5,step=length/c.n
      const v=c.path[0].set(W-18,y+a*(id===4?13:8),-9.2)
      for(let i=1;i<=c.n;i++){
        const u=step*(i-.5)
        const low=ramp(u,15.7,27.3),high=ramp(u,24.7+rise,36.3+rise)
        const metal=ramp(u,length-42,length-30)-ramp(u,length-29,length-17)
        const hinge=ramp(u,length-32,length-16)
        theta=PI*.5*(low*(1-2*drop)+high*(1-unfurl-settle))-.117*metal
        theta-=.28*hinge*unlock*(1-unfurl)
        theta+=.24*drop*sin(PI*settle)*sin(.095*u+sign)*ramp(u,30,55)
        v.x+=step*cos(theta)
        v.z+=step*sin(theta)
        const t=i/c.n
        v.y=y+a*(id===4?13-8*ramp(t,.5,1):8)+sin(t*PI)*(id===3?1:2.6)*sin(2*PI*p)
        c.path[i].copy(v)
      }
      // Move the clamping tongue as a rigid piece, anchored to all endcaps.
      c.path[0].set(W-18,y+a*(id===4?13:8),-9.2)
      h.add(c.path[c.n])
    }
    tip.position.copy(h.multiplyScalar(1/weaves.length))
    tip.rotation.set(0,PI-theta,id===3?-.067*sin(PI*unlock):0)
  }
  dispose(){
    this.thread.dispose()
    this.metal.dispose()
  }
}
