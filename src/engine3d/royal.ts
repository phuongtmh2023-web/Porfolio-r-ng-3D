import {createSurface} from '../engine3d/surface'
import {regalia} from './regalia'
import {chasing} from './chasing';
import {sculptLion} from "./sculpt";
import {jewel} from './jewels'
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { makeParchment } from "../engine/paper";
import { pbrFromCanvas } from "./materials";
import castings from "./castings.json";
import { makeWood, makeCloth, applyPBR, pbr, normalFromHeight, pfbm, type PBR } from "./materials";
import { ringSolid, type Chest3D, type Mats } from "./chest";

type Mat = T.MeshStandardMaterial;
type Parent = T.Object3D;
const PI=Math.PI;
const {sin,cos}=Math;
const V=T.Vector3;
const sides=[-1,1];
const std=(color:number,metalness=0,roughness=.6)=>new T.MeshStandardMaterial({color,metalness,roughness});

// Pitting and iron oxide accumulated in the low spots of the gilding.
function gilding(): PBR {
  const S=384, c=createSurface(),rough=createSurface();
  c.width=c.height=rough.width=rough.height=S;
  const g=c.getContext("2d")!,r=rough.getContext("2d")!;
  const al=g.createImageData(S,S),rr=r.createImageData(S,S),h=new Float32Array(S*S);
  let seed=932;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){
    const u=i/S,v=j/S,k=i+j*S;
    const wear=pfbm(u,v,9,9,34,4), speck=pfbm(u,v,55,55,8,3);
    const pitting=Math.max(0,.56-speck)*Math.max(.1,1.4-wear)+Math.pow(noise(),14)*.38;
    const f=.76+wear*.32-pitting*.75+noise()*.11;
    al.data.set([185*f,134*f,69*f,255],k*4);
    const a=255*(.36+.42*pitting-.14*wear+.12*noise());
    rr.data.set([a,a,a,255],k*4);
    h[k]=.13*speck-.23*pitting+.095*noise();
  }
  g.putImageData(al,0,0);r.putImageData(rr,0,0);
  return pbr(c,normalFromHeight(h,S,S,2),rough);
}
export function royalMaterials():Mats {
  const wood=makeWood({size:768,dark:[22,11,9],light:[75,43,32],seed:83,weather:.055,grainFreq:68,worn:.085,dust:.017});
  // Fine longitudinal vessels with slow, continuous cross-grain deflection.
  const canvas=wood.map.image as HTMLCanvasElement;
  const ctx=canvas.getContext('2d')!,im=ctx.getImageData(0,0,768,768);
  for(let y=0;y<768;y++)for(let x=0;x<768;x++){
    const v=y/768+.021*sin(x*2*PI/768+sin(y*.021))+.005*sin(x*12*PI/768+y*.04);
    const streak=pfbm(x/768,v+1,43,380,41,3);
    const pores=pfbm(x/768,v+1,121,354,66,2);
    const f=.78+pfbm(x/768,v+1,5,14,29,4)*.4+(streak-.5)*1.04+(pores-.5)*.69;
    for(let k=0;k<3;k++)im.data[(x+y*768)*4+k]*=f;
  }
  ctx.putImageData(im,0,0);
  const velvet=makeCloth([73,13,24],99,512), gold=gilding();
  const outer=std(0xffffff,0,1),band=std(0xc5b595,.89,1.14),trim=std(0xf6e1bd,.88,.98),cloth=std(0xffffff,0,1);
  applyPBR(outer,wood,.54);applyPBR(band,gold,.51);applyPBR(trim,gold,.45);applyPBR(cloth,velvet,.43);
  cloth.roughness=.94;
  velvet.map.repeat.set(1.6,1.6);velvet.normalMap.repeat.set(1.6,1.6);
  const brass=std(0xd9a452,.89,.356),iron=std(0x211410,.45),parch=std(0xc6a273,0,.83),leather=std(0x64131e,0,.4);
  const scroll=pbrFromCanvas(makeParchment(384,512,[211,186,146],false,17),{relief:.45,rough:.81});
  parch.color.set(0xffffff);applyPBR(parch,scroll,.35);
  return {outer,inner:cloth,edge:outer,end:outer,band,trim,brass,cloth,iron,leather,parch,coin:brass,
    all:[outer,band,trim,cloth,brass,iron,parch,leather],pbrs:[wood,velvet,gold,scroll]};
}

