// Outlet centre, lip height, breadth, drop, horizontal travel and initial
// throw, all registered against the original 1280x720 landscape plates.
type Chute=[number,number,number,number,number,number]
const terraces:Chute[]=[
 [832,174,2,47,2,.5],[841,166,3,57,-2,.8],[850,166,4,60,-1,.5],
 [874,159,6,67,-7,1.4],[895,162,3,39,-2,.5],[903,162,4,37,-7,1.3],
 [821,249,5,46,3,1.5],[837,249,10,53,-8,1.35],
 [872,247,9,99,-11,1.6],[880,249,3,79,0,.7],
 [817,306,5,46,8,1.3],[830,306,9,58,3,.64],
 [637,375,4,34,-7,1],[643,374,3,32,-3,1],
 [807,396,5,84,-12,1.54],[822,395,13,84,-9,1.7],[837,393,6,67,-5,1.65],
 [950,379,4,22,-4,.8],[947,399,13,78,-24,1.5],
 [1053,403,5,81,-10,1.52],[1069,399,13,91,-14,1.22],[1078,399,6,90,-8,1.7]
]
const aqueducts:Chute[]=[
 [896,365,6,72,-15,1.1],[911,358,13,82,-22,1.16],[921,358,5,76,-15,1.1],
 [989,350,7,65,-20,.94],[1013,355,3,55,-3,.74],
 [1089,333,4,92,1,.5],[1096,334,3,93,0,.44]
]
const {floor,sqrt,abs,sin,cos,min,max}=Math
function smooth(x:number){const u=max(0,min(1,x));return u*u*(3-2*u)}
const noise=Float32Array.from({length:4096},(_,i)=>{
 const x=sin(i*77.519+1.87)*7372.37
 return (x-floor(x))*2-1
})
// A seamless turbulent sheet. Warp the lateral coordinates before
// sampling, so fine streaks follow the curvature of the larger eddies.
function field(x:number,y:number,period:number){
 const j=floor(x),i=floor(y),a=smooth(x-j),b=smooth(y-i)
 const k=(i&(period-1))*64+j,l=((i+1)&(period-1))*64+j
 return (noise[k&4095]*(1-a)+noise[(k+1)&4095]*a)*(1-b)
        +(noise[l&4095]*(1-a)+noise[(l+1)&4095]*a)*b
}
const ribbon=new Float32Array(512*64)
for(let y=0;y<512;y++)for(let x=0;x<64;x++){
 const u=x+2.6*sin(y*Math.PI/64+.11*x)+1.9*cos(y*Math.PI/128)+1.9*field(x*.06,y/16,32)
 const grain=field(u*.54,y/8,64)
 ribbon[y*64+x]=field(u*.096,y/32,16)*.48+field(u*.25,y/16,32)*.36+grain*.16
}
function sample(x:number,time:number){
 const lane=floor(x),row=floor(time),k=row*64+lane,f=time-row,s=x-lane
 const a=ribbon[k&32767],b=ribbon[(k+64)&32767]
 const near=a+s*(ribbon[(k+1)&32767]-a),far=b+s*(ribbon[(k+65)&32767]-b)
 return near+f*(far-near)
}
type Run={offset:number,lo:number,hi:number,u:number,travel:number,width:number,opacity:number,seed:number,speed:number,illum:number}
function sheet(i:number){
 const x0=i===1?620:858,y0=i===1?150:324,w=i===1?480:255,h=i===1?349:126
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d')!,pixels=ctx.createImageData(w,h)
 const rows:Run[]=[]
 for(const [x,y,width,height,dx,throwRate] of i===1?terraces:aqueducts){
  for(let j=0;j<height;j++){
   const v=(j+.5)/height
   // Invert free fall with nonzero lip velocity. Narrow first, then
   // entrain air and break up into cooler spray at the foot of the cliff.
   const u=(sqrt(.32*.32+2.72*v)-.32)/1.36
   const center=x-x0+dx*(throwRate*u+(1-throwRate)*v)
   const breadth=width*(.57-.24*u+.62*u*u)+.33
   const span=breadth*1.9+3
   const lo=max(0,floor(center-span)),hi=min(w-1,Math.ceil(center+span))
   const fade=smooth(v*12)*smooth((1-v)*3.6)
   const sun=i===2? (x<950?12:-24) : y<200?-7:0
   rows.push({offset:(y-y0+j)*w,lo,hi,u,travel:center,width:breadth,
     opacity:fade*(width<5?.60:.83),seed:x*11+y,speed:(.92+.079*sin(x))*sqrt(72/height),illum:sun})
  }
 }
 return {canvas,ctx,pixels,rows,x0,y0}
}
const prepared=new Map<number,ReturnType<typeof sheet>>()
export function waterfalls(g:CanvasRenderingContext2D,i:number,t:number,wind:number,left=0,right=1280){
 const origin=i===1?620:858
 if(right<=origin||left>=origin+(i===1?480:255))return
 let active=prepared.get(i)
 if(!active){active=sheet(i);prepared.set(i,active)}
 const {canvas,ctx,pixels,rows,x0,y0}=active,d=pixels.data
 const start=max(0,left-x0),end=min(canvas.width,right-x0)
 const warm=i===2
 d.fill(0)
 for(const r of rows){
  if(r.hi<start||r.lo>=end)continue
  const {u,seed,opacity}=r
  // One clock per chute. Downstream folds accelerate with flight time,
  // while the lighter spray trails the coherent sheet and drifts with wind.
  const elapsed=t*r.speed,phase=u-elapsed
  const advect=phase*175+seed
  const body=sample(31,advect+seed*.4)
  const meander=sample(16,advect*.55)
  const center=r.travel+wind*u*u*1.12+(.11+.84*u)*meander
  const width=r.width*(1+.28*body)
  const mist=u*u
  const softness=.56+.34*mist
  const breakUp=.12+.42*mist
  const lo=max(start,r.lo),hi=min(end-1,r.hi)
  for(let col=lo;col<=hi;col++){
   const q=(col-center)/width
   if(abs(q)>1.72)continue
   const lane=32+q*12
   const middle=sample(lane,advect+7*q*q)
   const edge=smooth((1.17+mist*.19-abs(q)+breakUp*middle)/softness)
   if(edge<.002)continue
   const wisps=sample(27+q*14,advect*1.49+elapsed*31+seed)
   const water=.89*middle+.38*body+.35*wisps
   const tone=164+r.illum+water*120+mist*12
   const o=(r.offset+col)*4
   const alpha=255*edge*opacity*min(1,.82+.19*water)
   if(alpha<=d[o+3])continue
   const green=tone+(warm?3:9)
   d[o]=tone+(warm?17:-5);d[o+1]=green;d[o+2]=tone+(warm?-13:10)
   d[o+3]=alpha
  }
 }
 const width=end-start,h=canvas.height
 ctx.putImageData(pixels,0,0,start,0,width,h)
 g.save();g.globalAlpha=1
 g.drawImage(canvas,start,0,width,h,x0+start,y0,width,h);g.restore()
}
