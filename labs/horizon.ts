import * as T from 'three'
export type SkyMotion=typeof import('../src/components/LivingWorld').motion

// Safe open-coast rectangles, ending above the rail on each approved plate.
// The foreground and the body of water are drawn exclusively in WebGL.
const crops=[
 [248,417,1020,690],[184,434,1130,789],[276,449,1214,678],
 [360,395,1120,545],[214,393,1276,737]
]
export function horizon(plate:HTMLImageElement,world:number,motion:SkyMotion){
 const [left,bottom,right,target]=crops[world]
 const paint=document.createElement('canvas')
 paint.width=right-left;paint.height=bottom
 const ctx=paint.getContext('2d')!
 const band=document.createElement('canvas')
 band.width=right-left;band.height=bottom
 const g=band.getContext('2d')!
 const texture=new T.CanvasTexture(band)
 texture.colorSpace=T.SRGBColorSpace
 texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
 let previous=-1
 // Blend the last painted coast into its successor. Neither the deck nor
 // the ocean gets rendered twice, even on a reversal.
 let outgoing:T.CanvasTexture|null=null,begin=-1
 function blend(from:T.CanvasTexture|null){
   outgoing=from;begin=previous=-1
 }
 function update(camera:T.PerspectiveCamera,t:number,low=false){
   if(previous<0||t-previous>=(outgoing?1/30:low?1/12:1/18)){
     if(begin<0)begin=t
     previous=t
     ctx.setTransform(1280/500,0,0,1280/500,-left,0)
     motion(ctx,world,t,plate,true,left,right)
     g.drawImage(plate,-left,0);g.drawImage(paint,0,0)
     if(outgoing){
       const alpha=1-T.MathUtils.smoothstep(t-begin,0,.58)
       if(alpha>0){
         g.globalAlpha=alpha
         g.drawImage(outgoing.image,0,0,band.width,band.height)
         g.globalAlpha=1
       }else outgoing=null
     }
     texture.needsUpdate=true
   }
   const focal=.5/Math.tan(camera.fov*Math.PI/360)
   // A high chase camera sees much more distant sea than the deck
   // camera. Fade the grid in before the final row of the coastline.
   const angle=Math.atan2(camera.position.y,88+camera.position.z)
   const waterline=T.MathUtils.clamp(.5+focal*Math.tan(camera.rotation.x+angle)+.018,.12,.86)
   const width=Math.min(right-left,Math.min(800,bottom/waterline)*camera.aspect)
   const range=width/camera.aspect
   const x=T.MathUtils.clamp(target-width*.5,left,right-width)
   texture.repeat.set(width/band.width,range/bottom)
   texture.offset.set((x-left)/band.width,-(1-waterline)*range/bottom)
   return waterline
 }
 return {texture,update,blend}
}
