import * as T from "three";
import fields from "./castings.json";
const {sin,cos,PI,pow}=Math;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(x:number)=>clamp(x)**2*(3-2*clamp(x));
type Metal=T.MeshStandardMaterial;

// C3 supplies the face detail. B6 supplies the curve of the seat.
// A set of rounded sections, in decreasing Y, wraps the mane into the wood.
export function sculptLion(lid:T.Group,D:number,A:number,relief:Metal,edge:Metal,dark:Metal){
  const [width,rows,enc]=fields.lion as [number,number,string];
  const bytes=atob(enc);
  const field=(x:number,j:number,off=0)=>{
    const i=Math.floor(x),f=x-i,k=2*(width*Math.min(j,rows-1)+i)+off;
    return bytes.charCodeAt(k)*(1-f)+bytes.charCodeAt(k+2)*f;
  };
  const add=(geo:T.BufferGeometry,m:Metal,label='')=>{
    const mesh=new T.Mesh(geo,m);
    mesh.name=label;mesh.castShadow=mesh.receiveShadow=true;
    lid.add(mesh);
  };
  const points:number[]=[],indices:number[]=[],colors:number[]=[],uv:number[]=[];
  // Rounded temples, pad of the muzzle, taper at the lower locks.
  const radii=[[40,37],[46,43],[54,55],[65,62],[79,72],[92,77],[98,77],
    [108,72],[118,65],[125,56],[133,48],[144,42],[150,36],[156,22],[161,4]];
  const radius=(j:number)=>{
    let n=1;
    while(radii[n][0]<j)n++;
    const [a,x]=radii[n-1],[b,y]=radii[n];
    return .001*(x+(y-x)*(j-a)/(b-a));
  };
  const N=256;
  for(let j=40;j<=161;j++){
    const y=.499+(.5-j/161)*.209;
    const barrel=D*Math.sqrt(1-(Math.max(y-A,0)/.184)**2);
    const inset=D-barrel;
    const R=radius(j);
    for(let i=0;i<N;i++){
      const a=PI*2*(i/N-.5),ca=cos(a),sa=sin(a);
      const dist=Math.abs(a), u=sa*R;
      const pt=77+u/.001255;
      const d=field(pt,j)/3000;
      const tone=field(pt,j,1)/255;
      const turn=smooth((dist-.72)/.96);
      const forehead=smooth((y-.514)/.035);
      const fade=smooth((y-.394)/.043);
      const wave=.66*sin(155*y+dist*3.4)+.4*sin(325*y+dist*4.1);
      // Swept locks have ridges on the side, not straight extrusion walls.
      const tress=(y-.4)*425+dist*4.25+1.44*sin(5.2*dist+sin(91*y))+.85*sin(104*y+dist*3);
      const lobe=.7*sin(tress)+.27*sin(tress*2+.8)+.18*sin(tress*3.16);
      const crest=(.00044*wave+.001*lobe)*(.45+.55*fade);
      const wrap=turn*(.56+.44*fade);
      const x=u+sa*wrap*crest;
      const cheek=(.022+.015*forehead)*fade+.006;
      const seat=barrel+.009+.014*(1-forehead)+.003*(1-fade);
      const sides=seat+ca*cheek+crest*ca;
      // Flatten the rear hemisphere into a shallow seat, below the barrel surface.
      const back=barrel-.003+(.012+.005*(1-forehead))*Math.pow(1+Math.min(ca,0),3);
      const sideZ=ca<0 ? sides+(back-sides)*smooth(-ca*3) : sides;
      // Broad planes under the chasing. Keep the muzzle round and the eye sockets recessed.
      const bulge=(a:number,b:number,w:number,h:number)=>Math.exp(-(((Math.abs(u)-a)/w)**2+((y-b)/h)**2));
      const anatomy=.008*bulge(0,.48,.026,.032)+.005*bulge(.033,.509,.017,.012)
         -.006*bulge(.023,.50,.01,.007)+.0021*bulge(.015,.519,.004,.012)-.003*bulge(.009,.469,.004,.0025)-.003*bulge(0,.454,.016,.002)+.005*bulge(.014,.461,.015,.012)+.004*bulge(0,.442,.016,.012);
      const front=D+.011-.48*inset+d*.61+.0032*(tone-.43)+.004*forehead+anatomy;
      const z=front*(1-turn)+sideZ*turn;
      const f=(.033+.93*pow(tone,1.6))*(1-turn)+(.21+.075*lobe+.037*ca+.01*wave)*turn;
      points.push(x*(1.069-.152*smooth((dist-.58)/.93)),y-.005,z);
      colors.push(f,.98*f,.92*f);uv.push(x*10,y*10);
      const v=(j-40)*N+i,n=(j-40)*N+(i+1)%N;
      if(j<161)indices.push(v,v+N,n,n,v+N,n+N);
    }
  }
  for(const end of [0,121]){
    const idx=points.length/3;
    points.push(0,points[end*N*3+1],end?.225:.176);
    colors.push(.44,.4,.31);uv.push(0,0);
    for(let i=0;i<N;i++){
      const a=end*N+i,b=end*N+(i+1)%N;
      if(end)indices.push(idx,b,a);else indices.push(idx,a,b);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(points,3));
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  const pos=g.attributes.position;
  for(let pass=0;pass<1;pass++){
    const src=pos.array.slice();
    for(let j=1;j<121;j++)for(let i=0;i<N;i++){
      const q=j*N+i;
      for(let k=0;k<3;k++){
        const at=(v:number)=>src[v*3+k];
        pos.array[q*3+k]=.49*at(q)+.1275*(at(q+N)+at(q-N)+at(j*N+(i+1)%N)+at(j*N+(i+N-1)%N));
      }
    }
  }
  g.computeVertexNormals();add(g,relief,'Lion · swept mane');

  // Measured in mm from the front of the barrel. Rail, width and runout
  // are independent at the cheek, temple, back of ear and goatee.
  type Rail=[number,number[][]]
  const locks:Rail[]=[
    [8,[[33,528,10],[45,530,9],[58,525,5],[66,514,2],[65,501,-4],[71,494,-5]]],
    [9,[[43,519,11],[57,517,9],[65,510,6],[69,498,7],[76,491,10],[78,479,11]]],
    [8,[[49,509,14],[66,505,13],[75,495,10],[74,480,13],[82,472,14],[80,462,11]]],
    [10,[[52,496,17],[68,495,17],[78,484,15],[80,470,16],[76,459,19],[81,450,14]]],
    [8,[[53,478,12],[69,472,13],[74,464,17],[74,454,18],[66,446,19],[70,434,14]]],
    [9,[[49,461,16],[62,457,19],[67,447,20],[63,435,18],[55,429,18],[57,416,13]]],
    [7,[[38,448,17],[55,443,19],[56,431,19],[46,418,20],[47,404,16]]],
    [7,[[21,440,19],[42,432,21],[46,418,19],[38,408,20],[37,396,17],[32,399,17]]],
    [8,[[34,517,14],[44,515,21],[59,515,20],[67,509,18],[72,500,13]]],
    [7,[[39,512,19],[51,505,25],[64,503,23],[72,494,20],[68,486,22]]],
    [8.4,[[35,506,23],[46,497,27],[58,494,28],[73,486,24],[76,475,20],[73,468,19]]],
    [8,[[37,501,21],[46,488,29],[56,485,31],[65,477,30],[67,468,27],[74,459,21],[72,450,21]]],
    [7,[[34,496,24],[42,482,29],[51,475,32],[55,465,33],[64,457,29],[67,447,24],[63,441,22]]],
    [8.4,[[32,485,24],[40,471,30],[47,466,34],[51,455,35],[59,446,31],[57,432,25],[61,426,22]]],
    [7,[[27,475,29],[36,465,34],[39,451,36],[49,440,34],[50,430,29],[45,420,27],[49,410,20]]],
    [8.2,[[21,463,34],[31,455,36],[35,444,36],[41,434,33],[39,422,33],[44,409,25],[40,402,21]]],
    [6.5,[[24,449,28],[28,436,36],[31,427,35],[28,416,33],[32,406,28],[30,397,22]]],
    [6,[[15,446,32],[21,435,40],[19,424,36],[24,414,32],[20,400,25],[24,395,21]]],
    [5.8,[[8,446,36],[13,436,44],[11,424,38],[15,412,34],[12,405,31],[15,396,23]]],
    [5,[[2,444,35],[4,433,44],[3,424,39],[7,411,34],[4,400,28],[1,393,21]]]
  ]
  // A continuous recessed channel runs down each fold. The broad side faces
  // the viewer near the jaw and gradually turns toward the side at the ear.
  function flute(sign:number,path:number[][],width:number,k:number){
    const path3=new T.CatmullRomCurve3(path.map(([x,y,z],i)=>new T.Vector3(sign*x,y+sign*.78*sin(k*2.32+i),z)))
    const a:number[]=[],rgb:number[]=[],ix:number[]=[],uv:number[]=[]
    const N=39,K=32
    for(let j=0;j<=N;j++){
      const u=j/N,pt=path3.getPoint(u),axis=path3.getTangent(u)
      const direct=new T.Vector3(sign*(k<8?1.45:.28+.41*u),-.14,1)
      const b=direct.cross(axis).normalize(),n=axis.clone().cross(b)
      const w=width*(.006+pow(sin(PI*u),.83)*(1.25-.69*u))*(1+.127*sin(8*u+k)+.073*cos(k*4.7+sign+12*u))
      if(k<20){
        const arc=sin(PI*u)
        pt.addScaledVector(b,arc*(1.42*sin(u*8.5+2.08*k+sign*.39)+.89*cos(k*2.4+sign)))
        pt.addScaledVector(n,arc*1.39*sin(k*2.26+u*5+sign*.43))
      }
      for(let i=0;i<K;i++){
        const angle=2*PI*i/K,x=sin(angle),h=cos(angle)
        const phase=(9.4+2.86*sin(k*4.2)+1.2*cos(6*u+sign))*x+1.06*sin(6*u+k)+.51*sign*u
        const trench=pow(.5-.5*cos(phase),3)*Math.max(h,0)
        const q=pt.clone().addScaledVector(b,w*x).addScaledVector(n,w*(.55*h-.42*trench+.085*sin(2*angle+u)))
        a.push(q.x*.001,(q.y+(k<20?(.82*sin(17*k+sign*2)+.71*cos(k*3+u*7))*u:0))*.001,D+q.z*.001);uv.push(.009*q.x,.009*q.y)
        const c=(.22+.48*Math.max(0,h)-.48*trench)*(k<8?.67:1)
        rgb.push(c,c*.92,c*.79)
        if(j){const l=j*K+i,r=j*K+(i+1)%K;ix.push(l-K,l,r-K,l,r,r-K)}
      }
    }
    for(let i=2;i<K;i++){const end=N*K;ix.push(0,i-1,i,end,end+i,end+i-1)}
    const curl=new T.BufferGeometry()
    curl.setAttribute('position',new T.Float32BufferAttribute(a,3));curl.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    curl.setAttribute('color',new T.Float32BufferAttribute(rgb,3));curl.setIndex(ix);curl.computeVertexNormals();add(curl,relief)
  }
  // Dark bronze undercuts, a brighter iris and polished eyelids.
  const shadow=dark.clone()
  shadow.name='Lion · recessed chasing';shadow.color.set(0x322014);shadow.metalness=.63
  const dome=(x:number,y:number,z:number,w:number,h:number,d:number,m:Metal,tilt=0)=>{
    const g=new T.SphereGeometry(1,28,18);g.scale(w*.001,h*.001,d*.001);g.rotateZ(tilt)
    g.translate(x*.001,y*.001,D+z*.001);add(g,m)
  }
  function line(s:number,points:number[][],r:number,m:Metal){
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(s*x*.001,y*.001,D+z*.001)))
    add(new T.TubeGeometry(curve,points.length*4,r*.001,8),m)
  }
  for(const s of [-1,1]){
    locks.forEach(([w,path],i)=>flute(s,path,w,i))
    // Stagger short locks into the long beard, following the lip at C3.
    flute(s,[[2,450,44],[5,445,46],[6,438,48],[3,429,46],[2,418,40]],4.6,28)
    flute(s,[[9,450,42],[14,447,43],[15,441,45],[14,435,43],[18,425,39],[20,417,36]],5.3,29)
    flute(s,[[21,450,36],[24,444,41],[23,438,43],[27,430,38],[29,427,31]],4.7,30)
    flute(s,[[50,487,26],[60,478,34],[72,471,29],[76,462,26],[71,455,22],[69,451,17]],4.5,31)
    flute(s,[[42,467,32],[49,460,38],[61,452,33],[62,443,32],[57,437,30],[57,431,23]],4.4,32)
    // Auricle with rolled rim and inset cavity, swept below the coronet.
    dome(48*s,521,14,15,8.1,7,dark,.51*s)
    dome(49*s,521.5,19,10,4,2,shadow,.5*s)
    line(s,[[35,518,17],[36,519,21],[46,529,19],[58,532,15],[60,526,16],[55,520,20],[47,517,22],[41,517,23]],2.1,edge)
    dome(22*s,499,30.2,8.2,3.9,3.5,shadow,.15*s)
    dome(21.2*s,499.4,32.5,3.4,2.7,2.24,dark)
    dome(21.2*s,499.5,34.5,1.25,1.67,.62,shadow)
    line(s,[[12,497,36.4],[18,502,34.2],[24,503,33],[32,501,32.7],[37,504,28],[41,508,22]],1.12,dark)
    line(s,[[14,497,35],[20,495.9,32.7],[26,496.5,32],[32,501,32.2]],.87,dark)
    flute(s,[[7,506,34],[15,509,38],[25,512,36],[36,515,29],[43,510,19]],4,24)
    flute(s,[[6,506,34],[8,515,38],[12,522,30],[21,531,21],[24,536,15]],2.6,25)
    line(s,[[0,453,54.6],[11,451,52.2],[20,450,46.3],[25,452,41.5],[31,456,33],[32,458,29]],.81,shadow)
    dome(s*9.1,473,57,4.6,1.93,1.72,shadow,.5*s)
    line(s,[[0,469,58],[5,470,57.8],[10,475,58.6],[14,475,54],[15,471,52]],1.18,dark)
    for(let j=0;j<4;j++){
      const x=12+j*3.34
      dome(s*x,463+.6*j,56-1.58*j-.48*j*j,.81,.68,1.0,shadow)
    }
  }
  dome(0,469,57.87,1.37,1.56,1,shadow)
  line(1,[[0,470,58],[0,465,58.3],[0,457,56.5],[0,453,54]],.59,shadow)
  // Separate pierced coronet. Front and side points meet a continuous oval band.
  const plane=(a:number,h:number,r=0)=>{
    const x=(.053+.32*h+r)*sin(a);
    const z=D-.027-.35*h+(.037+.20*h+r)*cos(a);
    return new T.Vector3(x,.536+h-.005*sin(a)**2,z);
  };
  const wire=(pts:T.Vector3[],r:number,m:Metal,closed=false)=>{
    const path=new T.CatmullRomCurve3(pts,closed);
    add(new T.TubeGeometry(path,Math.max(14,pts.length*2),r,8,closed),m);
  };
  const bead=(p:T.Vector3,r:number)=>{
    const geo=new T.SphereGeometry(r,14,10);geo.translate(p.x,p.y,p.z);add(geo,edge);
  };
  const ring=new T.CylinderGeometry(1,1,.018,72,1,false);
  const p=ring.attributes.position;
  for(let i=0;i<p.count;i++){
    const v=plane(Math.atan2(p.getX(i),p.getZ(i)),p.getY(i)+.009);
    if(Math.hypot(p.getX(i),p.getZ(i))<.1)v.set(0,.543+p.getY(i),D-.028);
    p.setXYZ(i,v.x,v.y,v.z);
  }
  ring.computeVertexNormals();add(ring,dark);
  for(const h of [0,.004,.014,.018]){
    wire(Array.from({length:64},(_,i)=>plane(i*PI/32,h)),h===.004?.0013:.0026,h===.014?dark:edge,true);
  }
  for(let i=0;i<32;i++)bead(plane(i*PI/16,.009,.0012),i%2?.0015:.0027);
  for(let j=0;j<20;j++){
    const a=j*PI/10;
    for(const s of [-1,1])wire([plane(a,.004,.001),plane(a+s*.076,.009,.0018),plane(a,.014,.001)],.00082,edge);
  }
  const step=PI/5;
  for(let k=-5;k<5;k++){
    const a=k*step;
    const height=(t:number)=>.043+.010*Math.cos(t)+.003*cos(5*t);
    const top=height(a);
    bead(plane(a,top),.00525);
    const section=new T.Shape();
    section.moveTo(-.008,.016);section.quadraticCurveTo(-.004,.022,-.002,top-.002);
    section.lineTo(.002,top-.002); section.quadraticCurveTo(.004,.022,.008,.016);section.closePath();
    const tip=new T.ExtrudeGeometry(section,{depth:.004,bevelSize:.0014,bevelThickness:.0011,bevelSegments:3});
    const P=tip.attributes.position;
    for(let i=0;i<P.count;i++){
      const v=plane(a+P.getX(i)/.061,P.getY(i),P.getZ(i)-.002);
      P.setXYZ(i,v.x,v.y,v.z);
    }
    tip.computeVertexNormals();add(tip,dark);
    for(const side of [-1,1]){
      wire([plane(a+side*.18,.018),plane(a+side*.08,.028),plane(a,top-.006),plane(a,top)],.0032,dark);
    }
    const pts=Array.from({length:19},(_,i)=>{
      const b=a+step*i/18;
      return plane(b,.023+(height(b)-.023)*(1-pow(Math.max(0,sin(i*PI/18)),.58)),.001);
    });
    wire(pts,.0024,edge);
    bead(plane(a,.027,.0018),.0038);
  }
}

