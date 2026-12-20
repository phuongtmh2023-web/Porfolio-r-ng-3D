// The procedural studio can draw each map on a worker or on the main thread.
export function createSurface():HTMLCanvasElement{
 return typeof document==='undefined'
   ? new OffscreenCanvas(1,1) as unknown as HTMLCanvasElement
   : document.createElement('canvas')
}
