import {distantFrame,swell} from '../engine/seaMotion'
import {lava} from '../engine/lava'
import {waterfalls} from '../engine/waterfalls'
import {audio} from '../engine/audio'
import {drawSky,stormFlash} from '../engine/atmosphere'
import {reflected,wake,weatherAccent} from '../engine/response'
import {useEffect,useRef} from 'react'
import {asset} from '../data'

const {PI,sin,cos,exp,min,max,abs}=Math
const fract=(x:number)=>x-Math.floor(x)
const random=(n:number)=>fract(sin(n*319.631+74.85)*12092.117)
const clamp=(v:number)=>min(1,max(0,v))
const phaseTable=Float32Array.from({length:4096},(_,j)=>random(j))
const n=(j:number)=>phaseTable[j&4095]
type G=CanvasRenderingContext2D
type Point=[number,number]
type WorldWind={dir:number,wind:number,gust:number,drift:number}

// A travelling pressure field in the plane of the coast. Drift integrates
// the gusts, so a change in wind speed cannot teleport a dust particle.
function weather(i:number,t:number):WorldWind{
  const [dir,mean,omega]=[[1,.79,.78],[-1,.66,1.05],[1,.49,.67],[1,1.06,1.27],[-1,.34,.43]][i]
  const f=omega*t+i*3.4
  const gust=.25*sin(f)+.16*sin(2.13*f+1)+.08*sin(4.74*f+3)
  const drift=mean*dir*(t-(.25*cos(f)+.16/2.13*cos(2.13*f+1)+.08/4.74*cos(4.74*f+3))/omega)
  return {dir,wind:mean*dir*(1+gust),gust,drift}
}
function area(points:Point[]){
  const path=new Path2D()
  for(const [x,y] of points)path.lineTo(x,y)
  path.closePath()
  return path
}

// Open water between the near rail posts and along the five coastlines.
const seaMask:Path2D[]=[]
const waterSeeds:number[][]=[]
function mask(i:number){
  if(seaMask[i])return seaMask[i]
  const edge:Point[][]=[
    [[216,404],[481,401],[498,437],[621,438],[636,406],[828,406],[835,441],[953,441],[961,408],[968,408],[992,452],[1220,467],[1241,442],[1280,438],[1280,475],[1240,483],[356,445],[355,422],[312,424],[312,442],[225,434]],
    [[593,480],[818,480],[814,525],[804,552],[785,574],[628,562],[606,547],[596,519]],
    [[274,448],[364,449],[392,465],[515,467],[518,462],[554,462],[571,470],[616,471],[650,465],[797,471],[810,479],[946,482],[1070,481],[1110,488],[1280,496],[1280,513],[271,458]],
    [], // Two separate bands meet the Forge post.
    [[307,401],[657,400],[752,414],[928,422],[1117,432],[1280,444],[1280,553],[1177,538],[1139,524],[1097,529],[746,481],[589,460],[578,441],[550,441],[534,481],[496,549],[398,519],[371,491],[344,486]]
  ]
  const path=new Path2D()
  function gap(...pts:Point[]){path.addPath(area(pts))}
  if(i===3){
    gap([0,416],[180,413],[195,418],[330,420],[330,428],[0,459])
    gap([378,418],[550,423],[615,429],[689,439],[826,443],[1045,452],[1170,471],[1280,478],[1280,530],[845,480],[824,488],[756,500],[695,499],[628,485],[537,448],[378,428])
  }else gap(...edge[i])
  if(i===1){
    gap([860,485],[987,491],[1116,503],[1000,497])
    gap([1169,504],[1280,507],[1280,522])
    gap([0,489],[70,487],[48,535],[0,539])
    gap([132,486],[210,484],[208,523],[132,529])
    gap([239,483],[299,481],[298,509],[285,516],[239,520])
    gap([339,480],[405,478],[405,507],[339,512])
    gap([445,479],[498,481],[497,508],[445,506])
    gap([520,482],[550,484],[546,506],[520,507])
    gap([864,508],[964,517],[964,540],[865,529])
    gap([1003,521],[1117,531],[1116,553],[1003,542])
    gap([1169,535],[1280,546],[1280,571],[1170,558])
    gap([868,550],[963,560],[963,587],[886,577])
    gap([1003,565],[1114,576],[1109,607],[1003,593])
    gap([1172,584],[1280,598],[1280,630],[1176,617])
  }
  const openings:number[][][]=[
    [[300,310],[364,369],[391,414],[447,497],[532,583],[617,672],[707,768],[804,862],[899,963],[1001,1031]],
    [], // Emerald has two nonparallel rails. Its apertures are traced below.
    [[330,342],[378,401],[436,465],[504,536],[578,606],[650,687],[748,798],[851,905],[956,1029],[1079,1163],[1217,1280]],
    [[0,65],[131,204],[254,274],[292,327],[383,403],[425,438],[468,500],[548,586],[622,825],[922,1022],[1091,1182],[1258,1280]],
    [[593,636],[676,736],[802,903],[965,1090],[1220,1280]]
  ]
  for(const [a,b] of openings[i]){
    const slot=(top:number,m:number,bottom:number,k:number)=>gap([a,top+m*a],[b,top+m*b],[b,bottom+k*b],[a,bottom+k*a])
    if(i===0)slot(449,.049,497,.065)
    if(i===2)slot(465,.059,499,.108)
    if(i===3){
      if(a<350)slot(497,-.119,547,-.152)
      else if(a<540)slot(403,.148,407,.18)
      else if(a<620)gap([548,473],[585,489],[587,515],[549,505])
      else if(a<825)gap([622,502],[680,516],[735,520],[825,505],[825,549],[627,523])
      else slot(398,.148,362,.226)
    }
    if(i===4){
      slot(393,.168,372,.247)
      if(a<1090)slot(400,.25,375,.30)
    }
  }
  seaMask[i]=path
  return path
}

