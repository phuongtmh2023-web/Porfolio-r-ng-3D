import { makeParchment } from '../engine/paper'
import { makePageEdge, makeLeatherPBR, type RGB, type PBR, pbr } from './materials'
import { rulePaper } from './binding'

export type StockRequest={world:number,width:number,burn:boolean}
export const paperTones:RGB[]=[[202,178,142],[201,179,132],[205,177,142],[186,145,104],[215,190,151]]
const hideTones:RGB[]=[[67,39,23],[63,44,23],[75,21,23],[83,24,14],[14,25,54]]

// Reuse the original generators and dimensions on either side of the worker boundary.
export function stock({world,width,burn}:StockRequest){
 const paper=paperTones[world],sheets:HTMLCanvasElement[]=[]
 for(let v=0;v<2;v++){
   const color=paper.map((x,i)=>x*(.97+v*.025-(i===2?.02*v:0))) as RGB
   const c=makeParchment(width,Math.round(width/.72),color,burn,world*5+v+1)
   rulePaper(c);sheets.push(c)
 }
 return {sheets,leather:makeLeatherPBR(hideTones[world],world+5,512),edge:makePageEdge(paper,world+3,burn)}
}
export function unpackStock(images:ImageData[]){
 const canvases=images.map(p=>{
   const c=document.createElement('canvas');c.width=p.width;c.height=p.height
   c.getContext('2d')!.putImageData(p,0,0);return c
 })
 const maps=(n:number):PBR=>pbr(canvases[n],canvases[n+1],canvases[n+2])
 return {sheets:canvases.slice(0,2),leather:maps(2),edge:maps(5)}
}
