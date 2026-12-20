import * as T from 'three'
type Metal=T.MeshStandardMaterial
const {sin,cos,PI}=Math
// Tapered chased ribbons with a raised midrib. Profiles are in mm from the backing plane.
export function chasing(p:T.Group,m:Metal,t:Metal,z:number,frieze:boolean){
 for(const s of [-1,1]){
  function curl(path:number[][],w:number,th:number,branch=false){
   const curve=new T.CatmullRomCurve3(path.map(([x,y,h])=>new T.Vector3(s*x,y,h??0)))
   const count=path.length*6, K=22,points:number[]=[],uv:number[]=[],ix:number[]=[]
   for(let j=0;j<=count;j++){
    const u=j/count,c=curve.getPoint(u),v=curve.getTangent(u),a=Math.atan2(v.y,v.x)
    const b=sin(u*PI)**.82
    const width=w*(branch?.265+.885*(1-u)+.69*Math.exp(-((u-.945)**2)/.004):.038+.96*b*(.62+.8*u))
    for(let i=0;i<K;i++){
     const angle=2*PI*i/K,flat=cos(angle),r=flat*width
     const rise=sin(angle)*(1-.27*Math.abs(flat)+.18*cos(angle*4)+.112*cos(angle*8))
     const h=c.z+th*(.36+rise)*(branch?.86-.34*u+.53*Math.exp(-((u-.94)**2)/.006):.1+.96*b)
     const x=c.x-sin(a)*r,y=c.y+cos(a)*r
     points.push(x/1000,y/1000,z+h/1000);uv.push(x/170,y/170)
     if(j){
      const k=j*K+i,l=j*K+(i+1)%K
      ix.push(k-K,l-K,k,k,l-K,l)
     }
    }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(ix);g.computeVertexNormals()
   const obj=new T.Mesh(g,branch?m:t);obj.castShadow=obj.receiveShadow=true;p.add(obj)
  }
  if(frieze){
   for(let j=0;j<2;j++){
    const x=94+j*154
    const arab=(a:number[][],r:number,b=false)=>curl(a.map(([u,v])=>[x+u,390+v*(j?-1:1)]),r,3.25,b)
    arab([[24,-4],[19,-9],[10,-7],[6,4],[14,15],[34,16],[61,6],[91,-10],[122,-16],[141,-10],[147,2],[140,12],[130,10],[129,4]],3.75,true)
    arab([[17,15],[36,10],[46,-4],[41,-13],[32,-11],[32,-6]],3.3,true)
    arab([[32,14],[57,7],[70,-9],[86,-16]],5.7)
    arab([[53,10],[79,15],[97,8],[112,-5],[137,-12]],5.9)
    arab([[110,-15],[102,-1],[109,13],[119,15],[122,9]],3.1,true)
   }
  }else{
   curl([[64,102],[82,118],[102,123],[109,139],[101,144]],4,4,true)
   curl([[61,92],[87,78],[99,57],[85,29]],5.2,4)
   curl([[51,22],[94,47],[152,58],[201,84],[255,101],[301,98],[327,84],[339,86],[338,94]],4.6,4.6,true)
   curl([[108,51],[136,76],[144,113],[158,135],[176,132],[178,121],[170,115]],4.6,4,true)
   curl([[139,88],[132,111],[113,135],[112,150]],7,4.3)
   curl([[122,61],[113,93],[91,107],[89,122],[98,124]],4.2,4.2,true)
   curl([[152,59],[176,86],[181,103],[203,128]],8,5)
   curl([[188,76],[205,101],[228,128],[248,130],[257,117],[251,109]],4.3,4,true)
   curl([[200,83],[235,111],[251,113]],6.8,3.8)
   curl([[224,93],[262,113],[279,130],[277,142]],6.8,3.8)
   curl([[243,100],[284,92],[300,78],[293,64],[282,68]],4.3,4,true)
   curl([[207,86],[236,84],[257,63],[270,59]],8,5)
   curl([[139,55],[163,54],[178,43],[170,33],[160,37]],3.8,4,true)
   curl([[104,50],[142,40],[153,23]],6,4)
   curl([[175,69],[205,67],[221,50],[213,38],[201,41],[202,48]],4,4,true)
   curl([[70,28],[94,35],[106,24],[99,16]],4,3.8,true)
   curl([[160,60],[179,81],[182,101],[176,113],[166,120]],2.18,3,true)
   curl([[251,101],[267,93],[276,77],[273,64],[265,61],[261,66]],3,3.9,true)
   curl([[288,102],[306,90],[316,76],[326,73],[328,80]],4.4,3.8)
   curl([[117,57],[131,81],[122,98],[115,103]],2.76,3.45,true)
   curl([[154,72],[175,89],[177,96],[176,100]],2.67,3.4,true)
   curl([[220,90],[235,97],[245,94],[250,87],[246,83]],2.66,3.7,true)
   curl([[215,104],[215,122],[207,136],[196,140],[192,130]],3.43,3,true)
   curl([[65,33],[89,39],[120,24],[122,15],[118,13]],2.3,3.2,true)
   curl([[232,115],[253,131],[266,135],[274,132]],4.1,3.7)
   curl([[286,100],[314,110],[319,121],[312,124]],3,3,true)
  }
 }
}
