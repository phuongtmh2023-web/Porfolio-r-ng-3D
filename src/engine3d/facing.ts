import * as T from 'three'

// For each plane of a triangle, bound n·(eye-p) over a whole viewing cone.
// Only triangles the rasterizer would always reject can be omitted. The full
// index remains the authority for other viewpoints, cube faces and picking.
export function facingIndices(g:T.BufferGeometry,transfers:Set<ArrayBuffer>,lid=false){
 const I=g.index?.array, P=g.attributes.position.array
 if(!I||I.length<24000||g.groups.length||g.drawRange.start||Number.isFinite(g.drawRange.count))return
 const visible=I.slice(),caster=I.slice()
 // A fully open lid faces the eye along its local -Y, not +Z. Work in
 // homogeneous eye coordinates, so a hinge can rotate beyond 90 degrees.
 // Allocate these additional element buffers only on large hinged sections.
 const raised=lid&&I.length>=54000?I.slice():null
 const raisedCaster=raised?I.slice():null
 let j=0,k=0,r=0,sun=0
 for(let i=0;i<I.length;i+=3){
   const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3
   const x=P[a], y=P[a+1], z=P[a+2]
   const u=P[b]-x,v=P[b+1]-y,w=P[b+2]-z,s=P[c]-x,t=P[c+1]-y,h=P[c+2]-z
   const nx=v*h-w*t,ny=w*s-u*h,nz=u*t-v*s
   const d=nx*x+ny*y+nz*z
   const guard=1e-6*(Math.abs(nx)+Math.abs(ny)+Math.abs(nz))+1e-14
   if(nz+Math.max(-.35*nx,.065*nx)+Math.max(.035*ny,1.1*ny)-Math.min(.065*d,.8*d)>=-guard){
     visible[j++]=I[i];visible[j++]=I[i+1];visible[j++]=I[i+2]
   }
   // The sun uses back faces for its depth map. Its direction in model
   // space includes a margin around the full shake of the closed chest.
   if(nz+Math.min(-.95*nx,-.74*nx)+Math.min(1.04*ny,1.27*ny)<=guard){
     caster[k++]=I[i];caster[k++]=I[i+1];caster[k++]=I[i+2]
   }
   if(raised&&raisedCaster){
     // For p.y<0, divide the plane test n·p-d by -p.y. The
     // maximum over this box is an upper bound for every allowed eye.
     if(-ny+Math.max(-.225*nx,.055*nx)+Math.max(-.68*nz,.58*nz)-Math.min(.07*d,.79*d)>=-guard){
       raised[r++]=I[i];raised[r++]=I[i+1];raised[r++]=I[i+2]
     }
     // The directional light is at infinity. BackSide needs the lower
     // bound for n·direction and has no plane-offset term.
     if(-ny+Math.min(-.735*nx,-.58*nx)+Math.min(.44*nz,.815*nz)<=guard){
       raisedCaster[sun++]=I[i];raisedCaster[sun++]=I[i+1];raisedCaster[sun++]=I[i+2]
     }
   }
 }
 const save=(a:typeof I,n:number)=>{
  if(n>.88*I.length)return
  const data=a.slice(0,n)
  transfers.add(data.buffer as ArrayBuffer)
  return data
 }
 return {eye:save(visible,j),sun:save(caster,k),
   raised:raised&&save(raised,r),raisedSun:raisedCaster&&save(raisedCaster,sun)}
}

const inv=new T.Matrix4(),p=new T.Vector3()
export function bindFacing(g:T.BufferGeometry,v:ReturnType<typeof facingIndices>){
 if(!v)return
 const eye=v.eye?new T.BufferAttribute(v.eye,1):null
 const sun=v.sun?new T.BufferAttribute(v.sun,1):null
 const raised=v.raised?new T.BufferAttribute(v.raised,1):null
 const raisedSun=v.raisedSun?new T.BufferAttribute(v.raisedSun,1):null
 if(!eye&&!sun&&!raised&&!raisedSun)return
 g.userData.facing={eye,sun,raised,raisedSun,select(camera:T.Camera,material:T.Material,mesh:T.Mesh){
   if(mesh.matrixWorld.determinant()<=0)return g.index
   inv.copy(mesh.matrixWorld).invert()
   if((eye||raised)&&material.side===T.FrontSide&&(camera as T.PerspectiveCamera).isPerspectiveCamera){
     p.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv)
     const a=p.x/p.z,b=p.y/p.z,d=1/p.z
     if(eye&&d>=.065&&d<=.8&&a>=-.35&&a<=.065&&b>=.035&&b<=1.1)return eye
     if(raised&&p.y<0){
       const x=p.x/-p.y,z=p.z/-p.y,w=-1/p.y
       if(x>=-.225&&x<=.055&&z>=-.68&&z<=.58&&w>=.07&&w<=.79)return raised
     }
   }
   if((sun||raisedSun)&&material.side===T.BackSide&&(camera as T.OrthographicCamera).isOrthographicCamera){
     p.setFromMatrixColumn(camera.matrixWorld,2).transformDirection(inv)
     const a=p.x/p.z,b=p.y/p.z
     if(sun&&p.z>0&&a>=-.95&&a<=-.74&&b>=1.04&&b<=1.27)return sun
     if(raisedSun&&p.y<0){
       const x=p.x/-p.y,z=p.z/-p.y
       if(x>=-.735&&x<=-.58&&z>=.44&&z<=.815)return raisedSun
     }
   }
   return g.index
 }}
}