// The measured heights have a sampling pitch of 1/3000 metre in Z.
// Cut away unoccupied cells and close every edge to the backing surface.
export function relief(id:keyof typeof castings,w:number,h:number,thickness:number) {
  const [nx,ny,encoded]=castings[id] as [number,number,string];
  const bytes=atob(encoded), index=new Int32Array(nx*ny).fill(-1);
  const xyz:number[]=[],uv:number[]=[],colors:number[]=[],faces:number[]=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const k=j*nx+i,depth=bytes.charCodeAt(2*k)/3000;
    if(!depth)continue;
    const x=(i/(nx-1)-.5)*w, y=(.5-j/(ny-1))*h;
    if(id==='crest' && Math.abs(x)>.072+Math.max(-.022,y*.12))continue;
    const a=.041+.893*(bytes.charCodeAt(2*k+1)/255)**1.64;
    index[k]=xyz.length/3;
    const shoulder=id==='crest' ? Math.min(.009,Math.max(0,(-y-.051)*.58)) : 0;
    xyz.push(x,y,depth+thickness+shoulder,x,y,0);
    colors.push(a,a,a,.26,.20,.16);uv.push(x*5,y*5,x*5,y*5);
  }
  // Relax the stair steps of the traced casting in plan without erasing
  // the keyhole. Each boundary vertex is shared by its front, bevel and back.
  const border:number[][]=[], neighbors=new Map<number,number[]>();
  function edge(a:number,b:number){
    border.push([a,b]);
    for(const [i,j] of [[a,b],[b,a]]){
      const adjacent=neighbors.get(i)??[];adjacent.push(j);neighbors.set(i,adjacent);
    }
  }
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const k=j*nx+i,a=index[k],b=index[k+nx],c=index[k+nx+1],d=index[k+1];
    if(Math.min(a,b,c,d)<0)continue;
    faces.push(a,b,c,a,c,d,a+1,c+1,b+1,a+1,d+1,c+1);
    if(!i||index[k-1]<0||index[k+nx-1]<0)edge(a,b);
    if(j===ny-2||index[k+nx*2]<0||index[k+nx*2+1]<0)edge(b,c);
    if(i===nx-2||index[k+2]<0||index[k+nx+2]<0)edge(c,d);
    if(!j||index[k-nx]<0||index[k-nx+1]<0)edge(d,a);
  }
  if(id==='lock'||id==='crest'){
    const grid=xyz.slice();
    for(let pass=0;pass<5;pass++){
      const a=xyz.slice();
      for(const [v,nb] of neighbors){
        if(nb.length!==2)continue;
        for(let c=0;c<2;c++){
          const val=.08*grid[3*v+c]+.44*a[3*v+c]+.24*(a[3*nb[0]+c]+a[3*nb[1]+c]);
          xyz[3*v+c]=val;xyz[3*v+3+c]=val;
        }
      }
    }
  }
  const beveled=new Map<number,number[]>();
  const outward=new Map<number,T.Vector2>();
  for(const [a,b] of border){
    const n=new T.Vector2(xyz[3*b+1]-xyz[3*a+1],xyz[3*a]-xyz[3*b]).normalize();
    for(const i of [a,b]){
      const sum=outward.get(i)??new T.Vector2();
      outward.set(i,sum.add(n));
    }
  }
  for(const [i,v] of outward){
    const x=xyz[3*i],y=xyz[3*i+1],h=xyz[3*i+2];
    const radius=Math.min(h*.31,id==='lock'?.00075:id==='crest'?.00051:.00028);
    v.normalize();
    const chain=[i];
    for(const [dx,dz,light] of [[.72,.27,.76],[1,1,.55],[0,0,.24]]){
      const t=xyz.length/3;
      chain.push(t);
      xyz.push(x+v.x*radius*dx,y+v.y*radius*dx,dz?h-radius*dz:0);
      colors.push(light,light*.96,light*.89);uv.push(x*5,y*5);
    }
    // Keep the reverse contour on its relaxed grid to avoid collapsing thin curls.
    beveled.set(i,chain);
  }
  for(const [a,b] of border){
    const p=beveled.get(a)!,q=beveled.get(b)!;
    for(let k=0;k<3;k++)faces.push(q[k],p[k],p[k+1],q[k],p[k+1],q[k+1]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(faces);g.computeVertexNormals();
  const N=g.attributes.normal;
  for(let i=0;i<N.count;i++)if(N.getX(i)===0&&N.getY(i)===0&&N.getZ(i)===0)N.setZ(i,1);
  return g;
}
export {put,block,oval,rod,wire,batch};
function put(p:Parent,g:T.BufferGeometry,m:Mat,x=0,y=0,z=0,name=''){
  const o=new T.Mesh(g,m);o.position.set(x,y,z);o.name=name;o.castShadow=o.receiveShadow=true;p.add(o);return o;
}
function block(p:Parent,m:Mat,x:number,y:number,z:number,w:number,h:number,d:number,b=.002,name=''){
  const g=new RoundedBoxGeometry(w,h,d,1,Math.min(b,w*.45,h*.45,d*.45));
  const pos=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<pos.count;i++){
    const f=Math.floor(i/(pos.count/6))>>1;
    const a=f===0?pos.getZ(i)+z:pos.getX(i)+x;
    const e=f===1?pos.getZ(i)+z:pos.getY(i)+y;
    uv.setXY(i,a*(m.metalness?5.8:1.05)+y*3.23,e*(m.metalness?5.8:3.25)+x+z);
  }
  return put(p,g,m,x,y,z,name);
}
function oval(p:Parent,m:Mat,x:number,y:number,z:number,a:number,b:number,c:number,n=12){
  const g=new T.SphereGeometry(1,n,Math.max(6,n/2));g.scale(a,b,c);return put(p,g,m,x,y,z);
}
function rod(p:Parent,m:Mat,x:number,y:number,z:number,r:number,len:number,axis='y',n=18){
  const g=new T.CylinderGeometry(r,r,len,n);
  if(axis==='x')g.rotateZ(PI/2);
  if(axis==='z')g.rotateX(PI/2);
  return put(p,g,m,x,y,z);
}
function wire(p:Parent,m:Mat,pts:number[][],r:number,steps=22){
  return put(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q=>new V(...q))),steps,r,6),m);
}
function batch(p:Parent,name:string){
  // Keep movable parts separate. Consolidate static detail by finish.
  const sets=new Map<Mat,T.BufferGeometry[]>();
  for(const obj of [...p.children]){
    if(!(obj instanceof T.Mesh)||obj.name)continue;
    const m=obj.material as Mat;
    if(!sets.has(m))sets.set(m,[]);
    obj.updateMatrix();
    const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry;
    geo.applyMatrix4(obj.matrix);geo.clearGroups();
    sets.get(m)!.push(geo);p.remove(obj);
  }
  for(const [m,list] of sets)put(p,mergeGeometries(list),m,0,0,0,name+' · '+m.name);
}
export function buildRoyal(ch:Chest3D){
  const M=ch.mats, {outer:wood,band:gold,trim,brass:edge,cloth:velvet,leather:wax,parch,iron}=M;
  [wood,gold,trim,velvet,edge,iron,parch,wax].forEach((m,i)=>m.name=['Walnut','Antique gilt','Chased brass','Wine velvet','Burnished rims','Blackened recess','Parchment','Sealing wax'][i]);
  const body=ch.body,lid=new T.Group(),tray=ch.contents;
  const H=.352, A=.425, D=.217, W=.486, pinZ=-(D+.028), postZ=D-.0215, well=D-.022;
  ch.lidPivot.position.set(0,H,pinZ);
  ch.lidPivot.add(lid);lid.position.copy(ch.lidPivot.position).negate();lid.name="Barrel and crown";
  block(body,wood,0,-.005,0,W*2,.04,D*2,.003);
  for(let i=0;i<4;i++){
    const y=.014+(i+.5)*.084;
    for(const s of sides){
      block(body,wood,0,y,s*(D-.011),W*2,.0824,.022,.0023);
      block(body,wood,s*.471,y,0,.03,.0824,well*2,.0018);
    }
  }
  block(tray,velvet,0,.115,0,.91,.202,well*2,.01);
  for(const s of sides){
    block(tray,velvet,0,.282,s*(well-.004),.917,.135,.009,.005);
    block(tray,velvet,s*.454,.282,0,.015,.135,well*2-.012,.006);
    block(body,gold,0,-.008,s*(D-.002),.91,.046,.019);
    block(body,gold,s*.483,-.008,0,.017,.04,well*2+.009);
    for(const y of [-.026,.011,.344]){
      block(body,trim,0,y,s*D,.907,.006,.018);
      block(body,trim,s*.484,y,0,.016,.006,well*2+.021);
    }
    block(body,trim,0,.349,s*(D-.011),.975,.005,.027);
    block(body,trim,s*.472,.349,0,.032,.005,well*2-.003);
    // Mitered textile corner returns cover the backs of the column seats.
    for(const t of sides){
      block(tray,velvet,s*.424,.282,t*(D-.061),.081,.132,.069,.009);
      block(lid,velvet,s*.426,.393,t*(D-.063),.072,.076,.068,.009);
    }
    block(tray,velvet,0,.337,s*(well-.009),.78,.011,.011,.007);
    block(lid,velvet,0,.37,s*(D-.031),.797,.011,.011,.006);
    // Lower frame, including the velvet-covered return on all four inner faces
    block(lid,gold,0,.389,s*(D-.004),.965,.069,.026);
    block(lid,gold,s*.478,.389,0,.036,.069,well*2+.014);
    block(lid,velvet,0,.391,s*(D-.022),.919,.073,.01);
    block(lid,velvet,s*.457,.391,0,.014,.073,well*2-.007);
    for(const y of [.361,.421]){
      block(lid,trim,0,y,s*(D+.009),.978,.012,.01,.0027);
      block(lid,trim,s*.495,y,0,.009,.012,2*D-.009,.0027);
    }
    for(const t of sides){
      oval(lid,edge,s*.496,.391,t*.105,.006,.009,.009);
      const x=s*.458,z=t*postZ;
      // stepped square shoes, octagonal column drums and leaf fluting
      block(body,gold,x,-.015,z,.117,.05,.127,.005);
      block(body,trim,x,.012,z,.107,.011,.112);
      rod(body,gold,x,.042,z,.055,.05,'y',10);
      rod(body,gold,x,.184,z,.042,.235,'y',24);
      rod(body,gold,x,.301,z,.047,.052,'y',12);
      block(body,gold,x,.334,z,.098,.034,.098,.006);
      for(const [y,r,h] of [[.068,.054,.009],[.078,.045,.008],[.269,.044,.009],[.278,.05,.007],[.315,.051,.008],[.345,.048,.009]])
        rod(body,trim,x,y,z,r,h,'y',20);
      for(let k=0;k<16;k++){
        const a=2*PI*k/16,dx=cos(a),dz=sin(a);
        rod(body,trim,x+.042*dx,.175,z+.042*dz,.0041,.184,'y',8);
        for(const [y,r,h] of [[.046,.054,.014],[.295,.046,.015],[.083,.041,k%2?.017:.033]])
          oval(body,trim,x+r*dx,y,z+r*dz,.005,h,.005,8);
      }
      // Raised palmettes climbing the foot of each fluted post.
      for(const [dx,dz] of [[0,t],[s,0]]){
        const polar=(side:number,h:number,r:number)=>{
          const f=side/.04;
          return [x+r*(dx*cos(f)+dz*sin(f)),h,z+r*(dz*cos(f)-dx*sin(f))];
        };
        for(const dir of sides){
          for(let j=0;j<3;j++){
            const height=.148-j*.019;
            const points=Array.from({length:11},(_,i)=>{
              const u=i/10;
              return polar(dir*(.004+.009*j+.012*sin(PI*u)+.004*u),.075+(height-.075)*u,.043+.0015*sin(PI*u));
            });
            wire(body,trim,points,.00285,12);
          }
        }
        const p=polar(0,.143,.044);
        oval(body,edge,p[0],p[1],p[2],.004,.011,.004);
        for(const j of [-1,0,1]){
          const f=j*.026;
          for(const dir of sides){
            const points=[polar(f,.274,.05),polar(f+dir*.010,.285,.051),polar(f+dir*.007,.297,.05),polar(f,.303,.05)];
            wire(body,trim,points,.0024,9);
          }
        }
      }
      block(lid,gold,x,.388,z,.099,.069,.096,.006);
      for(const y of [.361,.419])block(lid,trim,x,y,z,.104,.011,.097,.003);
      oval(lid,trim,x,.423,z,.046,.039,.049,28);
      for(let k=0;k<8;k++){
        const a=2*PI*k/8;
        oval(lid,trim,x+.016*cos(a),.39+.015*sin(a),z+.0485*t,.007,.006,.004,12);
        oval(lid,trim,x+.05*s,.39+.015*sin(a),z+.016*cos(a),.004,.006,.007,8);
      }
      oval(lid,edge,x,.39,z+.049*t,.008,.008,.006);
      oval(lid,edge,x+.052*s,.39,z,.006,.008,.008);
      for(const y of [.028,.326]){
        oval(body,trim,s*.39,y,t*(D+.001),.012,.012,.005);
        oval(body,trim,s*.486,y,t*(D-.089),.005,.011,.011);
      }
    }
  }

  function arc(m:Mat,x:number,w:number,a:number,b:number,th:number,t0=0,t1=PI){
    const g=ringSolid({cz:0,aO:a,bO:b,aI:a-th,bI:b-th,t0,t1,x0:x-w/2,x1:x+w/2,n:Math.ceil(68*(t1-t0)/PI),vOff:t0*.42});
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(m.metalness?3.6:.67),uv.getY(i)*(m.metalness?.72:.39));
    put(lid,g,m,0,A,0);
  }
  for(let k=0;k<8;k++)arc(wood,0,.923,D,.184,.021,k*PI/8+.0017,(k+1)*PI/8-.0017);
  arc(velvet,0,.919,D-.021,.163,.012);
  for(const s of sides){
    // Solid arched end caps and the inset textile lining
    for(const inside of [false,true]){
      const a=inside?D-.028:D+.001,b=inside?.157:.184;
      const profile=new T.Shape();profile.moveTo(-a,0);
      for(let k=1;k<=64;k++)profile.lineTo(-a*cos(k*PI/64),b*sin(k*PI/64));
      profile.closePath();
      const g=new T.ExtrudeGeometry(profile,{depth:inside?.012:.029,bevelEnabled:false});
      g.rotateY(s*PI/2);
      for(let i=0;i<g.attributes.uv.count;i++)g.attributes.uv.setXY(i,g.attributes.uv.getX(i),g.attributes.uv.getY(i)*3);
      put(lid,g,inside?velvet:wood,s*(inside?.446:.458),A,0);
    }
    arc(gold,.459*s,.082,D+.01,.198,.024);
    arc(trim,.23*s,.041,D+.009,.194,.012);
    for(const dx of [-.019,.019])arc(edge,.23*s+dx,.0033,D+.0105,.1955,.0034);
    for(const dx of [-.038,-.02,.02,.038])arc(trim,.459*s+dx,.005,D+.013,.201,.007);
    arc(trim,.459*s,.003,D+.013,.201,.006);
    // C2 botanical chasing follows the elliptical barrel. Each folded leaf
    // has a midrib and two independently lit faces along the length of the band.
    const arch=(q:number,u:number,h:number)=>{
      const a=D+.01+h,b=.198+h;
      return [.459*s+u,A+b*sin(q),-a*cos(q)];
    };
    for(const u of [-.032,.032]){
      const pts=Array.from({length:61},(_,j)=>arch(.025+j*(PI-.05)/60,u,.0001));
      wire(lid,edge,pts,.00145,64);
    }
    for(let k=0;k<19;k++){
      const a=.016+k*(PI-.081)/19;
      for(const t of sides){
        const pos:number[]=[],idx:number[]=[],tex:number[]=[];
        for(let j=0;j<=12;j++){
          const f=j/12,bow=sin(PI*f),path=.001+.016*sin(f*2.23);
          for(let l=0;l<5;l++){
            const v=l/2-1,q=a+.204*f+.012*v*bow;
            const u=t*(path+v*(.0081*bow+.00036));
            const h=.0013+bow*(.0042-.0035*Math.abs(v)+.00046*cos(f*12));
            const p=arch(q,u,h);pos.push(...p);tex.push((.5+p[0])*6,q);
            if(j&&l){
              const i=j*5+l;
              if(t<0)idx.push(i-6,i-5,i,i-6,i,i-1);
              else idx.push(i-6,i,i-5,i-6,i-1,i);
            }
          }
        }
        const leaf=new T.BufferGeometry();
        leaf.setAttribute('position',new T.Float32BufferAttribute(pos,3));
        leaf.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
        leaf.setIndex(idx);leaf.computeVertexNormals();put(lid,leaf,trim);
        wire(lid,edge,Array.from({length:10},(_,j)=>arch(a+.204*j/9,t*(.001+.016*sin(j/9*2.23)),.002+.0044*sin(j/9*PI))),.00077,11);
      }
    }
    // Scrolls and beads along the end of the barrel appear in A3 and A4.
    for(const r of [.177,.194]){
      const pts=Array.from({length:76},(_,i)=>{
        const a=.025+i*(PI-.05)/75;
        return [s*.5003,A+r*sin(a),-(D+.01+r-.198)*cos(a)];
      });
      wire(lid,edge,pts,.00125,80);
    }
    for(let k=0;k<9;k++){
      const a=(k+1)*PI/10;
      oval(lid,trim,.501*s,A+.185*sin(a),-(D-.003)*cos(a),.003,.0058,.0058);
      for(const side of sides){
        const pts=Array.from({length:13},(_,j)=>{
          const q=a+side*(.044+.0074*j);
          const alt=.004*sin(.41*j-.9);
          return [s*.5006,A+(.185+alt)*sin(q),-(D-.003+alt)*cos(q)];
        });
        wire(lid,trim,pts,.00145,14);
      }
    }
  }
  for(const s of sides){
    for(const h of [.06,.12]){
      const z=Math.sqrt(1-(h/.184)**2)*(D+.001);
      block(lid,iron,s*.487,A+h,0,.0019,.0031,2*z,.0003);
    }
  }
  hinges(body,lid,H,pinZ,iron,trim,gold);
  const reliefMat=std(0xdfab65,.85,.386);
  reliefMat.normalMap=gold.normalMap;reliefMat.normalScale.set(.61,.61);
  reliefMat.vertexColors=true;reliefMat.name="Fire gilding · recessed patina";
  M.all.push(reliefMat);
  // Frieze sampled in C2. Leave the moving hinge leaves proud of the back plate.
  for(const s of sides){
    if(s>0)chasing(lid,trim,edge,D+.009,true);
    const rear=relief('frieze',.357,.045,.0002);
    rear.rotateY(PI);
    if(s<0)rear.rotateZ(PI);
    put(lid,rear,reliefMat,s*.21,.391,-D-.00895,'Gilt scroll · rear');
  }
  sculptLion(lid,D,A,reliefMat,edge,trim);
  chasing(body,trim,edge,D+.001,false);
  regalia(body,D,gold,trim,edge,iron);
  block(body,iron,.001,.277,D+.008,.059,.101,.015,.007);
  for(const s of sides)for(const dy of [-1,1])
    block(body,gold,s*.035,.343+dy*.007,D+.007,.017,.008,.016);
  block(body,gold,-.037,.319,D+.007,.013,.032,.016);
  const seat=new T.TorusGeometry(.027,.0053,12,64);seat.scale(1,1.265,1);
  put(body,seat,iron,0,.336,D+.027);
  const lip=new T.TorusGeometry(.02435,.00098,8,64);lip.scale(1,1.27,1);
  put(body,lip,trim,0,.336,D+.032);
  const bezel=new T.TorusGeometry(.027,.0038,10,52);bezel.scale(1,1.27,1);
  put(body,bezel,edge,0,.336,D+.0299);
  jewel(body,M,'ruby',.336,D+.029);
  for(let i=0;i<58;i++){
    const a=i*2*PI/58;
    oval(body,trim,.0303*sin(a),.336+.0382*cos(a),D+.0318,.0015,.0015,.0014,8);
  }
  for(const a of [.72,-.72,PI-.72,PI+.72]){
    oval(body,trim,.025*sin(a),.336+.031*cos(a),D+.035,.0029,.0031,.0034);
  }
  for(const s of sides)for(const y of [.276,.306,.336])
    oval(body,edge,s*.041,y,D+.025,.0034,.0034,.0029);
  // Internal moving bolt, with a mortise in the downward facing staple.
  ch.boltPart.name='Sliding bolt';ch.lockPivot.add(ch.boltPart);
  block(ch.boltPart,trim,-.009,.343,D+.01,.052,.005,.006);
  block(ch.boltPart,trim,.021,.343,D+.016,.009,.006,.013);
  rod(ch.boltPart,trim,.041,.343,D+.022,.0034,.043,'x');
  oval(ch.boltPart,edge,.063,.343,D+.022,.006,.006,.005);
  for(const x of [.057,.069])block(body,gold,x,.343,D+.017,.006,.015,.009);
  for(const s of sides)block(lid,trim,.003,.351,D+.01+s*.0048,.009,.033,.0028);
  block(lid,trim,.003,.335,D+.01,.009,.004,.012);
  // Velvet tray and a rolled, sealed document in the right well.
  // C6 lining, with welted edges and two recesses sized from the rigid contents.
  // The floor is the bearing surface. The face of the low bolster sits below the seal.
  block(tray,velvet,-.138,.231,0,.348,.03,.366,.009);
  for(const [center,width] of [[-.383,.128],[.094,.154],[.379,.137]]){
    block(tray,velvet,center,.226,0,width,.052,.363,.012);
    for(const side of sides){
      wire(tray,velvet,[[center+side*(width/2-.012),.251,-.169],
        [center+side*(width/2-.011),.251,0],[center+side*(width/2-.012),.251,.169]],.0025,8);
    }
  }
  for(const sign of sides){
    wire(lid,velvet,Array.from({length:51},(_,i)=>{
      const a=PI*i/50;
      return [sign*.435,A+.149*sin(a),-(D-.035)*cos(a)];
    }),.0033,54);
    wire(tray,velvet,[[-.38,.329,sign*.185],[0,.328,sign*.185],[.38,.329,sign*.185]],.0035,14);
  }
  const x=.239,y=.275;
  // Continuous spiral profile with a real hollow core, on the scroll axis.
  const coil=new T.Shape();
  for(let i=0;i<560;i++){
    const f=i<280?i/279:(559-i)/279,a=f*PI*8.8;
    const r=.031+f*.027-(i<280?0:.0038);
    if(i===0)coil.moveTo(r,0);else coil.lineTo(r*cos(a),r*sin(a));
  }
  coil.closePath();
  const roll=new T.ExtrudeGeometry(coil,{depth:.35,bevelEnabled:false});
  for(let i=0;i<roll.attributes.position.count;i++){
    const p=roll.attributes.position;
    roll.attributes.uv.setXY(i,.5+Math.atan2(p.getY(i),p.getX(i))/(2*PI),p.getZ(i)/.35);
  }
  put(tray,roll,parch,x,y,-.175);
  rod(tray,wax,x,y,0,.0595,.046,'z',48);
  for(const t of sides){
    const hoop=new T.TorusGeometry(.059,.00125,7,42);
    put(tray,hoop,trim,x,y,t*.019);
  }
  rod(tray,wax,x,y+.058,0,.043,.01);
  const waxEdge=new T.TorusGeometry(.041,.003,10,60);
  waxEdge.rotateX(-PI/2);
  put(tray,waxEdge,wax,x,y+.062,0);
  const seal=new T.TorusGeometry(.035,.0028,8,36);seal.rotateX(-PI/2);
  put(tray,seal,trim,x,y+.064,0);
  const cipher=relief('cipher',.035,.05,.0006);cipher.rotateX(-PI/2);
  put(tray,cipher,reliefMat,x,y+.064,0,'Wax impression');
  ch.bookSlot.position.set(-.138,.246,0);ch.bookSlot.scale.setScalar(1.205);
  batch(lid,'Lid');batch(body,'Carcass');batch(tray,'Archive tray');
}