// Build a water-only texture once per plate. Extend valid ocean pixels into
// the occluded margin by reflection. A travelling wave can
// now sample behind a post without ever sampling its timber or rigging.
// The reflected sea is immutable after construction. The first draw may use
// the software canvas while Chrome uploads a GPU-friendly ImageBitmap once;
// subsequent wave strips sample that same unscaled, pixel-identical plate.
// Do not lower the source resolution or resample the water in the animation.
const oceanCache=new WeakMap<HTMLImageElement,CanvasImageSource>()
function ocean(plate:HTMLImageElement,i:number){
  const prior=oceanCache.get(plate)
  if(prior)return prior
  const layer=document.createElement('canvas')
  layer.width=1280;layer.height=720
  const ctx=layer.getContext('2d',{willReadFrequently:true})!
  ctx.fillStyle='#fff';ctx.fill(mask(i))
  const start=380,w=1280,h=720-start
  const alpha=ctx.getImageData(0,start,w,h).data
  ctx.drawImage(plate,0,0)
  const frame=ctx.getImageData(0,start,w,h),pixels=new Uint32Array(frame.data.buffer)
  const valid=new Uint8Array(w*h)
  for(let j=w+1;j<w*(h-1);j++){
    const n=j*4+3
    if(alpha[n]===255&&alpha[n-8]&&alpha[n+8]&&alpha[n-8*w]&&alpha[n+8*w])valid[j]=1
  }
  // Mirror the wave texture at every aperture. Vertical extension first
  // keeps the flow continuous beneath even a nearly horizontal crossbar.
  function extend(origin:number,length:number,stride:number,radius:number){
    let last=-1
    for(let k=0;k<=length;k++){
      if(k!==length&&!valid[origin+k*stride])continue
      if(k>last+1){
        for(let t=1;t<=Math.min(radius,k-last-1);t++){
          const low=last+t,high=k-t
          if(last>=0&&(k===length||low<=high)){
            const j=origin+(last-t+1)*stride
            pixels[origin+low*stride]=pixels[valid[j]?j:origin+last*stride]
          }
          if(k<length){
            if(last>=0&&high<=low)continue
            const j=origin+(k+t-1)*stride
            pixels[origin+high*stride]=pixels[valid[j]?j:origin+k*stride]
          }
        }
      }
      last=k
    }
  }
  for(let x=0;x<w;x++)extend(x,h,w,34)
  for(let y=0;y<h;y++)extend(y*w,w,1,11)
  ctx.putImageData(frame,0,start);oceanCache.set(plate,layer)
  if(typeof createImageBitmap==='function'){
    void createImageBitmap(layer).then(bitmap=>{
      if(oceanCache.get(plate)===layer)oceanCache.set(plate,bitmap)
      else bitmap.close()
    }).catch(()=>{/* Retain the original exact-resolution canvas. */})
  }
  return layer
}
function visibleWater(i:number,horizon:number,x0:number){
  if(waterSeeds[i])return waterSeeds[i]
  const check=document.createElement('canvas').getContext('2d')!
  const shape=mask(i)
  const seeds:number[]=[]
  for(let j=1;j<=920;j++){
    const z=n(j+139),x=x0+n(j+1930)*(1280-x0),y=horizon+z*z*267
    if(check.isPointInPath(shape,x,y)||check.isPointInPath(shape,x,y-4)||check.isPointInPath(shape,x,y+4))seeds.push(j)
  }
  waterSeeds[i]=seeds
  return seeds
}

// Reusable feathered sprites. No gradient or bitmap allocation in the particle loop.
const sprites=new Map<string,HTMLCanvasElement>()
function sprite(color:string,haze=false){
  const key=color+Number(haze)
  let c=sprites.get(key)
  if(c)return c
  c=document.createElement('canvas')
  c.width=haze?320:96;c.height=96
  const g=c.getContext('2d')!
  function spot(x:number,y:number,r:number,alpha:number){
    const a=g.createRadialGradient(x,y,0,x,y,r)
    a.addColorStop(0,color);a.addColorStop(.54,color+'63');a.addColorStop(1,color+'00')
    g.fillStyle=a;g.globalAlpha=alpha;g.fillRect(x-r,y-r,2*r,2*r)
  }
  if(haze){
    for(let k=0;k<100;k++){
      const f=k/100
      spot(39+244*f,48+22*(n(k)-.5)+6*sin(13*f),9+n(141+k)*20,.19*sin(PI*f))
    }
  }else spot(48,48,48,1)
  sprites.set(key,c)
  return c
}

// The nine overlapping shafts have a fixed optical profile. Combine
// them once at the maximum 1920 px stage density, then advect the
// three banks independently. This avoids repeated large alpha blends.
let sunShaft:HTMLCanvasElement|undefined
function royalLight(){
  if(sunShaft)return sunShaft
  const c=document.createElement('canvas')
  c.width=540;c.height=810
  const g=c.getContext('2d')!
  g.scale(1.5,1.5)
  for(let j=0;j<9;j++){
    const r=54+10*j
    g.globalAlpha=.045*sin(PI*(j+1)/10)
    g.drawImage(sprite('#fff2bc',true),274-j*17-r,84+j*32-r*1.43,r*2,r*2.86)
  }
  sunShaft=c
  return c
}
// Optics of the keeper's lantern. Smooth angular falloff avoids discrete
// hard-edged bands. The perspective transform is applied at the pivot.
let shaft:HTMLCanvasElement|undefined
function lighthouseCone(){
  if(shaft)return shaft
  const c=document.createElement('canvas')
  c.width=640;c.height=216
  const g=c.getContext('2d')!,p=g.createImageData(c.width,c.height)
  for(let j=0;j<c.height;j++)for(let k=0;k<c.width;k++){
    const x=k/640,y=abs(j-108)/108
    const q=(j*c.width+k)*4
    const density=exp(-2.7*(y/(x+.056))**2)*(1-x)
    p.data[q]=255;p.data[q+1]=227;p.data[q+2]=176
    p.data[q+3]=255*density
  }
  g.putImageData(p,0,0);shaft=c
  return c
}

const heatArea:Path2D[]=[]
const scenery:Path2D[]=[]
const ships:Point[][]=[
 [[465,324],[631,321],[635,388],[625,401],[623,445],[487,443],[483,380]],
 [[957,126],[1236,123],[1244,350],[1240,463],[986,458],[976,412],[955,351],[985,340],[1010,272]]
]

// CSS cover crops the *element* before the ship's transforms are applied.
// Keep the same texel density as the full plate. Include the centered
// fallback, fractional CSS pixels and a margin for pitch and spray.
const framing=[[50,0],[67,11.6],[70.9,16.5],[50,0],[50,0]]
function visibleSpan(i:number,w:number,h:number){
  if(!w||!h)return [0,1280,0,1280]
  const span=min(1280,w*720/h),excess=1280-span
  const [percent,vw]=framing[i]
  const left=max(excess*.5,excess*percent/100-innerWidth*vw*.01*720/h)
  return [max(0,Math.floor(left)-32),min(1280,Math.ceil(left+span)+32),left,span]
}

