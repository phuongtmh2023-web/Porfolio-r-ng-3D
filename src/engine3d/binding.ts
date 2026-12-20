import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import arms from "./arms.json";

export function tooling(cover:T.Group,z:number) {
  const gold=new T.MeshStandardMaterial({color:0xd69b4a,metalness:.88,roughness:.35});
  const lines:T.BufferGeometry[]=[];
  const draw=(points:number[][],radius:number,steps=24)=>{
    const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x*.001,y*.001,z)));
    const geo=new T.TubeGeometry(curve,steps,radius*.001,6);
    lines.push(geo);
  };
  for (const offset of [0,3,8]){
    const x=10+offset,y=H-offset;
    for(const s of [-1,1]){
      draw([[x,s*y],[210-x,s*y]],offset===3?.34:.55,2);
      draw([[105+s*(105-x),y],[105+s*(105-x),-y]],offset===3?.34:.55,2);
    }
  }
  for(const sx of [-1,1]) for(const sy of [-1,1]){
    const path=(pairs:number[][],w:number)=>draw(pairs.map(([a,b])=>[105+sx*(87-a),sy*(H-8-b)]),w);
    const curl=[[0,37],[5,27],[17,21],[21,12],[17,6],[12,8],[15,12]];
    path(curl,.79);path(curl.map(([a,b])=>[b,a]),.79);
    path([[0,0],[10,9],[12,16],[7,17],[7,14]],.59);
    path([[0,0],[9,10],[16,12],[17,7],[14,7]],.59);
    for(let i=0;i<3;i++){
      const l=30+i*7;
      path([[0,l+8],[6,l],[6,l-4],[2,l]],.55);
      path([[l+8,0],[l,6],[l-4,6],[l,2]],.55);
    }
    for(const transpose of [false,true]){
      const leaf=(pts:number[][],r=.44)=>path(transpose?pts.map(([a,b])=>[b,a]):pts,r);
      leaf([[1,24],[6,19],[13,21],[22,17],[23,12],[19,13],[17,17]]);
      leaf([[4,28],[14,26],[19,28],[19,32],[15,31],[16,29]]);
      leaf([[3,40],[8,37],[11,32],[8,30],[5,33],[3,36]],.52);
      leaf([[3,15],[9,5],[5,5],[3,10]],.47);
      leaf([[2,57],[8,55],[9,51],[5,49],[3,53],[2,57]]);
      leaf([[5,4],[12,12],[18,12],[15,16],[9,11],[5,4]],.42);
    }
    path([[62,0],[70,3],[78,1],[87,12],[85,2]],.65);
  }
  // Intertwined initials and a five-point coronet, traced as continuous strokes.
  const script=(pts:number[][],r=1.25)=>draw(pts.map(([x,y])=>[105+x,y-5]),r,44);
  script([[-20,20],[-17,23],[-11,23],[-8,17],[-8,-13],[-11,-23],[-18,-26],[-24,-22],[-23,-15],[-19,-17]]);
  script([[0,22],[0,-32]],1.65);
  script([[-6,23],[0,21],[6,23]],.98);
  script([[-5,-33],[0,-30],[6,-33]],1);
  script([[-18,-6],[-13,-9],[-6,-4],[7,11],[17,21],[23,21],[21,18]],1.35);
  script([[3,6],[9,-3],[16,-17],[22,-20],[25,-17],[24,-12]],1.6);
  script([[-4,-40],[0,-36],[4,-40],[0,-45],[-4,-40]],.77);
  script([[-17,27],[-8,29],[0,29.4],[8,29],[17,27]],.65);
  script([[0,46],[0,54]],.93);script([[-3,51],[3,51]],.81);
  script([[-15,30],[-7,32],[0,32.5],[7,32],[15,30]],.85);
  script([[-16,34],[-20,43],[-13,39],[-9,46],[-5,40],[0,49],[5,40],[9,46],[13,39],[20,43],[16,34],[0,36],[-16,34]],.9);
  for(const [x,y] of [[-20,43],[-9,46],[0,49],[9,46],[20,43]]){
    const bead=new T.SphereGeometry(.0016,10,8);bead.translate(.105+x*.001,(y-5)*.001,z);lines.push(bead);
  }
  const frame=new T.Mesh(mergeGeometries(lines),gold);frame.name="Gilt leaf tooling";frame.castShadow=true;
  cover.add(frame);

}
const H=138;

