// Distances are in the same 1280 × 720 space as the five world plates.
// The vessel follows long swells and lags shorter chop. Waves of different
// periods excite roll and heave at different phases.
import {useEffect,useRef, type RefObject} from 'react'
const energy=[1,.84,.80,1.16,.68]
const {sin,cos,min,max}=Math
export function swell(t:number){
  const a=1.31*t+.17*sin(.31*t),b=1.87*t+1.9,c=2.68*t+.75
  return {
    rise:sin(a)+.32*sin(b)+.12*sin(c),
    bank:.76*cos(a-.55)+.34*sin(b+.58)+.17*sin(.84*t),
    surge:.73*cos(a)+.38*sin(.79*t)
  }
}
type Ref=RefObject<HTMLDivElement|null>
export function useDeckMotion(world:Ref,cinematic:Ref,i:number,reduced:boolean,director:RefObject<{readonly bookLift:number}|null>){
  const state=useRef({amount:0,energy:energy[i],last:0})
  useEffect(()=>{
    const deck=world.current,rig=cinematic.current
    if(!deck||!rig)return
    const s=state.current
    const clear=()=>{deck.style.transform=rig.style.transform=''}
    if(reduced){clear();s.amount=0;s.last=0;return}
    let frame=0
    let k=1,bankScale=1
    const measure=()=>{
      k=min(innerHeight/720,innerWidth/635)
      bankScale=min(1,innerHeight*1.94/innerWidth)
    }
    const tick=(now:number)=>{
      if(document.hidden)return
      const dt=min(.08,max(0,(now-s.last)*.001))
      s.last=now
      s.energy+=(energy[i]-s.energy)*(1-Math.exp(-dt*2.7))
      s.amount+=(1-s.amount)*(1-Math.exp(-dt*1.9))
      const h=swell(now*.001),a=s.amount*s.energy
      // A single rigid transform keeps the 3D chest, deck and shadows in
      // contact. No camera motion on HUD, reader or page hit targets.
      const x=4.5*k*a*h.surge,y=12.75*k*a*h.rise
      const angle=.94*a*h.bank*bankScale
      const pose=(weight:number)=>'translate3d('+(x*weight).toFixed(3)+'px,'+(y*weight).toFixed(3)+'px,0) rotate('+(angle*weight).toFixed(4)+'deg)'
      const lift=min(1,max(0,director.current?.bookLift??0))
      const full=pose(1)
      deck.style.transform=full
      // Never freeze the backdrop. Only the detached manuscript settles.
      rig.style.transform=lift===0?full:lift===1?'':pose(1-lift*lift*(3-2*lift))
      frame=requestAnimationFrame(tick)
    }
    const start=()=>{cancelAnimationFrame(frame);measure();s.last=performance.now();frame=requestAnimationFrame(tick)}
    window.addEventListener('resize',measure)
    document.addEventListener('visibilitychange',start);start()
    return ()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',start);window.removeEventListener('resize',measure)}
  },[world,cinematic,i,reduced,director])
}

// The coast is farther from the observer than the rail. Keep the timber
// and rigging on the near side of each silhouette. Guard bands stop a copy
// of the rail from appearing at the crest of the next wave.
type Pt=[number,number]
const edge:Pt[][]=[
 [[0,0],[138,0],[168,143],[226,426],[310,437],[312,420],[358,419],[359,439],[750,456],[1110,474],[1241,482],[1251,464],[1280,462]],
 [[0,463],[69,461],[72,439],[126,438],[131,462],[300,459],[304,454],[336,454],[340,457],[406,457],[410,438],[445,437],[451,459],[548,460],[554,443],[592,443],[594,506],[605,545],[630,560],[783,571],[801,548],[812,523],[818,460],[861,460],[863,486],[1107,504],[1115,501],[1163,501],[1168,509],[1280,517]],
 [[0,0],[139,0],[207,381],[265,394],[282,455],[457,464],[683,473],[1010,488],[1280,501]],
 [[0,458],[326,426],[331,402],[376,402],[382,428],[535,444],[570,464],[645,486],[700,500],[749,501],[827,490],[840,477],[1169,518],[1280,533]],
 [[0,0],[155,0],[170,220],[194,361],[275,381],[288,368],[311,368],[319,411],[343,482],[405,517],[481,547],[533,486],[539,441],[581,437],[589,465],[737,484],[760,477],[790,483],[1104,525],[1126,522],[1195,528],[1224,550],[1280,562]]
]
const regions=new WeakMap<HTMLImageElement,{mask:Path2D,far:CanvasImageSource}>()
function coastline(image:HTMLImageElement,i:number){
  const path=new Path2D(),ridge=edge[i]
  path.moveTo(0,0)
  for(const [x,y] of ridge)path.lineTo(x,y)
  path.lineTo(1280,0);path.closePath()
  const far=document.createElement('canvas')
  far.width=1280;far.height=720
  const g=far.getContext('2d',{willReadFrequently:true})!
  g.drawImage(image,0,0)
  // Reflect a few pixels of sea into the hidden area once. Each subsequent
  // frame has a continuous water margin as the camera pitches.
  const px=g.getImageData(0,0,1280,720),rgba=new Uint32Array(px.data.buffer,px.data.byteOffset,1280*720)
  const heights=new Uint16Array(1280)
  for(let x=0,k=1;x<1280;x++){
    while(k<ridge.length-1&&x>=ridge[k][0])k++
    const [x0,y0]=ridge[k-1],[x1,y1]=ridge[k]
    const h=heights[x]=Math.round(y0+(y1-y0)*(x-x0)/(x1-x0))
    for(let d=0;d<32&&h>d;d++){
      rgba[(h+d)*1280+x]=rgba[(h-1-d)*1280+x]
    }
  }
  // Pad steep post edges and the left shrouds from the open side.
  for(let x=1;x<1280;x++){
    const a=heights[x-1],b=heights[x]
    if(a===b)continue
    const dir=Math.sign(b-a)
    for(let j=0;j<16;j++){
      const from=dir>0?x:x-1,to=from-dir*(j+1)
      if(to<0||to>=1280)continue
      for(let y=min(a,b);y<max(a,b);y++){
        if(y>=heights[to])rgba[y*1280+to]=rgba[y*1280+from]
      }
    }
  }
  g.putImageData(px,0,0)
  const result:{mask:Path2D,far:CanvasImageSource}={mask:path,far}
  regions.set(image,result)
  // The distant coast moves on every deck frame, but its pixels never change.
  // Promote the CPU-readable construction canvas to an ImageBitmap exactly once.
  if(typeof createImageBitmap==='function'){
    void createImageBitmap(far).then(bitmap=>{result.far=bitmap}).catch(()=>{})
  }
  return result
}
export function distantFrame(g:CanvasRenderingContext2D,plate:HTMLImageElement|null,i:number,t:number){
  const wave=swell(t),a=energy[i]
  const dy=-9.85*wave.rise*a,dx=-3.5*wave.surge*a,roll=-.0131*wave.bank*a
  function transform(){
    g.translate(640+dx,360+dy);g.rotate(roll);g.translate(-640,-360)
  }
  if(plate){
    const region=regions.get(plate)??coastline(plate,i)
    g.save();g.clip(region.mask);transform();g.drawImage(region.far,0,0);g.restore()
  }
  return {transform}
}
