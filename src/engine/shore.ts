type Point=[number,number]
export function area(points:Point[]){
  const path=new Path2D()
  for(const [x,y] of points)path.lineTo(x,y)
  path.closePath()
  return path
}

// Open water between the near rail posts and along the five coastlines.
const seaMask:Path2D[]=[]

export function mask(i:number){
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
// This immutable source is uploaded once for the projected grid.
// Do not lower the source resolution or resample the water in the animation.
const oceanCache=new WeakMap<HTMLImageElement,HTMLCanvasElement>()
export function waterTexture(plate:HTMLImageElement,i:number){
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
  return layer
}