// The optional source supplies tiny masked refractions and ship motion on
// HTTP(S). All coordinates were traced on the original 1280 by 720 plates.
// Keep the 500-unit API for the independent motion capture tool.
export function motion(g:G,i:number,t:number,plate?:HTMLImageElement,detailed=true,left=0,right=1280){
  g.save()
  g.scale(500/1280,500/1280)
  g.clearRect(0,0,1280,720)
  const visible=(x:number,r:number)=>x+r>=left&&x-r<=right
  const {dir,wind,gust,drift}=weather(i,t)
  audio.weather(i,gust)
  const source=plate?.complete&&plate.naturalWidth===1280&&plate.naturalHeight===720?plate:null
  const flash=i===3?stormFlash(t):0
  const distance=distantFrame(g,source,i,t)
  const waves=swell(t)
  if(source){
    g.save();distance.transform()
    drawSky(g,source,i,t,wind,flash)
    g.restore()
  }
  function line(x:number,y:number,X:number,Y:number,w:number,col:string,a:number){
    if(a<.004||max(x,X)+w<left||min(x,X)-w>right)return
    g.globalAlpha=clamp(a);g.strokeStyle=col;g.lineWidth=w
    g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()
  }
  function light(x:number,y:number,r:number,color:string,alpha:number,sy=1,haze=false){
    if(alpha<.003||!visible(x,r))return
    g.globalAlpha=clamp(alpha)
    g.drawImage(sprite(color,haze),x-r,y-r*sy,r*2,r*2*sy)
  }

  // Perspective water. Three wave directions drive refraction, wave slope,
  // the width of each reflection and intermittent broken foam at the crests.
  const [horizon,x0,reflection,storm]=[[400,198,820,.59],[474,0,345,.83],[446,272,836,.53],[409,0,907,1.15],[399,303,372,.75]][i]
  const water=['#97bece','#daeff0','#ffeaca','#ffaa63','#c4e4ff'][i]
  const beaconAngle=t*.585+.32
  const beaconSpan=-458*cos(beaconAngle)
  const beaconGlint=i===4?max(0,sin(beaconAngle))**8:0
  const heave=1.24*waves.rise+.33*sin(2.53*t+i)
  const roll=.0055*waves.bank+.0014*cos(t*2.07)
  g.save()
  g.clip(mask(i))
  // Clip in deck coordinates and move water beneath the stationary cutout. A smaller differential than the horizon
  // keeps the hidden sampling margin inside narrow gaps.
  g.translate(640-2.6*waves.surge,360-5.7*waves.rise)
  g.rotate(-.0068*waves.bank)
  g.translate(-640,-360)
  if(source){
    const sea=ocean(source,i)
    const bands=detailed?78:52
    // Reuse the long-wave phase at both ends of each strip, so the swell
    // cannot tear at segment boundaries while the boat pitches.
    const slope=(v:number)=>storm*(1.02*heave+(.32+v)*2.54*sin(21*v-1.68*t)+.49*cos(57*v-2.67*t))
    g.globalAlpha=1
    // Cover the top boundary on a trough, including the outer apertures.
    g.drawImage(sea,0,horizon-18,1280,24,0,horizon-18,1280,24)
    for(let j=0;j<bands;j++){
      const z=j/bands,next=(j+1)/bands
      const y=horizon+300*z*z,bottom=horizon+300*next*next
      if(y>=720)break
      // Both boundaries sample the same travelling swell as neighbouring
      // strips. Stretch to the next boundary rather than leaving a moving seam.
      const dx=storm*(.36+z)*(4.8*sin(32*z-2.4*t)+2.9*sin(15*z+1.5*t)+.8*cos(75*z+4*t))
      const dy=slope(z),end=slope(next)
      const sy=max(0,y-1),height=min(720,bottom+1)-sy
      if(height>0&&sy<675){
        g.drawImage(sea,x0,sy,1280-x0,height,x0+dx,sy+dy,1280-x0,max(.5,height+end-dy+.18))
        if(right>=1250&&dx<12)g.drawImage(sea,1275,sy,5,height,1279+dx,sy+dy,15-dx,max(.5,height+end-dy+.18))
        if(left<=30&&!x0)g.drawImage(sea,0,sy,4,height,-14,sy+dy,15+dx,max(.5,height+end-dy+.18))
      }
    }
  }
  const seeds=visibleWater(i,horizon,x0)
  for(let k=0;k<seeds.length;k+=detailed?1:2){
    const j=seeds[k]
    const z=n(j+139),f=z*z
    const x=x0+n(j+1930)*(1280-x0)
    if(x+31<left||x-8>right)continue
    const u=(x-640)/(1+z*1.54)
    const swell=sin(21*z+.026*u-1.68*t),cross=sin(57*z-.074*u-2.67*t)
    const ripple=cos(157*z+.136*u-4.64*t+drift*.11)
    const slope=.54*swell+.35*cross+.24*ripple
    // Flecks narrow on a steep face and spread at grazing incidence.
    const width=(1+z*4.8)*(1+2.9*n(j+980))*(1+.22*cos(21*z+.026*u-1.68*t))
    const y=horizon+f*267+(slope*4.8+heave+roll*u)*storm*(.3+z)
    const xx=x+2.4*swell+1.83*cross+.95*wind+1.6*sin(9*z+drift*.67)
    const spread=36+85*z+13*cross
    const moonlight=exp(-(((xx-reflection)/spread)**2))
    const torch=i===4?(.16+.78*beaconGlint)*exp(-(((xx-870-beaconSpan*.13)/(.42*spread+16))**2)):0
    const thunder=flash>0?flash*.58*exp(-(((xx-995)/(spread+32))**2)):0
    const spec=moonlight+torch+thunder
    const crest=clamp((slope-.44)*2.8)
    const albedo=spec*.43+.19*storm
    if(slope<0)line(xx,y,xx+width,y-.8*ripple,.84+z*1.3,'#061523',-.39*slope)
    else{
      line(xx,y,xx+width,y+.9*ripple,.45+.91*z,i===4&&xx>700?'#f1ce99':water,albedo*(.41+.71*slope))
      if(crest>.02)line(xx+width*.32,y-.45,xx+width*1.1,y-.2+.73*ripple,.75,'#e0edef',crest*(.35+spec*.46))
    }
  }
  // Broken, short whitecaps form at the crest, then dissolve behind it.
  // Occlusion by the railing comes from the same gap mask as the refraction.
  g.lineCap='round'
  for(let j=0;j<60;j++){
    const seed=n(j+124),speed=.143+.067*n(j+51)
    const age=fract(t*speed+seed)
    const deep=.11+.61*n(j+240)+age*.085
    const x=x0+n(526+j)*(1280-x0)+wind*age*13
    if(!visible(x,40))continue
    // Use the same long swell and crossing chop as the reflections. Foam
    // peaks on the rising face, drifts downwind and trails into the trough.
    const u=(x-640)/(1+deep*1.54)
    const wave=21*deep+.026*u-1.68*t,cross=57*deep-.074*u-2.67*t
    const slope=.54*sin(wave)+.35*sin(cross)
    const energy=clamp((.63*sin(wave+.45)+.28*sin(cross+.7)+.1)*1.5)
    if(energy<.045)continue
    const y=horizon+267*deep*deep+storm*(slope*4.8+heave+roll*u)*(.3+deep)
    const size=(6+deep*(21+43*n(j+31)))*(.77+.39*age)
    const opacity=sin(PI*age)*energy*(.23+.38*storm)
    const centre=x+2.4*sin(wave)+1.83*sin(cross)+wind
    const tilt=deep*(2.1*cos(wave)-1.35*cos(cross))
    g.beginPath()
    for(let k=0;k<8;k++){
      const f=k/7-.5,X=centre+size*f
      const Y=y+tilt*f+deep*(7*f*f-.92+.6*sin(k*2.4+cross))
      if(k===0)g.moveTo(X,Y);else g.lineTo(X,Y)
    }
    g.strokeStyle=water;g.globalAlpha=opacity;g.lineWidth=.44+1.13*deep;g.stroke()
    for(let k=0;k<5;k++){
      const f=n(j*13+k)-.5,lag=.3+age*n(903+j*7+k)
      const X=centre+size*f+wind*lag*2,Y=y+tilt*f+deep*(f*f*8+lag*6)+sin(k+t*3)*.45
      line(X,Y,X+size*(.06+.11*lag),Y+tilt*.09,.5+deep*.51,water,opacity*(1-.55*lag))
    }
  }
  g.restore()

  function foam(x:number,y:number,r:number,width:number){
    if(!visible(x,r+26))return
    for(let k=0;k<18;k++){
      const u=fract(.39*t+n(k)),v=sin(PI*u)
      const X=x+(n(44+k)-.5)*r+u*wind*9,Y=y+u*u*width-6*v
      line(X,Y,X+(1+7*u)*v,Y+u,.86,'#e3eeee',.57*v)
    }
  }
  function pool(x:number,y:number,width:number,depth:number){
    if(!visible(x,width*2+20))return
    // Soft plumes travel out of the plunge pool, leaving expanding foam.
    for(let k=0;k<6;k++){
      const u=fract(t*(.31+.08*n(x+k))+n(y+17*k))
      const side=n(x+23*k)-.5
      const r=(.43+.48*u)*width
      light(x+side*width*.79+wind*8*u,y-1-depth*u*(.65+n(k)*.52),r,
        i===2?'#fff4e1':'#deeeec',.29*sin(PI*u),.49,true)
    }
    // A returning sheet of fine spray and a rolling collar of foam.
    // Each droplet rises from the impact point then falls under gravity.
    const colour=i===2?'#fff4df':'#d6e7e9'
    const pulse=.52+.24*cos(t*4.15+x)+.2*sin(t*5.1+y)
    light(x,y-2,width*(.65+.24*pulse),colour,.25+.13*pulse,.27)
    for(let j=0;j<14;j++){
      const side=j%2?1:-1,seed=(x+j*19)|0
      const u=fract(t*(.91+.55*n(seed))+n(y+j*7))
      const v=4*u*(1-u)
      const spread=side*(.35+.7*n(seed+2))
      const X=x+width*spread*(.14+u)+wind*u*u*6
      const Y=y-depth*(.32+.6*n(seed+4))*v
      light(X,Y,1+1.9*u,colour,(.16+.26*n(seed+1))*v,.8)
    }
    if(depth<10)return
    g.save()
    for(let k=0;k<3;k++){
      const f=fract(.51*t+k/3+x*.015)
      g.beginPath();g.ellipse(x+wind*f*3,y+1,width*(.28+f*.73),.68+2.8*f,0,.12,PI-.12)
      g.globalAlpha=sin(PI*f)*.3;g.lineWidth=.68+(1-f)*.67
      g.strokeStyle=i===2?'#fce8c4':'#e2f4f0';g.stroke()
    }
    g.restore()
  }

  // Far and near mist advect independently. Their tails stretch in gusts.
  const cloud=['#728896','#e9ebda','#fff1cd','#77757d','#5277a7'][i]
  const air=['#b7c9cf','#deeee7','#fbecd4','#98a6b7','#7ba1c5'][i]
  for(let j=0;j<12;j++){
    const low=j<8
    const f=fract(n(42+j)+drift*(low?.015:.005)*(.5+n(100+j)))
    const y=(low?horizon-6-n(233+j)*67:43+130*n(j+456))+9*sin(5*f+1.72*j)
    const r=(low?200:481)*(1+.16*sin(j+f*7)+.12*gust)
    light(f*1770-242,y,r,low?air:cloud,(low?.14:.185)*sin(PI*f),low?.11:.20,true)
  }

  // Weighted cable constrained at both ends. Low frequencies carry load,
  // fast eddies only move the light tail.
  function cable(x:number,y:number,X:number,Y:number,sag:number,w:number,col:string){
    if(max(x,X)+22<left||min(x,X)-22>right)return
    g.lineWidth=w;g.strokeStyle=col;g.globalAlpha=.82;g.beginPath()
    for(let k=0;k<=24;k++){
      const u=k/24,v=4*u*(1-u),sway=v*(wind*7+2.16*sin(2.8*t-4*u+x)+sin(1.39*t+y))
      g.lineTo(x+(X-x)*u+sway,y+(Y-y)*u+v*(sag+1.27*cos(t*2.06-3*u)))
    }
    g.stroke()
  }
  // A strip of cloth is integrated along its length. Each panel has a
  // different surface normal. The fly is free while its hoist remains fixed.
  function pennant(x:number,y:number,len:number,h:number,base:string,sun:string,sign=dir){
    if(!visible(x,len+4))return
    let X=x,Y=y,H=h
    const fold=4.7*t+1.11*drift+x*.07
    const lift=abs(wind)
    for(let j=1;j<=20;j++){
      const u=j/20,phase=7.57*u-fold
      const z=.69*sin(phase)+.32*sin(2.32*phase+.43*t)+.19*gust
      const step=len/20,dx=step*cos(z)*sign
      const dy=step*(.35*cos(phase)*lift+.24*u*(1.08-lift)+.16*sin(phase*2.2))
      const hi=h*(1-.24*u+.07*u*sin(phase+1))
      g.beginPath();g.moveTo(X,Y);g.lineTo(X+dx+.32*sign,Y+dy)
      g.lineTo(X+dx+.32*sign,Y+dy+hi);g.lineTo(X,Y+H);g.closePath()
      g.globalAlpha=.92;g.fillStyle=base;g.fill()
      g.globalAlpha=.18+.13*cos(phase+.5);g.fillStyle=sun;g.fill()
      line(X,Y+H-.5,X+dx,Y+dy+hi-.5,.45,sun,.64)
      X+=dx;Y+=dy;H=hi
    }
  }
  function birds(x:number,y:number,s:number){
    for(let j=0;j<6;j++){
      const phase=fract(t/47+.31+.003*n(j+111)),d=.58+.3*n(13*j)
      const u=x+phase*542+j*13+sin(t*.81+j)*3.7
      const v=y+7.3*j-16*sin(t*.45+j*.84)+14*cos(phase*8)
      const wing=.54+sin(9.6*t+j*12.1)*.87*cos(.64*t+j),a=.69*sin(PI*phase)
      for(const h of [-1,1]){
        const l=h*s*d
        line(u,v,u+l,v-wing*d*s*.75,1.11,'#242726',a)
        line(u+l,v-wing*d*s*.75,u+l*1.91,v+.53-wing*d*s*.92,.75,'#242726',a)
      }
    }
  }

  if(i===0){
    g.save();distance.transform()
    // The anchored ships share the swell but have different masses. The
    // lantern and foreground rigging are fixed to the camera's deck frame.
    for(let j=0;j<2;j++){
      const [cx,cy,weight]=j?[1107,448,.58]:[555,429,1]
      if(!visible(cx,j?195:150))continue
      const dy=weight*(3.68*heave+1.93*sin(t*.77+j))
      const pitch=weight*(1.43*roll+.0045*sin(t*1.09+j))
      g.save()
      if(source){
        const [X,Y]=ships[j][0]
        scenery[j]??=area(ships[j])
        g.save();g.clip(scenery[j]);g.globalAlpha=1
        g.translate(cx,cy+dy);g.rotate(pitch);g.translate(-cx,-cy)
        g.drawImage(source,X-4,Y-6,j?308:189,cy-Y+28,X-4,Y-6,j?308:189,cy-Y+28)
        g.restore()
        g.translate(cx,cy+dy);g.rotate(pitch);g.translate(-cx,-cy)
      }
      if(j){
        for(const [x,y,w,h] of [[1071,236,45,54],[1117,243,46,49],[1145,241,73,62],[1081,299,58,55],[1115,311,52,48]]){
          // Partial sail panels under the yards. A windward luff, belly
          // and leaned clew give the canvas different strains by height.
          const pressure=3.3+wind*6+1.74*sin(t*1.43+x)
          const a=x-w*.5,b=x+w*.5,m=y+h*.55
          g.beginPath();g.moveTo(a,y)
          g.quadraticCurveTo(x,y+2,b,y);g.quadraticCurveTo(b+pressure,m,b-7,y+h)
          g.quadraticCurveTo(x,y+h-9-sin(2*t+y),a+6,y+h)
          g.quadraticCurveTo(a+pressure,m,a,y)
          g.fillStyle='#302a23';g.globalAlpha=.69;g.fill()
          for(let k=1;k<5;k++){
            const u=k*.2,X=a+w*u
            g.beginPath();g.moveTo(X,y+1)
            g.quadraticCurveTo(X+pressure,m,X+6-13*u,y+h-17*u*(1-u))
            g.strokeStyle='#cca36b';g.lineWidth=.81;g.globalAlpha=.16;g.stroke()
          }
        }
        cable(1058,176,1096,153,7,.91,'#140f0c')
        cable(1097,149,1149,146,14,.86,'#100e0b')
        cable(1149,151,1205,294,8,.69,'#191410')
        pennant(1093,146,28,6,'#5f281a','#f6b870')
      }else pennant(530,334,16,4,'#514039','#d7b273')
      g.restore()
      foam(cx-47,cy+7+dy,72,7)
    }
    g.restore()
    const flick=.64+.13*sin(8*t)+.1*cos(17.2*t)+.04*sin(23*t)
    light(128,446,62,'#ff8423',flick*.41,1.37)
    light(128+sin(11*t)*.9,445,9,'#ffe897',flick,2.27)
    g.beginPath();g.moveTo(128+wind*2+1.1*sin(t*11),447-flick*25)
    g.bezierCurveTo(128,441,114,461,127,462)
    g.bezierCurveTo(139,462,132,443,128+wind*2,447-flick*25)
    g.fillStyle='#ffedaa';g.globalAlpha=flick;g.fill()
    light(145,574,145,'#ff9523',flick*.17,.32)
    for(const [x,y] of [[298,201],[365,225],[644,293],[664,376],[691,379],[798,369],[923,373],[971,314],[895,393],[1229,331]]){
      light(x,y,6.3,'#ffa13a',.27+.21*sin(1.31*t+x)+.14*sin(5.65*t+y))
    }
    cable(123,116,212,390,22,1.38,'#100d0a')
    birds(262,112,2.85)
  }
  if(i===1){
    g.save();distance.transform()
    waterfalls(g,i,t,wind,left,right)
    pool(850,227,25,8);pool(829,301,14,6);pool(863,344,18,8);pool(828,361,12,5)
    pool(806,482,27,14);pool(924,477,15,8);pool(1058,492,30,13)
    // Branch tips carry leaves. Trunks, ruins and the large roots stay fixed.
    for(const [cx,cy,w,h] of [[1055,203,135,39],[1151,224,49,23],[485,351,66,45],[195,196,18,15],[333,304,49,34],[735,340,39,23],[1007,367,43,16],[1198,397,54,47]]){
      const sun=.45+.28*sin(.73*t+cx)+.13*cos(.47*t+cy)
      light(cx,cy,w*1.29,'#aab779',.09*sun,h/w)
      if(!visible(cx,w+16))continue
      for(let k=0;k<(detailed?28:17);k++){
        const a=k*2.4,r=Math.sqrt(n(k+cx)),x=cx+w*r*cos(a),y=cy+h*r*sin(a)
        if(!visible(x,16))continue
        const f=x*.027-y*.02
        const branch=wind*2+1.47*sin(t*1.35+f)+.93*sin(t*1.77+cy)
        const length=2+4*n(916+k)
        const xx=x+branch,yy=y-length*(.41+.32*cos(f+3.3*t))
        line(x,y,xx,yy,.68,'#242d1b',.45)
        for(const s of [-1,1]){
          const tip=1.5*cos(5.73*t+f+3*k+s)+wind*.95
          line(xx,yy,xx+s*.57*length+tip,yy-1.21+tip*.66,1.48,s>0?'#a5b774':'#172a19',s>0?.55*sun:.49)
        }
      }
    }
    for(const [x,y,X,Y,length] of [[964,234,988,214,39],[1101,207,1130,214,36],[1121,228,1181,239,48],[1032,195,1081,218,31],[480,336,516,348,33]]){
      cable(x,y,X,Y,length,.94,'#202816')
      cable(x+3,y+4,X-2,Y+3,length*.68,.75,'#52603b')
    }
    light(405+278*sin(.17*t),190,230,'#fff5cc',.084+.038*cos(.43*t))
    birds(69,152,2.44);g.restore()
  }
  if(i===2){
    g.save();distance.transform()
    waterfalls(g,i,t,wind,left,right)
    pool(890,441,24,9);pool(969,415,10,6);pool(1091,425,14,7)
    // Pennants are anchored at the visible parapets, with separate folds.
    for(const [x,y,h] of [[879,166,23],[967,211,16],[1112,152,18],[1055,173,12],[473,263,17],[686,222,12]]){
      line(x,y+3,x,y-h,1.08,'#664327',.86)
      pennant(x,y-h,h*1.13,h*.39,'#752e1e','#ffcc68')
    }
    light(921,80,161,'#fff6c6',.14+.082*sin(.56*t))
    for(let j=0;j<5;j++){
      const x=859+j*31+sin(.23*t+j)*7
      const grad=g.createLinearGradient(x,81,x-245,283)
      grad.addColorStop(0,'#fff5bc');grad.addColorStop(1,'#ffdc9a00')
      g.beginPath();g.moveTo(x,81);g.lineTo(x+12,81)
      g.lineTo(x-176,336);g.lineTo(x-341,336);g.closePath()
      g.fillStyle=grad;g.globalAlpha=.043+.039*sin(.8*t+2*j);g.fill()
    }
    for(const [x,y] of [[851,214],[953,263],[720,245],[512,324],[1036,186]]){
      const f=.5+.5*cos(t*.74+1.37*x)
      light(x,y,7,'#ffde90',.41*f);line(x,y-3*f,x,y+3*f,.71,'#fff6be',f*.65)
    }
    g.restore()
    cable(31,132,106,111,31,1.21,'#201c12')
    foam(462,465,65,4);foam(919,480,50,6)
    birds(46,178,3.3)
  }
  if(i===3){
    g.save();distance.transform()
    // Convection refracts only the narrow air column above the two vents.
    if(source){
      for(const [cx,cy,w,h] of [[477,188,142,87],[900,434,74,63]]){
        if(!visible(cx,w))continue
        const clipIndex=cx===477?0:1
        heatArea[clipIndex]??=area([[cx-w*.4,cy],[cx-w*.6,cy-h],[cx+w*.63,cy-h],[cx+w*.38,cy]])
        g.save();g.clip(heatArea[clipIndex]);g.globalAlpha=.78
        for(let k=0;k<26;k++){
          const u=k/26,y=cy-u*h,x=cx-w*.61
          const offset=(1.5*sin(17*u-7*t)+.94*cos(34*u-11*t)+.23*wind)*sin(PI*u)
          g.drawImage(source,x,y,w*1.26,h/26+.3,x+offset,y,w*1.26,h/26+.3)
        }
        g.restore()
      }
    }
    const heat=.51+.12*sin(3.72*t)+.1*sin(10*t)+.05*cos(17.31*t)
    light(485,171,83,'#ff5906',heat,.8)
    lava(g,t,left,right)
    // Radiant heat from travelling fronts scatters onto adjacent rock.
    // Use the same clock as the crust field to keep the light attached.
    const surge=t+.12*sin(1.59*t)+.05*sin(2.84*t)
    for(const [x,y,r,phase] of [[340,271,41,.7],[295,332,31,3],[555,260,36,.4],[619,339,41,3.1],[955,334,38,.2],[922,374,39,1.5],[906,414,55,2.7],[1067,398,23,.5]]){
      const flux=.5+.28*sin((surge-phase)*3.7)+.22*cos((surge-phase)*5.1)
      light(x,y,r,'#ff4b0a',.06+.18*flux,.83)
    }
    for(let j=0;j<21;j++){
      const a=fract(n(j)+t*(.11+.063*n(157+j)))
      const x=460+54*n(j+99)+a*(67*wind+18*sin(4*a+2*j)),y=173-187*a
      light(x,y,57+a*142,j%3?'#342d2e':'#5b4a45',.45*sin(PI*a),.6,true)
    }
    for(let j=0;j<116;j++){
      const a=fract(n(j)+t*(.41+.28*n(j+2))),v=95+106*n(j+34)
      const x=475+(n(j+99)-.5)*192*a+a*a*48*wind,y=166-v*a*2+340*a*a
      line(x,y,x+.67,y+(680*a-2*v)*.009,.6+1.08*n(j+1),'#ffb954',.86*(1-a))
    }
    for(const [x,y] of [[567,415],[703,431],[889,437],[1040,451],[1123,459]]){
      foam(x,y,88,8)
      for(let j=0;j<5;j++){
        const a=fract(t*.42+n(x+j))
        light(x+wind*26*a+11*sin(3*j+a),y-34*a,27+a*62,'#fffaf2',.19*sin(PI*a),.47,true)
      }
    }
    // Quenching intermittently illuminates the steam at the lava toe.
    const pulse=.5+.28*sin((surge-3.26)*3.7)+.22*cos((surge-3.26)*5.1)
    light(898,431,61,'#ff660e',.25+.23*pulse,.55)
    light(897,435,29,'#ffca56',.38+.34*pulse,.21)
    for(let j=0;j<13;j++){
      const u=fract(.37*t+n(j+327)),z=n(j+66)
      const x=884+34*z+wind*21*u+4*sin(j+6*u)
      const y=437-u*(28+22*z)
      light(x,y,11+42*u,z<.27?'#ffd2a9':'#e4d5cf',.18*sin(PI*u),.71,true)
    }
    if(flash>.01){
      light(1006,121,255,'#dae8ff',flash*.31,1.03)
      light(1016,348,249,'#a7c0dc',flash*.12,.75,true)
      light(976,530,240,'#9bafca',flash*.10,.42,true)
    }
    g.restore()
  }
  if(i===4){
    g.save();distance.transform()
    light(342,116,103,'#cde7ff',.16+.055*cos(.42*t))
    for(let j=0;j<3;j++){
      const f=fract(.008*drift+j/3+.69)
      light(821*f,116+19*sin(f*8+j),196,'#223b60',.39*sin(PI*f),.23,true)
    }
    const face=sin(beaconAngle),dy=48+34*face
    const r=Math.hypot(beaconSpan,dy),width=20+36*max(0,face)+.105*abs(beaconSpan)
    light(621+46*sin(t*.13),143,157,'#44608a',.16,.29,true)
    g.save();g.translate(893,92);g.rotate(Math.atan2(dy,beaconSpan));g.globalCompositeOperation='screen'
    g.globalAlpha=.30+.42*max(0,face)+.06*gust
    g.drawImage(lighthouseCone(),0,-width,r,2*width)
    g.restore()
    light(893,92,18+beaconGlint*49,'#ffedbc',.56+.26*face)
    g.restore()
    cable(80,49,161,312,16,1.21,'#060d19')
    cable(163,0,68,314,6,.9,'#070d1a')
    pennant(108,54,31,9,'#162637','#506278')
  }
  // Secondary motion on traced features of each painting. Draw into the
  // existing surface instead of compositing another full-resolution canvas.
  const rush=wake(i,t),hint=reflected(i,t),breeze=weatherAccent(i,t)
  if(i===0){
    const a=.10+breeze+.03*rush
    for(let k=0;k<11;k++){
      const f=k/11, x=125+f*16+sin(2.2*t+k)*3
      line(x-4-17*f,550+f*80,x+7+13*f,550+f*80,1.7,'#ffba61',a*(1-f))
    }
    light(154,541,144,'#241808',.07-breeze,.31,true)
  }else if(i===1){
    for(let k=0;k<26;k++){
      const f=fract(n(300+k)+t*(.103+.08*n(114+k)))
      const x=983+143*n(20+k)-34*wind*f+6*cos(9*f+k)
      const y=202+232*f+28*n(407+k)
      line(x,y,x+wind*4,y+sin(13*f+k)*3,1.1+1.2*n(279+k),k%2?'#b5b980':'#293827',.32*sin(PI*f))
    }
    light(892,394,123,'#b7e2d7',.057+.032*sin(.73*t)+rush*.038,.41,true)
  }else if(i===2){
    for(let k=0;k<3;k++){
      const x=940+107*k+36*cos(.27*t+k*.75)
      g.globalAlpha=clamp((.022+breeze*.22+hint*.014)/.045)
      g.drawImage(royalLight(),x-274,-19,360,540)
    }
    light(786+62*sin(.15*t),620,202,'#342316',.06+breeze,.21,true)
  }else if(i===3){
    for(let k=0;k<19;k++){
      const u=fract(n(542+k)+t*(.21+.14*n(900+k)))
      const x=848+n(124+k)*107+u*18*wind+8*sin(k+u*7)
      const y=442-u*109
      line(x,y,x-wind*.7,y+2+2*n(k),.85,'#ff9d51',(.41+rush*.23)*sin(PI*u))
    }
    light(799,509,111,'#fe6222',.08+breeze,.18)
  }else{
    const f=beaconGlint
    for(let j=0;j<19;j++){
      const v=j/19,x=330+v*61+sin(j*29+t*1.31)*22
      line(x-4,437+v*46,x+9*v,437+v*46,.88,'#d8edff',(.08+.19*f)*(.62+.37*cos(t*2.1+j)))
    }
    light(848,474,102,'#93b8e1',.065*f,.25,true)
  }
  // Dust stirred by the lid follows the deck wind. Only the initial
  // manuscript reveal carries the faint accent of its territory.
  if(rush>.005||hint>.005){
    for(let j=0;j<23;j++){
      const u=fract(n(18+j)+t*(.25+.17*n(44+j)))
      const x=640+(j%2?1:-1)*(161+42*n(j)+u*94)+wind*12*u
      light(x,509-u*(70+167*n(j+36)),.95+1.26*n(j+3),['#ead8b8','#cde89c','#f4cc78','#ff7c47','#bdd9fa'][i],sin(PI*u)*(.41*rush+.22*hint))
    }
  }
  // Dust suspended in the dominant airflow, airborne ash and windborne seeds.
  for(let j=0;j<(i===3?72:37);j++){
    const f=fract(n(j+817)+t*(.048+.043*n(j+990))),z=.3+.68*n(j+190)
    const x=1280*fract(n(j+136)+drift*(.011+.023*z))+sin(j+7*f)*16
    const y=i===3?447-425*f+n(j+935)*67:128+374*n(j+129)+sin(j*7.2+t)*7+73*f
    const a=.66*sin(PI*f)*z
    if(i===1&&j%3===0)line(x,y,x+5*z*sin(4*t+j),y+z*2.7,1.87*z,'#9eab52',a)
    else if(i===3&&j%4)line(x,y,x+wind*1.4,y-1.8*z,1.7*z,'#382e28',a)
    else light(x,y,1.35+2.49*z,['#e7c7a1','#fffdd0','#ffe8ba','#ff752b','#bdddfa'][i],i===4?a*.46:a)
  }
  // Spray and reflected light are composited after the water. Hold out
  // the foreground post and the hanging mooring line in those layers too.
  if(i===1||i===3){
    g.globalAlpha=1
    g.globalCompositeOperation='destination-out'
    if(i===1){
      g.fill(area([[300,466],[410,463],[408,475],[339,478],[335,507],[305,506],[306,478],[300,478]]))
      g.fill(area([[822,475],[849,475],[855,519],[846,579],[819,569],[819,533]]))
    }else{
      g.lineWidth=7
      g.beginPath();g.moveTo(535,462);g.bezierCurveTo(616,502,718,531,840,494);g.stroke()
      g.fill(area([[334,410],[371,410],[375,491],[333,489]]))
    }
  }
  g.restore()
}

