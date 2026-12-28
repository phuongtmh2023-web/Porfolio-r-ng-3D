import * as T from 'three'
import {SurfaceDetail,grain,fleck} from './surface-detail'
const {sin,cos,exp,abs,PI,max}=Math
const bell=(x:number)=>exp(-x*x)
const smooth=T.MathUtils.smoothstep

// A common UV layout for both sides of the head and the throat. The pale
// ventral grooves converge at the jaw, with finer creases towards the flanks.
export function* hide(material:T.MeshStandardMaterial,part:'back'|'flipper'|'fluke',studio=false){
 const main=part==='back',tail=part==='fluke'
 const w=main?(studio?1280:768):320,h=main?(studio?512:320):128
 const s=new SurfaceDetail(w,h)
 for(let y=0;y<h;y++){
   if(y%3===0)yield
   for(let x=0;x<w;x++){
   const u=x/w,v=y/h,a=abs(v-.5)
   const pore=grain(x,y),mottle=fleck(27*u,17*a),dots=fleck(89*u,87*a)
   const salt=.65*mottle+.35*dots-.48
   const rough=.44+.153*salt+.118*pore
   let relief=.037*pore+.092*dots+.057*mottle
   let polish=rough
   let r=23+31*salt,g=36+36*salt,b=45+38*salt
   if(main){
     const head=1-smooth(u,.19,.27)
     const seam=a-.255-.023*sin(u*14)
     const belly=smooth(seam+.039*salt,.004,.111)
     const fold=PI*2*(a*45+1.9*u*sin(8*a)+.17*sin(10*u))
     const pleats=smooth(a,.25,.33)*(1-smooth(u,.25,.485))
     const hollow=pleats*max(0,cos(fold))**4
     const chalk=belly*(.77+.31*salt-.41*hollow)
     r+=182*chalk;g+=175*chalk;b+=156*chalk
     const lip=bell(seam/.007)*head
     const crater=((u-.17)/.014)**2+((a-.02)/.013)**2
     const eye=((u-.189)/.009)**2+((a-.236)/.017)**2
     const brow=bell((eye-1.6)/.88)
     const pit=exp(-crater)+.73*exp(-eye)
     relief-=.58*lip+.34*hollow+.28*pit
     relief+=.21*brow+.27*bell((crater-1.42)/.97)
     const value=1-.76*lip-.88*pit
     r*=value;g*=value;b*=value
     if(eye<1){
       polish=.19;relief=.17*(1-eye)
       const iris=bell((eye-.56)/.21)
       const catchlight=106*bell((u-.186)/.0015)*bell((a-.23)/.003)
       r=5+39*iris+catchlight;g=9+21*iris+catchlight;b=9+6*iris+catchlight
     }
     // Small irregular colonies around the tubercles, broken by darker pits.
     if(u<.217&&mottle>.55&&a<.318){
       const cellX=u*158+.66*dots,cellY=a*91+.45*mottle
       const i=Math.floor(cellX),j=Math.floor(cellY)
       const dx=cellX-i-.26-.47*grain(i,j+2)
       const dy=cellY-j-.25-.5*grain(j,i+6)
       const ring=bell((dx*dx+dy*dy-.061)/.052)
       const pale=ring*(.21+.67*pore)*smooth(mottle,.58,.89)*smooth(grain(i,j),.18,.77)
       r+=143*pale;g+=130*pale;b+=105*pale;relief+=.176*pale;polish+=.18*pale
     }
     const scar=bell((u-.43-.3*(v-.23)+.0012*sin(84*v))/.0015)*bell((v-.23)/.083)
     r+=49*scar;g+=49*scar;b+=43*scar
   }else{
     const up=sin(2*PI*v),edge=cos(2*PI*v)
     const blaze=tail?smooth(-up+.51*edge+salt,-.24,.64):
       smooth(u+.53*salt-.34*up-.18*edge,.14,.43)
     const white=blaze*(.87+.22*salt)
     r+=183*white;g+=179*white;b+=161*white
     relief+=.031*sin(119*u+edge*3.6)
   }
   if(studio||main){
     const patch=fleck(u*17.6,(v+.004*sin(47*u))*18)
     const etched=.42*fleck(90*u,270*v)+.58*fleck(126*u,99*v)
     const fade=smooth(a,.012,.077)*(1-smooth(a,.449,.499))
     const shed=smooth(etched+.38*patch,.8,1.15)*fade
     // Patchy sloughing and pale scars run across the finer longitudinal
     // striations. Keep the eye, vent and lower pleats free of the scars.
     const clean=main?smooth(u,.22,.31)*(1-smooth(a,.278,.34)):0
     const cuts=clean*bell((v-.314-.049*sin(19*u))/.064)
     const scar=cuts*Math.pow(max(0,cos(u*436+v*173+1.3*sin(v*48))),26)
     const wrinkles=sin(793*v+6*sin(28*u)+2*patch)
     const blooms=smooth(mottle+.18*etched,.71,.96)*clean
     const tint=(patch-.5)*.31*fade+1+.19*blooms
     polish+=.07*blooms+.035*(dots-.5)*fade
     relief+=.018*blooms
     r=r*tint+24*shed+36*scar
     g=g*tint+26*shed+32*scar
     b=b*tint+26*shed+33*scar
     polish+=(.053+.15*shed+.038*wrinkles-.095*(patch-.38))*fade
     relief+=.054*wrinkles*clean+.038*(etched-.5)+.061*shed-.081*scar
   }
   s.write((y*w+x)*4,r,g,b,relief,polish)
 }
 }
 material.map?.dispose();material.normalMap?.dispose()
 Object.assign(material,s.finish(.82))
}