// C8. The die is rigid. Fit its base to three local axes on the turning sheet.
// Keep the two tails within the trimmed page so they cannot protrude from the closed book.
export function makeImpression(cipher:T.BufferGeometry){
  const group=new T.Group(); group.name="First folio seal";
  const wax=new T.MeshStandardMaterial({color:0x771c18,roughness:.38});
  const silk=new T.MeshStandardMaterial({color:0x711624,roughness:.68});
  const raised=new T.MeshStandardMaterial({color:0xa34428,roughness:.36});
  const piece=(geom:T.BufferGeometry,mat:T.Material)=>{
    const mesh=new T.Mesh(geom,mat);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
  };
  const profile=[[0,.7],[20,.7],[21.3,1.3],[21,2.9],[20,4],[18.7,4.4],[17.8,4],[17,2.9],[16,2.6],[0,2.6]];
  const medallion=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x*.001,y*.001)),72);
  medallion.rotateX(Math.PI/2);
  const p=medallion.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),a=Math.atan2(y,x);
    const f=1+(.032*Math.sin(a*7)+.024*Math.cos(a*5)+.018*Math.sin(a*11))*Math.max(0,Math.hypot(x,y)*200-3.2);
    p.setXYZ(i,x*f,y*f,p.getZ(i));
  }
  medallion.computeVertexNormals();piece(medallion,wax);
  const ring=new T.TorusGeometry(.0148,.0005,8,56);ring.translate(0,0,.0027);piece(ring,raised);
  cipher.computeBoundingBox();
  cipher.scale(1,1,.00155/cipher.boundingBox!.max.z);
  cipher.translate(0,0,.00255);piece(cipher,raised);
  for(const sign of [-1,1]){
    const path=new T.Shape();
    path.moveTo(-.006,0);path.lineTo(.006,0);path.lineTo(.006,-.046);
    path.lineTo(0,-.041);path.lineTo(-.006,-.046);path.closePath();
    const tail=new T.ExtrudeGeometry(path,{depth:.00046,steps:1,bevelThickness:.00013,bevelSize:.00012,bevelSegments:2});
    tail.rotateZ(sign*.225);tail.translate(.004*sign,0,.00024+(sign+1)*.00009);piece(tail,silk);
  }
  return group;
}

export function followPage(seal:T.Group,page:T.BufferGeometry){
  const attr=page.attributes.position;
  const center=4*61+45;
  const sample=(k:number)=>new T.Vector3().fromBufferAttribute(attr,k);
  const x=sample(center+1).sub(sample(center-1)).normalize();
  const y=sample(center+61).sub(sample(center-61));
  const z=x.clone().cross(y).normalize();
  y.crossVectors(z,x);
  seal.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  seal.position.copy(sample(center)).addScaledVector(z,.00018);
}


export function printArms(g:CanvasRenderingContext2D,w:number,h:number){
  const [W,H,raw]=arms as [number,number,string], bytes=atob(raw);
  const palette=['','#693125','#af7e38','#876042'];
  g.save();g.translate(.5*w,.692*h);g.scale(.41*w/W,.41*w/W);
  g.globalCompositeOperation='multiply';
  for(let i=0;i<bytes.length;i++){
    const ink=bytes.charCodeAt(i);
    if(!ink || i/W<22 || i%W<6)continue;
    g.fillStyle=palette[ink];
    g.fillRect(i%W-W/2,Math.floor(i/W)-H/2,1.1,1.1);
  }
  g.restore();
}

// Reserve the centre of each sheet for the existing, selectable portfolio text.
export function rulePaper(c:HTMLCanvasElement){
  const g=c.getContext('2d')!;
  g.save();g.scale(c.width/500,c.height/700);
  g.strokeStyle="rgba(101,48,15,.65)";
  for(const m of [21,25]){g.lineWidth=m===21?1.9:.85;g.strokeRect(m,m,500-2*m,700-2*m)}
  for(const sx of [-1,1])for(const sy of [-1,1]){
    g.save();g.translate(250+sx*225,350+sy*325);g.scale(-sx,-sy);
    g.lineWidth=1.2;
    for(let i=0;i<2;i++){
      g.beginPath();g.moveTo(0,0);g.bezierCurveTo(14,21,34,18,23,7);g.bezierCurveTo(22,3,14,6,18,10);
      g.moveTo(10,0);g.bezierCurveTo(22,23,25,3,56,0);g.stroke();g.transform(0,1,1,0,0,0);
    }
    g.restore();
  }
  g.restore();
}
