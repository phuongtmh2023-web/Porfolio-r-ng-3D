// Variable radius polylines in the volcanic plate, including the small
// forks over the basalt sill. Leave black ridges between separate flows.
type Bed = [number,number,number][]
const beds:Bed[]=[
 [[421,165,2],[401,189,3],[396,215,3],[385,227,3.2],[380,256,1.5]],
 [[400,212,2],[379,228,2.6],[350,256,3.1],[338,276,4],[308,304,4.7],[310,311,3],[282,345,4],[245,356,2.4],[232,376,2.6],[177,398,1.5]],
 [[466,187,2.7],[450,202,3],[447,225,3.2],[426,260,2.6],[429,280,2],[391,301,1.5],[394,309,1.7],[359,338,1.6],[354,356,2.3],[298,383,1.7],[291,399,4],[265,411,1.5]],
 [[493,192,2],[525,234,3.7],[563,269,3.6],[577,296,4.2],[611,319,5],[622,331,5.8],[617,351,6],[654,381,5.2]],
 [[511,188,4],[527,216,5],[559,249,4],[566,264,3],[586,268,1.7]],
 [[583,194,2],[608,221,2.3],[642,246,2],[648,256,2],[685,272,2],[731,297,2.8],[751,312,2.7]],
 [[793,315,2],[823,333,3.7],[857,344,3.5],[849,365,3.1],[883,382,2]],
 [[995,298,3],[979,304,4],[968,319,4.3],[954,335,4.9],[933,345,5],[920,356,5.8],[901,386,3.5],[892,414,4],[901,435,8]],
 [[980,304,2.4],[968,330,3],[939,348,4.1],[932,363,5],[927,387,6],[921,410,5],[924,421,4.7],[906,437,8]],
 [[938,342,2.4],[927,363,2.9],[916,389,5],[909,411,6.7],[889,435,8]],
 [[1118,273,1],[1095,300,1.6],[1096,337,1.2],[1079,360,1.2],[1074,388,3],[1060,406,3.2],[1043,421,1.8]],
 [[1091,311,1],[1083,327,1.3],[1086,340,1.1],[1069,355,1.5],[1069,380,1.4],[1056,409,2]]
]
const {min,max,sin,cos,abs,floor,hypot}=Math
const sat=(x:number)=>min(1,max(0,x))
// Tile of partially cooled folds. Shear stretches the crust downstream,
// with incandescent fissures between the darker floating rafts.
const material=new Float32Array(256*64)
for(let y=0;y<256;y++)for(let x=0;x<64;x++){
 const a=x*Math.PI/32,b=y*Math.PI/128
 const u=a+.26*sin(3*b+2*a)+.09*sin(19*b+6*a)
 const v=b+.095*sin(2*u-6*b)+.043*cos(9*u+9*b)
 const folds=sin(3*u+7*v)+.45*sin(8*u-19*v)+.24*sin(13*u+43*v)
 const exposure=.5+.16*cos(2*u+5*v)+.19*cos(u-9*v)+.14*sin(7*u+3*v)
 material[y*64+x]=exposure+.37*max(0,1-abs(folds)*1.47)-.09*folds
}
function read(col:number,row:number){
 const x=floor(col),y=floor(row),j=y*64+x,s=col-x
 const a=material[j&16383],b=material[(j+64)&16383]
 const near=a+s*(material[(j+1)&16383]-a),far=b+s*(material[(j+65)&16383]-b)
 return near+(row-y)*(far-near)
}
function prepare(){
 const x0=170,y0=156,w=960,h=291
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d')!,image=ctx.createImageData(w,h)
 // Rasterize the flow coordinates once, retaining only covered pixels.
 const support=new Float32Array(w*h)
 const pixels:number[]=[],attributes=new Float32Array(w*h*4)
 beds.forEach((bed,k)=>{
  let clock=0
  for(let i=1;i<bed.length;i++){
   const [x,y,r]=bed[i-1],[X,Y,R]=bed[i]
   const dx=X-x,dy=Y-y,len=hypot(dx,dy)
   const margin=max(r,R)*1.45
   const duration=len/((k>=7?17:12)*(1+1.5*dy/len))
   for(let b=max(y0,floor(y-margin));b<=min(y0+h-1,Y+margin);b++){
    for(let a=max(x0,floor(min(x,X)-margin));a<=min(x0+w-1,max(x,X)+margin);a++){
     const u=sat(((a-x)*dx+(b-y)*dy)/(len*len))
     const radius=r+u*(R-r)
     const edge=hypot(a-x-u*dx,b-y-u*dy)/radius
     if(edge>1.39)continue
     const q=((a-x)*dy-(b-y)*dx)/(len*radius)
     const fade=min(i===1?u*3:1,i===bed.length-1?(1-u)*3:1,1)
     const coverage=sat(1.39-edge)*fade
     const p=(b-y0)*w+a-x0
     if(coverage<=support[p])continue
     if(!support[p])pixels.push(p)
     support[p]=coverage
     attributes[4*p]=32+q*min(7,radius*1.22)+k*139
     attributes[4*p+1]=clock+duration*u-q*q*.28+k*17
     attributes[4*p+2]=.082-.23*edge+.07*sin(a*.87-b*.76)
     attributes[4*p+3]=coverage*(k>=7?.94:.88)
    }
   }
   clock+=duration
  }
 })
 // Keep pixels grouped by column so a portrait crop can update a single
 // contiguous range of attributes. Coverage never changes with the clock.
 const uv=new Float32Array(pixels.length*4),offsets=new Int32Array(pixels.length)
 const columns=new Int32Array(w+1)
 let count=0
 for(let x=0;x<w;x++){
  columns[x]=count
  for(let p=x;p<support.length;p+=w){
   if(!support[p])continue
   const o=p*4,k=count*4
   offsets[count++]=o
   uv[k]=attributes[o];uv[k+1]=attributes[o+1];uv[k+2]=attributes[o+2]
   image.data[o+3]=255*attributes[o+3]
  }
 }
 columns[w]=count
 return {canvas,ctx,image,offsets,columns,uv,x0,y0}
}
let bed:ReturnType<typeof prepare>|undefined
export function lava(g:CanvasRenderingContext2D,time:number,left=0,right=1280){
 const {canvas,ctx,image,offsets,columns,uv,x0,y0}=bed??=prepare()
 const start=max(0,left-x0),end=min(canvas.width,right-x0)
 if(end<=start||columns[start]===columns[end])return
 const d=image.data
 const surge=time+.12*sin(1.59*time)+.05*sin(2.84*time)
 for(let i=columns[start],k=i*4;i<columns[end];i++,k+=4){
  const s=uv[k],v=uv[k+1]-surge
  const heat=.83*read(s,34*v)+.18*read(s*1.6+79,52*v+time*3)+uv[k+2]
  const o=offsets[i]
  d[o]=65+288*heat
  d[o+1]=20+194*heat*heat
  d[o+2]=10+158*heat*heat*heat*heat
 }
 const width=end-start,h=canvas.height
 ctx.putImageData(image,0,0,start,0,width,h)
 g.save();g.globalAlpha=1
 g.drawImage(canvas,start,0,width,h,x0+start,y0,width,h);g.restore()
}
