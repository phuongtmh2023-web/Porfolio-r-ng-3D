import {stock, type StockRequest} from './stock'
self.onmessage=({data}:{data:StockRequest})=>{
 try{
   const {sheets,leather,edge}=stock(data)
   for(const set of [leather,edge])for(const texture of [set.map,set.normalMap,set.roughnessMap])
     sheets.push(texture.image as HTMLCanvasElement)
   const pixels=sheets.map(c=>c.getContext('2d')!.getImageData(0,0,c.width,c.height))
   self.postMessage(pixels,{transfer:pixels.map(p=>p.data.buffer as ArrayBuffer)})
 }catch{self.postMessage(null)}
}
