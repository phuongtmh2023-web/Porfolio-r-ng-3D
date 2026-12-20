// Input contract: browser exports RGBA8, noninterlaced. Validate chunks and
// inflated scanlines before storage. Strip every ancillary chunk.
function check(ok){if(!ok)throw new Error('png')}
const table=Array.from({length:256},(_,n)=>{
 for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1
 return n>>>0
})
export async function cleaned(bytes){
 const b=new Uint8Array(bytes),v=new DataView(bytes)
 check(v.getUint32(0)===0x89504e47&&v.getUint32(4)===0x0d0a1a0a)
 const out=[b.slice(0,8)],compressed=[]
 let pos=8,width=0,height=0,end=false
 while(pos<b.length&&!end){
  const n=v.getUint32(pos),start=pos+8,limit=start+n
  check(limit+4<=b.length)
  const type=String.fromCharCode(...b.subarray(start-4,start))
  let crc=0xffffffff
  for(let j=start-4;j<limit;j++)crc=table[(crc^b[j])&255]^(crc>>>8)
  check(((~crc)>>>0)===v.getUint32(limit))
  if(pos===8){
   check(type==='IHDR'&&n===13)
   width=v.getUint32(start);height=v.getUint32(start+4)
   check(width&&height&&Math.max(width,height)<=1280&&b[start+8]===8&&b[start+9]===6&&!b[start+10]&&!b[start+11]&&!b[start+12])
  }else if(type==='IDAT')compressed.push(b.subarray(start,limit))
  else if(type==='IEND'){check(!n);end=true}
  else check(/^(sRGB|gAMA|cHRM|pHYs|iCCP|sBIT|eXIf)$/.test(type))
  if(['IHDR','IDAT','IEND'].includes(type))out.push(b.subarray(pos,limit+4))
  pos=limit+4
 }
 check(end&&pos===b.length&&compressed.length>0)
 const stream=new Blob(compressed).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
 let used=0
 const stride=width*4+1,expected=height*stride
 for(;;){
  const {value,done}=await stream.read()
  if(done)break
  if(used+value.length>expected){await stream.cancel();check(false)}
  for(let i=(stride-used%stride)%stride;i<value.length;i+=stride)check(value[i]<=4)
  used+=value.length
 }
 check(used===expected)
 return new Blob(out,{type:'image/png'}).arrayBuffer()
}
