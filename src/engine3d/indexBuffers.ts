import * as THREE from 'three'

// Preserve triangle order, normals, UV seams, colours and draw groups bit for bit.
// Worker-only: index repeated attribute tuples without a tolerance or string keys.
export function indexBuffers(g:THREE.BufferGeometry){
  if(g.index || g.attributes.position.count<512 || Object.keys(g.morphAttributes).length)return
  const attrs=Object.entries(g.attributes)
  if(attrs.some(([,a])=>!(a instanceof THREE.BufferAttribute)||!(a.array instanceof Float32Array)))return
  const n=g.attributes.position.count, mask=2**Math.ceil(Math.log2(n*1.45))-1
  const slots=new Int32Array(mask+1), index=new Uint32Array(n), source=new Uint32Array(n)
  const data=attrs.map(([,a])=>({words:new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length),size:a.itemSize}))
  let count=0
  for(let i=0;i<n;i++){
    let hash=2166136261
    for(let k=0;k<data.length;k++){
      const {size,words}=data[k]
      for(let j=0;j<size;j++)hash=Math.imul(hash^words[i*size+j],16777619)
    }
    let h=(hash^(hash>>>16))&mask
    seek: while(slots[h]){
      const v=source[slots[h]-1]
      for(let k=0;k<data.length;k++){
        const {size,words}=data[k]
        for(let j=0;j<size;j++)if(words[i*size+j]!==words[v*size+j]){
          h=(h+1)&mask
          continue seek
        }
      }
      break
    }
    if(!slots[h]){source[count]=i;slots[h]=++count}
    index[i]=slots[h]-1
  }
  if(count>.84*n)return
  for(const [key,a] of attrs){
    const size=a.itemSize, trimmed=new Float32Array(size*count)
    for(let i=0;i<count;i++)for(let j=0;j<size;j++)trimmed[i*size+j]=a.array[source[i]*size+j]
    g.setAttribute(key,new THREE.BufferAttribute(trimmed,size,a.normalized))
  }
  g.setIndex(new THREE.BufferAttribute(count<65535?new Uint16Array(index):index,1))
}