export function hinges(body:Parent,lid:Parent,H:number,pinZ:number,iron:Mat,trim:Mat,gold:Mat){
  for(const x of [-.267,.267]){
    rod(body,iron,x,H,pinZ,.0051,.151,'x');
    for(let i=0;i<5;i++){
      const movable=i%2===1, p=movable?lid:body;
      const xx=x+(i-2)*.029;
      const cross=new T.Shape();cross.absarc(0,0,.011,0,2*PI,false);
      const bore=new T.Path();bore.absarc(0,0,.00535,0,2*PI,true);cross.holes.push(bore);
      const knuckle=new T.ExtrudeGeometry(cross,{depth:.027,curveSegments:18,bevelSegments:2,bevelThickness:.00048,bevelSize:.0004});
      knuckle.translate(0,0,-.0135);knuckle.rotateY(PI/2);
      put(p,knuckle,i%2?trim:gold,xx,H,pinZ);
      block(p,gold,xx,H+(movable?1:-1)*.010,pinZ+.013,.027,.017,.013);
    }
    for(const s of sides){
      const p=s>0?lid:body;
      // Recessed shoulders leave room for the knuckles when the hinge is folded.
      const outline=new T.Shape();
      outline.moveTo(-.073,-.014);
      outline.lineTo(.073,-.014);
      outline.lineTo(.073,.005);
      outline.quadraticCurveTo(.066,.006,.064,.015);
      outline.lineTo(-.064,.015);
      outline.quadraticCurveTo(-.066,.006,-.073,.005);
      outline.closePath();
      const leaf=new T.ExtrudeGeometry(outline,{depth:.018,bevelSegments:3,bevelThickness:.0012,bevelSize:.00115});
      leaf.translate(0,0,-.009);
      if(s<0)leaf.rotateZ(PI);
      put(p,leaf,gold,x,H+.027*s,pinZ+.018);

      for(const dx of [-.06,-.021,.021,.06]){
        oval(p,trim,x+dx,H+.026*s,pinZ+.007,.006,.006,.0035);
        block(p,iron,x+dx,H+.026*s,pinZ+.00355,.007,.0012,.00055,.00022);
      }
    }
  }
}
