import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {PI,cos,sin}=Math
type Mat=T.MeshStandardMaterial
type Group=T.Group
// All fastenings are modelled in millimetres. Batch local rigid hardware by finish.
// The socket belongs to the front board. The tongue belongs to the moving belt.
export class Hardware {
  private patina:Mat
  private edge:Mat
  private inlay:Mat
  constructor(private id:number) {
    this.patina=new T.MeshStandardMaterial({color:[0x88613d,0x407065,0x95612d,0x503d36,0x626479][id],metalness:.78,roughness:.49,vertexColors:true})
    this.edge=new T.MeshStandardMaterial({color:[0xe7b464,0xc99e58,0xf4c363,0xb8a28e,0xd8dcdd][id],metalness:.88,roughness:.33,vertexColors:true})
    this.inlay=new T.MeshStandardMaterial({color:[0x533425,0x377653,0x621726,0x281c18,0x111e40][id],metalness:.22,roughness:.44,vertexColors:true})
    this.patina.name=['Verdigris brass','Copper carbonate','Aged ormolu','Black oxide','Tarnished silver'][id]
    this.edge.name='Relief · '+this.patina.name
    this.inlay.name='Inlay · '+this.patina.name
  }
  private put(p:Group,g:T.BufferGeometry,m:Mat,x:number,y:number,z:number){
    g.translate(x,y,z)
    const f=g.attributes.position,colors=[]
    for(let i=0;i<f.count;i++){
      const a=f.getX(i),b=f.getY(i)
      const speckle=sin(24.24*a+33*b)*cos(4.565*a-6.09*b)
      const shade=.85+.143*speckle+.142*sin(1.04*a+.58*b)+.083*cos(.32*b-.88*a)
      colors.push(shade,shade*(1+.044*speckle),shade)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const o=new T.Mesh(g,m)
    p.add(o)
  }
  private disc(p:Group,m:Mat,x:number,y:number,z:number,r:number,t:number,n=32){
    this.put(p,new T.CylinderGeometry(r*.93,r,t,n).rotateX(PI*.5),m,x,y,z)
  }
  private ring(p:Group,m:Mat,x:number,y:number,z:number,r:number,t:number){
    this.put(p,new T.TorusGeometry(r,t,7,36),m,x,y,z)
  }
  private boss(p:Group,m:Mat,x:number,y:number,z:number,r:number){
    this.put(p,new T.SphereGeometry(r,12,8).scale(1,1,.68),m,x,y,z)
  }
  private bar(p:Group,m:Mat,x:number,y:number,z:number,w:number,h:number,d:number,a=0){
    this.put(p,new RoundedBoxGeometry(w,h,d,2,.59).rotateZ(a),m,x,y,z)
  }
  private relief(p:Group,m:Mat,outline:number[][],z:number,d:number){
    const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)))
    this.put(p,new T.ExtrudeGeometry(shape,{depth:d,bevelSize:.39,bevelThickness:.41,bevelSegments:3}),m,0,0,z)
  }
  private line(p:Group,m:Mat,v:number[][],z:number,r:number){
    const c=new T.CatmullRomCurve3(v.map(([x,y])=>new T.Vector3(x,y,z)))
    this.put(p,new T.TubeGeometry(c,v.length*5,r,7),m,0,0,0)
  }
  private batch(p:Group,name:string){
    p.name=name
    const src=[...p.children] as T.Mesh[]
    p.clear()
    for(const m of [this.patina,this.edge,this.inlay]){
      const pieces=src.filter(o=>o.material===m).map(o=>o.geometry.index?o.geometry.toNonIndexed():o.geometry)
      if(!pieces.length)continue
      const g=mergeGeometries(pieces)
      const mesh=new T.Mesh(g,m)
      mesh.castShadow=mesh.receiveShadow=true;mesh.name=name+' · '+m.name
      p.add(mesh)
      for(const part of pieces)part.dispose()
    }
    for(const o of src)o.geometry.dispose()
  }
  pendant(p:Group,side:number){
    const m=this.patina,e=this.edge
    this.ring(p,m,0,0,0,3.2,1.1)
    if(this.id===0&&side>0){
      // Eight handgrips on the miniature ship's wheel.
      this.ring(p,m,0,-14,0,10.7,1.84)
      this.ring(p,e,0,-14,1.39,10.7,.52)
      for(let i=0;i<8;i++){
        const a=PI/4*i
        this.bar(p,e,7.5*cos(a),-14+7.5*sin(a),0,16,1.55,1.82,a)
        this.boss(p,e,16*cos(a),-14+16*sin(a),0,1.77)
      }
      this.disc(p,m,0,-14,0,5.1,4)
      this.boss(p,e,0,-14,2,2.8)
    }else if(this.id===0){
      this.bar(p,m,0,-13,0,3.3,23,2.7)
      this.bar(p,e,0,-6,.2,16,2.1,1.88)
      this.line(p,e,[[-11,-15],[-8,-20],[0,-24],[8,-20],[11,-15]],0,1.82)
      for(const s of [-1,1])this.relief(p,m,[[s*12,-12],[s*13,-20],[s*7,-17]],-1,2)
      for(let i=0;i<4;i++)this.bar(p,e,0,-10-i*2.5,1.3,4.9,.87,.74,.48)
    }else{
      this.boss(p,this.inlay,0,-6,0,4)
      this.ring(p,e,0,-6,0,3.87,.61)
      this.relief(p,m,[[0,-8],[4,-13],[4.2,-18],[0,-26],[-5,-18],[-4,-12]],-1,2)
      this.line(p,e,[[0,-9],[1,-16],[0,-25]],1.41,.61)
      for(const s of [-1,1])for(let i=0;i<3;i++)
        this.bar(p,e,s*1.52,-14-i*2.3,1.34,3.65,.63,.55,.57*s)
    }
    this.batch(p,this.id===0?side===1?'Wheel':'Anchor':'Patinated leaf')
  }
  join(p:Group){
    this.ring(p,this.patina,0,0,0,8,1.7)
    for(let i=0;i<3;i++){
      const f=Array.from({length:17},(_,j)=>{
        const a=2*PI*i/3,b=a+j*.34,r=4.7-.23*j
        return [3*cos(a)+r*cos(b),3*sin(a)+r*sin(b)]
      })
      this.line(p,this.edge,f,1.44,.76)
    }
    this.batch(p,'Copper triskele')
  }
  seat(p:Group){
    const m=this.patina,e=this.edge
    this.disc(p,m,0,0,1.1,this.id===3?14.8:11.6,2.2,this.id===3?8:28)
    this.ring(p,e,0,0,2.3,8.8,.7)
    this.boss(p,e,0,0,2,2.9)
    for(const s of [-1,1]){
      this.bar(p,m,0,s*11,1,11,13,2)
      this.boss(p,e,0,s*14,2,2.1)
    }
    this.batch(p,'Keeper')
  }
  anchor(p:Group){
    // A pressed U staple straddles the terminations and pins them to the back.
    const half=[9,11,10,17,18][this.id]
    this.bar(p,this.patina,0,0,-6.35,10,half*2+6,1.15)
    this.bar(p,this.patina,0,0,-12,7,half*2+4,1.5)
    for(const s of [-1,1]){
      this.bar(p,this.patina,0,s*half,-9,7,2.83,6.6)
      this.boss(p,this.edge,0,s*half,-12.45,1.92)
    }
    this.batch(p,'Rear anchor')
  }
  cam(p:Group){
    this.disc(p,this.patina,0,0,3.2,6.5,3,8)
    this.bar(p,this.edge,0,0,4.9,9.2,2.58,1.8,.65)
    this.batch(p,'Quarter-turn pin')
  }
  latch(p:Group){
    const m=this.patina,e=this.edge,b=this.inlay
    if(this.id===2){
      this.relief(p,m,[[21,6],[14,6],[10,10],[5,9],[0,13],[-5,9],[-10,8],[-11,4],[-18,0],[-11,-4],[-10,-8],[-5,-9],[0,-13],[5,-9],[10,-10],[14,-6],[21,-6]],-.9,2.3)
      this.disc(p,b,0,0,1.7,9,1)
      this.ring(p,e,0,0,2.33,8.9,.84)
      this.bar(p,e,-2,0,2.45,1.5,11,1.23)
      this.bar(p,e,.8,2.3,2.47,8,1.5,1.2,.77)
      this.bar(p,e,.8,-2.3,2.47,8,1.5,1.2,-.77)
      for(const s of [-1,1]){
        this.bar(p,e,-2,5*s,2.4,4.8,1,1)
        this.boss(p,e,13,4*s,1.6,1.4)
        this.bar(p,e,18,4*s,.92,3.7,7.6,3.8)
      }
    }else if(this.id===3){
      this.relief(p,m,[[-13,-6],[-7,-13],[13,-13],[17,-9],[28,-10],[28,10],[17,9],[13,13],[-7,13],[-13,6]],-.91,2.33)
      this.disc(p,b,0,0,1.22,10.45,2,8)
      this.ring(p,e,0,0,2.36,9.1,.74)
      for(const s of [-1,1]){
        this.boss(p,e,12,8*s,1.74,1.6)
        this.bar(p,e,18,8*s,1.68,15,1,1)
        this.boss(p,m,-7,8*s,1.64,1.28)
      }
      const pivot=new T.CylinderGeometry(2.45,2.45,23,16)
      this.put(p,pivot,e,26,0,1.8)
      for(const y of [-8.8,0,8.8])this.put(p,new T.CylinderGeometry(2.97,2.97,5,16),m,26,y,1.8)
    }else{
      this.bar(p,m,10,0,0,29,16,3.3)
      this.disc(p,m,0,0,.14,13,2.91)
      this.disc(p,b,0,0,1.86,10.8,1.31)
      this.ring(p,e,0,0,2.02,11.2,.84)
      const moon=[]
      for(let i=0;i<=32;i++){const a=1.13+i*(2*PI-2.26)/32;moon.push([7.65*cos(a),7.65*sin(a)])}
      for(let i=0;i<=24;i++){const a=-1.86-i*(2*PI-3.72)/24;moon.push([5.34+7.07*cos(a),7.07*sin(a)])}
      this.relief(p,e,moon,2.6,.5)
      this.boss(p,e,4,1,2.84,1.34)
      for(let i=0;i<16;i++)this.boss(p,e,9.42*sin(i*PI/8),9.42*cos(i*PI/8),2.64,.51)
      for(const s of [-1,1])this.boss(p,e,19,s*5,1.66,1.84)
    }
    this.batch(p,['','','Gilt royal K','Hammered iron lock','Crescent clasp'][this.id])
  }
  dispose(){this.edge.dispose();this.inlay.dispose();this.patina.dispose()}
}
