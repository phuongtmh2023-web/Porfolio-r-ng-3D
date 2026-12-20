import type {Archive,ArchivePage} from "../content/archives"
import type {PageSpec} from "./paper"
import {resolveThumb,retryURL} from '../portfolio/thumbnails'
import {events,type Photo} from '../portfolio/content'
export type Zone={y:number,end:number,block:number,href?:string,jump?:number,photo?:number,eventId?:string,x?:number,right?:number}
const albums=new Map(events.map(e=>[e.eventId,e.gallery]))
const language=()=>document.documentElement.lang.toLowerCase().startsWith('en')?'en':'vi'
export const plates=new Map<string,HTMLImageElement>()
export async function illustrations(a:Archive) {
 const media=new Set<string>()
 for(const page of a.pages)for(const b of page.blocks)if(b.t==='image')media.add(b.media)
 async function load(id:string,src:string){
   if(plates.has(id))return
   const im=new Image()
   im.src=src
   await im.decode()
   plates.set(id,im)
 }
 await Promise.all([...media].map(async id=>{
   const photos=albums.get(id)
   if(photos){
    // Photographs are static. A missing thumbnail should leave a selectable
    // caption, so the viewer may still open the original or retry later.
    await Promise.allSettled(photos.map(async p=>{
      if(plates.has(p.imageId))return
      try{await load(p.imageId,await resolveThumb(p.thumb))}
      catch{await load(p.imageId,retryURL(p.thumb,1))}
    }))
    return
   }
   await load(id,window.treasureSnapshot?.media[id]??'/api/media/'+encodeURIComponent(id))
 }))
}
const dip='#281509',wine='#712817',faint='#57311d'
const fonts=' "EB Garamond"'
export async function waitForType(){
 const families=await Promise.all(['500','600','italic 500'].map(w=>document.fonts.load(w+' 40px'+fonts,'Ắ Ứ ợ ngữ')))
 await document.fonts.ready
 if(families.some(f=>!f.length))throw Error(language()==='vi'?"Chưa tải được EB Garamond":"Could not load EB Garamond")
}
// All measurement happens in the same 1000 by 1400 design space, independent of zoom.
export function ink(g:CanvasRenderingContext2D,s:PageSpec,a:Archive,side:string){
 // Measure the live typeface before printing. Dense edited pages shrink
 // only to a readable floor. The editor still receives an overflow signal.
 let scale=1
 if(s.kind==='content'&&!s.page?.blocks.some(b=>b.t==='image')){
   for(const k of [1.28,1.18,1.08,1,.94,.88]){
     scale=k
     if(!compose(g,s,a,side,k,false).overflow)break
   }
 }
 return compose(g,s,a,side,scale,true)
}
function compose(g:CanvasRenderingContext2D,s:PageSpec,a:Archive,side:string,scale:number,draw:boolean){
 const lang=language(),vi=lang==='vi'
 const zones:Zone[]=[]
 const L=side==='left'?94:117,R=L+789,mid=(L+R)/2
 let y=116,overflow=false
 const cap=s.index===0&&a.worldIdx===2?1024:1255
 const rule=()=>{
   if(!draw){y+=32;return}
   g.save();g.lineWidth=1.6;g.strokeStyle='#825332'
   for(const d of [-1,1]){g.beginPath();g.moveTo(mid+d*23,y);g.lineTo(mid+d*166,y);g.stroke()}
   g.translate(mid,y);g.rotate(Math.PI/4);g.fillStyle=wine;g.fillRect(-6,-6,12,12);g.restore();y+=32
 }
 const put=(v:string,x:number,yy:number,size:number,color:string,align:CanvasTextAlign='left',style='500')=>{
   if(!draw)return
   g.font=style+' '+size+'px'+fonts;g.textAlign=align;g.fillStyle=color;g.fillText(v,x,yy)
 }
 function lines(v:string,size=36,step=47,style='500',color=dip,center=false,left=L,right=R){
   size=Math.round(size*scale);step=Math.round(step*scale)
   g.font=style+' '+size+'px'+fonts
   const print=(u:string)=>{if(y+step>cap)overflow=true
    else put(u,center?(left+right)/2:left,y+size*.86,size,color,center?'center':'left',style)
    y+=step}
   for(const para of v.split('\n')){
     let line=''
     for(const word of para.trim().split(/\s+/)){
       const t=line?line+' '+word:word
       if(g.measureText(t).width<=right-left){line=t;continue}
       if(line)print(line)
       line=''
       for(const ch of word){if(g.measureText(line+ch).width>right-left){print(line);line=''}line+=ch}
     }
     print(line)
   }
 }
 function mosaic(photos:Photo[],eventId:string,block:number){
  const gap=28,room=cap-y,span=R-L,half=(span-gap)/2
  if(room<830){overflow=true;return}
  let maxY=y
  // Two hero photographs stack vertically. Three-image albums have a
  // landscape lead and a pair of studies. Huế uses a two-by-two spread.
  const split=photos.length===3 ? .44 : .5
  photos.forEach((photo,index)=>{
    const pair=photos.length===4||(photos.length===3&&index!==0)
    const second=photos.length===4?index>=2:index!==0
    const rightColumn=photos.length===4?index%2===1:index===2
    const x0=L+(pair&&rightColumn?half+gap:0)
    const width=pair?half:span
    const top=y+(second?(room-gap)*split+gap:0)
    const height=(room-gap)*(second?1-split:split)
    const caption=photo.caption[lang]
    const f=pair?33:36
    g.font='500 '+f+'px'+fonts
    const rows:string[]=[]
    let row=''
    for(const w of caption.split(/\s+/)){
     if(row&&g.measureText(row+' '+w).width>width-6){rows.push(row);row=w}
     else row=row?row+' '+w:w
    }
    rows.push(row)
    const captionHeight=rows.length*(f+6)+16
    const ratio=Math.min((width-12)/photo.width,(height-captionHeight-12)/photo.height)
    const w=photo.width*ratio,h=photo.height*ratio
    const x=x0+(width-w)/2,yy=top+(height-captionHeight-h)/2
    const image=plates.get(photo.imageId)
    g.save()
    g.fillStyle='#f9e5bd';g.strokeStyle='#805432';g.lineWidth=1.8
    g.fillRect(x-5,yy-5,w+10,h+10);g.strokeRect(x-5,yy-5,w+10,h+10)
    if(image){
      g.imageSmoothingQuality='high';g.drawImage(image,x,yy,w,h)
    }else put(vi?'Mở ảnh':'Open image',x+w/2,yy+h/2,34,wine,'center')
    rows.forEach((line,k)=>put(line,x+w/2,yy+h+16+f+(f+6)*k,f,dip,'center'))
    g.restore()
    zones.push({block,eventId,photo:index,x,right:x+w,y:yy,end:yy+h})
    maxY=Math.max(maxY,yy+h+captionHeight)
  })
  y=maxY
 }
 g.save();g.scale(g.canvas.width/1000,g.canvas.height/1400);g.textBaseline='alphabetic'
 g.fontKerning='normal'
 if(s.kind==='toc'){
  lines(a.title.toLocaleUpperCase('vi'),25,38,'600',faint,true)
  lines(vi?'Mục lục':'Contents',64,87,'600',dip,true);rule()
  const entries=a.pages.map((page,i)=>({page,i})).filter(({page})=>!page.id.endsWith('-photos'))
  const limit=12
  for(const {page,i} of entries.slice(0,limit)){
   const size=entries.length>7?33:39
   const start=y
   lines(page.title,size,size+9,'500',dip,false,L,R-80)
   put(String(i+1).padStart(2,'0'),R,start+size*.84,size-4,wine,'right')
   y+=entries.length>7?15:28
   zones.push({y:start,end:y,block:-2,jump:i})
  }
  if(entries.length>limit)put(vi?'Mở mục lục đầy đủ bên dưới':'Open full contents below',mid,y+23,28,wine,'center','italic 500')
 }else if(s.kind==='colophon'){
  y=510;lines(vi?'Hết':'The End',77,117,'600',wine,true);rule();lines(a.title,43,57,'italic 500',dip,true)
 }else if(s.page){
  const page=s.page
  const gallery=page.blocks.find(b=>b.t==='image'&&albums.has(b.media))
  const chapter=page.chapter||(gallery?.t==='image'?gallery.text:'')
  if(chapter)lines(chapter.toLocaleUpperCase(lang),27,38,'600',wine,true)
  lines(page.title,55,67,'600',dip,true);y+=16;rule()
  zones.push({y:65,end:y,block:-1})
  page.blocks.forEach((b,i)=>{
    const start=y
    if(b.t==='p')lines(b.text)
    if(b.t==='h')lines(b.text,38,49,'600',wine)
    if(b.t==='quote')lines('“'+b.text+'”',39,50,'italic 500',dip,true,L+27,R-27)
    if(b.t==='note')lines(b.text,32,42,'italic 500',faint)
    if(b.t==='sep'){y+=10;rule()}
    if(b.t==='ul')for(const item of b.items)lines('•  '+item,35,46,'500',dip,false,L+16)
    const profile=b.t==='link'&&page.id==='events-index'?events.find(e=>b.href==='#events/'+e.eventId):undefined
    if(profile&&b.t==='link'){
      const copy=profile.content[lang],left=L+166
      const role=a.pages.find(p=>p.id===profile.eventId)?.blocks.find(t=>t.t==='h')
      lines(b.value,35,41,'600',dip,false,left,R)
      lines(role?.t==='h'?role.text:copy.role,26,31,'italic 600',wine,false,left,R)
      lines(copy.summary,27,32,'500',dip,false,left,R)
      const photo=profile.gallery[0],im=photo&&plates.get(photo.imageId)
      if(draw&&im){
        const ratio=Math.min(146/photo.width,(y-start-10)/photo.height)
        const w=photo.width*ratio,h=photo.height*ratio
        const x=L+(146-w)/2,yy=start+(y-start-h)/2
        g.strokeStyle='#805432';g.lineWidth=1.5
        g.strokeRect(x-3,yy-3,w+6,h+6)
        g.drawImage(im,x,yy,w,h)
      }
    }else if(b.t==='link'&&a.worldIdx===4&&/^(mailto|tel):/i.test(b.href??'')){
      // Give the address and number the full measure of the page, including
      // the enlarged type used on a short correspondence leaf.
      lines(b.label,28,36,'600',faint)
      lines(b.value,36,46,'italic 600',wine)
      y+=9
    }else if(b.t==='kv'||b.t==='link'){
      for(const [k,v] of b.t==='kv'?b.rows:[[b.label,b.value]]){
       const h=y;lines(k,30,42,'600',wine,false,L,L+236);const next=y;y=h
       lines(v,34,44,b.t==='link'?'italic 600':'500',b.t==='link'?wine:dip,false,L+254,R)
       y=Math.max(y,next)+6
      }
    }
    if(b.t==='image'){
      const photos=albums.get(b.media)
      if(photos){
        mosaic(photos,b.media,i)
        y+=13
        return
      }
      const img=plates.get(b.media)
      if(y+312>cap)overflow=true
      else if(img){const ratio=Math.min(312/img.height,(R-L)/img.width)
       g.drawImage(img,mid-img.width*ratio/2,y,img.width*ratio,img.height*ratio)}
      y+=320;if(b.text)lines(b.text,29,38,'italic 500',faint,true)
    }
    zones.push({y:start,end:y,block:i,href:b.t==='link'?b.href:undefined})
    y+=13
  })
  if(overflow)put(vi?'Nội dung vượt trang':'Page text overflow',mid,1288,27,wine,'center')
  put(String(s.folio).padStart(2,'0')+'   /   '+String(a.pages.length).padStart(2,'0'),mid,1317,28,faint,'center','600')
 }
 g.restore()
 return {zones,overflow,y}
}
export function fit(a:Archive,page:ArchivePage,i:number){
 const c=document.createElement('canvas');c.width=1000;c.height=1400
 return ink(c.getContext('2d')!,{kind:'content',id:page.id,page,folio:i+1,index:i},a,i%2?'left':'right')
}