export function LivingWorld({index,id,active,reduced:still,reading=false,quality='balanced'}:{
  index:number,id:number,active:boolean,reduced:boolean,reading?:boolean,
  quality?:'ultra'|'high'|'balanced'|'performance'|'mobile'
}){
  const ref=useRef<HTMLCanvasElement>(null)
  const source=useRef<HTMLImageElement>(null)
  const previous=useRef(0)
  useEffect(()=>{
    const c=ref.current,im=source.current
    if(!c||!im)return
    if(!active){
      // Hold the last frame during the parent opacity transition. Release
      // its backing store afterwards instead of keeping five HD overlays.
      const timer=window.setTimeout(()=>{c.width=16;c.height=9},1650)
      return ()=>window.clearTimeout(timer)
    }
    const g=c.getContext('2d')
    if(!g)return
    const localSource=location.protocol==='file:'&&!window.treasureSnapshot
    const detailed=quality==='ultra'||quality==='high'||quality==='balanced'
    const highFrameRate=!reading&&(quality==='ultra'||quality==='high')
    // The reference plate is 1280px wide. Keep the sharper static image
    // underneath and spend the background budget on temporal resolution.
    const cap=quality==='ultra'?120:quality==='high'?100:detailed?84:72
    let left=0,right=1280,fullWidth=16,offset=0
    const resize=()=>{
      const w=c.clientWidth,h=c.clientHeight
      const width=Math.max(w,h*16/9)
      const [lo,hi,start,span]=visibleSpan(index,w,h)
      left=lo;right=hi
      const size=min(cap,max(60,Math.ceil(width*(window.devicePixelRatio||1)/16)))
      // Size just the visible part of the ocean on a tall screen. Preserve the
      // plate's CSS cover origin and texel density, including fractional offsets.
      fullWidth=size*16
      const clipped=span<1180
      const widthPx=clipped?Math.ceil(fullWidth*span/1280)+4:fullWidth
      offset=clipped?start*fullWidth/1280-(widthPx-fullWidth*span/1280)*.5:0
      c.style.objectPosition=clipped?'50% 60%':objectPosition
      if(c.width!==widthPx)c.width=widthPx
      if(c.height!==size*9)c.height=size*9
    }
    let handle=0,last=-1000,slowFrames=0,lastTick=0,spareFrames=0
    let fps=reading?24:highFrameRate?60:detailed?30:24
    const frame=(now:number)=>{
      if(document.hidden)return
      const stop=still
      const period=1000/fps
      const elapsed=now-last
      const tick=lastTick?now-lastTick:0
      lastTick=now
      if(elapsed>=period-1||stop){
        const time=stop?previous.current:now*.001
        previous.current=time
        const paintStart=performance.now()
        g.setTransform(fullWidth/500,0,0,fullWidth/500,-offset,0)
        motion(g,index,time,localSource?undefined:im,detailed,left,right)
        if(highFrameRate&&!stop){
          const cost=performance.now()-paintStart
          if(fps===60){
            slowFrames=tick>23||cost>7?slowFrames+1:max(0,slowFrames-2)
            if(slowFrames>=10){fps=30;spareFrames=0}
          }else{
            // A heavy lid reveal is transient. Restore smooth motion
            // as soon as the browser has a sustained budget again.
            spareFrames=tick<19&&cost<5.8?spareFrames+1:max(0,spareFrames-4)
            if(spareFrames>=36){fps=60;slowFrames=0}
          }
        }
        // Skip missed slots after a long frame without drawing a burst.
        last=elapsed>period*2?now:last+period
      }
      if(!stop)handle=requestAnimationFrame(frame)
    }
    const restart=()=>{
      cancelAnimationFrame(handle);last=-1000;lastTick=0;resize()
      frame(performance.now())
    }
    const observer=new ResizeObserver(restart)
    observer.observe(c)
    document.addEventListener('visibilitychange',restart)
    im.addEventListener('load',restart)
    restart()
    return ()=>{
      observer.disconnect()
      document.removeEventListener('visibilitychange',restart)
      im.removeEventListener('load',restart);cancelAnimationFrame(handle)
    }
  },[active,index,still,reading,quality])
  // Cover leaves negative horizontal space on tall screens. Keep the main
  // cascade above the right shoulder of the chest, then center the wide
  // view. Share the crop so the falling water stays on the rock face.
  const [percent,vw]=framing[index]
  const objectPosition=vw?`min(50%, calc(${percent}% + ${vw}vw)) 60%`:'50% 60%'
  const tint=['#59636a','#62817c','#ad8257','#7a3630','#31577f'][index]
  return <div className="absolute inset-0" style={{transform:'scale(1.105)',background:'radial-gradient(ellipse at 52% 42%, '+tint+', #0d1622 78%)'}}>
    <img ref={source} src={asset(`world-${id}.webp`)} alt="" draggable={false} decoding="async"
      fetchPriority={active?'high':'low'} className="h-full w-full object-cover" style={{objectPosition}}
      onError={e=>{
        const el=e.currentTarget
        const n=Number(el.dataset.attempt||0)
        if(n>=2||window.treasureSnapshot){el.style.visibility='hidden';return}
        el.dataset.attempt=String(n+1)
        setTimeout(()=>{if(el.isConnected)el.src=asset(`world-${id}.webp`)+'?retry='+(n+1)},300*(n+1))
      }} onLoad={e=>{e.currentTarget.style.visibility='visible'}}/>
    <canvas ref={ref} data-world-motion={index} aria-hidden="true" width="16" height="9"
      className="absolute inset-0 h-full w-full object-cover pointer-events-none" style={{objectPosition}}/>
  </div>
}
