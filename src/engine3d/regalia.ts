import * as T from 'three'
import {wire,oval,put} from './royal'
type M=T.MeshStandardMaterial
const {PI}=Math
export function regalia(p:T.Group,D:number,bronze:M,gilt:M,edge:M,iron:M){
 // Front elevations in mm. The escutcheon is cut through, with a recessed
 // keyway and a separate arris that catches light from the opposite side.
 function stroke(m:M,c:number[][],r:number,h:number){
   wire(p,m,c.map(([x,y,z])=>[x*.001,y*.001,D+(z??h)*.001]),r*.001,Math.max(16,c.length*4))
 }
 function dot(m:M,x:number,y:number,z:number,r:number){
   oval(p,m,x*.001,y*.001,D+z*.001,r*.001,r*.001,r*.00087,12)
 }
 function cast(path:T.Shape,z:number,d:number,bevel:number,m:M,name:string){
   const g=new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:4,curveSegments:24})
   const uv=g.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.009,uv.getY(i)*.009)
   g.scale(.001,.001,.001)
   put(p,g,m,0,0,D+z*.001,name)
 }
 const plate=new T.Shape()
 plate.moveTo(0,382)
 plate.bezierCurveTo(17,371,28,376,44,376)
 plate.bezierCurveTo(39,346,45,304,43,271)
 plate.bezierCurveTo(42,241,17,234,0,203)
 plate.bezierCurveTo(-17,234,-42,241,-43,271)
 plate.bezierCurveTo(-45,304,-39,346,-44,376)
 plate.bezierCurveTo(-28,376,-17,371,0,382)
 const bore=new T.Path()
 bore.absarc(0,276,10.9,-1.03,PI+1.03,false);bore.lineTo(-7,243);bore.lineTo(7,243);bore.closePath()
 plate.holes.push(bore)
 cast(plate,15,10.4,1.53,bronze,'Escutcheon · mortise')
 const rim=bore.getPoints(40).map(a=>[a.x,a.y]);stroke(edge,rim,1.11,27)
 for(const s of [-1,1]){
   const branch=(pts:number[][],r:number,z=24,m:M=gilt)=>{
    stroke(m,pts.map(([x,y])=>[x*s,y]),r,z)
   }
   branch([[0,381],[16,375],[30,374],[43,375],[41,354],[42,308],[42,271],[38,253],[15,227],[0,202]],2.5,27,edge)
   branch([[0,376],[16,370],[29,369],[38,370],[36,358],[37,308],[37,270],[33,255],[13,231],[0,215]],1.04,27,edge)
   branch([[17,369],[33,374],[47,383],[62,380],[67,370],[63,364],[59,366],[60,370]],3.9,24)
   branch([[38,361],[43,372],[53,379],[65,378]],2.1,26,edge)
   branch([[41,286],[64,295],[81,312],[79,326],[72,331],[68,326],[71,323]],3.2)
   branch([[41,304],[59,312],[62,324],[57,333],[52,332]],2.7,23)
   branch([[53,292],[71,293],[91,309],[99,310],[103,303],[98,297],[93,300]],3.3,24)
   branch([[41,266],[58,265],[73,275],[72,289],[65,297],[51,301]],3.3,23)
   branch([[32,240],[51,248],[55,260],[51,267],[45,266]],3,24)
   branch([[12,216],[31,227],[40,222],[43,228]],2.9,24)
   branch([[0,197],[13,219],[29,230],[43,234],[60,231],[66,241],[60,245],[58,242]],3.28,23)
   branch([[48,282],[53,288],[66,289],[75,306]],1.9,25,edge)
   branch([[40,291],[51,295],[56,301],[54,306]],1.5,26,edge)
   branch([[34,267],[27,270],[26,276],[32,279]],1.39,27,edge)
   branch([[7,232],[17,246],[26,248],[32,257]],1.32,27,edge)
   for(const [x,y,r] of [[30,359,2.9],[32,331,2.2],[30,308,2.4],[32,282,2.3],[27,256,2.5],[15,231,1.7],[22,365,1.75]]){
     dot(iron,s*x,y,26.68,r+.68);dot(edge,s*x,y,27.9,r)
   }
   for(const [x,y] of [[77,303],[60,265],[48,235],[69,328]])dot(gilt,s*x,y,23.6,3.4)
 }
 dot(edge,0,303,27.3,2.9);dot(edge,0,200,24,4)
 // Raised cartouche, smooth line of the shield and the JK monogram.
 const shield=new T.Shape()
 shield.moveTo(0,148);shield.quadraticCurveTo(19,148,38,151)
 shield.bezierCurveTo(38,136,48,127,66,128)
 shield.bezierCurveTo(55,91,68,58,37,35);shield.lineTo(0,-1)
 shield.lineTo(-37,35);shield.bezierCurveTo(-68,58,-55,91,-66,128)
 shield.bezierCurveTo(-48,127,-38,136,-38,151);shield.quadraticCurveTo(-19,148,0,148)
 cast(shield,1,12,2.2,bronze,'Cartouche · shield')
 for(const [radius,scale] of [[3,1],[1.16,.92]]){
   stroke(radius>2?gilt:edge,shield.getPoints(13).map(({x,y})=>[x*scale,(y-75)*scale+75]),radius,15.6)
 }
 const inlay=(pts:number[][],r=2.6)=>stroke(edge,pts,r,17.4)
 inlay([[-25,102],[-20,106],[-13,101],[-13,69],[-16,56],[-25,54],[-33,62],[-28,71]])
 inlay([[0,30],[0,107]])
 inlay([[-10,105],[0,108],[9,105]],2.1)
 inlay([[-23,76],[-9,85],[7,96],[24,109],[30,106]],2.35)
 inlay([[-9,85],[4,81],[20,60],[29,57],[33,62],[31,70]],3.87)
 inlay([[12,85],[24,79],[33,84]],1.43)
 for(const s of [-1,1]){
   const branch=(pts:number[][],r:number,z=13,m:M=gilt)=>stroke(m,pts.map(([x,y])=>[s*x,y]),r,z)
   branch([[0,29],[3,36],[10,38],[5,39],[0,46]],1.64,17,edge)
   branch([[0,116],[18,115],[23,131],[16,124],[10,127],[8,122],[0,130]],2,17,edge)
   branch([[0,111],[16,111]],1.55,17,edge)
   for(const [x,y] of [[23,131],[11,129],[0,132]])dot(edge,s*x,y,17,2.25)
   branch([[24,147],[39,158],[51,161],[59,154],[56,149],[51,152]],3.1,14)
   branch([[6,148],[16,158],[26,161],[32,157]],2.3,13)
   branch([[0,145],[8,151],[7,159],[0,168]],1.8,16,edge)
   branch([[5,-3],[21,11],[31,23],[64,47],[76,69],[76,100],[68,125],[75,145],[85,148],[91,140],[86,136]],3.8,10)
   branch([[7,1],[13,-8],[25,-13],[30,-9],[28,-5]],3.23,11)
   branch([[23,17],[41,4],[53,4],[57,13],[53,18]],3.4,11)
   branch([[74,72],[84,94],[95,100],[96,106]],2.4,10,edge)
   for(const [x,y] of [[81,77],[83,112],[47,159],[12,165]])dot(gilt,s*x,y,12.4,3.55)
 }
 dot(edge,0,170,16,3.6)
}
